import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  applyCardFlipEndState,
  discardCard,
  flipCard,
  setDragTransform,
  springBack,
} from "../src/animations/cardAnimations.js";
import { createGameController } from "../src/controllers/gameController.js";
import { createLocalGameSession } from "../src/state/localGameSession.js";
import {
  createCardPresentation,
  renderCard,
} from "../src/ui/cardView.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";

const LEVEL_THREE_QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "當安心和冒險只能選一個時，你通常會怎麼選？",
});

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

function findTween(timeline, target, position, rotationY) {
  return timeline.entries.find((entry) =>
    entry.type === "to"
    && entry.targets.includes(target)
    && entry.position === position
    && (
      rotationY === undefined
      || entry.vars.rotationY === rotationY
    ));
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("schedules the locked 700ms five-stage flip timeline", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCard({ gsap: fake.gsap, elements });

  assert.equal(fake.timelines.length, 1);
  const [timeline] = fake.timelines;

  assert.deepEqual(
    [...timeline.labels.entries()],
    [
      ["lift", 0],
      ["firstRotation", 0.11],
      ["edgeMoment", 0.3],
      ["questionFace", 0.38],
      ["settle", 0.61],
    ],
  );
  assert.equal(timeline.duration(), 0.7);

  const lift = findTween(timeline, elements.liftLayer, 0);
  assert.deepEqual(
    {
      duration: lift.vars.duration,
      y: lift.vars.y,
      z: lift.vars.z,
      rotationX: lift.vars.rotationX,
      ease: lift.vars.ease,
    },
    {
      duration: 0.11,
      y: -4,
      z: 20,
      rotationX: -1,
      ease: "power2.out",
    },
  );

  const firstRotation = findTween(
    timeline,
    elements.inner,
    0.11,
    86,
  );
  assert.equal(firstRotation.vars.duration, 0.19);
  assert.equal(firstRotation.vars.ease, "power2.in");

  const edgeMoment = findTween(
    timeline,
    elements.inner,
    0.3,
    94,
  );
  assert.equal(edgeMoment.vars.duration, 0.08);
  assert.equal(edgeMoment.vars.ease, "power1.inOut");
  assert.ok(edgeMoment.vars.duration >= 0.06);

  const reveal = findTween(
    timeline,
    elements.inner,
    0.38,
    180,
  );
  assert.equal(reveal.vars.duration, 0.23);
  assert.equal(reveal.vars.ease, "power2.out");

  const overshoot = findTween(
    timeline,
    elements.inner,
    0.61,
    182.5,
  );
  const settle = findTween(
    timeline,
    elements.inner,
    0.655,
    180,
  );
  assert.equal(overshoot.vars.duration, 0.045);
  assert.equal(overshoot.vars.ease, "power2.out");
  assert.equal(settle.vars.duration, 0.045);
  assert.equal(settle.vars.ease, "power2.out");
});

test("coordinates lift, edge, and resting shadow states", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCard({ gsap: fake.gsap, elements });

  const [timeline] = fake.timelines;
  const liftedShadow = findTween(
    timeline,
    elements.contactShadow,
    0,
  );
  const edgeShadow = findTween(
    timeline,
    elements.contactShadow,
    0.3,
  );
  const restingShadow = findTween(
    timeline,
    elements.contactShadow,
    0.61,
  );
  const edgeFloatingShadow = findTween(
    timeline,
    elements.liftLayer,
    0.22,
  );
  const revealFloatingShadow = findTween(
    timeline,
    elements.liftLayer,
    0.38,
  );
  const restingLift = findTween(
    timeline,
    elements.liftLayer,
    0.61,
  );

  assert.deepEqual(
    {
      width: liftedShadow.vars.width,
      filter: liftedShadow.vars.filter,
      opacity: liftedShadow.vars.opacity,
      y: liftedShadow.vars.y,
    },
    {
      width: "96%",
      filter: "blur(20px)",
      opacity: 0.67,
      y: 16,
    },
  );
  assert.deepEqual(
    {
      scaleX: edgeShadow.vars.scaleX,
      x: edgeShadow.vars.x,
    },
    {
      scaleX: 0.72,
      x: 8,
    },
  );
  assert.deepEqual(
    {
      width: restingShadow.vars.width,
      filter: restingShadow.vars.filter,
      opacity: restingShadow.vars.opacity,
      x: restingShadow.vars.x,
      y: restingShadow.vars.y,
      scaleX: restingShadow.vars.scaleX,
    },
    {
      width: "86%",
      filter: "blur(11px)",
      opacity: 1,
      x: 0,
      y: 7,
      scaleX: 1,
    },
  );
  assert.equal(
    liftedShadow.vars.ease,
    "power2.out",
  );
  assert.equal(
    edgeFloatingShadow.vars.boxShadow,
    "0 26px 48px rgba(6, 21, 34, 0), "
      + "0 8px 14px rgba(6, 21, 34, 0)",
  );
  assert.equal(edgeFloatingShadow.vars.duration, 0.08);
  assert.equal(
    revealFloatingShadow.vars.boxShadow,
    "0 26px 48px rgba(6, 21, 34, 0.16), "
      + "0 8px 14px rgba(6, 21, 34, 0.11)",
  );
  assert.equal(
    restingLift.vars.boxShadow,
    "0 10px 24px rgba(6, 21, 34, 0.21), "
      + "0 3px 5px rgba(6, 21, 34, 0.12)",
  );
});

