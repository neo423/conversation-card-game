import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  drawCard,
  enterDeck,
  resetDeck,
  shuffleDeck,
} from "../src/animations/deckAnimations.js";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";

const EXPECTED_STACK = Object.freeze([
  Object.freeze({ x: 0.8, y: 30.1, rotation: -0.25 }),
  Object.freeze({ x: -0.6, y: 25.8, rotation: 0.2 }),
  Object.freeze({ x: 0.5, y: 21.5, rotation: -0.15 }),
  Object.freeze({ x: -0.9, y: 17.2, rotation: 0.25 }),
  Object.freeze({ x: 0.6, y: 12.9, rotation: -0.2 }),
  Object.freeze({ x: -0.4, y: 8.6, rotation: 0.15 }),
  Object.freeze({ x: 0.3, y: 4.3, rotation: -0.1 }),
  Object.freeze({ x: 0, y: 0, rotation: 0 }),
]);

const EXPECTED_FAN = Object.freeze([
  Object.freeze({ x: -24, y: -2, rotation: -3 }),
  Object.freeze({ x: -18, y: -8, rotation: -2.25 }),
  Object.freeze({ x: -12, y: -13, rotation: -1.5 }),
  Object.freeze({ x: -6, y: -17, rotation: -0.75 }),
  Object.freeze({ x: 6, y: -17, rotation: 0.75 }),
  Object.freeze({ x: 12, y: -13, rotation: 1.5 }),
  Object.freeze({ x: 18, y: -8, rotation: 2.25 }),
  Object.freeze({ x: 24, y: -2, rotation: 3 }),
]);

function createStackCards() {
  return Object.freeze(
    Array.from({ length: 8 }, (_, index) =>
      Object.freeze({ name: `proxy-${index + 1}` })
    ),
  );
}

function createActiveCard() {
  const liftLayer = Object.freeze({ name: "active-card-lift" });
  const innerLayer = Object.freeze({ name: "active-card-inner" });
  const root = Object.freeze({
    name: "active-card-root",
    querySelector(selector) {
      if (selector === ".card-lift") {
        return liftLayer;
      }

      if (selector === ".card-inner") {
        return innerLayer;
      }

      return null;
    },
  });

  return Object.freeze({ root, liftLayer, innerLayer });
}

test("rejects every deck entrance input that is not exactly eight cards", () => {
  const { gsap } = createFakeGsap();

  for (const stackCards of [undefined, [], Array(7).fill({}), Array(9).fill({})]) {
    assert.throws(
      () => enterDeck({ gsap, stackCards }),
      new RangeError("enterDeck requires 8 stack cards"),
    );
  }
});

test("schedules the fixed 900ms weighted entrance for all eight proxies", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();

  enterDeck({ gsap: fake.gsap, stackCards });

  assert.equal(fake.timelines.length, 1);
  assert.equal(fake.timelines[0].duration(), 0.9);
  assert.deepEqual(fake.setCalls[0], {
    targets: [...stackCards],
    vars: {
      x: 0,
      y: 48,
      rotation: 0,
      opacity: 0,
      willChange: "transform, opacity",
    },
  });

  const tweens = fake.timelines[0].entries.filter(
    (entry) => entry.type === "to",
  );

  assert.equal(tweens.length, 8);
  assert.deepEqual(
    tweens.map(({ position }) => Number(position.toFixed(3))),
    [0, 0.045, 0.09, 0.135, 0.18, 0.225, 0.27, 0.315],
  );
  assert.deepEqual(
    tweens.map(({ vars }) => ({
      duration: vars.duration,
      ease: vars.ease,
      opacity: vars.opacity,
      x: vars.x,
      y: vars.y,
      rotation: vars.rotation,
    })),
    EXPECTED_STACK.map((transform, index) => ({
      duration: 0.585,
      ease: index === 7 ? "back.out(1.15)" : "power3.out",
      opacity: 1,
      ...transform,
    })),
  );
});

