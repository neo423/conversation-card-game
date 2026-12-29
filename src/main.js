import { createAnimationContext } from "./animations/animationContext.js";
import { createCardGyroFloat } from "./animations/cardGyroFloat.js";
import { createCardTilt } from "./animations/cardTilt.js";
import {
  createDeviceOrientationSource,
  requestDeviceOrientationAccess,
} from "./animations/deviceOrientation.js";
import { createGyroMotionModel } from "./animations/gyroMotion.js";
import { createGameController } from "./controllers/gameController.js";
import { loadQuestions } from "./data/questionRepository.js";
import {
  DECKS,
  ROUND_QUESTIONS_PER_LEVEL,
  ROUND_SIZE,
} from "./data/questionSchema.js";
import { createInitialState } from "./state/gameState.js";
import { createLocalGameSession } from "./state/localGameSession.js";
import { dealRound } from "./state/questionOrder.js";
import { createSavedRound } from "./state/savedRound.js";
import { createAnnouncer } from "./ui/announcements.js";
import { renderCard } from "./ui/cardView.js";
import { bindCompletePanel } from "./ui/completePanel.js";
import {
  bindDeckPicker,
  bindEntryAndDeckControls,
  bindRoundControls,
} from "./ui/controls.js";
import { getDom } from "./ui/dom.js";
import { mountGameplayCard } from "./ui/gameplayCard.js";
import { bindCardGestures } from "./ui/gestures.js";
import { bindCardKeyboard } from "./ui/keyboard.js";
import { createRenderer } from "./ui/render.js";
import {
  bindErrorRecovery,
  bindSecondaryMenu,
} from "./ui/secondaryMenu.js";
import { createMotionAccessGate } from "./ui/startMotionGate.js";

const EXPECTED_GSAP_VERSION = "3.12.5";
const QUESTIONS_URL = "./data/questions.json";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const FINE_POINTER_QUERY = "(pointer: fine)";
const ANIMATION_STAGES = Object.freeze([
  "enter",
  "shuffle",
  "draw",
  "flip",
  "discard",
  "reset",
]);
const activeBootstraps = new WeakMap();

function assertShell(documentRef) {
  const app = documentRef?.querySelector?.("#app");
  const status = documentRef?.querySelector?.("[data-shell-status]");

  if (!app || !status) {
    throw new Error("Task 1 shell is missing required elements.");
  }

  return Object.freeze({ app, status });
}

function assertGsap(gsap) {
  if (!gsap || gsap.version !== EXPECTED_GSAP_VERSION) {
    throw new Error(`Expected GSAP ${EXPECTED_GSAP_VERSION}.`);
  }

  if (
    typeof gsap.set !== "function"
    || typeof gsap.to !== "function"
    || typeof gsap.timeline !== "function"
    || typeof gsap.killTweensOf !== "function"
    || typeof gsap.quickSetter !== "function"
    || typeof gsap.ticker?.add !== "function"
    || typeof gsap.ticker?.remove !== "function"
  ) {
    throw new TypeError("The production GSAP runtime is incomplete.");
  }
}

function getBootstrapErrorMessage(error) {
  if (error instanceof Error && error.message.trim() !== "") {
    return error.message;
  }

  return "Application bootstrap failed.";
}

// Merely reading the property throws when the browser blocks site data.
function getLocalStorage(windowRef) {
  try {
    return windowRef?.localStorage ?? null;
  } catch {
    return null;
  }
}

function createGsapScheduler(gsap) {
  return Object.freeze({
    add(callback) {
      gsap.ticker.add(callback);
    },
    remove(callback) {
      gsap.ticker.remove(callback);
    },
    now() {
      const tickerTime = Number(gsap.ticker.time);
      return Number.isFinite(tickerTime) ? tickerTime * 1000 : 0;
    },
  });
}

function finishAnimationPresentation(animations) {
  if (typeof animations?.finishImmediately !== "function") {
    return;
  }

  for (const stage of ANIMATION_STAGES) {
    try {
      animations.finishImmediately(stage);
    } catch {
      // Cleanup is best-effort and must remain idempotent.
    }
  }
}

function stopTemporaryPresentation({ gsap, elements, cardElements }) {
  const targets = [
    cardElements.root,
    cardElements.contactShadow,
    cardElements.liftLayer,
    cardElements.floatLayer,
    cardElements.tiltLayer,
    cardElements.inner,
    elements.deckMount,
    ...elements.stackCards,
  ];

  gsap?.killTweensOf?.(targets);
  cardElements.root.classList?.remove("is-dragging");
  gsap?.set?.(cardElements.root, {
    clearProps: "transform,willChange",
  });
}

