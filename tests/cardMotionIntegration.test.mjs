import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { flipCard } from "../src/animations/cardAnimations.js";
import {
  withSuspendedCardMotion,
} from "../src/animations/cardMotionGate.js";
import {
  requestDeviceOrientationAccess,
} from "../src/animations/deviceOrientation.js";
import { createGameController } from "../src/controllers/gameController.js";
import { createLocalGameSession } from "../src/state/localGameSession.js";
import {
  createMotionAccessGate,
} from "../src/ui/startMotionGate.js";
import {
  createCardPresentation,
  renderCard,
} from "../src/ui/cardView.js";
import { createDeferred } from "./helpers/deferred.mjs";
import { createFakeDocument } from "./helpers/fakeDom.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";
import {
  createFakeMotionEnvironment,
} from "./helpers/fakeMotionEnvironment.mjs";

const LEVEL_THREE_QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "當安心和冒險只能選一個時，你通常會怎麼選？",
});

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function createMotionReasonHarness(trace = []) {
  const reasons = new Set();

  return {
    motion: Object.freeze({
      async suspend(reason) {
        trace.push(`suspend:${reason}`);
        reasons.add(reason);
      },
      resume(reason) {
        trace.push(`resume:${reason}`);
        reasons.delete(reason);
        return Promise.resolve();
      },
    }),
    reasons,
  };
}

function createControllerAnimations({
  fake,
  elements,
  motion,
  counts,
}) {
  const resolved = () => Promise.resolve();

  return Object.freeze({
    enterDeck: resolved,
    shuffleDeck: resolved,
    drawCard: resolved,
    flipCard: () =>
      withSuspendedCardMotion({
        motion,
        reason: "flip",
        operation: () => {
          counts.rawFlip += 1;
          return flipCard({
            gsap: fake.gsap,
            elements,
          });
        },
      }),
    discardCard: resolved,
    resetDeck: resolved,
    springBack: resolved,
    setDragTransform() {},
    finishImmediately() {},
  });
}

test("motion-aware flip waits for neutral, runs once, and does not await resume ramp", async () => {
  const suspension = createDeferred();
  const operation = createDeferred();
  const resumeRamp = createDeferred();
  const trace = [];
  const motion = Object.freeze({
    suspend(reason) {
      trace.push(`suspend:${reason}`);
      return suspension.promise;
    },
    resume(reason) {
      trace.push(`resume:${reason}`);
      return resumeRamp.promise;
    },
  });
  let wrapperResolved = false;

  const wrapper = withSuspendedCardMotion({
    motion,
    reason: "flip",
    operation() {
      trace.push("operation");
      return operation.promise;
    },
  }).then((value) => {
    wrapperResolved = true;
    return value;
  });

  await flushMicrotasks();
  assert.deepEqual(trace, ["suspend:flip"]);

  suspension.resolve();
  await flushMicrotasks();
  assert.deepEqual(trace, ["suspend:flip", "operation"]);
  assert.equal(wrapperResolved, false);

  operation.resolve("question-face");
  assert.equal(await wrapper, "question-face");
  assert.deepEqual(trace, [
    "suspend:flip",
    "operation",
    "resume:flip",
  ]);
  assert.equal(wrapperResolved, true);

  resumeRamp.resolve();
});

test("motion-aware flip resumes in finally and preserves the operation error", async () => {
  const expectedError = new Error("raw flip failed");
  const trace = [];
  const harness = createMotionReasonHarness(trace);

  await assert.rejects(
    withSuspendedCardMotion({
      motion: harness.motion,
      reason: "flip",
      operation() {
        trace.push("operation");
        throw expectedError;
      },
    }),
    (error) => error === expectedError,
  );

  assert.deepEqual(trace, [
    "suspend:flip",
    "operation",
    "resume:flip",
  ]);
  assert.equal(harness.reasons.size, 0);
});

test("motion-aware flip removes only its own nested suspension reason", async () => {
  const harness = createMotionReasonHarness();

  await harness.motion.suspend("drag");
  await withSuspendedCardMotion({
    motion: harness.motion,
    reason: "flip",
    operation: () => Promise.resolve(),
  });

  assert.deepEqual([...harness.reasons], ["drag"]);
});