test("moves shadows only through complete lift, edge, reveal, and settle states", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  void flipCard({ gsap: fake.gsap, elements });

  const [timeline] = fake.timelines;
  const contactAt = (position) => {
    const tween = findTween(
      timeline,
      elements.contactShadow,
      position,
    );

    return {
      width: tween.vars.width,
      filter: tween.vars.filter,
      opacity: tween.vars.opacity,
      x: tween.vars.x,
      y: tween.vars.y,
      scaleX: tween.vars.scaleX,
      scaleY: tween.vars.scaleY,
    };
  };

  const lift = {
    width: "96%",
    filter: "blur(20px)",
    opacity: 0.67,
    x: 0,
    y: 16,
    scaleX: 1,
    scaleY: 0.68,
  };
  const edge = {
    ...lift,
    x: 8,
    scaleX: 0.72,
  };
  const settle = {
    width: "86%",
    filter: "blur(11px)",
    opacity: 1,
    x: 0,
    y: 7,
    scaleX: 1,
    scaleY: 0.68,
  };

  assert.deepEqual(contactAt(0), lift);
  assert.deepEqual(contactAt(0.3), edge);
  assert.deepEqual(contactAt(0.38), lift);
  assert.deepEqual(contactAt(0.61), settle);
});

test("resolves on complete with one stable Question Face and no DOM rebuild", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const questionNode = elements.questionText;
  const questionText = elements.questionText.textContent;
  let resolved = false;

  const promise = flipCard({ gsap: fake.gsap, elements }).then(() => {
    resolved = true;
  });

  await flushMicrotasks();
  assert.equal(resolved, false);

  fake.timelines[0].complete();
  await promise;

  assert.equal(elements.questionText, questionNode);
  assert.equal(elements.questionText.textContent, questionText);
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.deepEqual(
    {
      y: fake.read(elements.liftLayer).y,
      z: fake.read(elements.liftLayer).z,
      rotationX: fake.read(elements.liftLayer).rotationX,
      willChange: fake.read(elements.liftLayer).willChange,
    },
    {
      y: 0,
      z: 0,
      rotationX: 0,
      willChange: "auto",
    },
  );
  assert.equal(fake.read(elements.inner).willChange, "auto");
  assert.equal(fake.read(elements.back).willChange, "auto");
  assert.equal(fake.read(elements.questionFace).willChange, "auto");
  assert.equal(fake.read(elements.contactShadow).willChange, "auto");
});

test("interrupt applies the same legal final state before resolving", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  let resolved = false;

  const promise = flipCard({ gsap: fake.gsap, elements }).then(() => {
    resolved = true;
  });

  fake.timelines[0].interrupt();
  await promise;

  assert.equal(resolved, true);
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.deepEqual(
    {
      width: fake.read(elements.contactShadow).width,
      filter: fake.read(elements.contactShadow).filter,
      opacity: fake.read(elements.contactShadow).opacity,
      x: fake.read(elements.contactShadow).x,
      y: fake.read(elements.contactShadow).y,
      scaleX: fake.read(elements.contactShadow).scaleX,
    },
    {
      width: "86%",
      filter: "blur(11px)",
      opacity: 1,
      x: 0,
      y: 7,
      scaleX: 1,
    },
  );
});

test("applyCardFlipEndState is synchronous and idempotent", () => {
  const fake = createFakeGsap();
  const elements = createElements();

  assert.equal(
    applyCardFlipEndState({ gsap: fake.gsap, elements }),
    undefined,
  );
  applyCardFlipEndState({ gsap: fake.gsap, elements });

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.contactShadow).scaleY, 0.68);
  assert.equal(fake.read(elements.liftLayer).boxShadow,
    "0 10px 24px rgba(6, 21, 34, 0.21), "
      + "0 3px 5px rgba(6, 21, 34, 0.12)");
});

