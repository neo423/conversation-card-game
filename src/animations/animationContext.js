import {
  discardCard,
  flipCard as flipCardStandard,
  setDragTransform,
  springBack,
} from "./cardAnimations.js";
import {
  drawCard,
  enterDeck,
  resetDeck,
  shuffleDeck,
} from "./deckAnimations.js";
import { withSuspendedCardMotion } from "./cardMotionGate.js";
import { createScreenTransition } from "./screenTransition.js";
import {
  createCardFlipBinding,
  discardCardReduced,
  drawCardReduced,
  enterDeckReduced,
  resetDeckReduced,
  setDragTransformReduced,
  shuffleDeckReduced,
  springBackReduced,
} from "./reducedMotion.js";

const STAGES = Object.freeze([
  "enter",
  "shuffle",
  "draw",
  "flip",
  "discard",
  "reset",
]);

function normalizeElements(elements) {
  const dom = elements?.dom ?? elements;
  const card = elements?.card ?? elements?.cardElements ?? elements;

  if (!dom || !Array.isArray(dom.stackCards) || dom.stackCards.length !== 8) {
    throw new TypeError("elements.dom must provide exactly 8 stackCards.");
  }

  if (!dom.deckMount) {
    throw new TypeError("elements.dom.deckMount is required.");
  }

  for (const key of [
    "root",
    "contactShadow",
    "liftLayer",
    "floatLayer",
    "tiltLayer",
    "inner",
    "back",
    "questionFace",
  ]) {
    if (!card?.[key]) {
      throw new TypeError(`elements.card.${key} is required.`);
    }
  }

  return Object.freeze({
    dom,
    card,
    motion: elements?.motion ?? elements?.cardMotion ?? null,
  });
}

/*
 * The screen-transition adapter is composed only when the bootstrap DOM
 * exposes both production screens; test and fixture harnesses without
 * screen refs keep the raw-only entrance path. A partial screen set is
 * rejected loudly by the adapter's all-or-none contract.
 */
function resolveTransitionElements(dom) {
  if (!dom.homeScreen || !dom.tableScreen) {
    return {};
  }

  return {
    homeScreen: dom.homeScreen,
    homeBrand: dom.homeBrand,
    homeCopy: dom.homeCopy,
    homeHero: dom.homeHero,
    startButton: dom.startButton,
    homeValues: dom.homeValues,
    tableScreen: dom.tableScreen,
    tableHeader: dom.tableHeader,
    tableDeck: dom.deckMount,
    hintRegion: dom.hintRegion,
  };
}

function assertDependencies({ gsap, motionQuery }) {
  if (
    typeof gsap?.set !== "function"
    || typeof gsap?.timeline !== "function"
    || typeof gsap?.killTweensOf !== "function"
    || typeof gsap?.quickSetter !== "function"
  ) {
    throw new TypeError(
      "createAnimationContext requires GSAP set, timeline, killTweensOf, and quickSetter.",
    );
  }

  if (!motionQuery || typeof motionQuery.matches !== "boolean") {
    throw new TypeError("motionQuery with a boolean matches value is required.");
  }
}

function applyStackEndState({ gsap, stackCards }) {
  gsap.set(stackCards, {
    clearProps: "transform,opacity,willChange,zIndex,xPercent",
  });
}

function applyCardBackOrientation({ gsap, card }) {
  gsap.set(card.inner, {
    rotationY: 0,
  });
  gsap.set([card.back, card.questionFace], {
    opacity: 1,
    willChange: "auto",
  });
}

function applyDrawEndState({ gsap, dom, card }) {
  gsap.set(card.root, {
    clearProps: "transform,opacity,willChange",
  });
  gsap.set(card.liftLayer, {
    clearProps: "transform,willChange",
  });
  applyStackEndState({ gsap, stackCards: dom.stackCards });
  applyCardBackOrientation({ gsap, card });
}

function applyDiscardEndState({ gsap, dom, card }) {
  gsap.set(card.root, {
    clearProps: "transform,willChange",
    opacity: 0,
  });
  gsap.set(dom.deckMount, {
    clearProps: "transform,willChange",
  });
}

function applyResetEndState({ gsap, dom, card }) {
  applyDrawEndState({ gsap, dom, card });
  applyCardBackOrientation({ gsap, card });
}

function stopStageTweens({ gsap, stage, dom, card }) {
  const targetsByStage = {
    enter: dom.stackCards,
    shuffle: dom.stackCards,
    draw: [card.root, card.liftLayer, ...dom.stackCards],
    discard: [card.root, dom.deckMount],
    reset: [card.root, card.liftLayer, ...dom.stackCards],
  };

  const targets = targetsByStage[stage];

  if (targets) {
    gsap.killTweensOf(targets);
  }
}

function createBoundOperation({ run, finish }) {
  let active = null;

  const settle = (operation, kind, value) => {
    if (operation.settled) {
      return;
    }

    operation.settled = true;
    if (active === operation) {
      active = null;
    }

    if (kind === "reject") {
      operation.reject(value);
      return;
    }

    operation.resolve(value);
  };

  const invoke = (...args) => {
    if (active !== null) {
      return active.promise;
    }

    let resolveOperation;
    let rejectOperation;
    const promise = new Promise((resolve, reject) => {
      resolveOperation = resolve;
      rejectOperation = reject;
    });
    const operation = {
      promise,
      resolve: resolveOperation,
      reject: rejectOperation,
      settled: false,
    };

    active = operation;

    try {
      Promise.resolve(run(...args)).then(
        (value) => {
          try {
            finish();
          } catch (error) {
            settle(operation, "reject", error);
            return;
          }
          settle(operation, "resolve", value);
        },
        (error) => {
          try {
            finish();
          } catch {
            // Preserve the original animation failure.
          }
          settle(operation, "reject", error);
        },
      );
    } catch (error) {
      try {
        finish();
      } catch {
        // Preserve the original animation failure.
      }
      settle(operation, "reject", error);
    }

    return promise;
  };

  const finishImmediately = () => {
    finish();

    if (active !== null) {
      settle(active, "resolve");
    }
  };

  return Object.freeze({ invoke, finishImmediately });
}

