import { loadQuestions } from "../../src/data/questionRepository.js";
import {
  flipCard,
} from "../../src/animations/cardAnimations.js";
import {
  withSuspendedCardMotion,
} from "../../src/animations/cardMotionGate.js";
import {
  createCardFlipBinding,
} from "../../src/animations/reducedMotion.js";
import {
  createCardTilt,
} from "../../src/animations/cardTilt.js";
import {
  calculateIdleFloat,
  createCardGyroFloat,
} from "../../src/animations/cardGyroFloat.js";
import {
  requestDeviceOrientationAccess,
} from "../../src/animations/deviceOrientation.js";
import { createGameController } from "../../src/controllers/gameController.js";
import {
  createLocalGameSession,
} from "../../src/state/localGameSession.js";
import {
  createCardPresentation,
  renderCard,
} from "../../src/ui/cardView.js";
import {
  createMotionAccessGate,
} from "../../src/ui/startMotionGate.js";

const STATES = Object.freeze({
  back: "0deg",
  edge: "90deg",
  face: "180deg",
  flip: "0deg",
});
const LONG_QUESTION_SAMPLE =
  "如果多年後回頭看現在這段日子，你希望自己記得哪些選擇、哪些陪伴，以及哪一種沒有被忙碌帶走的真實感受與勇氣？";
const MOTION_STATES = new Set([
  "idle-upper",
  "idle-lower",
  "gyro-tilt",
  "face-float",
]);
const MOTION_ACCESS_STATES = new Set([
  "production",
  "granted",
  "denied",
  "not-required",
  "unsupported",
  "insecure",
  "error",
  "reduced",
]);
const MOTION_PREFERENCES = new Set(["standard", "reduced"]);
const STABLE_FIXTURE_MOTION = Object.freeze({
  suspend() {
    return Promise.resolve();
  },
  resume() {
    return Promise.resolve();
  },
});

function readState(search) {
  const requestedState = new URLSearchParams(search).get("state");
  return Object.hasOwn(STATES, requestedState) ? requestedState : "back";
}

function readQuestionId(search, repository) {
  const requestedId = Number(
    new URLSearchParams(search).get("question"),
  );

  return Number.isInteger(requestedId) && repository.byId.has(requestedId)
    ? requestedId
    : repository.questions[0].id;
}

function readMotionState(search) {
  const requestedMotion = new URLSearchParams(search).get("motion");
  return MOTION_STATES.has(requestedMotion) ? requestedMotion : null;
}

function readMotionAccessState(search) {
  const requestedAccess = new URLSearchParams(search).get("access");
  return MOTION_ACCESS_STATES.has(requestedAccess)
    ? requestedAccess
    : null;
}

function createFixtureMotionQuery(search, systemMotionQuery) {
  const requestedPreference = new URLSearchParams(search).get(
    "motion-preference",
  );

  if (!MOTION_PREFERENCES.has(requestedPreference)) {
    return systemMotionQuery;
  }

  return Object.freeze({
    matches: requestedPreference === "reduced",
    media: "(prefers-reduced-motion: reduce)",
    addEventListener() {},
    removeEventListener() {},
  });
}

function createFixtureUrl(state, questionId) {
  const search = new URLSearchParams({
    state,
    question: String(questionId),
  });

  return `?${search}`;
}

function readPlaybackRate(search) {
  const requestedRate = Number(
    new URLSearchParams(search).get("speed"),
  );

  return Number.isFinite(requestedRate)
    && requestedRate >= 0.1
    && requestedRate <= 1
    ? requestedRate
    : 1;
}

function readNow() {
  return Number.isFinite(globalThis.performance?.now?.())
    ? globalThis.performance.now()
    : Date.now();
}

