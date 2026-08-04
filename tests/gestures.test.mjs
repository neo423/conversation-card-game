import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  bindCardGestures,
  classifyGesture,
} from "../src/ui/gestures.js";
import { createDeferred } from "./helpers/deferred.mjs";
import { createFakeAnimations } from "./helpers/fakeAnimations.mjs";
import { createGameController } from "../src/controllers/gameController.js";
import { createLocalGameSession } from "../src/state/localGameSession.js";

const projectUrl = (path) => new URL(`../${path}`, import.meta.url);

class FakeClassList {
  #tokens = new Set();

  add(...tokens) {
    for (const token of tokens) {
      this.#tokens.add(token);
    }
  }

  contains(token) {
    return this.#tokens.has(token);
  }

  remove(...tokens) {
    for (const token of tokens) {
      this.#tokens.delete(token);
    }
  }
}

class FakePointerElement {
  #captured = new Set();
  #listeners = new Map();

  constructor({ width = 240, captureError = null } = {}) {
    this.width = width;
    this.captureError = captureError;
    this.classList = new FakeClassList();
    this.geometryReads = 0;
    this.isConnected = true;
  }

  addEventListener(type, listener) {
    const listeners = this.#listeners.get(type) ?? [];
    listeners.push(listener);
    this.#listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    const listeners = this.#listeners.get(type) ?? [];
    this.#listeners.set(
      type,
      listeners.filter((candidate) => candidate !== listener),
    );
  }

  listenerCount(type) {
    return (this.#listeners.get(type) ?? []).length;
  }

  getBoundingClientRect() {
    this.geometryReads += 1;
    return { width: this.width };
  }

  setPointerCapture(pointerId) {
    if (this.captureError) {
      throw this.captureError;
    }

    this.#captured.add(pointerId);
  }

  hasPointerCapture(pointerId) {
    return this.#captured.has(pointerId);
  }

  releasePointerCapture(pointerId) {
    this.#captured.delete(pointerId);
  }

  async dispatch(type, init = {}) {
    const event = {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
      timeStamp: 0,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      ...init,
    };

    for (const listener of [...(this.#listeners.get(type) ?? [])]) {
      await listener(event);
    }

    return event;
  }
}

function createHarness({
  status = "cardBack",
  element = new FakePointerElement(),
  reveal = async () => {},
  discard = async () => {},
  springBack = async () => {},
  setDragTransform = () => {},
  suspend = async () => {},
  resume = async () => {},
  motionReasons = new Set(),
} = {}) {
  const state = {
    status,
    currentCardId: 1,
  };
  const trace = [];
  const session = {
    getState() {
      trace.push("state");
      return state;
    },
  };
  const controller = {
    async reveal() {
      trace.push("reveal");
      return reveal();
    },
    async discard(direction, source) {
      trace.push(`discard:${direction}:${source}`);
      return discard(direction, source);
    },
  };
  const animations = {
    setDragTransform(position) {
      trace.push(`drag:${position.x}:${position.rotation}`);
      return setDragTransform(position);
    },
    async springBack() {
      trace.push("springBack");
      return springBack();
    },
  };
  const motion = {
    async suspend(reason) {
      trace.push(`suspend:${reason}`);
      motionReasons.add(reason);
      return suspend(reason);
    },
    async resume(reason) {
      trace.push(`resume:${reason}`);
      motionReasons.delete(reason);
      return resume(reason);
    },
  };
  const unbind = bindCardGestures({
    element,
    session,
    controller,
    animations,
    motion,
  });

  return {
    animations,
    controller,
    element,
    motion,
    motionReasons,
    session,
    state,
    trace,
    unbind,
  };
}

async function pointerDown(element, overrides = {}) {
  return element.dispatch("pointerdown", {
    clientX: 100,
    clientY: 100,
    timeStamp: 100,
    ...overrides,
  });
}

async function pointerMove(element, overrides = {}) {
  return element.dispatch("pointermove", {
    clientX: 120,
    clientY: 100,
    timeStamp: 140,
    ...overrides,
  });
}

async function pointerUp(element, overrides = {}) {
  return element.dispatch("pointerup", {
    clientX: 120,
    clientY: 100,
    timeStamp: 180,
    ...overrides,
  });
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("classifies the locked tap, axis, displacement, and velocity boundaries", () => {
  const cases = [
    {
      name: "Card Back tap",
      input: {
        status: "cardBack",
        deltaX: 6,
        deltaY: 4,
        durationMs: 80,
        cardWidth: 240,
      },
      expected: "tap",
    },
    {
      name: "Card Back movement never discards",
      input: {
        status: "cardBack",
        deltaX: 200,
        deltaY: 0,
        durationMs: 400,
        cardWidth: 240,
      },
      expected: "springBack",
    },
    {
      name: "Question Face tap",
      input: {
        status: "cardFront",
        deltaX: 4,
        deltaY: 5,
        durationMs: 80,
        cardWidth: 240,
      },
      expected: "ignore",
    },
    {
      name: "vertical intent",
      input: {
        status: "cardFront",
        deltaX: 30,
        deltaY: 30,
        durationMs: 100,
        cardWidth: 240,
      },
      expected: "ignore",
    },
    {
      name: "under threshold",
      input: {
        status: "cardFront",
        deltaX: 59,
        deltaY: 2,
        durationMs: 200,
        cardWidth: 240,
      },
      expected: "springBack",
    },
    {
      name: "exact positive displacement threshold",
      input: {
        status: "cardFront",
        deltaX: 60,
        deltaY: 2,
        durationMs: 200,
        cardWidth: 240,
      },
      expected: "right",
    },
    {
      name: "exact negative velocity threshold",
      input: {
        status: "cardFront",
        deltaX: -20,
        deltaY: 1,
        durationMs: 40,
        cardWidth: 240,
      },
      expected: "left",
    },
  ];

  for (const { name, input, expected } of cases) {
    assert.equal(classifyGesture(input), expected, name);
  }
});

test("rejects gesture inputs that cannot define finite geometry", () => {
  for (const input of [
    null,
    {},
    {
      status: "cardFront",
      deltaX: Number.NaN,
      deltaY: 0,
      durationMs: 10,
      cardWidth: 240,
    },
    {
      status: "cardFront",
      deltaX: 20,
      deltaY: 0,
      durationMs: 10,
      cardWidth: 0,
    },
  ]) {
    assert.throws(() => classifyGesture(input), TypeError);
  }
});

test("validates every binding dependency including the approved motion port", () => {
  const valid = {
    element: new FakePointerElement(),
    session: { getState() {} },
    controller: { reveal() {}, discard() {} },
    animations: { setDragTransform() {}, springBack() {} },
    motion: { suspend() {}, resume() {} },
  };

  for (const [name, value] of Object.entries(valid)) {
    assert.throws(
      () => bindCardGestures({ ...valid, [name]: null }),
      TypeError,
      name,
    );
  }
  assert.throws(
    () => bindCardGestures({
      ...valid,
      motion: { suspend() {}, resume: true },
    }),
    /motion\.resume/,
  );
});

test("Card Back clean and tolerant taps reveal once without owning drag or flip motion", async () => {
  const harness = createHarness();

  await pointerDown(harness.element);
  await pointerUp(harness.element, {
    clientX: 106,
    clientY: 104,
  });

  assert.equal(harness.trace.filter((entry) => entry === "reveal").length, 1);
  assert.equal(harness.trace.some((entry) => entry.startsWith("suspend:")), false);
  assert.equal(harness.trace.some((entry) => entry.includes("flip")), false);
  assert.equal(harness.element.hasPointerCapture(1), false);

  await harness.element.dispatch("click");
  assert.equal(harness.trace.filter((entry) => entry === "reveal").length, 1);
});

test("Card Back movement beyond tap tolerance springs back and never reveals", async () => {
  const harness = createHarness();

  await pointerDown(harness.element);
  await pointerMove(harness.element, { clientX: 180 });
  await pointerUp(harness.element, { clientX: 180 });

  assert.equal(harness.trace.includes("springBack"), true);
  assert.equal(harness.trace.includes("reveal"), false);
  assert.equal(harness.trace.some((entry) => entry.startsWith("drag:")), false);
  assert.equal(harness.trace.some((entry) => entry.startsWith("suspend:")), false);
});

test("Question Face drag suspends once, measures once, and routes only Root drag values", async () => {
  const harness = createHarness({ status: "cardFront" });

  await pointerDown(harness.element);
  const firstMove = await pointerMove(harness.element, {
    clientX: 124,
    clientY: 102,
  });
  await pointerMove(harness.element, {
    clientX: 340,
    clientY: 104,
    timeStamp: 160,
  });

  assert.equal(firstMove.defaultPrevented, true);
  assert.equal(harness.trace.filter((entry) => entry === "suspend:drag").length, 1);
  assert.equal(harness.element.geometryReads, 1);
  assert.deepEqual(
    harness.trace.filter((entry) => entry.startsWith("drag:")),
    ["drag:24:0.8", "drag:240:8"],
  );
  assert.equal(harness.element.classList.contains("is-dragging"), true);

  await harness.element.dispatch("pointercancel", { pointerId: 1 });
});

test("vertical Question Face movement neither writes drag transforms nor discards", async () => {
  const harness = createHarness({ status: "cardFront" });

  await pointerDown(harness.element);
  await pointerMove(harness.element, {
    clientX: 110,
    clientY: 160,
  });
  await pointerUp(harness.element, {
    clientX: 110,
    clientY: 160,
  });

  assert.equal(harness.trace.some((entry) => entry.startsWith("drag:")), false);
  assert.equal(harness.trace.some((entry) => entry.startsWith("discard:")), false);
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
});

test("spring-back keeps drag suspended until its Promise settles", async () => {
  const spring = createDeferred();
  const harness = createHarness({
    status: "cardFront",
    springBack: () => spring.promise,
  });

  await pointerDown(harness.element);
  await pointerMove(harness.element, { clientX: 130 });
  const release = pointerUp(harness.element, {
    clientX: 130,
    timeStamp: 300,
  });
  await flushMicrotasks();

  assert.equal(harness.trace.includes("springBack"), true);
  assert.equal(harness.trace.includes("resume:drag"), false);
  assert.equal(harness.motionReasons.has("drag"), true);

  spring.resolve();
  await release;
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
  assert.equal(harness.motionReasons.has("drag"), false);
});

for (const direction of ["left", "right"]) {
  test(`${direction} discard remains suspended until Controller settles`, async () => {
    const pending = createDeferred();
    const harness = createHarness({
      status: "cardFront",
      discard: () => pending.promise,
    });
    const clientX = direction === "left" ? 20 : 180;

    await pointerDown(harness.element);
    await pointerMove(harness.element, { clientX });
    const release = pointerUp(harness.element, {
      clientX,
      timeStamp: 400,
    });
    await flushMicrotasks();

    assert.equal(
      harness.trace.includes(`discard:${direction}:gesture`),
      true,
    );
    assert.equal(harness.trace.includes("springBack"), false);
    assert.equal(harness.trace.includes("resume:drag"), false);
    assert.equal(harness.motionReasons.has("drag"), true);

    pending.resolve();
    await release;
    assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
  });
}

test("discard rejection preserves the Error, resumes once, and permits another gesture", async () => {
  const expectedError = new Error("discard failed");
  let attempts = 0;
  const harness = createHarness({
    status: "cardFront",
    discard() {
      attempts += 1;
      return attempts === 1
        ? Promise.reject(expectedError)
        : Promise.resolve();
    },
  });

  await pointerDown(harness.element);
  await assert.rejects(
    pointerUp(harness.element, { clientX: 180, timeStamp: 200 }),
    (error) => error === expectedError,
  );
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);

  await pointerDown(harness.element, { pointerId: 2 });
  await pointerUp(harness.element, {
    pointerId: 2,
    clientX: 180,
    timeStamp: 200,
  });
  assert.equal(attempts, 2);
});

test("spring-back rejection preserves the Error and still resumes once", async () => {
  const expectedError = new Error("spring failed");
  const harness = createHarness({
    status: "cardFront",
    springBack: () => Promise.reject(expectedError),
  });

  await pointerDown(harness.element);
  await assert.rejects(
    pointerUp(harness.element, { clientX: 130, timeStamp: 300 }),
    (error) => error === expectedError,
  );
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
});

test("pointercancel and lost capture each settle once without duplicate resume", async () => {
  for (const eventType of ["pointercancel", "lostpointercapture"]) {
    const harness = createHarness({ status: "cardFront" });

    await pointerDown(harness.element);
    await pointerMove(harness.element, { clientX: 130 });
    await harness.element.dispatch(eventType, { pointerId: 1 });
    await harness.element.dispatch("pointerup", { pointerId: 1 });

    assert.equal(harness.trace.filter((entry) => entry === "springBack").length, 1);
    assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
  }
});

test("unbind during an active drag is idempotent and blocks every late event", async () => {
  const harness = createHarness({ status: "cardFront" });

  await pointerDown(harness.element);
  await pointerMove(harness.element, { clientX: 130 });
  harness.unbind();
  harness.unbind();
  await flushMicrotasks();

  const traceAfterCleanup = [...harness.trace];
  await pointerMove(harness.element, { clientX: 200 });
  await pointerUp(harness.element, { clientX: 200 });

  assert.deepEqual(harness.trace, traceAfterCleanup);
  assert.equal(harness.trace.filter((entry) => entry === "springBack").length, 1);
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
  assert.equal(harness.element.classList.contains("is-dragging"), false);
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ]) {
    assert.equal(harness.element.listenerCount(type), 0);
  }
});

