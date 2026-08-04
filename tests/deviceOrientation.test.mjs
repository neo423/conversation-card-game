import assert from "node:assert/strict";
import test from "node:test";

import {
  createDeviceOrientationSource,
  requestDeviceOrientationAccess,
} from "../src/animations/deviceOrientation.js";
import { createGyroMotionModel } from "../src/animations/gyroMotion.js";
import { createFakeMotionEnvironment } from "./helpers/fakeMotionEnvironment.mjs";

const ACCESS_GRANTED = Object.freeze({
  status: "granted",
  sensorAllowed: true,
});

function collectSourceEvents(source) {
  const events = [];
  const unsubscribe = source.subscribe((event) => {
    events.push(event);
  });
  return { events, unsubscribe };
}

test("module imports in Node without browser globals or an automatic permission request", () => {
  const environment = createFakeMotionEnvironment({
    permissionHandler: async () => "granted",
  });

  assert.equal(typeof requestDeviceOrientationAccess, "function");
  assert.equal(typeof createDeviceOrientationSource, "function");
  assert.equal(environment.permissionCalls.length, 0);
});

test("permission adapter returns reduced before capability or permission checks", async () => {
  const environment = createFakeMotionEnvironment({
    secure: false,
    reducedMotion: true,
    permissionHandler: async () => "granted",
  });

  const result = await requestDeviceOrientationAccess(environment);

  assert.deepEqual(result, {
    status: "reduced",
    sensorAllowed: false,
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(environment.permissionCalls.length, 0);
});

test("permission adapter returns insecure without requesting permission", async () => {
  const environment = createFakeMotionEnvironment({
    secure: false,
    permissionHandler: async () => "granted",
  });

  assert.deepEqual(await requestDeviceOrientationAccess(environment), {
    status: "insecure",
    sensorAllowed: false,
  });
  assert.equal(environment.permissionCalls.length, 0);
});

test("permission adapter returns unsupported when no orientation capability exists", async () => {
  const environment = createFakeMotionEnvironment({
    orientationCapability: "none",
  });

  assert.deepEqual(await requestDeviceOrientationAccess(environment), {
    status: "unsupported",
    sensorAllowed: false,
  });
});

test("permission adapter maps an explicit granted response and calls the static API with no arguments", async () => {
  const environment = createFakeMotionEnvironment({
    permissionHandler: async () => "granted",
  });

  assert.deepEqual(await requestDeviceOrientationAccess(environment), {
    status: "granted",
    sensorAllowed: true,
  });
  assert.equal(environment.permissionCalls.length, 1);
  assert.deepEqual(environment.permissionCalls[0].args, []);
  assert.equal(
    environment.permissionCalls[0].receiver,
    environment.windowRef.DeviceOrientationEvent,
  );
});

test("permission adapter maps an explicit denied response", async () => {
  const environment = createFakeMotionEnvironment({
    permissionHandler: async () => "denied",
  });

  assert.deepEqual(await requestDeviceOrientationAccess(environment), {
    status: "denied",
    sensorAllowed: false,
  });
});

test("permission adapter contains unknown responses and rejected requests as error fallbacks", async () => {
  const unknownEnvironment = createFakeMotionEnvironment({
    permissionHandler: async () => "prompt",
  });
  const rejectedEnvironment = createFakeMotionEnvironment({
    permissionHandler: async () => {
      throw new Error("permission transport failed");
    },
  });

  assert.deepEqual(
    await requestDeviceOrientationAccess(unknownEnvironment),
    {
      status: "error",
      sensorAllowed: false,
    },
  );
  assert.deepEqual(
    await requestDeviceOrientationAccess(rejectedEnvironment),
    {
      status: "error",
      sensorAllowed: false,
    },
  );
});

test("permission adapter allows direct constructor and event-property capabilities without prompting", async () => {
  const constructorEnvironment = createFakeMotionEnvironment();
  const propertyEnvironment = createFakeMotionEnvironment({
    orientationCapability: "property",
  });

  assert.deepEqual(
    await requestDeviceOrientationAccess(constructorEnvironment),
    {
      status: "not-required",
      sensorAllowed: true,
    },
  );
  assert.deepEqual(
    await requestDeviceOrientationAccess(propertyEnvironment),
    {
      status: "not-required",
      sensorAllowed: true,
    },
  );
});

test("orientation source emits listening, ready, and a frozen plain sample with current screen angle", () => {
  const environment = createFakeMotionEnvironment({
    screenAngle: 270,
  });
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);
  const rawEvent = environment.emitOrientation;

  source.start(ACCESS_GRANTED);
  const dispatchedEvent = rawEvent({
    alpha: 1,
    beta: 38,
    gamma: -7,
    timeStamp: 25,
    ignoredBrowserField: "not forwarded",
  });

  assert.deepEqual(events, [
    { type: "status", status: "listening" },
    { type: "status", status: "ready" },
    {
      type: "sample",
      sample: {
        alpha: 1,
        beta: 38,
        gamma: -7,
        timeStamp: 25,
      },
      screenAngle: 270,
    },
  ]);
  assert.notEqual(events[2].sample, dispatchedEvent);
  assert.equal(Object.isFrozen(events[2]), true);
  assert.equal(Object.isFrozen(events[2].sample), true);
  assert.equal(environment.pendingTimerCount, 1);
});

test("orientation source rejects invalid beta or gamma without emitting ready or sample", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  for (const sample of [
    { beta: null, gamma: 0 },
    { beta: undefined, gamma: 0 },
    { beta: Number.NaN, gamma: 0 },
    { beta: Number.POSITIVE_INFINITY, gamma: 0 },
    { beta: 0, gamma: null },
    { beta: 0, gamma: Number.NEGATIVE_INFINITY },
  ]) {
    environment.emitOrientation(sample);
  }

  assert.deepEqual(events, [{ type: "status", status: "listening" }]);
  assert.equal(environment.pendingTimerCount, 1);
});