async function composeApplication({ documentRef, fetchImpl, gsap }) {
  const { app, status } = assertShell(documentRef);
  const windowRef = documentRef.defaultView ?? globalThis.window;

  const elements = getDom(documentRef);
  const cardElements = mountGameplayCard({
    container: elements.activeCardMount,
    documentRef,
  });
  const session = createLocalGameSession(createInitialState());

  let repository = null;
  let bootstrapError = null;

  try {
    assertGsap(gsap);
    repository = await loadQuestions(QUESTIONS_URL, fetchImpl);
  } catch (error) {
    bootstrapError = error;
  }

  const savedRound = createSavedRound({
    storage: getLocalStorage(windowRef),
    decks: Object.fromEntries(DECKS.map(({ id: deckId }) => [
      deckId,
      repository?.getDeck(deckId).map(({ id }) => id) ?? [],
    ])),
    roundSize: ROUND_SIZE,
  });
  let deckId = savedRound.loadDeck();
  const announcer = createAnnouncer(elements.liveRegion);
  const renderer = createRenderer({
    elements,
    cardElements,
    repository,
    renderCard,
    announcer,
    loadSavedRound: () => savedRound.load(deckId),
    getDeck: () => DECKS.find(({ id }) => id === deckId),
  });

  // The Renderer is the single focus owner; it applies the approved
  // stable-state focus rules from the same snapshot it renders.
  const renderSnapshot = (snapshot) => {
    savedRound.track(deckId, snapshot);
    renderer.render(snapshot);
  };

  // The reload action is the only recovery path in the fixed error view, so
  // it binds before dependency loading can fail.
  const cleanupErrorRecovery = bindErrorRecovery({
    elements,
    windowRef,
  });

  let unsubscribe = null;
  let cleanupControls = null;
  let cleanupRoundControls = null;
  let cleanupDeckPicker = null;
  let cleanupSecondaryMenu = null;
  let cleanupCompletePanel = null;
  let cleanupGestures = null;
  let cleanupKeyboard = null;
  let pointerTilt = null;
  let orientationSource = null;
  let motion = null;
  let animations = null;
  let motionDestroyed = false;
  let dependenciesDestroyed = false;
  let presentationFinished = false;
  let destroyed = false;

  const subscribeAndRender = () => {
    if (unsubscribe !== null) {
      return;
    }

    unsubscribe = session.subscribe(renderSnapshot);
    renderSnapshot(session.getState());
  };

  const destroyMotion = () => {
    if (motion !== null) {
      if (!motionDestroyed) {
        motionDestroyed = true;
        motion.destroy();
      }
      return;
    }

    if (!dependenciesDestroyed) {
      dependenciesDestroyed = true;
      pointerTilt?.destroy();
      orientationSource?.destroy();
    }
  };

  const cleanup = () => {
    if (destroyed) {
      return;
    }

    destroyed = true;
    cleanupKeyboard?.();
    cleanupGestures?.();
    cleanupCompletePanel?.();
    cleanupSecondaryMenu?.();
    cleanupDeckPicker?.();
    cleanupRoundControls?.();
    cleanupControls?.();
    cleanupErrorRecovery?.();
    unsubscribe?.();

    if (!presentationFinished) {
      presentationFinished = true;
      stopTemporaryPresentation({ gsap, elements, cardElements });
      finishAnimationPresentation(animations);
    }

    destroyMotion();
  };

  const enterErrorState = async (error) => {
    cleanupKeyboard?.();
    cleanupKeyboard = null;
    cleanupGestures?.();
    cleanupGestures = null;
    cleanupCompletePanel?.();
    cleanupCompletePanel = null;
    cleanupSecondaryMenu?.();
    cleanupSecondaryMenu = null;
    cleanupDeckPicker?.();
    cleanupDeckPicker = null;
    cleanupRoundControls?.();
    cleanupRoundControls = null;
    cleanupControls?.();
    cleanupControls = null;
    destroyMotion();
    subscribeAndRender();
    await session.dispatch({
      type: "SESSION_FAILED",
      message: getBootstrapErrorMessage(error),
    });
    app.dataset.runtimeStatus = "error";
    app.setAttribute("aria-busy", "false");
    status.textContent = "載入未完成";
  };

  if (bootstrapError !== null) {
    await enterErrorState(bootstrapError);
    return cleanup;
  }

  try {
    if (
      !windowRef
      || typeof windowRef.matchMedia !== "function"
      || typeof windowRef.addEventListener !== "function"
      || typeof documentRef.addEventListener !== "function"
    ) {
      throw new TypeError("The production browser environment is incomplete.");
    }

    const motionQuery = windowRef.matchMedia(REDUCED_MOTION_QUERY);
    const finePointerQuery = windowRef.matchMedia(FINE_POINTER_QUERY);

    pointerTilt = createCardTilt({
      gsap,
      element: cardElements.root,
      tiltLayer: cardElements.tiltLayer,
      motionQuery,
    });
    orientationSource = createDeviceOrientationSource({
      windowRef,
      documentRef,
      timers: windowRef,
    });
    motion = createCardGyroFloat({
      gsap,
      elements: cardElements,
      pointerTilt,
      orientationSource,
      motionQuery,
      finePointerQuery,
      scheduler: createGsapScheduler(gsap),
      motionModel: createGyroMotionModel(),
    });
    animations = createAnimationContext({
      gsap,
      elements: {
        dom: elements,
        card: cardElements,
        motion,
      },
      motionQuery,
    });

    let orderMode = savedRound.loadOrderMode();
    const controller = createGameController({
      session,
      repository,
      animations,
      initialOrderMode: orderMode,
      dealQuestions: () => dealRound(repository.getDeck(deckId), {
        perLevel: ROUND_QUESTIONS_PER_LEVEL,
        seenIds: savedRound.loadSeen(),
      }),
    });
    let motionAccessResolved = false;
    let openTable = controller.enterTable;
    const motionAccessGate = createMotionAccessGate({
      requestAccess: () => requestDeviceOrientationAccess({
        windowRef,
        motionQuery,
      }),
      onAccess(accessResult) {
        motionAccessResolved = true;
        motion.enable(accessResult);
      },
      start: () => openTable(),
    });
    const gatedController = Object.freeze({
      ...controller,
      // The gate asks for motion access once per page. Coming back from Home
      // for another round goes straight to the Controller.
      enterTable() {
        const round = savedRound.load(deckId);

        openTable = round === null
          ? controller.enterTable
          : () => controller.resume(round);

        return motionAccessResolved ? openTable() : motionAccessGate.run();
      },
      startNew() {
        savedRound.clear(deckId);
        return this.enterTable();
      },
    });

    cleanupControls = bindEntryAndDeckControls({
      elements,
      controller: gatedController,
      session,
    });
    cleanupRoundControls = bindRoundControls({
      elements,
      controller: gatedController,
    });
    cleanupDeckPicker = bindDeckPicker({
      elements,
      onSelect(nextDeckId) {
        const state = session.getState();

        // The round on the table belongs to the deck it was dealt from.
        if (state.status === "home") {
          deckId = nextDeckId;
          savedRound.saveDeck(deckId);
        }

        renderer.render(state);
      },
    });
    cleanupSecondaryMenu = bindSecondaryMenu({
      elements,
      documentRef,
      session,
      controller,
      orderPreference: {
        get: () => orderMode,
        set(mode) {
          orderMode = mode;
          savedRound.saveOrderMode(mode);
          void controller.setOrderMode(mode);
        },
      },
    });
    cleanupCompletePanel = bindCompletePanel({ elements, controller });
    cleanupGestures = bindCardGestures({
      element: cardElements.root,
      session,
      controller,
      animations,
      motion,
    });
    cleanupKeyboard = bindCardKeyboard({
      element: cardElements.root,
      session,
      controller,
    });
    subscribeAndRender();
  } catch (error) {
    await enterErrorState(error);
    return cleanup;
  }

  app.dataset.runtimeStatus = "ready";
  app.dataset.gsapVersion = gsap.version;
  app.setAttribute("aria-busy", "false");
  status.textContent = "基礎載入完成";

  return cleanup;
}