function findIdleYPhase(direction) {
  let selectedElapsedMs = 0;
  let selected = calculateIdleFloat(0);

  for (let elapsedMs = 10; elapsedMs <= 68_000; elapsedMs += 10) {
    const candidate = calculateIdleFloat(elapsedMs);
    const shouldSelect = direction === "upper"
      ? candidate.translateY < selected.translateY
      : candidate.translateY > selected.translateY;

    if (shouldSelect) {
      selectedElapsedMs = elapsedMs;
      selected = candidate;
    }
  }

  return Object.freeze({
    elapsedMs: selectedElapsedMs,
    idle: selected,
  });
}

function createManualScheduler() {
  let now = 0;
  const callbacks = new Set();

  return Object.freeze({
    scheduler: Object.freeze({
      add(callback) {
        callbacks.add(callback);
      },
      remove(callback) {
        callbacks.delete(callback);
      },
      now() {
        return now;
      },
    }),
    advanceTo(elapsedMs) {
      now = elapsedMs;
      for (const callback of [...callbacks]) {
        callback();
      }
    },
    get callbackCount() {
      return callbacks.size;
    },
  });
}

function createFixtureOrientationSource() {
  const subscribers = new Set();

  return Object.freeze({
    source: Object.freeze({
      start() {},
      stop() {},
      subscribe(listener) {
        subscribers.add(listener);
        return () => subscribers.delete(listener);
      },
      destroy() {
        subscribers.clear();
      },
    }),
    emit(event) {
      for (const subscriber of [...subscribers]) {
        subscriber(Object.freeze(event));
      }
    },
  });
}

function createFixedMotionModel(output) {
  return Object.freeze({
    setTarget() {
      return true;
    },
    step() {
      return output;
    },
    reset() {},
  });
}

function createMotionDescriptor(motionState) {
  const upper = findIdleYPhase("upper");
  const lower = findIdleYPhase("lower");

  if (motionState === "idle-upper") {
    return Object.freeze({
      elapsedMs: upper.elapsedMs,
      gyro: Object.freeze({ rotateX: 0, rotateY: 0, rotateZ: 0 }),
      sensorAllowed: false,
    });
  }

  if (motionState === "idle-lower") {
    return Object.freeze({
      elapsedMs: lower.elapsedMs,
      gyro: Object.freeze({ rotateX: 0, rotateY: 0, rotateZ: 0 }),
      sensorAllowed: false,
    });
  }

  if (motionState === "gyro-tilt") {
    return Object.freeze({
      elapsedMs: upper.elapsedMs,
      gyro: Object.freeze({
        rotateX: -1.35,
        rotateY: 2.1,
        rotateZ: 0.32,
      }),
      sensorAllowed: true,
    });
  }

  return Object.freeze({
    elapsedMs: lower.elapsedMs,
    gyro: Object.freeze({
      rotateX: 0.65,
      rotateY: -1.1,
      rotateZ: -0.24,
    }),
    sensorAllowed: true,
  });
}

function mountMotionFixture({
  elements,
  gsap,
  motionState,
  tiltController,
}) {
  const descriptor = createMotionDescriptor(motionState);
  const manualScheduler = createManualScheduler();
  const fixtureSource = createFixtureOrientationSource();
  const motionModel = createFixedMotionModel(descriptor.gyro);
  const runtime = createCardGyroFloat({
    gsap,
    elements,
    pointerTilt: tiltController,
    orientationSource: fixtureSource.source,
    motionQuery: { matches: false },
    finePointerQuery: { matches: false },
    scheduler: manualScheduler.scheduler,
    motionModel,
  });

  tiltController.setEnabled(false);
  runtime.enable(Object.freeze({
    status: descriptor.sensorAllowed ? "granted" : "denied",
    sensorAllowed: descriptor.sensorAllowed,
  }));

  if (descriptor.sensorAllowed) {
    fixtureSource.emit({
      type: "sample",
      sample: Object.freeze({
        alpha: 30,
        beta: 40,
        gamma: -5,
        timeStamp: 16,
      }),
      screenAngle: 0,
    });
  }

  manualScheduler.advanceTo(descriptor.elapsedMs);
  elements.root.dataset.fixtureFloatLayer = motionState;
  elements.root.dataset.fixtureMotionMode = runtime.getMode();
  elements.root.dataset.fixtureMotionElapsedMs =
    String(descriptor.elapsedMs);

  globalThis.__premiumCardMotionFixture = Object.freeze({
    descriptor,
    elements,
    manualScheduler,
    runtime,
  });

  return globalThis.__premiumCardMotionFixture;
}

