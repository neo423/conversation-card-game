const TRANSITION_TARGET_KEYS = Object.freeze([
  "homeScreen",
  "homeBrand",
  "homeCopy",
  "homeHero",
  "startButton",
  "homeValues",
  "tableScreen",
  "tableHeader",
  "tableDeck",
  "hintRegion",
]);

const CLEAR_PROPS = "opacity,transform,willChange";

export class ScreenTransitionConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScreenTransitionConfigurationError";
  }
}

export class ScreenTransitionDestroyedError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScreenTransitionDestroyedError";
  }
}

function assertGsap(gsap) {
  if (
    typeof gsap?.set !== "function"
    || typeof gsap?.timeline !== "function"
    || typeof gsap?.killTweensOf !== "function"
  ) {
    throw new TypeError(
      "createScreenTransition requires GSAP set, timeline, and killTweensOf.",
    );
  }
}

function resolveTargets(elements) {
  const present = TRANSITION_TARGET_KEYS.filter(
    (key) => Boolean(elements?.[key]),
  );

  if (present.length === 0) {
    return null;
  }

  if (present.length !== TRANSITION_TARGET_KEYS.length) {
    const missing = TRANSITION_TARGET_KEYS.filter(
      (key) => !elements?.[key],
    );

    throw new ScreenTransitionConfigurationError(
      `Screen transition targets are all-or-none; missing: ${missing.join(", ")}`,
    );
  }

  return Object.freeze(
    Object.fromEntries(
      TRANSITION_TARGET_KEYS.map((key) => [key, elements[key]]),
    ),
  );
}

function buildStandardTimeline({ gsap, targets, operation, startRaw }) {
  gsap.set(
    [
      targets.homeBrand,
      targets.homeCopy,
      targets.startButton,
      targets.homeValues,
      targets.tableDeck,
      targets.tableHeader,
      targets.hintRegion,
    ],
    { willChange: "opacity" },
  );
  gsap.set(targets.homeHero, { willChange: "transform,opacity" });
  gsap.set(
    [targets.tableDeck, targets.tableHeader, targets.hintRegion],
    { opacity: 0 },
  );

  const timeline = gsap.timeline({
    onComplete: operation.onTimelineComplete,
    onInterrupt: operation.onTimelineInterrupt,
  });

  timeline.addLabel("home-exit", 0);
  timeline.to(
    [targets.homeBrand, targets.homeCopy],
    { opacity: 0, duration: 0.22, ease: "power2.out" },
    0,
  );
  timeline.to(
    [targets.startButton, targets.homeValues],
    { opacity: 0, duration: 0.18, ease: "power2.out" },
    0,
  );
  timeline.to(
    targets.homeHero,
    { opacity: 0, scale: 0.97, y: -14, duration: 0.24, ease: "power2.inOut" },
    0.04,
  );
  timeline.addLabel("table-reveal", 0.16);
  timeline.to(
    targets.tableDeck,
    { opacity: 1, duration: 0.2, ease: "power2.out" },
    0.16,
  );
  timeline.call(startRaw, [], 0.24);
  timeline.addLabel("table-chrome", 0.28);
  timeline.to(
    [targets.tableHeader, targets.hintRegion],
    { opacity: 1, duration: 0.24, ease: "power2.out" },
    0.28,
  );

  return timeline;
}

function buildReducedTimeline({ gsap, targets, operation, startRaw }) {
  gsap.set(
    [targets.homeScreen, targets.tableScreen],
    { willChange: "opacity" },
  );
  gsap.set(targets.tableScreen, { opacity: 0 });

  const timeline = gsap.timeline({
    onComplete: operation.onTimelineComplete,
    onInterrupt: operation.onTimelineInterrupt,
  });

  timeline.addLabel("home-exit", 0);
  timeline.to(
    targets.homeScreen,
    { opacity: 0, duration: 0.07 },
    0,
  );
  timeline.call(startRaw, [], 0.06);
  timeline.addLabel("table-reveal", 0.06);
  timeline.to(
    targets.tableScreen,
    { opacity: 1, duration: 0.08 },
    0.06,
  );

  return timeline;
}

