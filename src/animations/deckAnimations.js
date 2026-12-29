/*
 * One step is the height of the two rendered sheets each proxy shows; the tiny
 * x and rotation values keep the pile from looking machine-cut. index.html
 * carries the same numbers as --stack-x / --stack-y / --stack-rotation; the two
 * must stay equal or the deck jumps when an animation hands back to CSS.
 */
const STACK_TRANSFORMS = Object.freeze([
  Object.freeze({ x: 0.8, y: 30.1, rotation: -0.25 }),
  Object.freeze({ x: -0.6, y: 25.8, rotation: 0.2 }),
  Object.freeze({ x: 0.5, y: 21.5, rotation: -0.15 }),
  Object.freeze({ x: -0.9, y: 17.2, rotation: 0.25 }),
  Object.freeze({ x: 0.6, y: 12.9, rotation: -0.2 }),
  Object.freeze({ x: -0.4, y: 8.6, rotation: 0.15 }),
  Object.freeze({ x: 0.3, y: 4.3, rotation: -0.1 }),
  Object.freeze({ x: 0, y: 0, rotation: 0 }),
]);

const FAN_TRANSFORMS = Object.freeze([
  Object.freeze({ x: -24, y: -2, rotation: -3 }),
  Object.freeze({ x: -18, y: -8, rotation: -2.25 }),
  Object.freeze({ x: -12, y: -13, rotation: -1.5 }),
  Object.freeze({ x: -6, y: -17, rotation: -0.75 }),
  Object.freeze({ x: 6, y: -17, rotation: 0.75 }),
  Object.freeze({ x: 12, y: -13, rotation: 1.5 }),
  Object.freeze({ x: 18, y: -8, rotation: 2.25 }),
  Object.freeze({ x: 24, y: -2, rotation: 3 }),
]);

const INTERLEAVE_ORDER = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);

const SHUFFLE_TIMING = Object.freeze({
  fan: 0,
  firstSplit: 0.35,
  firstInterleave: 0.75,
  collect: 1.4,
  secondSplit: 1.7,
  secondInterleave: 2.1,
  center: 2.8,
});

const CARD_STAGGER_SECONDS = 0.045;
const CARD_TWEEN_SECONDS = 0.585;
const SHUFFLE_STAGGER_SECONDS = 0.055;
/*
 * The Card leaves the pile in the pose of its rendered top sheet (seen from 46
 * degrees, so 0.72 of its height, and turned 5) and straightens up on the way
 * to the player. A real rotationX would be more exact, but Chromium then
 * rasters the Card at low resolution and its text turns jagged. The pile sits
 * lower while a Card is in play, so a replacement starts lower too.
 */
const DRAW_START_Y = 0;
const DRAW_REPLACEMENT_START_Y = 56;
const DRAW_START_FORESHORTENING = 0.72;
const DRAW_START_TURN = 5;
const DRAW_END_Y = 26;
const DRAW_LIFT_Y = -12;
const DECK_RETREAT_Y = -10;
const QUICK_SHUFFLE_RATE = 1.8;

const DRAW_TIMING = Object.freeze({
  first: Object.freeze({ lift: 0.16, travel: 0.59 }),
  replacement: Object.freeze({ lift: 0.14, travel: 0.48 }),
});

function applyStableStack({ gsap, stackCards }) {
  gsap.set(stackCards, {
    clearProps: "transform,opacity,willChange",
  });
}

function applyStableShuffleStack({ gsap, stackCards }) {
  gsap.set(stackCards, {
    clearProps: "transform,opacity,willChange,zIndex,xPercent",
  });
}

function getActiveCardLift(activeCardRoot, operationName) {
  const liftLayer = activeCardRoot?.querySelector?.(".card-lift");

  if (!liftLayer) {
    throw new TypeError(
      `${operationName} requires a shared active card root`,
    );
  }

  return liftLayer;
}

function getStackCards(stackCards, operationName) {
  const cards = Array.from(stackCards ?? []);

  if (cards.length !== STACK_TRANSFORMS.length) {
    throw new RangeError(`${operationName} requires 8 stack cards`);
  }

  return cards;
}

function applyStableActiveCard({
  gsap,
  stackCards,
  activeCardRoot,
  liftLayer,
}) {
  gsap.set(activeCardRoot, {
    clearProps: "transform,opacity,willChange",
  });
  gsap.set(liftLayer, {
    clearProps: "transform,willChange",
  });
  applyStableShuffleStack({ gsap, stackCards });
}