test("orientation source normalizes missing or invalid alpha to null while preserving X/Y samples", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  for (const alpha of [
    undefined,
    null,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
    360,
    361,
  ]) {
    environment.emitOrientation({
      alpha,
      beta: 12,
      gamma: -3,
    });
  }
  environment.emitOrientation({ beta: 12, gamma: -3 });

  const sampleEvents = events.filter((event) => event.type === "sample");
  assert.equal(sampleEvents.length, 8);
  assert.deepEqual(
    sampleEvents.map((event) => event.sample.alpha),
    [null, null, null, null, null, null, null, null],
  );
  assert.ok(
    sampleEvents.every(
      (event) =>
        event.sample.beta === 12 &&
        event.sample.gamma === -3 &&
        Number.isFinite(event.sample.timeStamp),
    ),
  );
});

test("orientation source times out after 1500ms and removes only its sensor listener", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);

  environment.advanceBy(1499);
  assert.equal(events.at(-1).status, "listening");
  environment.advanceBy(1);

  assert.equal(events.at(-1).status, "timed-out");
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);
  assert.equal(environment.documentRef.listenerCount("visibilitychange"), 1);
  assert.equal(environment.pendingTimerCount, 0);
});

test("starting after timeout emits sensor-resume recalibration and creates one new timeout", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  environment.advanceBy(1500);
  source.start(ACCESS_GRANTED);

  assert.deepEqual(events.slice(-2), [
    { type: "recalibrate", reason: "sensor-resume" },
    { type: "status", status: "listening" },
  ]);
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);
  assert.equal(environment.pendingTimerCount, 1);
});

test("a valid stream re-arms the 1500ms watchdog and a later interruption can restart cleanly", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  environment.advanceBy(1000);
  environment.emitOrientation({
    alpha: 4,
    beta: 10,
    gamma: -2,
  });
  environment.advanceBy(1499);

  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);
  assert.notEqual(events.at(-1).status, "timed-out");

  environment.advanceBy(1);
  assert.equal(events.at(-1).status, "timed-out");
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);

  source.start(ACCESS_GRANTED);
  assert.deepEqual(events.slice(-2), [
    { type: "recalibrate", reason: "sensor-resume" },
    { type: "status", status: "listening" },
  ]);
  assert.equal(environment.pendingTimerCount, 1);
});