test("Controller lock turns ten rapid reveals into one timeline", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const session = createLocalGameSession({
    status: "cardBack",
    remainingIds: [12],
    drawnIds: [],
    currentCardId: 11,
    cycle: 0,
    errorMessage: null,
  });
  const animations = Object.freeze({
    enterDeck: () => Promise.resolve(),
    shuffleDeck: () => Promise.resolve(),
    drawCard: () => Promise.resolve(),
    flipCard: () => flipCard({ gsap: fake.gsap, elements }),
    discardCard: () => Promise.resolve(),
    resetDeck: () => Promise.resolve(),
    springBack: () => Promise.resolve(),
    setDragTransform() {},
    finishImmediately(stage) {
      if (stage === "flip") {
        applyCardFlipEndState({ gsap: fake.gsap, elements });
      }
    },
  });
  const repository = Object.freeze({
    questions: Object.freeze([
      LEVEL_THREE_QUESTION,
      Object.freeze({
        id: 12,
        category: "future",
        level: 3,
        question: "五年後的你，希望現在的自己先開始做哪一件事？",
      }),
    ]),
  });
  const controller = createGameController({
    session,
    repository,
    animations,
    rng: () => 0,
  });

  const firstReveal = controller.reveal();
  await flushMicrotasks();
  const repeated = Array.from(
    { length: 9 },
    () => controller.reveal(),
  );

  await Promise.all(repeated);
  assert.equal(fake.timelines.length, 1);
  assert.equal(session.getState().status, "flipping");

  fake.timelines[0].complete();
  await firstReveal;

  assert.equal(session.getState().status, "cardFront");
  assert.equal(fake.timelines.length, 1);
});

test("keeps the raw animation module outside Domain and Controller DOM", async () => {
  const source = await readFile(
    projectUrl("src/animations/cardAnimations.js"),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /questionRepository|gameReducer|localGameSession|gameController|currentCardId|remainingIds|drawnIds/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:document|window)\b|querySelector|textContent|replaceChildren|innerHTML/,
  );
  assert.doesNotMatch(
    source,
    /addEventListener|removeEventListener|cloneNode|appendChild|dispatch\(|announce\(|render\(/,
  );
  assert.doesNotMatch(source, /^import\s/m);
});

function createDiscardElements(viewportWidth = 1000) {
  const elements = createElements();

  elements.root.ownerDocument = {
    defaultView: { innerWidth: viewportWidth },
  };
  return elements;
}

function findTargetTween(timeline, target) {
  return timeline.entries.find((entry) =>
    entry.type === "to"
    && entry.targets.includes(target));
}

test("schedules the locked left and right discard choreography", () => {
  for (const [direction, x, rotation] of [
    ["left", -1200, -10],
    ["right", 1200, 10],
  ]) {
    const fake = createFakeGsap();
    const elements = createDiscardElements();
    const stackRoot = {};

    void discardCard({
      gsap: fake.gsap,
      activeCardRoot: elements.root,
      stackRoot,
      direction,
    });

    assert.equal(fake.timelines.length, 1);
    const [timeline] = fake.timelines;
    const cardTween = findTargetTween(timeline, elements.root);
    const stackTween = findTargetTween(timeline, stackRoot);

    assert.equal(timeline.duration(), 0.45);
    assert.deepEqual(
      {
        duration: cardTween.vars.duration,
        x: cardTween.vars.x,
        rotation: cardTween.vars.rotation,
        ease: cardTween.vars.ease,
        position: cardTween.position,
      },
      {
        duration: 0.45,
        x,
        rotation,
        ease: "power2.in",
        position: 0,
      },
    );
    assert.deepEqual(
      {
        duration: stackTween.vars.duration,
        scale: stackTween.vars.scale,
        ease: stackTween.vars.ease,
        position: stackTween.position,
      },
      {
        duration: 0.45,
        scale: 1,
        ease: "power2.in",
        position: 0,
      },
    );
    assert.deepEqual(fake.setCalls.slice(0, 2), [
      {
        targets: [elements.root],
        vars: { opacity: 1, willChange: "transform, opacity" },
      },
      {
        targets: [stackRoot],
        vars: { scale: 0.96, willChange: "transform" },
      },
    ]);
  }
});

test("discard completion hides and resets only the active Root and stack Root", async () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements(390);
  const stackRoot = {};
  const questionNode = elements.questionText;
  const questionText = elements.questionText.textContent;

  fake.gsap.set(elements.inner, { rotationY: 180 });
  const pending = discardCard({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    stackRoot,
    direction: "right",
  });

  fake.timelines[0].complete();
  await pending;

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(elements.questionText, questionNode);
  assert.equal(elements.questionText.textContent, questionText);
  assert.deepEqual(fake.setCalls.slice(-2), [
    {
      targets: [elements.root],
      vars: {
        clearProps: "transform,willChange",
        opacity: 0,
      },
    },
    {
      targets: [stackRoot],
      vars: { clearProps: "transform,willChange" },
    },
  ]);
});

test("discard interruption resolves once through the same stable cleanup", async () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();
  const stackRoot = {};
  let resolutions = 0;
  const pending = discardCard({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    stackRoot,
    direction: "left",
  }).then(() => {
    resolutions += 1;
  });

  fake.timelines[0].interrupt();
  fake.timelines[0].complete();
  await pending;

  assert.equal(resolutions, 1);
  assert.equal(fake.setCalls.at(-2).vars.opacity, 0);
  assert.equal(fake.setCalls.at(-1).vars.clearProps, "transform,willChange");
});