test("Task 7 no-argument flip port can reuse the motion-aware fullFlip", async () => {
  const trace = [];
  const harness = createMotionReasonHarness(trace);
  const fullFlipCalls = [];
  const options = Object.freeze({
    gsap: Object.freeze({}),
    elements: Object.freeze({}),
  });
  const motionAwareFullFlip = (nextOptions) =>
    withSuspendedCardMotion({
      motion: harness.motion,
      reason: "flip",
      operation: () => {
        fullFlipCalls.push(nextOptions);
        return Promise.resolve("flipped");
      },
    });
  const finishCalls = [];
  const animationPort = Object.freeze({
    flipCard: () => motionAwareFullFlip(options),
    finishImmediately: () => {
      finishCalls.push("flip");
    },
  });

  assert.deepEqual(
    Object.keys(animationPort),
    ["flipCard", "finishImmediately"],
  );
  assert.equal(await animationPort.flipCard(), "flipped");
  animationPort.finishImmediately();
  assert.deepEqual(fullFlipCalls, [options]);
  assert.deepEqual(finishCalls, ["flip"]);
  assert.deepEqual(trace, ["suspend:flip", "resume:flip"]);
});

test("Controller lock turns ten motion-aware reveals into one raw 700ms timeline", async () => {
  const fake = createFakeGsap();
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });
  renderCard(elements, LEVEL_THREE_QUESTION);
  const session = createLocalGameSession({
    status: "cardBack",
    remainingIds: [12],
    drawnIds: [],
    currentCardId: 11,
    cycle: 0,
    errorMessage: null,
  });
  const counts = {
    rawFlip: 0,
    suspend: 0,
    resume: 0,
  };
  const motion = Object.freeze({
    suspend(reason) {
      assert.equal(reason, "flip");
      counts.suspend += 1;
      return Promise.resolve();
    },
    resume(reason) {
      assert.equal(reason, "flip");
      counts.resume += 1;
      return Promise.resolve();
    },
  });
  const controller = createGameController({
    session,
    repository: Object.freeze({
      questions: Object.freeze([
        LEVEL_THREE_QUESTION,
        Object.freeze({
          id: 12,
          category: "future",
          level: 3,
          question: "五年後的你，希望現在的自己先開始做哪一件事？",
        }),
      ]),
    }),
    animations: createControllerAnimations({
      fake,
      elements,
      motion,
      counts,
    }),
    rng: () => 0,
  });

  const firstReveal = controller.reveal();
  await flushMicrotasks();
  const repeated = Array.from({ length: 9 }, () => controller.reveal());

  await Promise.all(repeated);
  assert.equal(counts.suspend, 1);
  assert.equal(counts.rawFlip, 1);
  assert.equal(fake.timelines.length, 1);
  assert.equal(fake.timelines[0].duration(), 0.7);

  fake.timelines[0].complete();
  await firstReveal;

  assert.equal(counts.resume, 1);
  assert.equal(session.getState().status, "cardFront");
  assert.equal(fake.read(elements.inner).rotationY, 180);
});

const ACCESS_CASES = Object.freeze([
  Object.freeze({ status: "granted", sensorAllowed: true }),
  Object.freeze({ status: "denied", sensorAllowed: false }),
  Object.freeze({ status: "unsupported", sensorAllowed: false }),
  Object.freeze({ status: "insecure", sensorAllowed: false }),
  Object.freeze({ status: "error", sensorAllowed: false }),
  Object.freeze({ status: "reduced", sensorAllowed: false }),
  Object.freeze({ status: "not-required", sensorAllowed: true }),
]);

for (const accessResult of ACCESS_CASES) {
  test(`start gate continues exactly once for ${accessResult.status}`, async () => {
    const trace = [];
    let observedStatus = null;
    const gate = createMotionAccessGate({
      requestAccess: async () => {
        trace.push("request");
        return { ...accessResult };
      },
      onAccess(result) {
        trace.push(`access:${result.status}`);
        assert.ok(Object.isFrozen(result));
        observedStatus = result.status;
      },
      start() {
        trace.push(`start:${observedStatus}`);
        return `started:${observedStatus}`;
      },
    });

    assert.equal(
      await gate.run(),
      `started:${accessResult.status}`,
    );
    assert.deepEqual(trace, [
      "request",
      `access:${accessResult.status}`,
      `start:${accessResult.status}`,
    ]);
  });
}