test("rebinding the same Card replaces the old binding without listener growth", () => {
  const element = new FakePointerElement();
  const first = createHarness({ element });
  const second = createHarness({ element });

  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ]) {
    assert.equal(element.listenerCount(type), 1, type);
  }

  first.unbind();
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ]) {
    assert.equal(element.listenerCount(type), 1, type);
  }
  second.unbind();
});

test("a disconnected active Card cancels instead of committing a late discard", async () => {
  const harness = createHarness({ status: "cardFront" });

  await pointerDown(harness.element);
  await pointerMove(harness.element, { clientX: 130 });
  harness.element.isConnected = false;
  await pointerUp(harness.element, { clientX: 200 });

  assert.equal(harness.trace.some((entry) => entry.startsWith("discard:")), false);
  assert.equal(harness.trace.filter((entry) => entry === "springBack").length, 1);
  assert.equal(harness.trace.filter((entry) => entry === "resume:drag").length, 1);
});

test("secondary buttons, non-primary pointers, and a second pointer are ignored", async () => {
  const harness = createHarness({ status: "cardFront" });

  await pointerDown(harness.element, { button: 2 });
  await pointerDown(harness.element, { pointerId: 2, isPrimary: false });
  assert.equal(harness.trace.length, 0);

  await pointerDown(harness.element, { pointerId: 3 });
  await pointerDown(harness.element, { pointerId: 4 });
  assert.equal(harness.trace.filter((entry) => entry === "suspend:drag").length, 1);
  await harness.element.dispatch("pointercancel", { pointerId: 3 });
});