export function createFixtureAnimations(
  gsap,
  elements,
  motion,
  motionQuery,
) {
  let flipInvocationCount = 0;

  elements.root.dataset.fixtureFlipCount = "0";
  const motionAwareFullFlip = (options) => {
    elements.root.dataset.fixtureMotionPhase = "suspending";

    return withSuspendedCardMotion({
      motion,
      reason: "flip",
      operation() {
        elements.root.dataset.fixtureRawFlipStartedAt =
          String(readNow());
        elements.root.dataset.fixtureMotionPhase = "flipping";
        return flipCard(options).finally(() => {
          elements.root.dataset.fixtureRawFlipSettledAt =
            String(readNow());
        });
      },
    }).finally(() => {
      elements.root.dataset.fixtureMotionWrapperSettledAt =
        String(readNow());
      elements.root.dataset.fixtureMotionPhase = "resuming";
    });
  };
  const flipBinding = createCardFlipBinding({
    gsap,
    elements,
    motionQuery,
    fullFlip: motionAwareFullFlip,
  });

  return Object.freeze({
    enterDeck: () => Promise.resolve(),
    shuffleDeck: () => Promise.resolve(),
    drawCard: () => Promise.resolve(),
    flipCard() {
      flipInvocationCount += 1;
      elements.root.dataset.fixtureFlipCount =
        String(flipInvocationCount);
      const reduced = motionQuery?.matches === true;
      elements.root.dataset.fixtureAnimationMode =
        reduced ? "reduced" : "standard";
      if (reduced) {
        elements.root.dataset.fixtureMotionPhase = "reduced-fading";
        elements.root.dataset.fixtureReducedFlipStartedAt =
          String(readNow());
      }

      const operation = flipBinding.flipCard();

      if (!reduced) {
        return operation;
      }

      return operation.finally(() => {
        elements.root.dataset.fixtureReducedFlipSettledAt =
          String(readNow());
        elements.root.dataset.fixtureMotionPhase = "reduced-complete";
      });
    },
    discardCard: () => Promise.resolve(),
    resetDeck: () => Promise.resolve(),
    springBack: () => Promise.resolve(),
    setDragTransform() {},
    finishImmediately(stage) {
      if (stage === "flip") {
        flipBinding.finishImmediately();
      }
    },
  });
}

function createFixtureAccessRequest({
  accessState,
  motionQuery,
  windowRef,
}) {
  if (accessState === "production") {
    return () =>
      requestDeviceOrientationAccess({
        windowRef,
        motionQuery,
      });
  }

  if (accessState === "error") {
    return () => Promise.reject(new Error("Synthetic permission error."));
  }

  const sensorAllowed =
    accessState === "granted" || accessState === "not-required";

  return () => Promise.resolve(Object.freeze({
    status: accessState,
    sensorAllowed,
  }));
}

