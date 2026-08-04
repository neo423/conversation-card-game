import {
  applyCardFlipEndState,
  flipCard,
  setDragTransform,
} from "./cardAnimations.js";
import { bindGameplayCardFlip } from "./gameplayCardAnimations.js";

const REDUCED_FADE_OUT_SECONDS = 0.06;
const REDUCED_FADE_IN_SECONDS = 0.08;
const REDUCED_ORIENTATION_SWITCH_SECONDS = 0.06;
const REDUCED_FADE_OUT_EASE = "power1.out";
const REDUCED_FADE_IN_EASE = "power1.in";
const REDUCED_ENTER_SECONDS = 0.12;
const REDUCED_OPERATION_SECONDS = 0.15;
const REDUCED_SPRING_SECONDS = 0.12;
const REDUCED_SHUFFLE_OFFSET = 8;
const REDUCED_DRAG_LIMIT = 24;

function assertTimelineDependencies(gsap, operationName) {
  if (
    typeof gsap?.timeline !== "function"
    || typeof gsap?.set !== "function"
  ) {
    throw new TypeError(
      `${operationName} requires gsap.timeline and gsap.set.`,
    );
  }
}

function requireStackCards(stackCards, operationName) {
  const cards = Array.from(stackCards ?? []);

  if (cards.length !== 8) {
    throw new RangeError(`${operationName} requires 8 stack cards`);
  }

  return cards;
}

function requireAnimationRoot(root, operationName) {
  if (!root || (typeof root !== "object" && typeof root !== "function")) {
    throw new TypeError(`${operationName} requires an active card root.`);
  }
}

function createReducedTimeline({ gsap, configure, finish }) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (operationError) => {
      if (settled) {
        return;
      }

      settled = true;
      let cleanupError;

      try {
        finish();
      } catch (error) {
        cleanupError = error;
      }

      const error = operationError ?? cleanupError;

      if (error) {
        reject(error);
        return;
      }

      resolve();
    };

    try {
      const timeline = gsap.timeline({
        onComplete: () => settle(),
        onInterrupt: () => settle(),
      });

      configure(timeline);
    } catch (error) {
      settle(error);
    }
  });
}

function clearStackPresentation(gsap, stackCards) {
  gsap.set(stackCards, {
    clearProps: "transform,opacity,willChange,zIndex,xPercent",
  });
}

function clearActivePresentation({
  gsap,
  activeCardRoot,
  liftLayer,
  stackCards,
}) {
  gsap.set(activeCardRoot, {
    clearProps: "transform,opacity,willChange",
  });
  gsap.set(liftLayer, {
    clearProps: "transform,willChange",
  });
  clearStackPresentation(gsap, stackCards);
}

function requireLiftLayer(liftLayer, operationName) {
  if (!liftLayer) {
    throw new TypeError(`${operationName} requires a shared active card root`);
  }

  return liftLayer;
}

function assertCardAnimationDependencies({ gsap, elements }) {
  if (
    typeof gsap?.timeline !== "function"
    || typeof gsap?.set !== "function"
    || typeof gsap?.killTweensOf !== "function"
  ) {
    throw new TypeError(
      "gsap.timeline, gsap.set, and gsap.killTweensOf are required.",
    );
  }

  for (const key of [
    "contactShadow",
    "liftLayer",
    "inner",
    "back",
    "questionFace",
  ]) {
    if (!elements?.[key]) {
      throw new TypeError(`Card presentation is missing: ${key}`);
    }
  }
}

/**
 * Fade the visual deck proxies into the tabletop without spatial travel.
 *
 * @param {{gsap: object, stackCards: Iterable<HTMLElement>}} options
 * @returns {Promise<void>}
 */
export function enterDeckReduced({ gsap, stackCards } = {}) {
  assertTimelineDependencies(gsap, "enterDeckReduced");
  const cards = requireStackCards(stackCards, "enterDeckReduced");

  gsap.set(cards, {
    opacity: 0,
    willChange: "opacity",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline.to(cards, {
        duration: REDUCED_ENTER_SECONDS,
        opacity: 1,
        ease: REDUCED_FADE_IN_EASE,
      }, 0);
    },
    finish() {
      clearStackPresentation(gsap, cards);
    },
  });
}

/**
 * Give the two visual proxy groups one short, low-distance shuffle cue.
 *
 * @param {{gsap: object, stackCards: Iterable<HTMLElement>}} options
 * @returns {Promise<void>}
 */