test("completion resolves once and releases temporary compositor styles", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  let resolutionCount = 0;

  const entrance = enterDeck({
    gsap: fake.gsap,
    stackCards,
  }).then(() => {
    resolutionCount += 1;
  });

  await Promise.resolve();
  assert.equal(resolutionCount, 0);

  fake.timelines[0].complete();
  fake.timelines[0].complete();
  await entrance;

  assert.equal(resolutionCount, 1);
  assert.deepEqual(fake.setCalls.at(-1), {
    targets: [...stackCards],
    vars: {
      clearProps: "transform,opacity,willChange",
    },
  });
});

test("interrupt settles through the same cleanup and resolves the Promise", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  let resolved = false;

  const entrance = enterDeck({
    gsap: fake.gsap,
    stackCards,
  }).then(() => {
    resolved = true;
  });

  fake.timelines[0].advanceTo(0.3);
  fake.timelines[0].interrupt();
  await entrance;

  assert.equal(resolved, true);
  assert.deepEqual(fake.setCalls.at(-1), {
    targets: [...stackCards],
    vars: {
      clearProps: "transform,opacity,willChange",
    },
  });
});

test("rejects every shuffle input that is not exactly eight proxies", () => {
  const { gsap } = createFakeGsap();

  for (const stackCards of [undefined, [], Array(7).fill({}), Array(9).fill({})]) {
    assert.throws(
      () => shuffleDeck({ gsap, stackCards }),
      new RangeError("shuffleDeck requires 8 stack cards"),
    );
  }
});

test("schedules the fixed 3.2s six-stage two-pass shuffle", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();

  shuffleDeck({ gsap: fake.gsap, stackCards });

  assert.equal(fake.timelines.length, 1);
  const timeline = fake.timelines[0];
  assert.equal(timeline.duration(), 3.2);
  assert.deepEqual(Object.fromEntries(timeline.labels), {
    fan: 0,
    firstSplit: 0.35,
    firstInterleave: 0.75,
    collect: 1.4,
    secondSplit: 1.7,
    secondInterleave: 2.1,
    center: 2.8,
  });
  assert.deepEqual(fake.setCalls[0], {
    targets: [...stackCards],
    vars: { willChange: "transform, opacity" },
  });

  const tweens = timeline.entries.filter(({ type }) => type === "to");
  const fanTweens = tweens.filter(({ position }) => position === 0);
  assert.deepEqual(
    fanTweens.map(({ targets, vars }) => ({
      target: targets[0],
      duration: vars.duration,
      ease: vars.ease,
      x: vars.x,
      y: vars.y,
      rotation: vars.rotation,
    })),
    EXPECTED_FAN.map((transform, index) => ({
      target: stackCards[index],
      duration: 0.35,
      ease: "power2.inOut",
      ...transform,
    })),
  );

  const firstSplitTweens = tweens.filter(
    ({ position }) => position === 0.35,
  );
  assert.deepEqual(
    firstSplitTweens.map(({ vars }) => ({
      duration: vars.duration,
      ease: vars.ease,
      x: vars.x,
      rotation: vars.rotation,
    })),
    stackCards.map((_, index) => ({
      duration: 0.4,
      ease: "power2.inOut",
      x: index % 2 === 0 ? -52 : 52,
      rotation: index % 2 === 0 ? -4 : 4,
    })),
  );

  const collectTweens = tweens.filter(
    ({ position }) => position === 1.4,
  );
  assert.deepEqual(
    collectTweens.map(({ vars }) => ({
      duration: vars.duration,
      ease: vars.ease,
      x: vars.x,
      y: vars.y,
      rotation: vars.rotation,
    })),
    EXPECTED_STACK.map(({ x, y }) => ({
      duration: 0.3,
      ease: "power2.inOut",
      x,
      y,
      rotation: 0,
    })),
  );

  const secondSplitTweens = tweens.filter(
    ({ position }) => position === 1.7,
  );
  assert.deepEqual(
    secondSplitTweens.map(({ vars }) => ({
      duration: vars.duration,
      ease: vars.ease,
      x: vars.x,
      rotation: vars.rotation,
    })),
    stackCards.map((_, index) => ({
      duration: 0.4,
      ease: "power2.inOut",
      x: index % 2 === 0 ? 44 : -44,
      rotation: index % 2 === 0 ? 4 : -4,
    })),
  );
});

