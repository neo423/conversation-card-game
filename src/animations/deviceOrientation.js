const DEFAULT_SAMPLE_TIMEOUT_MS = 1500;
const CANONICAL_SCREEN_ANGLES = new Set([0, 90, 180, 270]);
const RECALIBRATION_REASONS = new Set([
  "orientation-change",
  "visibility-resume",
  "manual",
  "sensor-resume",
]);

function createAccessResult(status, sensorAllowed) {
  return Object.freeze({
    status,
    sensorAllowed,
  });
}

function hasOrientationCapability(windowRef) {
  return (
    typeof windowRef?.DeviceOrientationEvent === "function" ||
    (windowRef !== null &&
      windowRef !== undefined &&
      "ondeviceorientation" in Object(windowRef))
  );
}

export async function requestDeviceOrientationAccess({
  windowRef,
  motionQuery,
}) {
  if (motionQuery?.matches === true) {
    return createAccessResult("reduced", false);
  }

  if (windowRef?.isSecureContext !== true) {
    return createAccessResult("insecure", false);
  }

  if (!hasOrientationCapability(windowRef)) {
    return createAccessResult("unsupported", false);
  }

  const OrientationEvent = windowRef.DeviceOrientationEvent;
  const requestPermission = OrientationEvent?.requestPermission;

  if (typeof requestPermission !== "function") {
    return createAccessResult("not-required", true);
  }

  try {
    const permission = await requestPermission.call(OrientationEvent);

    if (permission === "granted") {
      return createAccessResult("granted", true);
    }

    if (permission === "denied") {
      return createAccessResult("denied", false);
    }
  } catch {
    return createAccessResult("error", false);
  }

  return createAccessResult("error", false);
}

function normalizeAlpha(alpha) {
  if (!Number.isFinite(alpha) || alpha < 0 || alpha >= 360) {
    return null;
  }

  return alpha;
}

function normalizeScreenAngle(angle) {
  if (!Number.isFinite(angle)) {
    return 0;
  }

  const normalized = ((angle % 360) + 360) % 360;
  return CANONICAL_SCREEN_ANGLES.has(normalized) ? normalized : 0;
}

function assertSourceDependencies(windowRef, documentRef, timers) {
  if (
    typeof windowRef?.addEventListener !== "function" ||
    typeof windowRef?.removeEventListener !== "function"
  ) {
    throw new TypeError("windowRef must provide event listener methods.");
  }

  if (
    typeof documentRef?.addEventListener !== "function" ||
    typeof documentRef?.removeEventListener !== "function"
  ) {
    throw new TypeError("documentRef must provide event listener methods.");
  }

  if (
    typeof timers?.setTimeout !== "function" ||
    typeof timers?.clearTimeout !== "function"
  ) {
    throw new TypeError("timers must provide setTimeout and clearTimeout.");
  }
}