export function shuffleDeckReduced({ gsap, stackCards } = {}) {
  assertTimelineDependencies(gsap, "shuffleDeckReduced");
  const cards = requireStackCards(stackCards, "shuffleDeckReduced");
  const left = cards.filter((_, index) => index % 2 === 0);
  const right = cards.filter((_, index) => index % 2 === 1);

  gsap.set(cards, {
    opacity: 1,
    willChange: "transform, opacity",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline
        .to(left, {
          duration: REDUCED_OPERATION_SECONDS,
          x: -REDUCED_SHUFFLE_OFFSET,
          opacity: 0.78,
          ease: "power1.inOut",
        }, 0)
        .to(right, {
          duration: REDUCED_OPERATION_SECONDS,
          x: REDUCED_SHUFFLE_OFFSET,
          opacity: 0.78,
          ease: "power1.inOut",
        }, 0)
        .to(cards, {
          duration: REDUCED_OPERATION_SECONDS,
          x: 0,
          opacity: 1,
          ease: "power1.inOut",
        }, REDUCED_OPERATION_SECONDS);
    },
    finish() {
      clearStackPresentation(gsap, cards);
    },
  });
}

/**
 * Reveal the already-mounted shared Card at its CSS reading position.
 *
 * @param {{
 *   gsap: object,
 *   stackCards: Iterable<HTMLElement>,
 *   activeCardRoot: HTMLElement
 * }} options
 * @returns {Promise<void>}
 */
export function drawCardReduced({
  gsap,
  stackCards,
  activeCardRoot,
  liftLayer,
} = {}) {
  assertTimelineDependencies(gsap, "drawCardReduced");
  const cards = requireStackCards(stackCards, "drawCardReduced");
  requireAnimationRoot(activeCardRoot, "drawCardReduced");
  requireLiftLayer(liftLayer, "drawCardReduced");

  gsap.set(activeCardRoot, {
    opacity: 0,
    willChange: "opacity",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline.to(activeCardRoot, {
        duration: REDUCED_OPERATION_SECONDS,
        opacity: 1,
        ease: REDUCED_FADE_IN_EASE,
      }, 0);
    },
    finish() {
      clearActivePresentation({
        gsap,
        activeCardRoot,
        liftLayer,
        stackCards: cards,
      });
    },
  });
}

/**
 * Fade a revealed Card away with only an eight-pixel directional cue.
 *
 * @param {{
 *   gsap: object,
 *   activeCardRoot: HTMLElement,
 *   stackRoot: HTMLElement,
 *   direction: 'left'|'right'
 * }} options
 * @returns {Promise<void>}
 */
export function discardCardReduced({
  gsap,
  activeCardRoot,
  stackRoot,
  direction,
} = {}) {
  assertTimelineDependencies(gsap, "discardCardReduced");
  requireAnimationRoot(activeCardRoot, "discardCardReduced");
  requireAnimationRoot(stackRoot, "discardCardReduced stackRoot");

  if (direction !== "left" && direction !== "right") {
    throw new TypeError("discardCard direction must be left or right.");
  }

  const x = direction === "left"
    ? -REDUCED_SHUFFLE_OFFSET
    : REDUCED_SHUFFLE_OFFSET;

  gsap.set(activeCardRoot, {
    opacity: 1,
    willChange: "transform, opacity",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline.to(activeCardRoot, {
        duration: REDUCED_OPERATION_SECONDS,
        x,
        rotation: 0,
        opacity: 0,
        ease: REDUCED_FADE_OUT_EASE,
      }, 0);
    },
    finish() {
      gsap.set(activeCardRoot, {
        clearProps: "transform,willChange",
        opacity: 0,
      });
      gsap.set(stackRoot, {
        clearProps: "transform,willChange",
      });
    },
  });
}

/**
 * Fade the active Card back into the renderer-owned deck state.
 *
 * @param {{
 *   gsap: object,
 *   stackCards: Iterable<HTMLElement>,
 *   activeCardRoot: HTMLElement
 * }} options
 * @returns {Promise<void>}
 */
export function resetDeckReduced({
  gsap,
  stackCards,
  activeCardRoot,
  liftLayer,
} = {}) {
  assertTimelineDependencies(gsap, "resetDeckReduced");
  const cards = requireStackCards(stackCards, "resetDeckReduced");
  requireAnimationRoot(activeCardRoot, "resetDeckReduced");
  requireLiftLayer(liftLayer, "resetDeckReduced");

  gsap.set(activeCardRoot, {
    opacity: 1,
    willChange: "opacity",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline.to(activeCardRoot, {
        duration: REDUCED_OPERATION_SECONDS,
        opacity: 0,
        ease: REDUCED_FADE_OUT_EASE,
      }, 0);
    },
    finish() {
      clearActivePresentation({
        gsap,
        activeCardRoot,
        liftLayer,
        stackCards: cards,
      });
    },
  });
}

/**
 * Return a reduced drag to the CSS resting position without spring overshoot.
 *
 * @param {{gsap: object, activeCardRoot: HTMLElement}} options
 * @returns {Promise<void>}
 */