test("transient states reject pointer gestures without presentation writes", async () => {
  for (const status of [
    "home",
    "deckEntering",
    "deckReady",
    "shuffling",
    "readyToDraw",
    "drawing",
    "flipping",
    "discarding",
    "complete",
    "error",
  ]) {
    const harness = createHarness({ status });
    await pointerDown(harness.element);
    await pointerMove(harness.element, { clientX: 180 });
    await pointerUp(harness.element, { clientX: 180 });
    assert.deepEqual(harness.trace, ["state"], status);
  }
});

test("capture, drag-transform, and motion failures release the local gesture lock", async () => {
  const captureError = new Error("capture failed");
  const captureHarness = createHarness({
    status: "cardFront",
    element: new FakePointerElement({ captureError }),
  });
  await assert.rejects(
    pointerDown(captureHarness.element),
    (error) => error === captureError,
  );
  assert.equal(captureHarness.trace.includes("suspend:drag"), false);

  const dragError = new Error("drag failed");
  let dragAttempts = 0;
  const dragHarness = createHarness({
    status: "cardFront",
    setDragTransform() {
      dragAttempts += 1;
      if (dragAttempts === 1) {
        throw dragError;
      }
    },
  });
  await pointerDown(dragHarness.element);
  await assert.rejects(
    pointerMove(dragHarness.element),
    (error) => error === dragError,
  );
  assert.equal(dragHarness.trace.includes("springBack"), true);
  assert.equal(dragHarness.trace.filter((entry) => entry === "resume:drag").length, 1);
  await pointerDown(dragHarness.element, { pointerId: 2 });
  await dragHarness.element.dispatch("pointercancel", { pointerId: 2 });

  const motionError = new Error("suspend failed");
  const motionHarness = createHarness({
    status: "cardFront",
    suspend: () => Promise.reject(motionError),
  });
  await assert.rejects(
    pointerDown(motionHarness.element),
    (error) => error === motionError,
  );
  assert.equal(motionHarness.trace.filter((entry) => entry === "resume:drag").length, 1);
});