function bindFixtureMotionAccessGate({
  accessState,
  documentRef,
  motionQuery,
  windowRef,
}) {
  const controls = documentRef.querySelector(
    "[data-motion-gate-controls]",
  );
  const runButton = documentRef.querySelector("[data-motion-gate-run]");
  const resultOutput = documentRef.querySelector(
    "[data-motion-gate-result]",
  );

  if (!accessState) {
    return null;
  }

  if (!controls || !runButton || !resultOutput) {
    throw new Error("Motion gate fixture controls are missing.");
  }

  let accessResult = null;
  let startCount = 0;
  const gate = createMotionAccessGate({
    requestAccess: createFixtureAccessRequest({
      accessState,
      motionQuery,
      windowRef,
    }),
    onAccess(result) {
      accessResult = result;
      documentRef.documentElement.dataset.fixturePermissionState =
        result.status;
      documentRef.documentElement.dataset.fixtureSensorAllowed =
        String(result.sensorAllowed);
      resultOutput.value = result.status;
      resultOutput.textContent = result.status;
    },
    start() {
      startCount += 1;
      documentRef.documentElement.dataset.fixtureMotionGate = "ready";
      return "ready";
    },
  });
  const run = () => {
    documentRef.documentElement.dataset.fixtureMotionGate = "running";
    void gate.run().catch((error) => {
      documentRef.documentElement.dataset.fixtureMotionGate = "failed";
      resultOutput.value = error.message;
      resultOutput.textContent = error.message;
    });
  };

  controls.hidden = false;
  controls.dataset.motionAccessScenario = accessState;
  runButton.addEventListener("click", run);

  const fixture = Object.freeze({
    accessState,
    gate,
    run,
    get accessResult() {
      return accessResult;
    },
    get startCount() {
      return startCount;
    },
  });
  globalThis.__premiumMotionAccessFixture = fixture;
  return fixture;
}

function bindFixtureFlip({
  controller,
  documentRef,
  elements,
  session,
  status,
}) {
  const updateStatus = (state) => {
    elements.root.dataset.fixtureGameStatus = state.status;
    documentRef.documentElement.dataset.fixtureGameStatus = state.status;

    if (state.status === "cardFront") {
      elements.root.setAttribute("aria-label", "Question Face 已顯示");
      status.textContent = "Fixture flip complete: Question Face";
    }
  };
  const reveal = () => {
    if (
      session.getState().status === "cardBack"
      && !elements.root.dataset.fixtureFlipRequestedAt
    ) {
      elements.root.dataset.fixtureFlipRequestedAt = String(readNow());
    }
    void controller.reveal();
  };

  elements.root.setAttribute("role", "button");
  elements.root.setAttribute("tabindex", "0");
  elements.root.setAttribute("aria-label", "翻開 Question Face");
  elements.root.addEventListener("click", reveal);
  elements.root.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      reveal();
    }
  });
  session.subscribe(updateStatus);
  updateStatus(session.getState());
}