test("interleaves in fixed order with one z-order update per proxy and pass", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();

  shuffleDeck({ gsap: fake.gsap, stackCards });

  const { entries } = fake.timelines[0];
  const zOrderSets = entries.filter(
    ({ type, vars }) => type === "set" && "zIndex" in vars,
  );

  assert.equal(zOrderSets.length, 16);
  assert.deepEqual(
    zOrderSets.map(({ targets, vars }) => ({
      target: targets[0],
      zIndex: vars.zIndex,
    })),
    [...stackCards, ...stackCards].map((target, index) => ({
      target,
      zIndex: (index % 8) + 1,
    })),
  );
  assert.deepEqual(
    zOrderSets.map(({ position }) => Number(position.toFixed(3))),
    [
      0.93, 0.985, 1.04, 1.095, 1.15, 1.205, 1.26, 1.315,
      2.3, 2.355, 2.41, 2.465, 2.52, 2.575, 2.63, 2.685,
    ],
  );
});

test("finishes with a two-pixel top-card settle and deterministic cleanup", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  let resolutionCount = 0;

  const shuffle = shuffleDeck({
    gsap: fake.gsap,
    stackCards,
  }).then(() => {
    resolutionCount += 1;
  });

  const centerTweens = fake.timelines[0].entries.filter(
    ({ type, position }) => type === "to" && position >= 2.8,
  );
  assert.equal(centerTweens.length, 9);
  assert.deepEqual(
    centerTweens.slice(-2).map(({ targets, position, vars }) => ({
      target: targets[0],
      position,
      duration: vars.duration,
      ease: vars.ease,
      x: vars.x,
      y: vars.y,
      rotation: vars.rotation,
    })),
    [
      {
        target: stackCards[7],
        position: 2.8,
        duration: 0.28,
        ease: "power3.out",
        x: 0,
        y: 2,
        rotation: 0,
      },
      {
        target: stackCards[7],
        position: 3.08,
        duration: 0.12,
        ease: "power3.out",
        x: 0,
        y: 0,
        rotation: 0,
      },
    ],
  );

  fake.timelines[0].complete();
  fake.timelines[0].complete();
  await shuffle;

  assert.equal(resolutionCount, 1);
  assert.deepEqual(fake.setCalls.at(-1), {
    targets: [...stackCards],
    vars: {
      clearProps: "transform,opacity,willChange,zIndex,xPercent",
    },
  });
});

test("interrupt restores the CSS stack and a later invocation starts fresh", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  const firstShuffle = shuffleDeck({ gsap: fake.gsap, stackCards });

  fake.timelines[0].advanceTo(1.7);
  fake.timelines[0].interrupt();
  await firstShuffle;

  assert.deepEqual(fake.setCalls.at(-1), {
    targets: [...stackCards],
    vars: {
      clearProps: "transform,opacity,willChange,zIndex,xPercent",
    },
  });

  const secondShuffle = shuffleDeck({ gsap: fake.gsap, stackCards });
  assert.equal(fake.timelines.length, 2);
  assert.equal(fake.timelines[1].duration(), 3.2);
  fake.timelines[1].complete();
  await secondShuffle;
});

test("draw rejects invalid proxy counts and active-card roots", () => {
  const { gsap } = createFakeGsap();
  const stackCards = createStackCards();

  for (const invalidCards of [undefined, [], stackCards.slice(0, 7)]) {
    assert.throws(
      () => drawCard({
        gsap,
        stackCards: invalidCards,
        activeCardRoot: createActiveCard().root,
      }),
      new RangeError("drawCard requires 8 stack cards"),
    );
  }

  for (const activeCardRoot of [undefined, {}, { querySelector: () => null }]) {
    assert.throws(
      () => drawCard({ gsap, stackCards, activeCardRoot }),
      new TypeError("drawCard requires a shared active card root"),
    );
  }
});

