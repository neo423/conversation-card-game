import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  calculateIdleFloat,
  createCardGyroFloat,
  selectCardMotionMode,
} from "../src/animations/cardGyroFloat.js";
import { createGyroMotionModel } from "../src/animations/gyroMotion.js";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";
import {
  createFakeMediaQueryList,
  createFakeOrientationSource,
  createFakeScheduler,
} from "./helpers/fakeMotionEnvironment.mjs";

const ACCESS = Object.freeze({
  granted: Object.freeze({ status: "granted", sensorAllowed: true }),
  denied: Object.freeze({ status: "denied", sensorAllowed: false }),
});

function createMotionModel(initialOutput = {}) {
  let output = {
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
    ...initialOutput,
  };
  const setTargetCalls = [];
  const stepCalls = [];
  let resetCount = 0;

  return {
    model: {
      setTarget(sample, screenAngle) {
        setTargetCalls.push({ sample, screenAngle });
        return true;
      },
      step(deltaMs) {
        stepCalls.push(deltaMs);
        return Object.freeze({ ...output });
      },
      reset() {
        resetCount += 1;
      },
    },
    setOutput(nextOutput) {
      output = { ...output, ...nextOutput };
    },
    setTargetCalls,
    stepCalls,
    get resetCount() {
      return resetCount;
    },
  };
}

function createDeferredGsap() {
  const fakeGsap = createFakeGsap();
  const pendingTweens = [];

  fakeGsap.gsap.getProperty = (target, property) =>
    fakeGsap.read(target)[property] ?? 0;
  fakeGsap.gsap.to = (target, vars) => {
    const targets = Array.isArray(target) ? target : [target];
    const record = {
      targets,
      vars: { ...vars },
      settled: false,
    };

    fakeGsap.toCalls.push(record);
    pendingTweens.push(record);

    return {
      kill() {
        if (record.settled) {
          return;
        }

        record.settled = true;
        record.vars.onInterrupt?.();
      },
    };
  };

  const complete = (record) => {
    if (!record || record.settled) {
      return;
    }

    record.settled = true;
    const styleVars = Object.fromEntries(
      Object.entries(record.vars).filter(([key]) => ![
        "duration",
        "ease",
        "onComplete",
        "onInterrupt",
        "onUpdate",
        "overwrite",
      ].includes(key)),
    );

    for (const target of record.targets) {
      Object.assign(target, styleVars);
    }
    fakeGsap.gsap.set(record.targets, styleVars);
    record.vars.onUpdate?.();
    record.vars.onComplete?.();
  };

  return {
    ...fakeGsap,
    completeNext() {
      complete(pendingTweens.find((record) => !record.settled));
    },
    completeAll() {
      for (const record of pendingTweens) {
        complete(record);
      }
    },
    get pendingCount() {
      return pendingTweens.filter((record) => !record.settled).length;
    },
  };
}

function createHarness({
  reduced = false,
  finePointer = false,
  output,
  deferredTransitions = false,
  motionModel,
  omitSourceRecalibrate = false,
} = {}) {
  const fakeGsap = deferredTransitions
    ? createDeferredGsap()
    : createFakeGsap();
  fakeGsap.gsap.getProperty ??= (target, property) =>
    fakeGsap.read(target)[property] ?? 0;
  const fakeScheduler = createFakeScheduler();
  const fakeSource = createFakeOrientationSource();
  if (omitSourceRecalibrate) {
    delete fakeSource.source.recalibrate;
  }
  const fakeModel = createMotionModel(output);
  const pointerCalls = [];
  let pointerEnabled = false;
  const pointerTilt = {
    setEnabled(enabled) {
      pointerEnabled = enabled;
      pointerCalls.push(enabled);
    },
    reset() {
      return Promise.resolve();
    },
    destroy() {},
  };
  const elements = {
    root: {},
    // Parallax goes through the inline style; mirror it into the same record.
    contactShadow: {
      style: {
        setProperty(name, value) {
          fakeGsap.gsap.set(elements.contactShadow, { [name]: value });
        },
      },
    },
    liftLayer: {},
    floatLayer: {},
    tiltLayer: {},
    inner: {},
  };
  const motionQuery = createFakeMediaQueryList(reduced);
  const finePointerQuery = createFakeMediaQueryList(finePointer);
  const runtime = createCardGyroFloat({
    gsap: fakeGsap.gsap,
    elements,
    pointerTilt,
    orientationSource: fakeSource.source,
    motionQuery,
    finePointerQuery,
    scheduler: fakeScheduler.scheduler,
    motionModel: motionModel ?? fakeModel.model,
  });

  return {
    runtime,
    elements,
    fakeGsap,
    fakeScheduler,
    fakeSource,
    fakeModel,
    pointerCalls,
    motionQuery,
    finePointerQuery,
    get pointerEnabled() {
      return pointerEnabled;
    },
  };
}

