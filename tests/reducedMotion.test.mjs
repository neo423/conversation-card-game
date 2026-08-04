import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { flipCard } from "../src/animations/cardAnimations.js";
import {
  withSuspendedCardMotion,
} from "../src/animations/cardMotionGate.js";
import {
  createCardFlipBinding,
  flipCardReduced,
} from "../src/animations/reducedMotion.js";
import { createGameController } from "../src/controllers/gameController.js";
import { createLocalGameSession } from "../src/state/localGameSession.js";
import {
  createCardPresentation,
  renderCard,
} from "../src/ui/cardView.js";
import { createDeferred } from "./helpers/deferred.mjs";
import { createFakeDocument } from "./helpers/fakeDom.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";
import {
  createFixtureAnimations,
} from "./manual/premium-card-visual-fixture.mjs";

const LEVEL_THREE_QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "當安心和冒險只能選一個時，你通常會怎麼選？",
});
const REQUIRED_ANIMATION_METHODS = Object.freeze([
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

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

function createElements() {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  renderCard(elements, LEVEL_THREE_QUESTION);
  return elements;
}

function createMotionQuery(matches = false) {
  return { matches };
}

function createAnimationContext(binding, finishCalls = []) {
  const resolved = () => Promise.resolve();

  return Object.freeze({
    enterDeck: resolved,
    shuffleDeck: resolved,
    drawCard: resolved,
    flipCard: binding.flipCard,
    discardCard: resolved,
    resetDeck: resolved,
    springBack: resolved,
    setDragTransform() {},
    finishImmediately(stage) {
      finishCalls.push(stage);
      if (stage === "flip") {
        binding.finishImmediately();
      }
    },
  });
}

function createRecordingSession(initialState) {
  const localSession = createLocalGameSession(initialState);
  const actions = [];

  return {
    actions,
    session: Object.freeze({
      getState: localSession.getState,
      subscribe: localSession.subscribe,
      dispatch(action) {
        actions.push(action.type);
        return localSession.dispatch(action);
      },
    }),
  };
}

function createRevealController(animations) {
  const recording = createRecordingSession({
    status: "cardBack",
    remainingIds: [],
    drawnIds: [],
    currentCardId: LEVEL_THREE_QUESTION.id,
    cycle: 0,
    errorMessage: null,
  });
  const controller = createGameController({
    session: recording.session,
    repository: Object.freeze({
      questions: Object.freeze([LEVEL_THREE_QUESTION]),
    }),
    animations,
    rng: () => 0,
  });

  return {
    ...recording,
    controller,
  };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("binding selects the full strategy at invocation time", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const motionQuery = createMotionQuery(false);
  const calls = [];
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery,
    fullFlip(options) {
      calls.push({ strategy: "full", options });
      return Promise.resolve("full-complete");
    },
    reducedFlip(options) {
      calls.push({ strategy: "reduced", options });
      return Promise.resolve("reduced-complete");
    },
  });

  assert.equal(await binding.flipCard(), "full-complete");
  assert.deepEqual(calls, [{
    strategy: "full",
    options: {
      gsap: fake.gsap,
      elements,
    },
  }]);
});

test("binding reads a runtime preference change before every operation", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const motionQuery = createMotionQuery(false);
  const calls = [];
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery,
    fullFlip() {
      calls.push("full");
      return Promise.resolve();
    },
    reducedFlip() {
      calls.push("reduced");
      return Promise.resolve();
    },
  });

  await binding.flipCard();
  motionQuery.matches = true;
  await binding.flipCard();
  motionQuery.matches = false;
  await binding.flipCard();

  assert.deepEqual(calls, ["full", "reduced", "full"]);
});

test("binding exposes only the locked card-level port methods", () => {
  const fake = createFakeGsap();
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements: createElements(),
    motionQuery: createMotionQuery(),
  });

  assert.deepEqual(
    Object.keys(binding),
    ["flipCard", "finishImmediately"],
  );
  assert.equal(binding.flipCard.length, 0);
  assert.equal(binding.finishImmediately.length, 0);
  assert.ok(Object.isFrozen(binding));
});

test("production card binding composes into the locked nine-method AnimationContext", async () => {
  const fake = createFakeGsap();
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements: createElements(),
    motionQuery: createMotionQuery(false),
    fullFlip: () => Promise.resolve(),
  });
  const animations = createAnimationContext(binding);
  const fixture = createRevealController(animations);

  assert.deepEqual(
    Object.keys(animations).sort(),
    REQUIRED_ANIMATION_METHODS,
  );
  await fixture.controller.reveal();
  assert.equal(fixture.session.getState().status, "cardFront");
});