test("first draw schedules the fixed 750ms lift and travel over a resting deck", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  const activeCard = createActiveCard();

  drawCard({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
  });

  const timeline = fake.timelines[0];
  assert.equal(timeline.duration(), 0.75);
  assert.deepEqual(fake.setCalls, [
    {
      targets: [activeCard.root],
      vars: {
        x: 0,
        y: 0,
        rotation: 5,
        scaleX: 1,
        scaleY: 0.72,
        opacity: 1,
        willChange: "transform, opacity",
      },
    },
    {
      targets: [activeCard.liftLayer],
      vars: { y: 0, willChange: "transform" },
    },
  ]);

  const tweens = timeline.entries.filter(({ type }) => type === "to");
  assert.deepEqual(tweens.slice(0, 3).map(({ targets, position, vars }) => ({
    targets,
    position,
    vars,
  })), [
    {
      targets: [activeCard.liftLayer],
      position: 0,
      vars: {
        duration: 0.16,
        y: -12,
        ease: "power3.out",
      },
    },
    {
      targets: [activeCard.root],
      position: 0.16,
      vars: {
        duration: 0.59,
        x: 0,
        y: 26,
        rotation: 0,
        scaleY: 1,
        ease: "power3.out",
      },
    },
    {
      targets: [activeCard.liftLayer],
      position: 0.16,
      vars: {
        duration: 0.59,
        y: 0,
        ease: "power3.out",
      },
    },
  ]);

  // The deck keeps still. It used to shrink and rise here, then snap back to
  // its CSS position when the animation released it.
  assert.equal(tweens.length, 3);
  assert.equal(
    tweens.some(({ targets }) => targets.includes(activeCard.innerLayer)),
    false,
  );
});

test("replacement draw uses the same path with a fixed 620ms duration", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  const activeCard = createActiveCard();

  drawCard({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
    replacement: true,
  });

  const timeline = fake.timelines[0];
  assert.equal(timeline.duration(), 0.62);
  // The pile sits lower while a Card is in play, so the Card starts lower too.
  assert.equal(fake.setCalls[0].vars.y, 56);
  const activeTweens = timeline.entries.filter(
    ({ type, targets }) =>
      type === "to"
      && (targets.includes(activeCard.root)
        || targets.includes(activeCard.liftLayer)),
  );
  assert.deepEqual(
    activeTweens.map(({ targets, position, vars }) => ({
      target: targets[0],
      position,
      duration: vars.duration,
      y: vars.y,
      scale: vars.scale,
    })),
    [
      {
        target: activeCard.liftLayer,
        position: 0,
        duration: 0.14,
        y: -12,
        scale: undefined,
      },
      {
        target: activeCard.root,
        position: 0.14,
        duration: 0.48,
        y: 26,
        scale: undefined,
      },
      {
        target: activeCard.liftLayer,
        position: 0.14,
        duration: 0.48,
        y: 0,
        scale: undefined,
      },
    ],
  );
});

test("draw completion restores renderer-owned stable presentation exactly once", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  const activeCard = createActiveCard();
  let resolutionCount = 0;

  const draw = drawCard({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
  }).then(() => {
    resolutionCount += 1;
  });

  fake.timelines[0].complete();
  fake.timelines[0].complete();
  await draw;

  assert.equal(resolutionCount, 1);
  assert.deepEqual(fake.setCalls.slice(-3), [
    {
      targets: [activeCard.root],
      vars: { clearProps: "transform,opacity,willChange" },
    },
    {
      targets: [activeCard.liftLayer],
      vars: { clearProps: "transform,willChange" },
    },
    {
      targets: [...stackCards],
      vars: { clearProps: "transform,opacity,willChange,zIndex,xPercent" },
    },
  ]);
});

test("draw interrupt cleans every temporary property and permits a fresh run", async () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();
  const activeCard = createActiveCard();
  const firstDraw = drawCard({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
  });

  fake.timelines[0].advanceTo(0.4);
  fake.timelines[0].interrupt();
  await firstDraw;

  assert.deepEqual(fake.setCalls.slice(-3), [
    {
      targets: [activeCard.root],
      vars: { clearProps: "transform,opacity,willChange" },
    },
    {
      targets: [activeCard.liftLayer],
      vars: { clearProps: "transform,willChange" },
    },
    {
      targets: [...stackCards],
      vars: { clearProps: "transform,opacity,willChange,zIndex,xPercent" },
    },
  ]);

  const secondDraw = drawCard({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
    replacement: true,
  });
  assert.equal(fake.timelines.length, 2);
  assert.equal(fake.timelines[1].duration(), 0.62);
  fake.timelines[1].complete();
  await secondDraw;
});