test("selects the four locked card motion modes", () => {
  assert.equal(selectCardMotionMode({
    reduced: true,
    finePointer: true,
    sensorReady: true,
  }), "stable");
  assert.equal(selectCardMotionMode({
    reduced: false,
    finePointer: true,
    sensorReady: true,
  }), "pointer-idle");
  assert.equal(selectCardMotionMode({
    reduced: false,
    finePointer: false,
    sensorReady: true,
  }), "gyro-idle");
  assert.equal(selectCardMotionMode({
    reduced: false,
    finePointer: false,
    sensorReady: false,
  }), "idle-only");
});

test("calculates finite deterministic multi-frequency Idle Float within bounds", () => {
  const first = calculateIdleFloat(12_345);
  const repeated = calculateIdleFloat(12_345);

  assert.deepEqual(first, repeated);
  assert.ok(Object.isFrozen(first));
  assert.notDeepEqual(first, calculateIdleFloat(12_345 + 4_900));
  assert.notDeepEqual(first, calculateIdleFloat(12_345 + 6_800));

  for (let elapsedMs = 0; elapsedMs <= 68_000; elapsedMs += 137) {
    const idle = calculateIdleFloat(elapsedMs);

    assert.ok(Number.isFinite(idle.translateY));
    assert.ok(Number.isFinite(idle.translateZ));
    assert.ok(Number.isFinite(idle.rotateZ));
    assert.ok(Math.abs(idle.translateY) <= 2);
    assert.ok(Math.abs(idle.translateZ) <= 1.25);
    assert.ok(Math.abs(idle.rotateZ) <= 0.12);
  }
});

test("sensor samples only update the model target and never write DOM", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.granted);
  harness.fakeGsap.setCalls.length = 0;
  harness.fakeGsap.toCalls.length = 0;

  for (let index = 0; index < 100; index += 1) {
    harness.fakeSource.emit({
      type: "sample",
      sample: {
        alpha: 12,
        beta: 38 + index,
        gamma: -7,
        timeStamp: index * 16,
      },
      screenAngle: 0,
    });
  }

  assert.equal(harness.fakeModel.setTargetCalls.length, 100);
  assert.equal(harness.fakeGsap.setCalls.length, 0);
  assert.equal(harness.fakeGsap.toCalls.length, 0);
  assert.equal(harness.fakeGsap.timelines.length, 0);
  assert.equal(harness.fakeScheduler.callbackCount, 1);
});