test("reduced flip schedules the locked 60ms fade and 80ms reveal", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCardReduced({ gsap: fake.gsap, elements });

  assert.equal(fake.timelines.length, 1);
  const [timeline] = fake.timelines;
  assert.equal(timeline.duration(), 0.14);

  const fadeOut = timeline.entries.find((entry) =>
    entry.type === "to"
    && entry.targets.includes(elements.back)
    && entry.position === 0
  );
  const orientationSwitch = timeline.entries.find((entry) =>
    entry.type === "call" && entry.position === 0.06
  );
  const fadeIn = timeline.entries.find((entry) =>
    entry.type === "to"
    && entry.targets.includes(elements.questionFace)
    && entry.position === 0.06
  );

  assert.deepEqual(
    {
      duration: fadeOut.vars.duration,
      opacity: fadeOut.vars.opacity,
    },
    {
      duration: 0.06,
      opacity: 0,
    },
  );
  assert.equal(typeof orientationSwitch.callback, "function");
  assert.deepEqual(
    {
      duration: fadeIn.vars.duration,
      opacity: fadeIn.vars.opacity,
    },
    {
      duration: 0.08,
      opacity: 1,
    },
  );
});

test("reduced flip changes orientation only while the Card is invisible", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCardReduced({ gsap: fake.gsap, elements });
  const [timeline] = fake.timelines;

  timeline.advanceTo(0.059);
  assert.equal(fake.read(elements.inner).rotationY, undefined);
  assert.equal(fake.read(elements.back).opacity, undefined);

  timeline.advanceTo(0.06);
  assert.equal(fake.read(elements.back).opacity, 0);
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.questionFace).opacity, 0);
});

test("reduced flip has no 3D sweep, tilt, float, or lateral shadow motion", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCardReduced({ gsap: fake.gsap, elements });

  const [timeline] = fake.timelines;
  const tweenTargets = timeline.entries
    .filter(({ type }) => type === "to")
    .flatMap(({ targets }) => targets);
  const tweenVars = timeline.entries
    .filter(({ type }) => type === "to")
    .map(({ vars }) => vars);

  assert.equal(tweenTargets.includes(elements.inner), false);
  assert.equal(tweenTargets.includes(elements.liftLayer), false);
  assert.equal(tweenTargets.includes(elements.tiltLayer), false);
  assert.equal(tweenTargets.includes(elements.floatLayer), false);
  assert.equal(tweenTargets.includes(elements.contactShadow), false);
  assert.equal(
    tweenVars.some((vars) =>
      "rotationY" in vars
      || "rotationX" in vars
      || "rotationZ" in vars
      || "z" in vars
      || "x" in vars
      || "y" in vars
    ),
    false,
  );
});

test("reduced flip completion resolves with one stable Question Face", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const promise = flipCardReduced({ gsap: fake.gsap, elements });

  fake.timelines[0].complete();
  await promise;

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.back).opacity, 1);
  assert.equal(fake.read(elements.questionFace).opacity, 1);
  assert.equal(fake.read(elements.back).willChange, "auto");
  assert.equal(fake.read(elements.questionFace).willChange, "auto");
  assert.equal(fake.read(elements.liftLayer).y, 0);
  assert.equal(fake.read(elements.liftLayer).z, 0);
  assert.equal(fake.read(elements.contactShadow).x, 0);
});

test("interrupting a reduced transition settles once and never leaves a pending promise", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  let resolutions = 0;
  const promise = flipCardReduced({
    gsap: fake.gsap,
    elements,
  }).then(() => {
    resolutions += 1;
  });

  fake.timelines[0].advanceTo(0.06);
  fake.timelines[0].interrupt();
  fake.timelines[0].interrupt();
  await promise;

  assert.equal(resolutions, 1);
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.questionFace).opacity, 1);
  assert.equal(fake.read(elements.questionFace).willChange, "auto");
});

test("binding coalesces repeated calls while one flip is active", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery: createMotionQuery(true),
  });

  const first = binding.flipCard();
  const second = binding.flipCard();
  const third = binding.flipCard();

  assert.equal(first, second);
  assert.equal(second, third);
  assert.equal(fake.timelines.length, 1);

  fake.timelines[0].complete();
  await Promise.all([first, second, third]);
});

test("finishImmediately settles an active reduced transition synchronously", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery: createMotionQuery(true),
  });
  const pending = binding.flipCard();

  assert.equal(binding.finishImmediately(), undefined);
  await pending;

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.back).opacity, 1);
  assert.equal(fake.read(elements.questionFace).opacity, 1);
  assert.equal(fake.read(elements.liftLayer).willChange, "auto");
  assert.equal(fake.read(elements.contactShadow).willChange, "auto");
});

test("finishImmediately settles an active standard wrapper without waiting for its source promise", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const fullFlip = createDeferred();
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery: createMotionQuery(false),
    fullFlip: () => fullFlip.promise,
  });
  const pending = binding.flipCard();

  binding.finishImmediately();
  await pending;

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.questionFace).opacity, 1);
  assert.ok(fake.killTweensOfCalls.includes(elements.inner));
  assert.ok(fake.killTweensOfCalls.includes(elements.liftLayer));

  fullFlip.resolve();
  await flushMicrotasks();
});

