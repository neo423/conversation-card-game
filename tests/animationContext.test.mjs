import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  createAnimationContext,
  createReducedMotionAnimations,
} from "../src/animations/animationContext.js";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";

const CONTEXT_METHODS = Object.freeze([
  "discardCard",
  "drawCard",
  "enterDeck",
  "finishImmediately",
  "flipCard",
  "resetDeck",
  "setDragTransform",
  "shuffleDeck",
  "springBack",
]);

function createHarness({
  reduced = false,
  motion = null,
  withScreens = false,
} = {}) {
  const fake = createFakeGsap();
  const stackCards = Array.from({ length: 8 }, (_, index) => ({
    name: `proxy-${index}`,
  }));
  const card = {
    root: {
      name: "active-card",
      ownerDocument: {
        defaultView: { innerWidth: 390 },
      },
      querySelector(selector) {
        return selector === ".card-lift" ? card.liftLayer : null;
      },
    },
    contactShadow: { name: "contact-shadow" },
    liftLayer: { name: "lift" },
    floatLayer: { name: "float" },
    tiltLayer: { name: "tilt" },
    inner: { name: "inner" },
    back: { name: "back" },
    questionFace: { name: "question-face" },
  };
  const dom = {
    deckMount: { name: "deck-mount" },
    stackCards,
  };

  if (withScreens) {
    Object.assign(dom, {
      homeScreen: { name: "home-screen" },
      homeBrand: { name: "home-brand" },
      homeCopy: { name: "home-copy" },
      homeHero: { name: "home-hero" },
      startButton: { name: "start-button" },
      homeValues: { name: "home-values" },
      tableScreen: { name: "table-screen" },
      tableHeader: { name: "table-header" },
      hintRegion: { name: "hint-region" },
    });
  }

  const motionQuery = { matches: reduced };
  const elements = { dom, card, motion };

  return {
    fake,
    card,
    dom,
    elements,
    motionQuery,
  };
}

async function completeTimeline(fake, promise, index = -1) {
  const timeline = index < 0
    ? fake.timelines.at(index)
    : fake.timelines[index];

  assert.ok(timeline, "expected an animation timeline");
  timeline.complete();
  await promise;
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("creates the exact frozen Controller AnimationContext", () => {
  const harness = createHarness();
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  assert.deepEqual(Object.keys(animations).sort(), CONTEXT_METHODS);
  assert.equal(Object.isFrozen(animations), true);
  for (const name of CONTEXT_METHODS) {
    assert.equal(typeof animations[name], "function");
  }
});

test("standard mode binds every raw deck, draw, discard, drag, and reset ref", async () => {
  const harness = createHarness();
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  let pending = animations.enterDeck();
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.9);
  await completeTimeline(harness.fake, pending);

  pending = animations.shuffleDeck();
  assert.equal(harness.fake.timelines.at(-1).duration(), 3.2);
  await completeTimeline(harness.fake, pending);

  pending = animations.drawCard({ replacement: true });
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.62);
  assert.equal(harness.fake.read(harness.card.inner).rotationY, 0);
  await completeTimeline(harness.fake, pending);

  animations.setDragTransform({ x: 51, rotation: 6 });
  assert.equal(harness.fake.read(harness.card.root).x, 51);
  assert.equal(harness.fake.read(harness.card.root).rotation, 6);

  pending = animations.springBack();
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.32);
  await completeTimeline(harness.fake, pending);

  pending = animations.discardCard("left");
  const standardDiscard = harness.fake.timelines.at(-1);
  assert.equal(standardDiscard.duration(), 0.45);
  assert.equal(
    standardDiscard.entries.some((entry) =>
      entry.type === "to"
      && entry.targets.includes(harness.card.root)
      && entry.vars.x === -468
      && entry.vars.rotation === -10
    ),
    true,
  );
  await completeTimeline(harness.fake, pending);

  pending = animations.resetDeck();
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.3);
  await completeTimeline(harness.fake, pending);
});