test("one tick writes Gyro X/Y only to Tilt and all Z to Float", () => {
  const harness = createHarness({
    output: {
      rotateX: 1.5,
      rotateY: -2.25,
      rotateZ: 0.45,
    },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 30, beta: 40, gamma: -4, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(1_250);

  const idle = calculateIdleFloat(1_250);
  const floatState = harness.fakeGsap.read(harness.elements.floatLayer);
  const tiltState = harness.fakeGsap.read(harness.elements.tiltLayer);

  assert.equal(floatState.y, idle.translateY);
  assert.equal(floatState.z, idle.translateZ);
  assert.equal(
    floatState.rotationZ,
    Math.min(0.6, Math.max(-0.6, 0.45 + idle.rotateZ)),
  );
  assert.equal(tiltState.rotationX, 1.5);
  assert.equal(tiltState.rotationY, -2.25);
  assert.equal(Object.hasOwn(tiltState, "rotationZ"), false);
});

test("combined Gyro and Idle rotateZ is clamped on Float only", () => {
  const harness = createHarness({
    output: {
      rotateX: 0,
      rotateY: 0,
      rotateZ: 10,
    },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 30, beta: 40, gamma: -4, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(2_000);

  assert.equal(
    harness.fakeGsap.read(harness.elements.floatLayer).rotationZ,
    0.6,
  );
  assert.equal(
    Object.hasOwn(
      harness.fakeGsap.read(harness.elements.tiltLayer),
      "rotationZ",
    ),
    false,
  );
});

test("missing alpha keeps Idle rotateZ alive without a Tilt Z write", () => {
  const harness = createHarness({
    output: {
      rotateX: 1,
      rotateY: 2,
      rotateZ: 0,
    },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: null, beta: 41, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(1_800);

  assert.equal(
    harness.fakeGsap.read(harness.elements.floatLayer).rotationZ,
    calculateIdleFloat(1_800).rotateZ,
  );
  assert.equal(
    Object.hasOwn(
      harness.fakeGsap.read(harness.elements.tiltLayer),
      "rotationZ",
    ),
    false,
  );
});

test("runtime never writes Root, Lift, or Inner and preserves a 180deg Flip", () => {
  const harness = createHarness({
    output: { rotateX: 2, rotateY: 3, rotateZ: 0.4 },
  });

  harness.fakeGsap.gsap.set(harness.elements.inner, { rotationY: 180 });
  harness.fakeGsap.setCalls.length = 0;
  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 30, beta: 50, gamma: 5, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(2_500);

  const writtenTargets = harness.fakeGsap.setCalls.flatMap(
    (call) => call.targets,
  );
  assert.equal(writtenTargets.includes(harness.elements.root), false);
  assert.equal(writtenTargets.includes(harness.elements.liftLayer), false);
  assert.equal(writtenTargets.includes(harness.elements.inner), false);
  assert.equal(
    harness.fakeGsap.read(harness.elements.inner).rotationY,
    180,
  );
});

test("shadow parallax is additive, bounded, and never changes frozen shadow state", () => {
  const harness = createHarness({
    output: { rotateX: 20, rotateY: -20, rotateZ: 0 },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: null, beta: 90, gamma: -90, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(1_000);

  const shadow = harness.fakeGsap.read(harness.elements.contactShadow);
  assert.equal(shadow["--card-shadow-parallax-x"], "1.5px");
  assert.equal(shadow["--card-shadow-parallax-y"], "-0.75px");
  assert.equal(
    shadow.translate,
    "var(--card-shadow-parallax-x) var(--card-shadow-parallax-y)",
  );
  for (const forbidden of ["filter", "width", "opacity", "scaleX", "scaleY"]) {
    assert.equal(Object.hasOwn(shadow, forbidden), false);
  }
});

test("Idle-only fallback needs no sensor and writes only Float", () => {
  const harness = createHarness();

  assert.equal(harness.runtime.enable(ACCESS.denied), "idle-only");
  assert.deepEqual(harness.fakeSource.startCalls, [ACCESS.denied]);
  harness.fakeScheduler.advanceBy(1_500);

  const floatState = harness.fakeGsap.read(harness.elements.floatLayer);
  assert.ok(Number.isFinite(floatState.y));
  assert.ok(Number.isFinite(floatState.z));
  assert.ok(Number.isFinite(floatState.rotationZ));
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.tiltLayer),
    {},
  );
});

test("stable mode creates no scheduler and leaves every layer neutral", () => {
  const harness = createHarness({ reduced: true });

  assert.equal(harness.runtime.enable(ACCESS.granted), "stable");
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeSource.startCalls.length, 0);
});

test("repeated enable keeps one scheduler, disable stops writes, and restart works", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.denied);
  harness.runtime.enable(ACCESS.denied);
  assert.equal(harness.fakeScheduler.callbackCount, 1);
  assert.equal(harness.fakeScheduler.addCount, 1);

  harness.fakeScheduler.advanceBy(1_000);
  const writeCount = harness.fakeGsap.setCalls.length;
  harness.runtime.disable();
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  harness.fakeScheduler.advanceBy(1_000);
  assert.ok(harness.fakeGsap.setCalls.length > writeCount);
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.floatLayer),
    {
      y: 0,
      z: 0,
      rotationZ: 0,
      willChange: "auto",
    },
  );
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.tiltLayer),
    {
      rotationX: 0,
      rotationY: 0,
      willChange: "auto",
    },
  );

  harness.runtime.enable(ACCESS.denied);
  assert.equal(harness.fakeScheduler.callbackCount, 1);
  assert.equal(harness.fakeScheduler.addCount, 2);
});