/**
 * Create the interruptible editorial Home-to-Table transition adapter.
 *
 * The adapter owns only screen-level presentation. It never queries the
 * DOM, never binds input, and never mutates game state; the raw deck
 * entrance is supplied per operation through `startDeckEntrance`.
 *
 * Passing no screen refs at all activates the documented raw-only
 * development path where `play()` simply runs the raw entrance.
 *
 * @param {{gsap: object, elements: object}} options
 * @returns {Readonly<{
 *   play(options: {
 *     reduced: boolean,
 *     startDeckEntrance: () => Promise<void>
 *   }): Promise<void>,
 *   finishImmediately(): void,
 *   destroy(): void
 * }>}
 */
export function createScreenTransition({ gsap, elements } = {}) {
  assertGsap(gsap);

  const targets = resolveTargets(elements);
  const targetList = targets === null
    ? []
    : TRANSITION_TARGET_KEYS.map((key) => targets[key]);
  let active = null;
  let destroyed = false;

  const applyStableEndpoints = () => {
    if (targets === null) {
      return;
    }

    gsap.killTweensOf(targetList);
    gsap.set(targetList, { clearProps: CLEAR_PROPS });
  };

  const terminateTimeline = (operation) => {
    operation.timeline?.kill?.();
  };

  /*
   * Marks the operation finished BEFORE killing the timeline: real GSAP
   * fires onInterrupt synchronously inside kill(), so the finished guard
   * must already suppress reentrant timeline callbacks at that point.
   */
  const completeOperation = (operation, kind, value) => {
    if (operation.finished) {
      return;
    }

    operation.finished = true;
    if (active === operation) {
      active = null;
    }

    terminateTimeline(operation);
    applyStableEndpoints();

    if (kind === "reject") {
      operation.reject(value);
      return;
    }

    operation.resolve(value);
  };

  const ensureRawStarted = (operation) => {
    if (operation.rawStarted) {
      return;
    }

    operation.rawStarted = true;

    try {
      operation.rawPromise = Promise.resolve(operation.startDeckEntrance());
    } catch (error) {
      operation.rawPromise = Promise.reject(error);
    }

    operation.rawPromise.then(
      () => {
        operation.rawDone = true;
        maybeResolve(operation);
      },
      (error) => {
        completeOperation(
          operation,
          "reject",
          new Error("Screen transition raw entrance failed.", {
            cause: error,
          }),
        );
      },
    );
  };

  const maybeResolve = (operation) => {
    if (operation.finished || !operation.timelineDone || !operation.rawDone) {
      return;
    }

    completeOperation(operation, "resolve");
  };

  const finishOperation = (operation, { startRaw }) => {
    if (operation.finished) {
      return;
    }

    if (startRaw) {
      ensureRawStarted(operation);
    }

    completeOperation(operation, "resolve");
  };

  const play = ({ reduced = false, startDeckEntrance } = {}) => {
    if (destroyed) {
      return Promise.reject(
        new ScreenTransitionDestroyedError(
          "This screen transition adapter has been destroyed.",
        ),
      );
    }

    if (typeof startDeckEntrance !== "function") {
      throw new TypeError("play requires a startDeckEntrance function.");
    }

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
      startDeckEntrance,
      timeline: null,
      rawPromise: null,
      rawStarted: false,
      rawDone: false,
      timelineDone: targets === null,
      finished: false,
      onTimelineComplete() {
        if (operation.finished) {
          return;
        }

        operation.timelineDone = true;
        maybeResolve(operation);
      },
      onTimelineInterrupt() {
        finishOperation(operation, { startRaw: true });
      },
    };

    active = operation;

    if (targets === null) {
      ensureRawStarted(operation);
      return promise;
    }

    const startRaw = () => {
      if (operation.finished) {
        return;
      }

      ensureRawStarted(operation);
    };

    try {
      operation.timeline = reduced
        ? buildReducedTimeline({ gsap, targets, operation, startRaw })
        : buildStandardTimeline({ gsap, targets, operation, startRaw });
    } catch (error) {
      completeOperation(operation, "reject", error);
    }

    return promise;
  };

  const finishImmediately = () => {
    if (active !== null) {
      finishOperation(active, { startRaw: true });
      return;
    }

    applyStableEndpoints();
  };

  const destroy = () => {
    destroyed = true;

    if (active !== null) {
      completeOperation(active, "resolve");
      return;
    }

    applyStableEndpoints();
  };

  return Object.freeze({ play, finishImmediately, destroy });
}