test("discard rejects a timeline failure after deterministic cleanup", async () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();
  const stackRoot = {};
  const expectedError = new Error("timeline unavailable");
  fake.gsap.timeline = () => {
    throw expectedError;
  };

  await assert.rejects(
    discardCard({
      gsap: fake.gsap,
      activeCardRoot: elements.root,
      stackRoot,
      direction: "right",
    }),
    (error) => error === expectedError,
  );
  assert.equal(fake.setCalls.at(-2).vars.opacity, 0);
  assert.equal(fake.setCalls.at(-1).vars.clearProps, "transform,willChange");
});

test("discard rejects invalid direction, mounts, and viewport width", () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();

  assert.throws(
    () => discardCard({
      gsap: fake.gsap,
      activeCardRoot: elements.root,
      stackRoot: {},
      direction: "up",
    }),
    /direction must be left or right/,
  );
  assert.throws(
    () => discardCard({
      gsap: fake.gsap,
      activeCardRoot: null,
      stackRoot: {},
      direction: "left",
    }),
    /active card root/,
  );
  assert.throws(
    () => discardCard({
      gsap: fake.gsap,
      activeCardRoot: createDiscardElements(0).root,
      stackRoot: {},
      direction: "left",
    }),
    /positive viewport width/,
  );
});

test("setDragTransform writes only Root x and rotation through cached quick setters", () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();

  assert.equal(setDragTransform({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    x: 42,
    rotation: 2.5,
  }), undefined);
  setDragTransform({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    x: -18,
    rotation: -1.25,
  });

  assert.deepEqual(
    fake.quickSetterCalls.map(({ target, property, unit, value }) => ({
      target,
      property,
      unit,
      value,
    })),
    [
      { target: elements.root, property: "x", unit: "px", value: 42 },
      { target: elements.root, property: "rotation", unit: "deg", value: 2.5 },
      { target: elements.root, property: "x", unit: "px", value: -18 },
      { target: elements.root, property: "rotation", unit: "deg", value: -1.25 },
    ],
  );
  assert.equal(fake.quickSetterFactories.length, 2);
  assert.equal(fake.read(elements.root).x, -18);
  assert.equal(fake.read(elements.root).rotation, -1.25);
  assert.equal(fake.read(elements.inner).rotationY, undefined);
  assert.throws(
    () => setDragTransform({
      gsap: fake.gsap,
      activeCardRoot: elements.root,
      x: Number.NaN,
      rotation: 0,
    }),
    /finite x and rotation/,
  );
});

test("springBack returns drag presentation to CSS center in 320ms", async () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();

  setDragTransform({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    x: 48,
    rotation: 3,
  });
  const pending = springBack({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
  });
  const [timeline] = fake.timelines;
  const rootTween = findTargetTween(timeline, elements.root);

  assert.equal(timeline.duration(), 0.32);
  assert.deepEqual(
    {
      duration: rootTween.vars.duration,
      x: rootTween.vars.x,
      rotation: rootTween.vars.rotation,
      ease: rootTween.vars.ease,
    },
    {
      duration: 0.32,
      x: 0,
      rotation: 0,
      ease: "back.out(1.4)",
    },
  );

  timeline.complete();
  await pending;
  assert.deepEqual(fake.setCalls.at(-1), {
    targets: [elements.root],
    vars: { clearProps: "transform,willChange" },
  });
});

test("springBack interruption cleans once and a later drag can run again", async () => {
  const fake = createFakeGsap();
  const elements = createDiscardElements();
  let resolutions = 0;

  setDragTransform({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    x: -36,
    rotation: -2,
  });
  const first = springBack({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
  }).then(() => {
    resolutions += 1;
  });

  fake.timelines[0].interrupt();
  await first;
  setDragTransform({
    gsap: fake.gsap,
    activeCardRoot: elements.root,
    x: 12,
    rotation: 1,
  });

  assert.equal(resolutions, 1);
  assert.equal(fake.read(elements.root).willChange, "transform");
  assert.equal(fake.quickSetterFactories.length, 2);
});