function addTimelineLabels(timeline) {
  for (const [label, position] of Object.entries(SHUFFLE_TIMING)) {
    timeline.addLabel(label, position);
  }
}

function addInterleavePass({
  timeline,
  stackCards,
  start,
  crossingDuration,
  settlingDuration,
  crossingOffset,
}) {
  INTERLEAVE_ORDER.forEach((cardIndex, orderIndex) => {
    const card = stackCards[cardIndex];
    const cardStart = start + orderIndex * SHUFFLE_STAGGER_SECONDS;
    const fromLeft = cardIndex % 2 === 0;

    timeline.to(card, {
      duration: crossingDuration,
      x: fromLeft ? crossingOffset : -crossingOffset,
      y: STACK_TRANSFORMS[cardIndex].y,
      rotation: fromLeft ? 0.8 : -0.8,
      ease: "power2.inOut",
    }, cardStart);
    timeline.set(card, {
      zIndex: orderIndex + 1,
    }, cardStart + crossingDuration);
    timeline.to(card, {
      duration: settlingDuration,
      x: STACK_TRANSFORMS[cardIndex].x,
      y: STACK_TRANSFORMS[cardIndex].y,
      rotation: 0,
      ease: "power3.out",
    }, cardStart + crossingDuration);
  });
}

/**
 * Animate the eight visual deck proxies into their stable tabletop stack.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   stackCards: Iterable<HTMLElement>
 * }} options
 * @returns {Promise<void>}
 */
export function enterDeck({ gsap, stackCards } = {}) {
  const cards = Array.from(stackCards ?? []);

  if (cards.length !== STACK_TRANSFORMS.length) {
    throw new RangeError("enterDeck requires 8 stack cards");
  }

  gsap.set(cards, {
    x: 0,
    y: 48,
    rotation: 0,
    opacity: 0,
    willChange: "transform, opacity",
  });

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      applyStableStack({ gsap, stackCards: cards });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    cards.forEach((card, index) => {
      timeline.to(card, {
        duration: CARD_TWEEN_SECONDS,
        opacity: 1,
        ...STACK_TRANSFORMS[index],
        ease: index === cards.length - 1
          ? "back.out(1.15)"
          : "power3.out",
      }, index * CARD_STAGGER_SECONDS);
    });
  });
}

/**
 * Animate the eight visual deck proxies through a deterministic two-pass
 * physical shuffle. The proxies remain presentation-only and return to the
 * stable CSS-defined stack on completion or interruption.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   stackCards: Iterable<HTMLElement>,
 *   quick?: boolean
 * }} options
 * @returns {Promise<void>}
 */
export function shuffleDeck({ gsap, stackCards, quick = false } = {}) {
  const cards = Array.from(stackCards ?? []);

  if (cards.length !== STACK_TRANSFORMS.length) {
    throw new RangeError("shuffleDeck requires 8 stack cards");
  }

  gsap.set(cards, {
    willChange: "transform, opacity",
  });

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      applyStableShuffleStack({ gsap, stackCards: cards });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    if (quick) {
      timeline.timeScale(QUICK_SHUFFLE_RATE);
    }

    addTimelineLabels(timeline);

    cards.forEach((card, index) => {
      timeline.to(card, {
        duration: 0.35,
        ...FAN_TRANSFORMS[index],
        ease: "power2.inOut",
      }, SHUFFLE_TIMING.fan);
    });

    cards.forEach((card, index) => {
      const movesLeft = index % 2 === 0;

      timeline.to(card, {
        duration: 0.4,
        x: movesLeft ? -52 : 52,
        rotation: movesLeft ? -4 : 4,
        ease: "power2.inOut",
      }, SHUFFLE_TIMING.firstSplit);
    });

    addInterleavePass({
      timeline,
      stackCards: cards,
      start: SHUFFLE_TIMING.firstInterleave,
      crossingDuration: 0.18,
      settlingDuration: 0.085,
      crossingOffset: 8,
    });

    cards.forEach((card, index) => {
      timeline.to(card, {
        duration: 0.3,
        x: STACK_TRANSFORMS[index].x,
        y: STACK_TRANSFORMS[index].y,
        rotation: 0,
        ease: "power2.inOut",
      }, SHUFFLE_TIMING.collect);
    });

    cards.forEach((card, index) => {
      const movesRight = index % 2 === 0;

      timeline.to(card, {
        duration: 0.4,
        x: movesRight ? 44 : -44,
        rotation: movesRight ? 4 : -4,
        ease: "power2.inOut",
      }, SHUFFLE_TIMING.secondSplit);
    });

    addInterleavePass({
      timeline,
      stackCards: cards,
      start: SHUFFLE_TIMING.secondInterleave,
      crossingDuration: 0.2,
      settlingDuration: 0.115,
      crossingOffset: -7,
    });

    cards.slice(0, -1).forEach((card, index) => {
      timeline.to(card, {
        duration: 0.4,
        ...STACK_TRANSFORMS[index],
        ease: "power3.out",
      }, SHUFFLE_TIMING.center);
    });

    const topCard = cards.at(-1);
    timeline.to(topCard, {
      duration: 0.28,
      x: 0,
      y: 2,
      rotation: 0,
      ease: "power3.out",
    }, SHUFFLE_TIMING.center);
    timeline.to(topCard, {
      duration: 0.12,
      ...STACK_TRANSFORMS.at(-1),
      ease: "power3.out",
    }, SHUFFLE_TIMING.center + 0.28);
  });
}