test("start gate maps a permission rejection to frozen error fallback and still starts", async () => {
  const permissionError = new Error("NotAllowedError");
  const seen = [];
  const gate = createMotionAccessGate({
    requestAccess: () => Promise.reject(permissionError),
    onAccess(result) {
      seen.push(result);
    },
    start() {
      return `continued:${seen.at(-1).status}`;
    },
  });

  assert.equal(await gate.run(), "continued:error");
  assert.deepEqual(seen, [
    Object.freeze({
      status: "error",
      sensorAllowed: false,
    }),
  ]);
  assert.ok(Object.isFrozen(seen[0]));
});

test("start gate deduplicates concurrent and later runs for the same session", async () => {
  const accessDeferred = createDeferred();
  let requestCount = 0;
  let accessCount = 0;
  let startCount = 0;
  const gate = createMotionAccessGate({
    requestAccess() {
      requestCount += 1;
      return accessDeferred.promise;
    },
    onAccess() {
      accessCount += 1;
    },
    start() {
      startCount += 1;
      return "started";
    },
  });

  const first = gate.run();
  const second = gate.run();
  const third = gate.run();

  assert.equal(first, second);
  assert.equal(second, third);
  assert.equal(requestCount, 1);

  accessDeferred.resolve({
    status: "denied",
    sensorAllowed: false,
  });
  assert.deepEqual(
    await Promise.all([first, second, third]),
    ["started", "started", "started"],
  );

  assert.equal(await gate.run(), "started");
  assert.equal(requestCount, 1);
  assert.equal(accessCount, 1);
  assert.equal(startCount, 1);
});

test("start callback rejection remains observable without retrying permission", async () => {
  const expectedError = new Error("start failed");
  let requestCount = 0;
  const gate = createMotionAccessGate({
    requestAccess() {
      requestCount += 1;
      return Promise.resolve({
        status: "unsupported",
        sensorAllowed: false,
      });
    },
    onAccess() {},
    start() {
      throw expectedError;
    },
  });

  await assert.rejects(gate.run(), (error) => error === expectedError);
  await assert.rejects(gate.run(), (error) => error === expectedError);
  assert.equal(requestCount, 1);
});

test("reduced start gate uses the real adapter without a permission prompt", async () => {
  const environment = createFakeMotionEnvironment({
    reducedMotion: true,
    permissionHandler: () => Promise.resolve("granted"),
  });
  let receivedAccess = null;
  let startCount = 0;
  const gate = createMotionAccessGate({
    requestAccess: () =>
      requestDeviceOrientationAccess({
        windowRef: environment.windowRef,
        motionQuery: environment.motionQuery,
      }),
    onAccess(result) {
      receivedAccess = result;
    },
    start() {
      startCount += 1;
    },
  });

  await gate.run();

  assert.deepEqual(receivedAccess, {
    status: "reduced",
    sensorAllowed: false,
  });
  assert.equal(environment.permissionCalls.length, 0);
  assert.equal(startCount, 1);
});

test("gate modules remain outside Controller, Domain, DOM, and Card transforms", async () => {
  const [motionSource, startSource] = await Promise.all([
    readFile(
      projectUrl("src/animations/cardMotionGate.js"),
      "utf8",
    ),
    readFile(
      projectUrl("src/ui/startMotionGate.js"),
      "utf8",
    ),
  ]);

  assert.doesNotMatch(
    motionSource,
    /gameController|gameReducer|GameState|localGameSession|questionRepository|document|window|querySelector|gsap|transform/i,
  );
  assert.doesNotMatch(
    startSource,
    /gameController|gameReducer|GameState|localGameSession|questionRepository|document|window|querySelector|DeviceOrientationEvent|gsap|transform/i,
  );
});