test("standard binding preserves motion suspension around the existing 700ms flip", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const trace = [];
  const motion = Object.freeze({
    suspend(reason) {
      trace.push(`suspend:${reason}`);
      return Promise.resolve();
    },
    resume(reason) {
      trace.push(`resume:${reason}`);
      return Promise.resolve();
    },
  });
  const motionAwareFullFlip = (options) =>
    withSuspendedCardMotion({
      motion,
      reason: "flip",
      operation: () => {
        trace.push("raw-flip");
        return flipCard(options);
      },
    });
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery: createMotionQuery(false),
    fullFlip: motionAwareFullFlip,
  });
  const pending = binding.flipCard();

  await flushMicrotasks();
  assert.deepEqual(trace, ["suspend:flip", "raw-flip"]);
  assert.equal(fake.timelines.length, 1);
  assert.equal(fake.timelines[0].duration(), 0.7);

  fake.timelines[0].complete();
  await pending;
  assert.deepEqual(trace, [
    "suspend:flip",
    "raw-flip",
    "resume:flip",
  ]);
});

test("full and reduced bindings preserve the same Controller reveal lifecycle", async () => {
  const traces = [];

  for (const reduced of [false, true]) {
    const fake = createFakeGsap();
    const binding = createCardFlipBinding({
      gsap: fake.gsap,
      elements: createElements(),
      motionQuery: createMotionQuery(reduced),
      fullFlip() {
        traces.push("full");
        return Promise.resolve();
      },
      reducedFlip() {
        traces.push("reduced");
        return Promise.resolve();
      },
    });
    const fixture = createRevealController(
      createAnimationContext(binding),
    );

    await fixture.controller.reveal();
    assert.deepEqual(fixture.actions, [
      "REVEAL_STARTED",
      "REVEAL_COMPLETED",
    ]);
    assert.equal(fixture.session.getState().status, "cardFront");
  }

  assert.deepEqual(traces, ["full", "reduced"]);
});

test("Controller failure recovery maps finishImmediately('flip') to the binding", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const expectedError = new Error("presentation failed");
  const binding = createCardFlipBinding({
    gsap: fake.gsap,
    elements,
    motionQuery: createMotionQuery(false),
    fullFlip: () => Promise.reject(expectedError),
  });
  const finishCalls = [];
  const fixture = createRevealController(
    createAnimationContext(binding, finishCalls),
  );

  await fixture.controller.reveal();

  assert.deepEqual(finishCalls, ["flip"]);
  assert.equal(fixture.session.getState().status, "cardFront");
  assert.equal(fake.read(elements.inner).rotationY, 180);
});

test("development fixture composes the binding into every locked AnimationContext method", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const trace = [];
  const motion = Object.freeze({
    suspend(reason) {
      trace.push(`suspend:${reason}`);
      return Promise.resolve();
    },
    resume(reason) {
      trace.push(`resume:${reason}`);
      return Promise.resolve();
    },
  });
  const animations = createFixtureAnimations(
    fake.gsap,
    elements,
    motion,
    createMotionQuery(false),
  );
  const pending = animations.flipCard();

  await flushMicrotasks();
  assert.deepEqual(
    Object.keys(animations).sort(),
    REQUIRED_ANIMATION_METHODS,
  );
  assert.deepEqual(trace, ["suspend:flip"]);
  assert.equal(fake.timelines[0].duration(), 0.7);

  fake.timelines[0].complete();
  await pending;
  assert.deepEqual(trace, ["suspend:flip", "resume:flip"]);
});

test("development fixture reduced path bypasses motion suspension and the full timeline", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  let motionCalls = 0;
  const motion = Object.freeze({
    suspend() {
      motionCalls += 1;
      return Promise.resolve();
    },
    resume() {
      motionCalls += 1;
      return Promise.resolve();
    },
  });
  const animations = createFixtureAnimations(
    fake.gsap,
    elements,
    motion,
    createMotionQuery(true),
  );
  const pending = animations.flipCard();

  assert.equal(fake.timelines.length, 1);
  assert.equal(fake.timelines[0].duration(), 0.14);
  assert.equal(motionCalls, 0);

  fake.timelines[0].complete();
  await pending;
  assert.equal(motionCalls, 0);
});

test("reduced module stays presentation-only and does not duplicate Gyro reduced logic", async () => {
  const source = await readFile(
    projectUrl("src/animations/reducedMotion.js"),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /gameController|gameReducer|GameState|localGameSession|questionRepository|currentCardId|remainingIds|drawnIds/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:document|window)\b|querySelector|DeviceOrientationEvent|cardGyroFloat|createCardTilt|requestAnimationFrame/,
  );
});