test("rapid Card Back taps share the local intent guard until Reveal settles", async () => {
  const pending = createDeferred();
  const harness = createHarness({
    reveal: () => pending.promise,
  });

  await pointerDown(harness.element);
  const firstRelease = pointerUp(harness.element, {
    clientX: 101,
    clientY: 101,
  });
  await flushMicrotasks();
  await pointerDown(harness.element, { pointerId: 2 });
  await pointerUp(harness.element, { pointerId: 2 });

  assert.equal(harness.trace.filter((entry) => entry === "reveal").length, 1);
  pending.resolve();
  await firstRelease;
});

test("real Controller and Session complete Reveal then gesture Discard without direct state writes", async () => {
  const session = createLocalGameSession({
    status: "cardBack",
    remainingIds: [],
    drawnIds: [],
    currentCardId: 1,
    cycle: 1,
    errorMessage: null,
  });
  const { animations, calls } = createFakeAnimations();
  const controller = createGameController({
    session,
    repository: Object.freeze({
      questions: Object.freeze([{ id: 1 }]),
    }),
    animations,
  });
  const element = new FakePointerElement();
  const motionReasons = new Set();
  const motion = {
    suspend(reason) {
      motionReasons.add(reason);
      return Promise.resolve();
    },
    resume(reason) {
      motionReasons.delete(reason);
      return Promise.resolve();
    },
  };
  const unbind = bindCardGestures({
    element,
    session,
    controller,
    animations,
    motion,
  });

  await pointerDown(element);
  await pointerUp(element, {
    clientX: 102,
    clientY: 102,
  });
  assert.equal(session.getState().status, "cardFront");

  await pointerDown(element, { pointerId: 2 });
  await pointerMove(element, { pointerId: 2, clientX: 20 });
  await pointerUp(element, {
    pointerId: 2,
    clientX: 20,
    timeStamp: 300,
  });

  assert.equal(session.getState().status, "complete");
  assert.deepEqual(session.getState().drawnIds, [1]);
  assert.equal(motionReasons.size, 0);
  assert.deepEqual(
    calls.map(({ method }) => method),
    ["flipCard", "setDragTransform", "discardCard"],
  );
  unbind();
});