export function createDeviceOrientationSource({
  windowRef,
  documentRef,
  sampleTimeoutMs = DEFAULT_SAMPLE_TIMEOUT_MS,
  timers,
}) {
  assertSourceDependencies(windowRef, documentRef, timers);

  if (!Number.isFinite(sampleTimeoutMs) || sampleTimeoutMs < 0) {
    throw new RangeError("sampleTimeoutMs must be a non-negative number.");
  }

  const subscribers = new Set();
  const screenOrientation = windowRef.screen?.orientation;
  const usesScreenOrientation =
    typeof screenOrientation?.addEventListener === "function" &&
    typeof screenOrientation?.removeEventListener === "function";

  let active = false;
  let destroyed = false;
  let everStarted = false;
  let lifecycleAttached = false;
  let sensorAttached = false;
  let sensorAllowed = false;
  let visibilityPaused = false;
  let ready = false;
  let timeoutId = null;

  function emit(event) {
    if (destroyed) {
      return;
    }

    const frozenEvent = Object.freeze(event);

    for (const subscriber of [...subscribers]) {
      subscriber(frozenEvent);
    }
  }

  function emitStatus(status) {
    emit({
      type: "status",
      status,
    });
  }

  function emitRecalibration(reason) {
    emit({
      type: "recalibrate",
      reason,
    });
  }

  function clearSampleTimeout() {
    if (timeoutId === null) {
      return;
    }

    timers.clearTimeout(timeoutId);
    timeoutId = null;
  }

  function detachSensor() {
    if (!sensorAttached) {
      return;
    }

    windowRef.removeEventListener(
      "deviceorientation",
      handleDeviceOrientation,
    );
    sensorAttached = false;
  }

  function scheduleSampleTimeout() {
    clearSampleTimeout();

    if (!active || destroyed || !sensorAttached) {
      return;
    }

    timeoutId = timers.setTimeout(() => {
      timeoutId = null;

      if (!active || destroyed || !sensorAttached) {
        return;
      }

      detachSensor();
      ready = false;
      emitStatus("timed-out");
    }, sampleTimeoutMs);
  }

  function readScreenAngle() {
    const rawAngle = usesScreenOrientation
      ? screenOrientation.angle
      : windowRef.orientation;
    return normalizeScreenAngle(rawAngle);
  }

  function handleDeviceOrientation(event) {
    if (
      !active ||
      destroyed ||
      !sensorAttached ||
      !Number.isFinite(event?.beta) ||
      !Number.isFinite(event?.gamma)
    ) {
      return;
    }

    const sample = Object.freeze({
      alpha: normalizeAlpha(event.alpha),
      beta: event.beta,
      gamma: event.gamma,
      timeStamp: Number.isFinite(event.timeStamp) ? event.timeStamp : 0,
    });

    clearSampleTimeout();

    if (!ready) {
      ready = true;
      emitStatus("ready");
    }

    emit({
      type: "sample",
      sample,
      screenAngle: readScreenAngle(),
    });
    scheduleSampleTimeout();
  }

  function attachSensor() {
    if (
      sensorAttached ||
      destroyed ||
      !active ||
      !sensorAllowed ||
      documentRef.visibilityState === "hidden"
    ) {
      return;
    }

    windowRef.addEventListener(
      "deviceorientation",
      handleDeviceOrientation,
    );
    sensorAttached = true;
    ready = false;
    emitStatus("listening");
    scheduleSampleTimeout();
  }

  function handleOrientationChange() {
    if (!active || destroyed) {
      return;
    }

    ready = false;
    emitRecalibration("orientation-change");
    scheduleSampleTimeout();
  }

  function handleVisibilityChange() {
    if (!active || destroyed) {
      return;
    }

    if (documentRef.visibilityState === "hidden") {
      detachSensor();
      clearSampleTimeout();
      ready = false;
      if (!visibilityPaused) {
        visibilityPaused = true;
        emitStatus("hidden");
      }
      return;
    }

    if (!visibilityPaused) {
      return;
    }

    visibilityPaused = false;
    emitRecalibration("visibility-resume");
    attachSensor();
  }

  function attachLifecycle() {
    if (lifecycleAttached || destroyed) {
      return;
    }

    documentRef.addEventListener("visibilitychange", handleVisibilityChange);

    if (usesScreenOrientation) {
      screenOrientation.addEventListener("change", handleOrientationChange);
    } else {
      windowRef.addEventListener(
        "orientationchange",
        handleOrientationChange,
      );
    }

    lifecycleAttached = true;
  }

  function detachLifecycle() {
    if (!lifecycleAttached) {
      return;
    }

    documentRef.removeEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    if (usesScreenOrientation) {
      screenOrientation.removeEventListener(
        "change",
        handleOrientationChange,
      );
    } else {
      windowRef.removeEventListener(
        "orientationchange",
        handleOrientationChange,
      );
    }

    lifecycleAttached = false;
  }

  function start(accessResult) {
    if (destroyed) {
      return;
    }

    const nextSensorAllowed = accessResult?.sensorAllowed === true;

    if (
      active &&
      sensorAllowed === nextSensorAllowed &&
      (
        !sensorAllowed
        || sensorAttached
        || documentRef.visibilityState === "hidden"
      )
    ) {
      return;
    }

    const isResume =
      everStarted
      && (!active || (nextSensorAllowed && !sensorAttached));
    active = true;
    everStarted = true;
    sensorAllowed = nextSensorAllowed;
    attachLifecycle();

    if (documentRef.visibilityState === "hidden") {
      if (!visibilityPaused) {
        visibilityPaused = true;
        emitStatus("hidden");
      }
      return;
    }

    visibilityPaused = false;

    if (!sensorAllowed) {
      detachSensor();
      clearSampleTimeout();
      ready = false;
      return;
    }

    if (isResume) {
      emitRecalibration("sensor-resume");
    }

    attachSensor();
  }

  function stop() {
    if (
      destroyed ||
      (!active &&
        !sensorAttached &&
        !lifecycleAttached &&
        timeoutId === null)
    ) {
      return;
    }

    active = false;
    sensorAllowed = false;
    visibilityPaused = false;
    ready = false;
    detachSensor();
    clearSampleTimeout();
    detachLifecycle();
    emitStatus("stopped");
  }

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("listener must be a function.");
    }

    if (destroyed) {
      return () => {};
    }

    subscribers.add(listener);
    let subscribed = true;

    return () => {
      if (!subscribed) {
        return;
      }

      subscribed = false;
      subscribers.delete(listener);
    };
  }

  function recalibrate(reason = "manual") {
    if (!active || destroyed) {
      return;
    }

    ready = false;
    emitRecalibration(
      RECALIBRATION_REASONS.has(reason) ? reason : "manual",
    );

    if (sensorAllowed && !sensorAttached) {
      attachSensor();
    } else {
      scheduleSampleTimeout();
    }
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    stop();
    destroyed = true;
    subscribers.clear();
  }

  return Object.freeze({
    start,
    stop,
    subscribe,
    recalibrate,
    destroy,
  });
}