/**
 * Compose the production application once for a Document.
 *
 * @param {object} [options]
 * @param {Document} [options.documentRef]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {object} [options.gsap]
 * @returns {Promise<() => void>}
 */
export function main({
  documentRef = globalThis.document,
  fetchImpl = globalThis.fetch,
  gsap = globalThis.gsap,
} = {}) {
  if (!documentRef || typeof documentRef !== "object") {
    return Promise.reject(new TypeError("A document is required."));
  }

  const activeBootstrap = activeBootstraps.get(documentRef);

  if (activeBootstrap) {
    return activeBootstrap;
  }

  let bootstrapPromise;
  bootstrapPromise = composeApplication({
    documentRef,
    fetchImpl,
    gsap,
  }).then(
    (cleanup) => {
      let cleaned = false;

      return () => {
        if (cleaned) {
          return;
        }

        cleaned = true;
        cleanup();

        if (activeBootstraps.get(documentRef) === bootstrapPromise) {
          activeBootstraps.delete(documentRef);
        }
      };
    },
    (error) => {
      if (activeBootstraps.get(documentRef) === bootstrapPromise) {
        activeBootstraps.delete(documentRef);
      }
      throw error;
    },
  );
  activeBootstraps.set(documentRef, bootstrapPromise);
  return bootstrapPromise;
}

function start() {
  void main();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}