test("destroy permanently removes scheduler and source subscription", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.granted);
  harness.runtime.destroy();

  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeSource.subscriberCount, 0);
  assert.equal(harness.fakeSource.destroyCount, 1);

  const writeCount = harness.fakeGsap.setCalls.length;
  harness.fakeScheduler.advanceBy(1_000);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 0, beta: 0, gamma: 0, timeStamp: 0 },
    screenAngle: 0,
  });
  assert.equal(harness.fakeGsap.setCalls.length, writeCount);
  assert.equal(harness.runtime.enable(ACCESS.denied), "stable");
});

test("each active frame uses set only with no tween, timeline, or layout query", async () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.denied);
  harness.fakeScheduler.advanceBy(16);

  assert.equal(harness.fakeGsap.toCalls.length, 0);
  assert.equal(harness.fakeGsap.timelines.length, 0);

  const source = await readFile(
    new URL("../src/animations/cardGyroFloat.js", import.meta.url),
    "utf8",
  );
  for (const forbidden of [
    "querySelector",
    "getBoundingClientRect",
    "requestAnimationFrame",
    "Canvas",
    "WebGL",
  ]) {
    assert.equal(source.includes(forbidden), false);
  }
});

test("Homepage Hero stays motion-free while bootstrap owns one active-card runtime", async () => {
  const mainSource = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );

  assert.equal(
    mainSource.match(/createCardGyroFloat\s*\(/g)?.length,
    1,
  );
  assert.match(mainSource, /element:\s*cardElements\.root/);
});

test("manual fixture exposes query-driven development-only motion phases", async () => {
  const fixtureSource = await readFile(
    new URL(
      "./manual/premium-card-visual-fixture.mjs",
      import.meta.url,
    ),
    "utf8",
  );

  assert.match(
    fixtureSource,
    /from "\.\.\/\.\.\/src\/animations\/cardGyroFloat\.js"/,
  );
  for (const phase of [
    "idle-upper",
    "idle-lower",
    "gyro-tilt",
    "face-float",
  ]) {
    assert.match(fixtureSource, new RegExp(`"${phase}"`));
  }
  assert.match(fixtureSource, /__premiumCardMotionFixture/);
  assert.doesNotMatch(fixtureSource, /data-action="gyro"/);
});

test("fine pointer owns Tilt while Orientation Source stays lifecycle-only", () => {
  const harness = createHarness({
    finePointer: true,
    output: { rotateX: 2, rotateY: 3, rotateZ: 0.4 },
  });

  assert.equal(harness.runtime.enable(ACCESS.granted), "pointer-idle");
  assert.equal(harness.pointerEnabled, true);
  assert.deepEqual(harness.fakeSource.startCalls, [{
    status: "granted",
    sensorAllowed: false,
  }]);

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(16);

  assert.equal(harness.runtime.getMode(), "pointer-idle");
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.tiltLayer),
    {},
  );
});

test("coarse pointer selects Gyro only after a valid sensor sample", () => {
  const harness = createHarness();

  assert.equal(harness.runtime.enable(ACCESS.granted), "idle-only");
  assert.equal(harness.pointerEnabled, false);
  assert.deepEqual(harness.fakeSource.startCalls, [ACCESS.granted]);

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });

  assert.equal(harness.runtime.getMode(), "gyro-idle");
  assert.equal(harness.pointerEnabled, false);
});

test("runtime media arbitration switches one Tilt writer at a time", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  assert.equal(harness.runtime.getMode(), "gyro-idle");
  assert.equal(harness.pointerEnabled, false);

  harness.finePointerQuery.setMatches(true);
  assert.equal(harness.runtime.getMode(), "pointer-idle");
  assert.equal(harness.pointerEnabled, true);
  assert.equal(
    harness.fakeSource.startCalls.at(-1).sensorAllowed,
    false,
  );

  harness.finePointerQuery.setMatches(false);
  assert.equal(harness.runtime.getMode(), "idle-only");
  assert.equal(harness.pointerEnabled, false);
  assert.equal(
    harness.fakeSource.startCalls.at(-1).sensorAllowed,
    true,
  );

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 32 },
    screenAngle: 0,
  });
  assert.equal(harness.runtime.getMode(), "gyro-idle");
  assert.equal(harness.pointerEnabled, false);
});