test("reset rejects invalid inputs and schedules the fixed 300ms return", () => {
  const { gsap } = createFakeGsap();
  const stackCards = createStackCards();
  const activeCard = createActiveCard();

  assert.throws(
    () => resetDeck({
      gsap,
      stackCards: stackCards.slice(0, 7),
      activeCardRoot: activeCard.root,
    }),
    new RangeError("resetDeck requires 8 stack cards"),
  );
  assert.throws(
    () => resetDeck({ gsap, stackCards, activeCardRoot: {} }),
    new TypeError("resetDeck requires a shared active card root"),
  );

  const fake = createFakeGsap();
  resetDeck({
    gsap: fake.gsap,
    stackCards,
    activeCardRoot: activeCard.root,
  });

  assert.equal(fake.timelines[0].duration(), 0.3);
  const tweens = fake.timelines[0].entries.filter(({ type }) => type === "to");
  assert.deepEqual(tweens.map(({ targets, position, vars }) => ({
    target: targets[0],
    position,
    vars,
  })), [
    {
      target: activeCard.liftLayer,
      position: 0,
      vars: {
        duration: 0.3,
        y: -10,
        ease: "power3.inOut",
      },
    },
    {
      target: activeCard.root,
      position: 0,
      vars: {
        duration: 0.3,
        x: 0,
        y: 0,
        scale: 0.72,
        opacity: 0,
        ease: "power3.inOut",
      },
    },
  ]);
  assert.equal(
    tweens.some(({ targets }) => targets.includes(activeCard.innerLayer)),
    false,
  );
});

test("reset completion and interruption both restore a fresh deck start", async () => {
  for (const settle of ["complete", "interrupt"]) {
    const fake = createFakeGsap();
    const stackCards = createStackCards();
    const activeCard = createActiveCard();
    let resolutionCount = 0;
    const reset = resetDeck({
      gsap: fake.gsap,
      stackCards,
      activeCardRoot: activeCard.root,
    }).then(() => {
      resolutionCount += 1;
    });

    fake.timelines[0][settle]();
    fake.timelines[0][settle]();
    await reset;

    assert.equal(resolutionCount, 1);
    assert.deepEqual(fake.setCalls.slice(-3), [
      {
        targets: [activeCard.root],
        vars: { clearProps: "transform,opacity,willChange" },
      },
      {
        targets: [activeCard.liftLayer],
        vars: { clearProps: "transform,willChange" },
      },
      {
        targets: [...stackCards],
        vars: { clearProps: "transform,opacity,willChange,zIndex,xPercent" },
      },
    ]);
  }
});

test("the CSS pile and the animated pile share one geometry", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const piles = [...html.matchAll(
    /--stack-x: ([\d.-]+)px; --stack-y: ([\d.-]+)px; --stack-rotation: ([\d.-]+)deg/g,
  )].map(([, x, y, rotation]) => ({
    x: Number(x),
    y: Number(y),
    rotation: Number(rotation),
  }));

  assert.deepEqual(piles, EXPECTED_STACK.map((step) => ({ ...step })));

  // Thickness only reads as thickness when every sheet steps the same way.
  for (let index = 1; index < piles.length; index += 1) {
    const step = piles[index - 1].y - piles[index].y;

    // One step is the height of the two sheets drawn in the picture.
    assert.ok(Math.abs(step - 4.3) < 0.001);
    assert.ok(Math.abs(piles[index].x) < 1, "sheets stay squared up");
  }
});

test("a replay shuffles faster with the same choreography", () => {
  const fake = createFakeGsap();
  const stackCards = createStackCards();

  shuffleDeck({ gsap: fake.gsap, stackCards });
  shuffleDeck({ gsap: fake.gsap, stackCards, quick: true });

  assert.equal(fake.timelines[0].rate, undefined);
  assert.equal(fake.timelines[1].rate, 1.8);
  assert.equal(fake.timelines[1].entries.length, fake.timelines[0].entries.length);
});