function createBoundAnimationContext({
  gsap,
  elements,
  motionQuery,
}) {
  assertDependencies({ gsap, motionQuery });
  const { dom, card, motion } = normalizeElements(elements);
  const isReduced = () => motionQuery.matches === true;
  const select = (standard, reduced) => (...args) =>
    (isReduced() ? reduced : standard)(...args);

  const screenTransition = createScreenTransition({
    gsap,
    elements: resolveTransitionElements(dom),
  });

  const enter = createBoundOperation({
    run() {
      const reduced = isReduced();

      return screenTransition.play({
        reduced,
        startDeckEntrance: () => (reduced
          ? enterDeckReduced({ gsap, stackCards: dom.stackCards })
          : enterDeck({ gsap, stackCards: dom.stackCards })),
      });
    },
    finish() {
      screenTransition.finishImmediately();
      stopStageTweens({ gsap, stage: "enter", dom, card });
      applyStackEndState({ gsap, stackCards: dom.stackCards });
    },
  });

  const shuffle = createBoundOperation({
    run(options = {}) {
      return isReduced()
        ? shuffleDeckReduced({ gsap, stackCards: dom.stackCards })
        : shuffleDeck({
          gsap,
          stackCards: dom.stackCards,
          quick: options.quick === true,
        });
    },
    finish() {
      stopStageTweens({ gsap, stage: "shuffle", dom, card });
      applyStackEndState({ gsap, stackCards: dom.stackCards });
    },
  });

  const draw = createBoundOperation({
    run(options = {}) {
      applyCardBackOrientation({ gsap, card });
      const animate = isReduced() ? drawCardReduced : drawCard;

      return animate({
        gsap,
        stackCards: dom.stackCards,
        activeCardRoot: card.root,
        liftLayer: card.liftLayer,
        replacement: options?.replacement === true,
      });
    },
    finish() {
      stopStageTweens({ gsap, stage: "draw", dom, card });
      applyDrawEndState({ gsap, dom, card });
    },
  });

  const fullFlip = (
    motion
    && typeof motion.suspend === "function"
    && typeof motion.resume === "function"
  )
    ? (options) => withSuspendedCardMotion({
      motion,
      reason: "flip",
      operation: () => flipCardStandard(options),
    })
    : flipCardStandard;
  const flip = createCardFlipBinding({
    gsap,
    elements: card,
    motionQuery,
    fullFlip,
  });

  const discard = createBoundOperation({
    run(direction) {
      const animate = isReduced() ? discardCardReduced : discardCard;

      return animate({
        gsap,
        activeCardRoot: card.root,
        stackRoot: dom.deckMount,
        direction,
      });
    },
    finish() {
      stopStageTweens({ gsap, stage: "discard", dom, card });
      applyDiscardEndState({ gsap, dom, card });
    },
  });

  const reset = createBoundOperation({
    run: select(
      () => resetDeck({
        gsap,
        stackCards: dom.stackCards,
        activeCardRoot: card.root,
      }),
      () => resetDeckReduced({
        gsap,
        stackCards: dom.stackCards,
        activeCardRoot: card.root,
        liftLayer: card.liftLayer,
      }),
    ),
    finish() {
      stopStageTweens({ gsap, stage: "reset", dom, card });
      applyResetEndState({ gsap, dom, card });
    },
  });

  const spring = createBoundOperation({
    run: select(
      () => springBack({ gsap, activeCardRoot: card.root }),
      () => springBackReduced({ gsap, activeCardRoot: card.root }),
    ),
    finish() {
      gsap.killTweensOf(card.root);
      gsap.set(card.root, {
        clearProps: "transform,willChange",
      });
    },
  });

  const finishImmediately = (stage) => {
    if (!STAGES.includes(stage)) {
      throw new TypeError(`Unsupported animation stage: ${stage}`);
    }

    if (stage === "flip") {
      flip.finishImmediately();
      return;
    }

    ({
      enter,
      shuffle,
      draw,
      discard,
      reset,
    })[stage].finishImmediately();
  };

  return Object.freeze({
    enterDeck: enter.invoke,
    shuffleDeck: shuffle.invoke,
    drawCard: draw.invoke,
    flipCard: flip.flipCard,
    discardCard: discard.invoke,
    resetDeck: reset.invoke,
    springBack: spring.invoke,
    setDragTransform(position = {}) {
      const operation = isReduced()
        ? setDragTransformReduced
        : setDragTransform;

      operation({
        gsap,
        activeCardRoot: card.root,
        x: position.x,
        rotation: position.rotation,
      });
    },
    finishImmediately,
  });
}

/**
 * Bind the complete Controller-facing animation port to stable DOM references.
 * The current media preference is read when each operation begins.
 *
 * @param {{
 *   gsap: object,
 *   elements: object,
 *   motionQuery: {matches: boolean}
 * }} options
 * @returns {Readonly<object>}
 */
export function createAnimationContext(options = {}) {
  return createBoundAnimationContext(options);
}

/**
 * Create the same locked animation port with every operation fixed to its
 * reduced-motion strategy.
 *
 * @param {{gsap: object, elements: object}} options
 * @returns {Readonly<object>}
 */
export function createReducedMotionAnimations({ gsap, elements } = {}) {
  return createBoundAnimationContext({
    gsap,
    elements,
    motionQuery: { matches: true },
  });
}