test("Reduced Motion change immediately stabilizes every presentation layer", () => {
  const harness = createHarness({
    output: { rotateX: 2, rotateY: -3, rotateZ: 0.4 },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(800);
  harness.motionQuery.setMatches(true);

  assert.equal(harness.runtime.getMode(), "stable");
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.pointerEnabled, false);
  assert.equal(harness.fakeSource.stopCount, 1);
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.floatLayer),
    {
      y: 0,
      z: 0,
      rotationZ: 0,
      willChange: "auto",
    },
  );
  assert.deepEqual(
    harness.fakeGsap.read(harness.elements.tiltLayer),
    {
      rotationX: 0,
      rotationY: 0,
      willChange: "auto",
    },
  );
  assert.equal(
    harness.fakeGsap.read(harness.elements.contactShadow)[
      "--card-shadow-parallax-x"
    ],
    "0px",
  );

  harness.motionQuery.setMatches(false);
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 32 },
    screenAngle: 0,
  });
  assert.equal(harness.runtime.getMode(), "gyro-idle");
  assert.equal(harness.fakeScheduler.callbackCount, 1);
});

test("suspend resolves only after the 120ms neutral transition and preserves Flip", async () => {
  const harness = createHarness({
    finePointer: true,
    deferredTransitions: true,
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeGsap.gsap.set(harness.elements.tiltLayer, {
    rotationX: 1.5,
    rotationY: -2,
  });
  harness.fakeGsap.gsap.set(harness.elements.inner, {
    rotationY: 180,
  });
  harness.fakeScheduler.advanceBy(900);

  let resolved = false;
  const suspension = harness.runtime.suspend("flip").then(() => {
    resolved = true;
  });
  await Promise.resolve();

  assert.equal(resolved, false);
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.pointerEnabled, false);
  assert.ok(
    harness.fakeGsap.toCalls.some(
      (call) =>
        call.targets.includes(harness.elements.tiltLayer)
        && call.vars.duration === 0.12
        && call.vars.ease === "power2.out",
    ),
  );

  harness.fakeGsap.completeAll();
  await suspension;

  assert.equal(resolved, true);
  assert.equal(
    harness.fakeGsap.read(harness.elements.inner).rotationY,
    180,
  );
  assert.equal(
    harness.fakeGsap.read(harness.elements.floatLayer).rotationZ,
    0,
  );
  assert.equal(
    harness.fakeGsap.read(harness.elements.tiltLayer).rotationX,
    0,
  );
  assert.equal(
    harness.fakeGsap.read(harness.elements.contactShadow)[
      "--card-shadow-parallax-x"
    ],
    "0px",
  );
});

test("resume uses one 260ms ramp only after the final suspension reason", async () => {
  const harness = createHarness({
    deferredTransitions: true,
  });

  harness.runtime.enable(ACCESS.denied);
  const firstSuspend = harness.runtime.suspend("flip");
  harness.runtime.suspend("flip");
  harness.runtime.suspend("drag");
  harness.fakeGsap.completeAll();
  await firstSuspend;

  await harness.runtime.resume("flip");
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(
    harness.fakeGsap.toCalls.filter((call) => call.vars.duration === 0.26)
      .length,
    0,
  );

  const resume = harness.runtime.resume("drag");
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(
    harness.fakeGsap.toCalls.filter(
      (call) =>
        call.vars.duration === 0.26
        && call.vars.ease === "power2.out",
    ).length,
    1,
  );

  harness.fakeGsap.completeAll();
  await resume;
  assert.equal(harness.fakeScheduler.callbackCount, 1);
});

test("sensor targets may update while suspended without presentation writes", async () => {
  const harness = createHarness({
    deferredTransitions: true,
    output: { rotateX: 2, rotateY: 3, rotateZ: 0.4 },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  const suspension = harness.runtime.suspend("flip");
  harness.fakeGsap.completeAll();
  await suspension;
  const writeCount = harness.fakeGsap.setCalls.length;

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 20, beta: 55, gamma: 12, timeStamp: 32 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(100);

  assert.equal(harness.fakeModel.setTargetCalls.length, 2);
  assert.equal(harness.fakeGsap.setCalls.length, writeCount);
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.floatLayer).y, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationY, 0);
});

test("hidden stops writes, neutralizes presentation, and keeps Inner at 180deg", () => {
  const harness = createHarness({
    output: { rotateX: 1.5, rotateY: -2, rotateZ: 0.4 },
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 40, gamma: -3, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeGsap.gsap.set(harness.elements.inner, { rotationY: 180 });
  harness.fakeScheduler.advanceBy(500);
  harness.fakeSource.emit({ type: "status", status: "hidden" });

  const writeCount = harness.fakeGsap.setCalls.length;
  assert.equal(harness.runtime.getMode(), "stable");
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.floatLayer).y, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.floatLayer).rotationZ, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationX, 0);
  assert.equal(
    harness.fakeGsap.read(harness.elements.contactShadow)[
      "--card-shadow-parallax-y"
    ],
    "0px",
  );
  assert.equal(harness.fakeGsap.read(harness.elements.inner).rotationY, 180);

  harness.fakeScheduler.advanceBy(500);
  assert.equal(harness.fakeGsap.setCalls.length, writeCount);
});