test("Task 19 resumes only its drag reason and leaves an existing flip reason owned", async () => {
  const reasons = new Set(["flip"]);
  const harness = createHarness({
    status: "cardFront",
    motionReasons: reasons,
  });

  await pointerDown(harness.element);
  await harness.element.dispatch("pointercancel", { pointerId: 1 });

  assert.deepEqual([...reasons], ["flip"]);
  assert.deepEqual(
    harness.trace.filter((entry) => /^(suspend|resume):/.test(entry)),
    ["suspend:drag", "resume:drag"],
  );
});

test("interaction CSS is scoped to the production active Card only", async () => {
  const source = await readFile(projectUrl("styles/card.css"), "utf8");

  assert.match(
    source,
    /\.game-table__active-card\s*>\s*\.card-root[\s\S]*touch-action:\s*none/,
  );
  assert.match(
    source,
    /\.game-table__active-card\s*>\s*\.card-root[\s\S]*pointer-events:\s*auto/,
  );
  assert.match(source, /cursor:\s*grab/);
  assert.match(source, /\.is-dragging[\s\S]*cursor:\s*grabbing/);
  assert.doesNotMatch(
    source,
    /(?:^|})\s*\.card-root\s*\{[^}]*touch-action:\s*none/m,
  );
});

test("gesture module remains outside Domain, rendering, raw animation, and motion ownership", async () => {
  const source = await readFile(projectUrl("src/ui/gestures.js"), "utf8");

  assert.doesNotMatch(
    source,
    /gameReducer|gameState|localGameSession|questionRepository|render\(|announce\(|liveRegion|motionQuery|matchMedia|DeviceOrientationEvent|requestAnimationFrame|createCardGyroFloat|createAnimationContext|gsap|querySelector|getComputedStyle|keydown|click\s*,/i,
  );
});