export async function mountFixture({
  documentRef = document,
  locationRef = location,
  loadRepository = loadQuestions,
  gsapRef = globalThis.gsap,
} = {}) {
  const slot = documentRef.querySelector("[data-card-slot]");
  const status = documentRef.querySelector("[data-fixture-status]");
  const questionPosition = documentRef.querySelector(
    "[data-question-position]",
  );

  if (!slot || !status || !questionPosition) {
    throw new Error("Card fixture is missing its required mount elements.");
  }

  const state = readState(locationRef.search);
  const motionState = readMotionState(locationRef.search);
  const motionAccessState = readMotionAccessState(locationRef.search);
  const repository = await loadRepository("../../data/questions.json");
  const questionId = readQuestionId(locationRef.search, repository);
  const question = repository.getById(questionId);
  const useLongSample =
    new URLSearchParams(locationRef.search).get("sample") === "long";
  const displayQuestion = useLongSample
    ? Object.freeze({ ...question, question: LONG_QUESTION_SAMPLE })
    : question;
  const questionIndex = repository.questions.indexOf(question);
  const previousIndex =
    (questionIndex - 1 + repository.questions.length)
    % repository.questions.length;
  const nextIndex = (questionIndex + 1) % repository.questions.length;
  const elements = createCardPresentation({
    documentRef,
    ariaHidden: state !== "face" && state !== "flip",
  });
  const systemMotionQuery = globalThis.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ) ?? { matches: false };
  const motionQuery = createFixtureMotionQuery(
    locationRef.search,
    systemMotionQuery,
  );

  if (!elements.floatLayer?.classList.contains("card-float")) {
    throw new Error("Shared Card fixture is missing its Float layer.");
  }

  renderCard(elements, displayQuestion);
  elements.root.dataset.fixtureState = state;
  elements.root.dataset.fixtureFloatLayer = "shared-neutral";
  elements.root.style.setProperty("--card-orientation", STATES[state]);
  slot.replaceChildren(elements.root);

  if (!gsapRef?.to || !gsapRef?.set || !gsapRef?.killTweensOf) {
    throw new Error("GSAP 3.12.5 is required for the card fixture.");
  }

  const tiltController = createCardTilt({
    gsap: gsapRef,
    element: elements.root,
    tiltLayer: elements.tiltLayer,
    motionQuery,
  });

  elements.root.dataset.fixtureTilt =
    motionQuery.matches ? "reduced" : "enabled";

  const activeMotionState = motionQuery.matches
    ? null
    : motionState ?? (state === "flip" ? "gyro-tilt" : null);
  const motionFixture = activeMotionState
    ? mountMotionFixture({
      elements,
      gsap: gsapRef,
      motionState: activeMotionState,
      tiltController,
    })
    : null;

  if (activeMotionState) {
    documentRef.documentElement.dataset.fixtureMotion =
      activeMotionState;
  }

  bindFixtureMotionAccessGate({
    accessState: motionAccessState,
    documentRef,
    motionQuery,
    windowRef: globalThis,
  });

  if (state === "flip") {
    if (!gsapRef?.timeline || !gsapRef?.set) {
      throw new Error("GSAP 3.12.5 is required for the flip fixture.");
    }

    const playbackRate = readPlaybackRate(locationRef.search);
    const session = createLocalGameSession({
      status: "cardBack",
      remainingIds: [],
      drawnIds: [],
      currentCardId: question.id,
      cycle: 0,
      errorMessage: null,
    });
    const controller = createGameController({
      session,
      repository,
      animations: createFixtureAnimations(
        gsapRef,
        elements,
        motionFixture?.runtime ?? STABLE_FIXTURE_MOTION,
        motionQuery,
      ),
    });

    gsapRef.globalTimeline.timeScale(playbackRate);
    elements.root.dataset.fixturePlaybackRate = String(playbackRate);
    bindFixtureFlip({
      controller,
      documentRef,
      elements,
      session,
      status,
    });

    globalThis.__premiumCardFlipFixture = Object.freeze({
      controller,
      elements,
      session,
      tiltController,
    });
  }

  globalThis.__premiumCardPhysicalFixture = Object.freeze({
    elements,
    tiltController,
  });

  for (const link of documentRef.querySelectorAll("[data-fixture-link]")) {
    link.setAttribute(
      "href",
      createFixtureUrl(link.dataset.fixtureLink, questionId),
    );

    if (link.dataset.fixtureLink === state) {
      link.setAttribute("aria-current", "page");
    }
  }

  for (const link of documentRef.querySelectorAll("[data-question-link]")) {
    const targetQuestion =
      link.dataset.questionLink === "previous"
        ? repository.questions[previousIndex]
        : repository.questions[nextIndex];

    link.setAttribute(
      "href",
      createFixtureUrl("face", targetQuestion.id),
    );
  }

  questionPosition.textContent =
    `${String(questionIndex + 1).padStart(2, "0")} / `
    + String(repository.questions.length).padStart(2, "0");
  status.textContent =
    `Fixture ready: ${state}, question ${question.id}, `
    + `level ${question.level}${useLongSample ? ", long sample" : ""}`
    + `${activeMotionState ? `, motion ${activeMotionState}` : ""}`
    + `, animation ${motionQuery.matches ? "reduced" : "standard"}`
    + `${motionAccessState ? `, access ${motionAccessState}` : ""}`;
  documentRef.documentElement.dataset.fixtureReady = "true";

  return elements;
}

if (typeof document !== "undefined") {
  mountFixture().catch((error) => {
    const status = document.querySelector("[data-fixture-status]");

    document.documentElement.dataset.fixtureReady = "error";
    if (status) {
      status.textContent = `Fixture error: ${error.message}`;
    }
    console.error(error);
  });
}