test("visibility resume waits for a new neutral baseline before a 260ms restore", async () => {
  const model = createGyroMotionModel();
  const harness = createHarness({
    deferredTransitions: true,
    motionModel: model,
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 30, gamma: -5, timeStamp: 0 },
    screenAngle: 0,
  });
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 20, beta: 45, gamma: 10, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(50);

  harness.fakeSource.emit({ type: "status", status: "hidden" });
  harness.fakeSource.emit({
    type: "recalibrate",
    reason: "visibility-resume",
  });

  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeGsap.pendingCount, 0);
  assert.equal(model.getState().calibrated, false);

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 240, beta: 70, gamma: 25, timeStamp: 1_000 },
    screenAngle: 0,
  });

  assert.equal(model.getState().calibrated, true);
  assert.deepEqual(model.step(16), {
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  });
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(
    harness.fakeGsap.toCalls.filter((call) => call.vars.duration === 0.26)
      .length,
    1,
  );

  harness.fakeGsap.completeAll();
  await Promise.resolve();
  assert.equal(harness.fakeScheduler.callbackCount, 1);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationX, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationY, 0);
});

test("orientation change resets baseline and restores only after a new neutral sample", async () => {
  const model = createGyroMotionModel();
  const harness = createHarness({
    deferredTransitions: true,
    motionModel: model,
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 30, gamma: -5, timeStamp: 0 },
    screenAngle: 0,
  });
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 20, beta: 45, gamma: 10, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(50);

  harness.fakeSource.emit({
    type: "recalibrate",
    reason: "orientation-change",
  });

  assert.equal(model.getState().calibrated, false);
  assert.equal(harness.fakeScheduler.callbackCount, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationX, 0);

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 200, beta: 70, gamma: 25, timeStamp: 1_000 },
    screenAngle: 90,
  });

  assert.deepEqual(model.step(16), {
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  });
  assert.equal(
    harness.fakeGsap.toCalls.filter((call) => call.vars.duration === 0.26)
      .length,
    1,
  );

  harness.fakeGsap.completeAll();
  await Promise.resolve();
  assert.equal(harness.fakeScheduler.callbackCount, 1);
});