test("standard Flip uses one Task 16 binding with one motion suspension owner", async () => {
  const trace = [];
  const motion = {
    suspend(reason) {
      trace.push(`suspend:${reason}`);
      return Promise.resolve();
    },
    resume(reason) {
      trace.push(`resume:${reason}`);
      return Promise.resolve();
    },
  };
  const harness = createHarness({ motion });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const first = animations.flipCard();
  const second = animations.flipCard();
  await flushMicrotasks();

  assert.equal(first, second);
  assert.deepEqual(trace, ["suspend:flip"]);
  assert.equal(harness.fake.timelines.length, 1);
  assert.equal(harness.fake.timelines[0].duration(), 0.7);

  harness.fake.timelines[0].complete();
  await first;
  assert.deepEqual(trace, ["suspend:flip", "resume:flip"]);
});

test("runtime preference changes select reduced and standard strategies per invocation", async () => {
  const harness = createHarness();
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  harness.motionQuery.matches = true;
  let pending = animations.enterDeck();
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.12);
  await completeTimeline(harness.fake, pending);

  pending = animations.shuffleDeck();
  assert.ok(harness.fake.timelines.at(-1).duration() <= 0.45);
  await completeTimeline(harness.fake, pending);

  pending = animations.flipCard();
  assert.equal(harness.fake.timelines.at(-1).duration(), 0.14);
  await completeTimeline(harness.fake, pending);

  pending = animations.discardCard("right");
  const reducedDiscard = harness.fake.timelines.at(-1);
  assert.ok(reducedDiscard.duration() <= 0.15);
  assert.equal(
    reducedDiscard.entries.some((entry) =>
      entry.type === "to"
      && entry.targets.includes(harness.card.root)
      && Math.abs(entry.vars.x) <= 8
      && entry.vars.rotation === 0
    ),
    true,
  );
  await completeTimeline(harness.fake, pending);

  harness.motionQuery.matches = false;
  pending = animations.shuffleDeck();
  assert.equal(harness.fake.timelines.at(-1).duration(), 3.2);
  await completeTimeline(harness.fake, pending);
});

test("an in-flight operation keeps its chosen mode and repeated calls share one timeline", async () => {
  const harness = createHarness({ reduced: true });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const first = animations.shuffleDeck();
  const repeated = animations.shuffleDeck();
  harness.motionQuery.matches = false;

  assert.equal(first, repeated);
  assert.equal(harness.fake.timelines.length, 1);
  assert.ok(harness.fake.timelines[0].duration() <= 0.45);
  await completeTimeline(harness.fake, first);

  const next = animations.shuffleDeck();
  assert.equal(harness.fake.timelines.length, 2);
  assert.equal(harness.fake.timelines[1].duration(), 3.2);
  await completeTimeline(harness.fake, next);
});

test("reduced factory exposes the same contract and clamps drag displacement to 24px", async () => {
  const harness = createHarness({ reduced: true });
  const animations = createReducedMotionAnimations({
    gsap: harness.fake.gsap,
    elements: harness.elements,
  });

  assert.deepEqual(Object.keys(animations).sort(), CONTEXT_METHODS);
  animations.setDragTransform({ x: 90, rotation: 7 });
  assert.equal(harness.fake.read(harness.card.root).x, 24);
  animations.setDragTransform({ x: -90, rotation: -7 });
  assert.equal(harness.fake.read(harness.card.root).x, -24);

  const pending = animations.springBack();
  assert.ok(harness.fake.timelines.at(-1).duration() <= 0.15);
  await completeTimeline(harness.fake, pending);
});

test("enterDeck composes the standard screen transition around the raw entrance", async () => {
  const harness = createHarness({ withScreens: true });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const first = animations.enterDeck();
  const second = animations.enterDeck();
  const third = animations.enterDeck();
  const fourth = animations.enterDeck();

  assert.equal(first, second);
  assert.equal(first, third);
  assert.equal(first, fourth);
  assert.equal(harness.fake.timelines.length, 1);

  const screen = harness.fake.timelines[0];
  assert.equal(screen.duration(), 0.52);

  screen.advanceTo(0.23);
  assert.equal(
    harness.fake.timelines.length,
    1,
    "raw entrance must not start before 240ms",
  );

  screen.advanceTo(0.24);
  assert.equal(harness.fake.timelines.length, 2);
  const raw = harness.fake.timelines[1];
  assert.equal(raw.duration(), 0.9);

  screen.complete();
  let settled = false;
  first.then(() => {
    settled = true;
  });
  await flushMicrotasks();
  assert.equal(settled, false, "entry must wait for the raw entrance");

  raw.complete();
  await first;

  assert.equal(
    harness.fake.read(harness.dom.homeBrand).clearProps,
    "opacity,transform,willChange",
  );
  assert.equal(
    harness.fake.read(harness.dom.tableHeader).clearProps,
    "opacity,transform,willChange",
  );
  for (const proxy of harness.dom.stackCards) {
    assert.equal(
      harness.fake.read(proxy).clearProps,
      "transform,opacity,willChange,zIndex,xPercent",
    );
  }
});