test("repeated start while active does not duplicate listeners, status, or timers", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  source.start(ACCESS_GRANTED);
  source.start(ACCESS_GRANTED);

  assert.deepEqual(events, [{ type: "status", status: "listening" }]);
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);
  assert.equal(environment.documentRef.listenerCount("visibilitychange"), 1);
  assert.equal(environment.pendingTimerCount, 1);
});

test("screen orientation change requests recalibration and subsequent samples use the new angle", () => {
  const environment = createFakeMotionEnvironment({
    screenAngle: 0,
  });
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  environment.emitOrientation({ alpha: 4, beta: 1, gamma: 2 });
  environment.setScreenAngle(90);
  environment.emitOrientation({ alpha: 5, beta: 3, gamma: 4 });

  const recalibrationEvent = events.find(
    (event) => event.type === "recalibrate",
  );
  const sampleEvents = events.filter((event) => event.type === "sample");

  assert.deepEqual(recalibrationEvent, {
    type: "recalibrate",
    reason: "orientation-change",
  });
  assert.equal(sampleEvents.at(-1).screenAngle, 90);
});

test("window orientationchange is used when Screen Orientation API is unavailable", () => {
  const environment = createFakeMotionEnvironment({
    hasScreenOrientation: false,
    screenAngle: 0,
  });
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  assert.equal(environment.windowRef.listenerCount("orientationchange"), 1);
  environment.setScreenAngle(-90);
  environment.emitOrientation({ alpha: 0, beta: 1, gamma: 2 });

  assert.ok(
    events.some(
      (event) =>
        event.type === "recalibrate" &&
        event.reason === "orientation-change",
    ),
  );
  assert.equal(
    events.findLast((event) => event.type === "sample").screenAngle,
    270,
  );
});

test("hidden visibility pauses sensing and visible resume recalibrates before listening", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  environment.setVisibility("hidden");

  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);
  assert.equal(environment.pendingTimerCount, 0);
  assert.deepEqual(events.at(-1), {
    type: "status",
    status: "hidden",
  });
  environment.emitOrientation({ alpha: 0, beta: 1, gamma: 2 });
  assert.equal(events.filter((event) => event.type === "sample").length, 0);

  environment.setVisibility("visible");

  assert.deepEqual(events.slice(-2), [
    { type: "recalibrate", reason: "visibility-resume" },
    { type: "status", status: "listening" },
  ]);
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);
  assert.equal(environment.pendingTimerCount, 1);
});

test("manual recalibration emits the fixed manual reason", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  source.recalibrate();

  assert.deepEqual(events.at(-1), {
    type: "recalibrate",
    reason: "manual",
  });
});

test("explicit recalibration preserves a supported lifecycle reason", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  source.recalibrate("sensor-resume");

  assert.deepEqual(events.at(-1), {
    type: "recalibrate",
    reason: "sensor-resume",
  });
});

test("stop is idempotent, removes all lifecycle resources, and restart signals sensor-resume", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  source.stop();
  source.stop();

  assert.equal(environment.windowRef.totalListenerCount(), 0);
  assert.equal(environment.documentRef.totalListenerCount(), 0);
  assert.equal(environment.windowRef.screen.orientation.totalListenerCount(), 0);
  assert.equal(environment.pendingTimerCount, 0);
  assert.equal(
    events.filter(
      (event) => event.type === "status" && event.status === "stopped",
    ).length,
    1,
  );

  source.start(ACCESS_GRANTED);
  assert.deepEqual(events.slice(-2), [
    { type: "recalibrate", reason: "sensor-resume" },
    { type: "status", status: "listening" },
  ]);
});

test("an access denial starts visibility-only lifecycle without sensor or timeout", () => {
  const environment = createFakeMotionEnvironment({
    permissionHandler: async () => "granted",
  });
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start({ status: "denied", sensorAllowed: false });

  assert.deepEqual(events, []);
  assert.equal(environment.permissionCalls.length, 0);
  assert.equal(environment.windowRef.totalListenerCount(), 0);
  assert.equal(environment.documentRef.listenerCount("visibilitychange"), 1);
  assert.equal(environment.pendingTimerCount, 0);

  environment.setVisibility("hidden");
  assert.deepEqual(events.at(-1), {
    type: "status",
    status: "hidden",
  });

  environment.setVisibility("visible");
  assert.deepEqual(events.at(-1), {
    type: "recalibrate",
    reason: "visibility-resume",
  });
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);
  assert.equal(environment.pendingTimerCount, 0);
});