/**
 * Move the already-mounted shared Premium Card from the visual deck origin to
 * its renderer-owned reading position. The visual proxies never carry card
 * data, and the Card Inner orientation is intentionally left untouched.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   stackCards: Iterable<HTMLElement>,
 *   activeCardRoot: HTMLElement,
 *   replacement?: boolean
 * }} options
 * @returns {Promise<void>}
 */
export function drawCard({
  gsap,
  stackCards,
  activeCardRoot,
  replacement = false,
} = {}) {
  const cards = getStackCards(stackCards, "drawCard");
  const liftLayer = getActiveCardLift(activeCardRoot, "drawCard");
  const timing = replacement
    ? DRAW_TIMING.replacement
    : DRAW_TIMING.first;

  gsap.set(activeCardRoot, {
    x: 0,
    y: replacement ? DRAW_REPLACEMENT_START_Y : DRAW_START_Y,
    rotation: DRAW_START_TURN,
    scaleX: 1,
    scaleY: DRAW_START_FORESHORTENING,
    opacity: 1,
    willChange: "transform, opacity",
  });
  gsap.set(liftLayer, {
    y: 0,
    willChange: "transform",
  });
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      applyStableActiveCard({
        gsap,
        stackCards: cards,
        activeCardRoot,
        liftLayer,
      });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    timeline.to(liftLayer, {
      duration: timing.lift,
      y: DRAW_LIFT_Y,
      ease: "power3.out",
    }, 0);
    timeline.to(activeCardRoot, {
      duration: timing.travel,
      x: 0,
      y: DRAW_END_Y,
      rotation: 0,
      scaleY: 1,
      ease: "power3.out",
    }, timing.lift);
    timeline.to(liftLayer, {
      duration: timing.travel,
      y: 0,
      ease: "power3.out",
    }, timing.lift);
  });
}

/**
 * Return the shared active card to the visual deck before a restart shuffle.
 * Completion and interruption both release transient presentation so the next
 * shuffle starts from the CSS-defined stable stack.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   stackCards: Iterable<HTMLElement>,
 *   activeCardRoot: HTMLElement
 * }} options
 * @returns {Promise<void>}
 */
export function resetDeck({ gsap, stackCards, activeCardRoot } = {}) {
  const cards = getStackCards(stackCards, "resetDeck");
  const liftLayer = getActiveCardLift(activeCardRoot, "resetDeck");

  gsap.set(activeCardRoot, {
    willChange: "transform, opacity",
  });
  gsap.set(liftLayer, {
    willChange: "transform",
  });

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      applyStableActiveCard({
        gsap,
        stackCards: cards,
        activeCardRoot,
        liftLayer,
      });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    timeline.to(liftLayer, {
      duration: 0.3,
      y: DECK_RETREAT_Y,
      ease: "power3.inOut",
    }, 0);
    timeline.to(activeCardRoot, {
      duration: 0.3,
      x: 0,
      y: 0,
      scale: 0.72,
      opacity: 0,
      ease: "power3.inOut",
    }, 0);
  });
}
