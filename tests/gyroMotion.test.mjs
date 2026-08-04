import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  applySoftDeadZone,
  createGyroMotionModel,
  mapDeviceDeltaToScreen,
  normalizeScreenAngle,
  shortestAngularDelta,
} from "../src/animations/gyroMotion.js";

const SAMPLE_TIME = 1_000;

function createSample({
  alpha = null,
  beta = 0,
  gamma = 0,
  timeStamp = SAMPLE_TIME,
} = {}) {
  return {
    alpha,
    beta,
    gamma,
    timeStamp,
  };
}

function assertClose(actual, expected, tolerance = 1e-12) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}.`,
  );
}

function assertFiniteMotion(motion) {
  assert.equal(Number.isFinite(motion.rotateX), true);
  assert.equal(Number.isFinite(motion.rotateY), true);
  assert.equal(Number.isFinite(motion.rotateZ), true);
}

test("the first valid sample establishes a frozen neutral baseline", () => {
  const model = createGyroMotionModel();
  const didUpdateTarget = model.setTarget(
    createSample({
      alpha: 359,
      beta: 38,
      gamma: -7,
    }),
    0,
  );

  assert.equal(didUpdateTarget, false);
  assert.deepEqual(
    model.step(16),
    {
      rotateX: 0,
      rotateY: 0,
      rotateZ: 0,
    },
  );

  const state = model.getState();

  assert.deepEqual(
    state.baseline,
    {
      alpha: 359,
      beta: 38,
      gamma: -7,
      screenAngle: 0,
      alphaEnabled: true,
    },
  );
  assert.equal(state.calibrated, true);
  assert.equal(state.alphaStable, true);
  assert.equal(Object.isFrozen(state), true);
  assert.equal(Object.isFrozen(state.baseline), true);
  assert.equal(Object.isFrozen(state.targetDelta), true);
  assert.equal(Object.isFrozen(state.currentDelta), true);
});

test("explicit calibration is neutral and subsequent beta/gamma deltas map to X/Y", () => {
  const model = createGyroMotionModel();

  assert.equal(
    model.calibrate(
      createSample({
        alpha: 10,
        beta: 20,
        gamma: -10,
      }),
      0,
    ),
    undefined,
  );
  assert.equal(
    model.setTarget(
      createSample({
        alpha: 10,
        beta: 31.25,
        gamma: -2.5,
        timeStamp: 1_200,
      }),
      0,
    ),
    true,
  );

  const motion = model.step(50);

  assertClose(motion.rotateX, -0.29104184592364024);
  assertClose(motion.rotateY, 0.24253487160303355);
  assert.equal(motion.rotateZ, 0);
});

test("normalizes canonical screen angles and rotates device deltas by negative screen angle", () => {
  assert.equal(normalizeScreenAngle(0), 0);
  assert.equal(normalizeScreenAngle(90), 90);
  assert.equal(normalizeScreenAngle(180), 180);
  assert.equal(normalizeScreenAngle(270), 270);
  assert.equal(normalizeScreenAngle(-90), 270);
  assert.equal(normalizeScreenAngle(360), 0);

  assert.deepEqual(
    mapDeviceDeltaToScreen({
      deviceX: 10,
      deviceY: 4,
      screenAngle: 0,
    }),
    { screenX: 10, screenY: 4 },
  );
  assert.deepEqual(
    mapDeviceDeltaToScreen({
      deviceX: 10,
      deviceY: 4,
      screenAngle: 90,
    }),
    { screenX: 4, screenY: -10 },
  );
  assert.deepEqual(
    mapDeviceDeltaToScreen({
      deviceX: 10,
      deviceY: 4,
      screenAngle: 180,
    }),
    { screenX: -10, screenY: -4 },
  );
  assert.deepEqual(
    mapDeviceDeltaToScreen({
      deviceX: 10,
      deviceY: 4,
      screenAngle: 270,
    }),
    { screenX: -4, screenY: 10 },
  );
});

test("rejects screen angles that cannot resolve to a canonical quarter turn", () => {
  for (const angle of [
    45,
    -45,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    null,
    undefined,
  ]) {
    assert.throws(
      () => normalizeScreenAngle(angle),
      {
        name: "RangeError",
        message: "Screen angle must resolve to 0, 90, 180, or 270.",
      },
    );
  }
});

test("applies a continuous signed soft dead zone", () => {
  assert.equal(applySoftDeadZone(0, 1.25), 0);
  assert.equal(applySoftDeadZone(1.25, 1.25), 0);
  assert.equal(applySoftDeadZone(-1.25, 1.25), 0);
  assert.equal(applySoftDeadZone(1.5, 1.25), 0.25);
  assert.equal(applySoftDeadZone(-2, 1.25), -0.75);
  assertClose(applySoftDeadZone(1.250001, 1.25), 0.000001);
  assertClose(applySoftDeadZone(-1.250001, 1.25), -0.000001);
});

test("uses shortest circular angular deltas across the alpha wrap boundary", () => {
  const cases = [
    { baseline: 359, current: 0, expected: 1 },
    { baseline: 0, current: 359, expected: -1 },
    { baseline: 350, current: 10, expected: 20 },
    { baseline: 10, current: 350, expected: -20 },
    { baseline: 180, current: 181, expected: 1 },
    { baseline: 181, current: 180, expected: -1 },
  ];

  for (const { baseline, current, expected } of cases) {
    assert.equal(
      shortestAngularDelta(current, baseline),
      expected,
      `${baseline} → ${current}`,
    );
  }
});

test("maps filtered alpha through gain 0.015 without confusing it with filterWeight", () => {
  const model = createGyroMotionModel();

  model.setTarget(createSample({ alpha: 0 }), 0);
  model.setTarget(
    createSample({
      alpha: 31.25,
      timeStamp: 1_200,
    }),
    0,
  );

  const motion = model.step(50);
  const state = model.getState();

  assertClose(state.targetDelta.relativeAlpha, 30);
  assertClose(state.currentDelta.relativeAlpha, 7.276046148091007);
  assertClose(motion.rotateZ, 0.1091406922213651);
});

test("keeps X/Y active and forces Gyro Z to zero when alpha is unavailable", () => {
  const invalidAlphaValues = [
    null,
    undefined,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
    360,
  ];

  for (const alpha of invalidAlphaValues) {
    const model = createGyroMotionModel();

    model.setTarget({
      alpha,
      beta: 0,
      gamma: 0,
      timeStamp: 1_000,
    }, 0);
    assert.equal(
      model.setTarget({
        alpha,
        beta: 20,
        gamma: 20,
        timeStamp: 1_200,
      }, 0),
      true,
    );

    const motion = model.step(50);

    assert.notEqual(motion.rotateX, 0);
    assert.notEqual(motion.rotateY, 0);
    assert.equal(motion.rotateZ, 0);
    assertFiniteMotion(motion);
  }
});

test("invalid alpha after calibration clears Gyro Z without discarding X/Y target updates", () => {
  const model = createGyroMotionModel();

  model.setTarget(createSample({ alpha: 10 }), 0);
  model.setTarget(
    createSample({
      alpha: 30,
      timeStamp: 1_200,
    }),
    0,
  );
  assert.notEqual(model.step(50).rotateZ, 0);

  assert.equal(
    model.setTarget(
      createSample({
        alpha: Number.NaN,
        beta: 20,
        gamma: -20,
        timeStamp: 1_300,
      }),
      0,
    ),
    true,
  );

  const motion = model.step(16);

  assert.notEqual(motion.rotateX, 0);
  assert.notEqual(motion.rotateY, 0);
  assert.equal(motion.rotateZ, 0);
});

test("a rapid alpha jump disables only Gyro Z until recalibration", () => {
  const model = createGyroMotionModel();

  model.setTarget(createSample({ alpha: 0 }), 0);
  assert.equal(
    model.setTarget(
      createSample({
        alpha: 60,
        beta: 20,
        gamma: -20,
        timeStamp: 1_050,
      }),
      0,
    ),
    true,
  );

  let motion = model.step(50);

  assert.equal(model.getState().alphaStable, false);
  assert.notEqual(motion.rotateX, 0);
  assert.notEqual(motion.rotateY, 0);
  assert.equal(motion.rotateZ, 0);

  model.setTarget(
    createSample({
      alpha: 1,
      beta: 25,
      gamma: -25,
      timeStamp: 1_300,
    }),
    0,
  );
  motion = model.step(50);

  assert.equal(model.getState().alphaStable, false);
  assert.equal(motion.rotateZ, 0);

  model.reset();
  model.setTarget(
    createSample({
      alpha: 1,
      beta: 25,
      gamma: -25,
      timeStamp: 1_400,
    }),
    0,
  );
  assert.equal(model.getState().alphaStable, true);
});

test("time-based smoothing is sample-rate independent for equal elapsed time", () => {
  const highFrequency = createGyroMotionModel();
  const lowFrequency = createGyroMotionModel();

  for (const model of [highFrequency, lowFrequency]) {
    model.setTarget(createSample({ alpha: null }), 0);
    model.setTarget(
      createSample({
        alpha: null,
        beta: 31.25,
        timeStamp: 1_200,
      }),
      0,
    );
  }

  let highFrequencyMotion;

  for (let index = 0; index < 10; index += 1) {
    highFrequencyMotion = highFrequency.step(10);
  }

  let lowFrequencyMotion;

  for (let index = 0; index < 5; index += 1) {
    lowFrequencyMotion = lowFrequency.step(20);
  }

  assertClose(
    highFrequencyMotion.rotateX,
    lowFrequencyMotion.rotateX,
    1e-12,
  );
});

test("clamps each smoothing step deltaMs to 50ms", () => {
  const longStep = createGyroMotionModel();
  const clampedStep = createGyroMotionModel();

  for (const model of [longStep, clampedStep]) {
    model.setTarget(createSample(), 0);
    model.setTarget(
      createSample({
        beta: 31.25,
        timeStamp: 1_200,
      }),
      0,
    );
  }

  assert.deepEqual(longStep.step(500), clampedStep.step(50));
});

test("hard-clamps extreme positive and negative X/Y/Z outputs", () => {
  const positive = createGyroMotionModel();
  const negative = createGyroMotionModel();

  positive.setTarget(createSample({ alpha: 0 }), 0);
  positive.setTarget(
    createSample({
      alpha: 179,
      beta: -180,
      gamma: 180,
      timeStamp: 1_200,
    }),
    0,
  );

  negative.setTarget(createSample({ alpha: 0 }), 0);
  negative.setTarget(
    createSample({
      alpha: 181,
      beta: 179,
      gamma: -180,
      timeStamp: 1_200,
    }),
    0,
  );

  let positiveMotion;
  let negativeMotion;

  for (let index = 0; index < 100; index += 1) {
    positiveMotion = positive.step(50);
    negativeMotion = negative.step(50);
  }

  assert.deepEqual(positiveMotion, {
    rotateX: 2,
    rotateY: 3,
    rotateZ: 0.45,
  });
  assert.deepEqual(negativeMotion, {
    rotateX: -2,
    rotateY: -3,
    rotateZ: -0.45,
  });
});

test("invalid beta/gamma/timeStamp samples do not mutate target state", () => {
  const model = createGyroMotionModel();

  model.setTarget(createSample({ alpha: 20 }), 0);
  model.setTarget(
    createSample({
      alpha: 25,
      beta: 10,
      gamma: -10,
      timeStamp: 1_200,
    }),
    0,
  );

  for (const invalidSample of [
    createSample({ beta: Number.NaN, timeStamp: 1_300 }),
    createSample({ gamma: Number.POSITIVE_INFINITY, timeStamp: 1_300 }),
    createSample({ beta: null, timeStamp: 1_300 }),
    {
      alpha: null,
      beta: 0,
      timeStamp: 1_300,
    },
    {
      alpha: null,
      beta: 0,
      gamma: 0,
      timeStamp: Number.NaN,
    },
    null,
    undefined,
  ]) {
    const before = model.getState();

    assert.equal(model.setTarget(invalidSample, 0), false);
    assert.deepEqual(model.getState(), before);
  }
});

test("reset waits for the next valid sample and makes it the new neutral baseline", () => {
  const model = createGyroMotionModel();

  model.setTarget(
    createSample({
      alpha: 100,
      beta: 20,
      gamma: 10,
    }),
    0,
  );
  model.setTarget(
    createSample({
      alpha: 110,
      beta: 40,
      gamma: 30,
      timeStamp: 1_200,
    }),
    0,
  );
  model.step(50);

  model.reset();

  assert.deepEqual(model.getState(), {
    calibrated: false,
    baseline: null,
    targetDelta: {
      screenX: 0,
      screenY: 0,
      relativeAlpha: 0,
    },
    currentDelta: {
      screenX: 0,
      screenY: 0,
      relativeAlpha: 0,
    },
    alphaStable: false,
  });
  assert.equal(
    model.setTarget(
      createSample({
        alpha: 250,
        beta: -45,
        gamma: 18,
        timeStamp: 2_000,
      }),
      90,
    ),
    false,
  );
  assert.deepEqual(model.step(50), {
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  });
});

test("step remains finite for invalid time deltas and returns frozen snapshots", () => {
  const model = createGyroMotionModel();

  model.setTarget(createSample(), 0);
  model.setTarget(
    createSample({
      alpha: null,
      beta: 1_000_000,
      gamma: -1_000_000,
      timeStamp: 1_200,
    }),
    0,
  );

  for (const deltaMs of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    -100,
    0,
    50,
    500,
  ]) {
    const motion = model.step(deltaMs);

    assertFiniteMotion(motion);
    assert.equal(Object.isFrozen(motion), true);
  }
});

test("the pure motion module has no DOM, browser, GSAP, Card, or Domain dependency", async () => {
  const source = await readFile(
    new URL("../src/animations/gyroMotion.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /\b(?:window|document|DeviceOrientationEvent|gsap)\b|screen\s*\.|querySelector|addEventListener/,
  );
  assert.doesNotMatch(
    source,
    /cardView|cardTilt|cardAnimations|gameController|questionRepository|gameReducer|localGameSession|currentCardId|remainingIds/,
  );
  assert.doesNotMatch(source, /^\s*import\s/m);
});