test("repeated hidden and visible cycles never duplicate lifecycle or sensor resources", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);

  for (let index = 0; index < 3; index += 1) {
    environment.setVisibility("hidden");
    assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);
    assert.equal(environment.pendingTimerCount, 0);

    environment.setVisibility("visible");
    assert.equal(environment.windowRef.listenerCount("deviceorientation"), 1);
    assert.equal(environment.documentRef.listenerCount("visibilitychange"), 1);
    assert.equal(
      environment.windowRef.screen.orientation.listenerCount("change"),
      1,
    );
    assert.equal(environment.pendingTimerCount, 1);
  }

  assert.equal(
    events.filter(
      (event) => event.type === "status" && event.status === "hidden",
    ).length,
    3,
  );
  assert.equal(
    events.filter(
      (event) =>
        event.type === "recalibrate"
        && event.reason === "visibility-resume",
    ).length,
    3,
  );
});

test("starting while hidden emits the production hidden status without sensor work", () => {
  const environment = createFakeMotionEnvironment({
    visibilityState: "hidden",
  });
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);

  assert.deepEqual(events, [{
    type: "status",
    status: "hidden",
  }]);
  assert.equal(environment.windowRef.listenerCount("deviceorientation"), 0);
  assert.equal(environment.documentRef.listenerCount("visibilitychange"), 1);
  assert.equal(environment.pendingTimerCount, 0);
});

test("unsubscribe is idempotent and listener removal does not corrupt current dispatch", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const firstEvents = [];
  const secondEvents = [];
  let unsubscribeFirst;

  unsubscribeFirst = source.subscribe((event) => {
    firstEvents.push(event);
    unsubscribeFirst();
  });
  source.subscribe((event) => {
    secondEvents.push(event);
  });

  source.start(ACCESS_GRANTED);
  environment.emitOrientation({ alpha: 0, beta: 1, gamma: 2 });
  unsubscribeFirst();

  assert.equal(firstEvents.length, 1);
  assert.equal(secondEvents.length, 3);
});

test("destroy is idempotent and all late timer, sensor, and lifecycle events are no-ops", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const { events } = collectSourceEvents(source);

  source.start(ACCESS_GRANTED);
  source.destroy();
  const eventCountAfterDestroy = events.length;
  source.destroy();
  source.start(ACCESS_GRANTED);
  source.recalibrate();
  environment.advanceBy(1500);
  environment.emitOrientation({ alpha: 0, beta: 1, gamma: 2 });
  environment.setScreenAngle(90);
  environment.setVisibility("hidden");
  environment.setVisibility("visible");

  assert.equal(events.length, eventCountAfterDestroy);
  assert.equal(environment.windowRef.totalListenerCount(), 0);
  assert.equal(environment.documentRef.totalListenerCount(), 0);
  assert.equal(environment.windowRef.screen.orientation.totalListenerCount(), 0);
  assert.equal(environment.pendingTimerCount, 0);
});

test("source recalibration event lets the pure model recover alpha stability on the next sample", () => {
  const environment = createFakeMotionEnvironment();
  const source = createDeviceOrientationSource(environment);
  const model = createGyroMotionModel();

  source.subscribe((event) => {
    if (event.type === "recalibrate") {
      model.reset();
    } else if (event.type === "sample") {
      model.setTarget(event.sample, event.screenAngle);
    }
  });

  source.start(ACCESS_GRANTED);
  environment.emitOrientation({
    alpha: 0,
    beta: 38,
    gamma: -7,
    timeStamp: 0,
  });
  environment.emitOrientation({
    alpha: 90,
    beta: 40,
    gamma: -5,
    timeStamp: 20,
  });
  assert.equal(model.getState().alphaStable, false);

  environment.setScreenAngle(90);
  environment.emitOrientation({
    alpha: 90,
    beta: 40,
    gamma: -5,
    timeStamp: 40,
  });

  assert.equal(model.getState().alphaStable, true);
  assert.deepEqual(model.getState().targetDelta, {
    screenX: 0,
    screenY: 0,
    relativeAlpha: 0,
  });
});