test("an in-flight entry keeps its captured motion mode until the next operation", async () => {
  const harness = createHarness({ withScreens: true });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const pending = animations.enterDeck();
  harness.motionQuery.matches = true;

  const screen = harness.fake.timelines[0];
  assert.equal(screen.duration(), 0.52, "captured standard mode must hold");

  screen.advanceTo(0.24);
  const raw = harness.fake.timelines[1];
  assert.equal(raw.duration(), 0.9, "raw path must use the captured mode");

  screen.complete();
  raw.complete();
  await pending;

  const reducedEntry = animations.enterDeck();
  const reducedScreen = harness.fake.timelines[2];
  assert.equal(reducedScreen.duration(), 0.14);

  reducedScreen.advanceTo(0.06);
  const reducedRaw = harness.fake.timelines[3];
  assert.equal(reducedRaw.duration(), 0.12);

  reducedScreen.complete();
  reducedRaw.complete();
  await reducedEntry;
});

test("reduced entry composes the 180ms opacity sequence with the reduced raw path", async () => {
  const harness = createHarness({ withScreens: true, reduced: true });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const pending = animations.enterDeck();
  const screen = harness.fake.timelines[0];

  assert.equal(screen.duration(), 0.14);
  screen.advanceTo(0.05);
  assert.equal(harness.fake.timelines.length, 1);
  screen.advanceTo(0.06);
  assert.equal(harness.fake.timelines.length, 2);
  assert.equal(harness.fake.timelines[1].duration(), 0.12);

  screen.complete();
  harness.fake.timelines[1].complete();
  await pending;

  assert.equal(
    harness.fake.read(harness.dom.homeScreen).clearProps,
    "opacity,transform,willChange",
  );
  assert.equal(
    harness.fake.read(harness.dom.tableScreen).clearProps,
    "opacity,transform,willChange",
  );
});

test("finishImmediately('enter') settles the composed screen and raw layers once", async () => {
  const harness = createHarness({ withScreens: true });
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const pending = animations.enterDeck();
  assert.equal(harness.fake.timelines.length, 1);

  animations.finishImmediately("enter");
  await pending;

  assert.equal(
    harness.fake.timelines.length,
    2,
    "finish must start the raw entrance exactly once",
  );
  assert.equal(
    harness.fake.read(harness.dom.homeHero).clearProps,
    "opacity,transform,willChange",
  );
  for (const proxy of harness.dom.stackCards) {
    assert.equal(
      harness.fake.read(proxy).clearProps,
      "transform,opacity,willChange,zIndex,xPercent",
    );
  }

  const retry = animations.enterDeck();
  assert.equal(harness.fake.timelines.length, 3);
  const retryScreen = harness.fake.timelines[2];

  retryScreen.advanceTo(0.24);
  assert.equal(harness.fake.timelines.length, 4);
  retryScreen.complete();
  harness.fake.timelines[3].complete();
  await retry;
});

test("finishImmediately routes each Controller stage to its deterministic end state", async () => {
  const harness = createHarness();
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  const enter = animations.enterDeck();
  animations.finishImmediately("enter");
  await enter;
  for (const proxy of harness.dom.stackCards) {
    assert.equal(harness.fake.read(proxy).clearProps, "transform,opacity,willChange,zIndex,xPercent");
  }

  const shuffle = animations.shuffleDeck();
  animations.finishImmediately("shuffle");
  await shuffle;

  const draw = animations.drawCard();
  animations.finishImmediately("draw");
  await draw;
  assert.equal(harness.fake.read(harness.card.root).clearProps, "transform,opacity,willChange");
  assert.equal(harness.fake.read(harness.card.inner).rotationY, 0);

  const flip = animations.flipCard();
  await flushMicrotasks();
  animations.finishImmediately("flip");
  await flip;
  assert.equal(harness.fake.read(harness.card.inner).rotationY, 180);

  const discard = animations.discardCard("right");
  animations.finishImmediately("discard");
  await discard;
  assert.equal(harness.fake.read(harness.card.root).opacity, 0);
  assert.equal(harness.fake.read(harness.card.inner).rotationY, 180);

  const reset = animations.resetDeck();
  animations.finishImmediately("reset");
  await reset;
  assert.equal(harness.fake.read(harness.card.root).clearProps, "transform,opacity,willChange");
});