export function springBackReduced({ gsap, activeCardRoot } = {}) {
  assertTimelineDependencies(gsap, "springBackReduced");
  requireAnimationRoot(activeCardRoot, "springBackReduced");

  gsap.set(activeCardRoot, {
    willChange: "transform",
  });

  return createReducedTimeline({
    gsap,
    configure(timeline) {
      timeline.to(activeCardRoot, {
        duration: REDUCED_SPRING_SECONDS,
        x: 0,
        rotation: 0,
        ease: REDUCED_FADE_OUT_EASE,
      }, 0);
    },
    finish() {
      gsap.set(activeCardRoot, {
        clearProps: "transform,willChange",
      });
    },
  });
}

/**
 * Preserve directional drag feedback while limiting reduced-motion travel.
 *
 * @param {{
 *   gsap: object,
 *   activeCardRoot: HTMLElement,
 *   x: number,
 *   rotation: number
 * }} options
 * @returns {void}
 */
export function setDragTransformReduced({
  gsap,
  activeCardRoot,
  x,
  rotation,
} = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(rotation)) {
    throw new TypeError(
      "setDragTransform requires finite x and rotation values.",
    );
  }

  setDragTransform({
    gsap,
    activeCardRoot,
    x: Math.max(-REDUCED_DRAG_LIMIT, Math.min(REDUCED_DRAG_LIMIT, x)),
    rotation: 0,
  });
}

function applyReducedFlipEndState({ gsap, elements }) {
  applyCardFlipEndState({ gsap, elements });
  gsap.set([elements.back, elements.questionFace], {
    opacity: 1,
    willChange: "auto",
  });
}

function switchToQuestionFace({ gsap, elements }) {
  applyCardFlipEndState({ gsap, elements });
  gsap.set(elements.back, {
    opacity: 0,
    willChange: "auto",
  });
  gsap.set(elements.questionFace, {
    opacity: 0,
    willChange: "opacity",
  });
}

/**
 * Play the 140ms Reduced Motion Card Back to Question Face transition.
 *
 * @param {{
 *   gsap: {timeline: Function, set: Function, killTweensOf: Function},
 *   elements: import("../ui/cardView.js").CardPresentationElements
 * }} options
 * @returns {Promise<void>}
 */
export function flipCardReduced({ gsap, elements }) {
  assertCardAnimationDependencies({ gsap, elements });

  return new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) {
        return;
      }

      finished = true;
      applyReducedFlipEndState({ gsap, elements });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    timeline
      .set([elements.back, elements.questionFace], {
        willChange: "opacity",
      }, 0)
      .to(elements.back, {
        duration: REDUCED_FADE_OUT_SECONDS,
        opacity: 0,
        ease: REDUCED_FADE_OUT_EASE,
      }, 0)
      .call(
        () => switchToQuestionFace({ gsap, elements }),
        [],
        REDUCED_ORIENTATION_SWITCH_SECONDS,
      )
      .to(elements.questionFace, {
        duration: REDUCED_FADE_IN_SECONDS,
        opacity: 1,
        ease: REDUCED_FADE_IN_EASE,
      }, REDUCED_ORIENTATION_SWITCH_SECONDS);
  });
}

/**
 * Bind one shared Card to the existing Controller-facing AnimationContext.
 *
 * This object supplies only the locked Card slots. The composition root keeps
 * ownership of enter, shuffle, draw, discard, reset, spring-back, and drag.
 *
 * @param {{
 *   gsap: {timeline: Function, set: Function, killTweensOf: Function},
 *   elements: import("../ui/cardView.js").CardPresentationElements,
 *   motionQuery: {matches: boolean},
 *   fullFlip?: typeof flipCard,
 *   reducedFlip?: typeof flipCardReduced
 * }} options
 * @returns {Readonly<{
 *   flipCard: () => Promise<unknown>,
 *   finishImmediately: () => void
 * }>}
 */
export function createCardFlipBinding({
  gsap,
  elements,
  motionQuery,
  fullFlip = flipCard,
  reducedFlip = flipCardReduced,
}) {
  assertCardAnimationDependencies({ gsap, elements });

  if (typeof fullFlip !== "function") {
    throw new TypeError("fullFlip must be a function.");
  }

  if (typeof reducedFlip !== "function") {
    throw new TypeError("reducedFlip must be a function.");
  }

  let strategyValue;
  const sourceBinding = bindGameplayCardFlip({
    gsap,
    elements,
    flip(options) {
      const strategy = motionQuery?.matches === true
        ? reducedFlip
        : fullFlip;

      return Promise.resolve(strategy(options)).then((value) => {
        strategyValue = value;
        return value;
      });
    },
    applyEndState: applyReducedFlipEndState,
  });
  const mappedPromises = new WeakMap();

  return Object.freeze({
    flipCard() {
      const sourcePromise = sourceBinding.flipCard();
      const existing = mappedPromises.get(sourcePromise);

      if (existing) {
        return existing;
      }

      const mapped = sourcePromise.then(() => strategyValue);

      mappedPromises.set(sourcePromise, mapped);
      return mapped;
    },
    finishImmediately: sourceBinding.finishImmediately,
  });
}