test("sensor timeout falls back to Idle and sensor-resume recalibrates", async () => {
  const model = createGyroMotionModel();
  const harness = createHarness({
    motionModel: model,
  });

  harness.runtime.enable(ACCESS.granted);
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 10, beta: 30, gamma: -5, timeStamp: 0 },
    screenAngle: 0,
  });
  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 20, beta: 45, gamma: 10, timeStamp: 16 },
    screenAngle: 0,
  });
  harness.fakeScheduler.advanceBy(50);
  assert.notEqual(
    harness.fakeGsap.read(harness.elements.tiltLayer).rotationY,
    0,
  );

  harness.fakeSource.emit({ type: "status", status: "timed-out" });
  await Promise.resolve();
  assert.equal(harness.runtime.getMode(), "idle-only");
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationX, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationY, 0);
  assert.equal(harness.fakeScheduler.callbackCount, 1);

  harness.fakeSource.emit({
    type: "recalibrate",
    reason: "sensor-resume",
  });
  assert.equal(model.getState().calibrated, false);
  assert.equal(harness.fakeScheduler.callbackCount, 0);

  harness.fakeSource.emit({
    type: "sample",
    sample: { alpha: 220, beta: 70, gamma: 25, timeStamp: 1_000 },
    screenAngle: 0,
  });

  assert.equal(harness.runtime.getMode(), "gyro-idle");
  assert.deepEqual(model.step(16), {
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  });
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationX, 0);
  assert.equal(harness.fakeGsap.read(harness.elements.tiltLayer).rotationY, 0);
  assert.equal(harness.fakeScheduler.callbackCount, 1);
});

test("repeated hidden and visible cycles keep one scheduler callback", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.denied);

  for (let index = 0; index < 3; index += 1) {
    harness.fakeSource.emit({ type: "status", status: "hidden" });
    assert.equal(harness.fakeScheduler.callbackCount, 0);

    harness.fakeSource.emit({
      type: "recalibrate",
      reason: "visibility-resume",
    });
    assert.equal(harness.fakeScheduler.callbackCount, 1);
  }

  assert.equal(harness.fakeScheduler.callbackCount, 1);
  assert.equal(harness.fakeScheduler.addCount, 4);
});

test("destroy removes media listeners and late visibility events cannot write", () => {
  const harness = createHarness({
    deferredTransitions: true,
  });

  harness.runtime.enable(ACCESS.denied);
  void harness.runtime.suspend("flip");
  harness.runtime.destroy();
  const writeCount = harness.fakeGsap.setCalls.length;

  assert.equal(harness.motionQuery.totalListenerCount(), 0);
  assert.equal(harness.finePointerQuery.totalListenerCount(), 0);
  harness.fakeSource.emit({ type: "status", status: "hidden" });
  harness.fakeSource.emit({
    type: "recalibrate",
    reason: "visibility-resume",
  });
  harness.motionQuery.setMatches(true);
  harness.finePointerQuery.setMatches(true);
  harness.fakeScheduler.advanceBy(500);
  harness.fakeGsap.completeAll();

  assert.equal(harness.fakeGsap.setCalls.length, writeCount);
  assert.equal(harness.fakeScheduler.callbackCount, 0);
});

test("explicit recalibration is delegated without adding browser lifecycle ownership", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.granted);
  harness.runtime.recalibrate("manual");

  assert.deepEqual(harness.fakeSource.recalibrateCalls, ["manual"]);
});

test("legacy development source without recalibrate stays fixture-compatible", () => {
  const harness = createHarness({
    omitSourceRecalibrate: true,
  });

  assert.equal(harness.runtime.enable(ACCESS.denied), "idle-only");
  assert.doesNotThrow(() => {
    harness.runtime.recalibrate("manual");
  });
});

test("a running float never writes will-change or an unchanged shadow again", () => {
  const harness = createHarness();

  harness.runtime.enable(ACCESS.denied);
  harness.fakeScheduler.advanceBy(100);
  const armed = harness.fakeGsap.setCalls.length;
  harness.fakeScheduler.advanceBy(2_000);
  const running = harness.fakeGsap.setCalls.slice(armed);

  assert.ok(running.length > 0);
  for (const { targets, vars } of running) {
    // Both would make GSAP read the computed style back on every frame.
    assert.equal(Object.hasOwn(vars, "willChange"), false);
    assert.equal(targets.includes(harness.elements.contactShadow), false);
  }
});

test("the float rests while the Card is off the table", () => {
  const harness = createHarness();

  harness.elements.root.hidden = true;
  harness.runtime.enable(ACCESS.denied);
  const before = harness.fakeGsap.setCalls.length;
  harness.fakeScheduler.advanceBy(1_000);
  assert.equal(harness.fakeGsap.setCalls.length, before);

  harness.elements.root.hidden = false;
  harness.fakeScheduler.advanceBy(100);
  assert.ok(harness.fakeGsap.setCalls.length > before);
});