test("adapter failures preserve the original error, clean presentation, and permit retry", async () => {
  const harness = createHarness();
  const expectedError = new Error("timeline unavailable");
  const originalTimeline = harness.fake.gsap.timeline;
  let shouldFail = true;

  harness.fake.gsap.timeline = (...args) => {
    if (shouldFail) {
      throw expectedError;
    }

    return originalTimeline(...args);
  };

  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  await assert.rejects(animations.enterDeck(), (error) => {
    assert.equal(
      error === expectedError || error.cause === expectedError,
      true,
      "the original raw failure must stay observable",
    );
    return true;
  });
  for (const proxy of harness.dom.stackCards) {
    assert.equal(harness.fake.read(proxy).clearProps, "transform,opacity,willChange,zIndex,xPercent");
  }

  shouldFail = false;
  const retry = animations.enterDeck();
  assert.equal(harness.fake.timelines.length, 1);
  await completeTimeline(harness.fake, retry);
});

test("a full integration chain keeps one shared Card and eight deck proxies reusable", async () => {
  const harness = createHarness();
  const originalRoot = harness.card.root;
  const originalCards = [...harness.dom.stackCards];
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  for (const operation of [
    () => animations.enterDeck(),
    () => animations.shuffleDeck(),
    () => animations.drawCard(),
    () => animations.flipCard(),
    () => animations.springBack(),
    () => animations.discardCard("left"),
    () => animations.drawCard({ replacement: true }),
    () => animations.resetDeck(),
  ]) {
    const pending = operation();
    await flushMicrotasks();
    await completeTimeline(harness.fake, pending);
  }

  assert.equal(harness.card.root, originalRoot);
  assert.deepEqual(harness.dom.stackCards, originalCards);
  assert.equal(harness.fake.read(harness.card.inner).rotationY, 0);
  assert.equal(harness.fake.read(harness.card.root).clearProps, "transform,opacity,willChange");
});

test("context validates stages and stays outside DOM, Controller, State, and fixture ownership", async () => {
  const harness = createHarness();
  const animations = createAnimationContext({
    gsap: harness.fake.gsap,
    elements: harness.elements,
    motionQuery: harness.motionQuery,
  });

  assert.throws(
    () => animations.finishImmediately("springBack"),
    /Unsupported animation stage/,
  );

  const source = await readFile(
    new URL("../src/animations/animationContext.js", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    source,
    /querySelector|addEventListener|GameState|gameReducer|localGameSession|gameController|questionRepository|tests\/manual|tests\//i,
  );
  assert.doesNotMatch(source, /createElement|appendChild|append\(/);
});

test("motion CSS keeps reduced Float and Tilt stable without overriding Flip orientation", async () => {
  const source = await readFile(
    new URL("../styles/motion.css", import.meta.url),
    "utf8",
  );

  assert.match(source, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(source, /\.card-float[\s\S]*\.card-tilt[\s\S]*transform:\s*none\s*!important/);
  assert.doesNotMatch(
    source.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*$/)?.[0] ?? "",
    /\.card-inner\s*\{[\s\S]*transform:\s*none/,
  );
  assert.doesNotMatch(source, /@keyframes|Canvas|WebGL/i);

  // motion.css may only cancel motion under Reduce; it never declares
  // choreography. Task 9 amplitude ceilings live in editorialMotion tests.
  const animationValues = [
    ...source.matchAll(/animation(?:-name)?:\s*([^;]+);/g),
  ].map((match) => match[1].trim());

  assert.deepEqual(
    [...new Set(animationValues)],
    ["none !important"],
  );
});
