const DEFAULT_DEAD_ZONE_DEG = 1.25;
const DEFAULT_SMOOTHING_TIME_CONSTANT_MS = 180;
const MAX_STEP_DELTA_MS = 50;

const ROTATE_X_GAIN = -0.12;
const ROTATE_Y_GAIN = 0.16;
const ROTATE_Z_GAIN = 0.015;

const MAX_ROTATE_X = 2;
const MAX_ROTATE_Y = 3;
const MAX_ROTATE_Z = 0.45;

const ALPHA_INSTABILITY_WINDOW_MS = 100;
const ALPHA_INSTABILITY_DELTA_DEG = 45;
const SNAP_DELTA_DEG = 0.002;

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidAlpha(value) {
  return isFiniteNumber(value) && value >= 0 && value < 360;
}

function isValidSample(sample) {
  return (
    sample !== null
    && typeof sample === "object"
    && isFiniteNumber(sample.beta)
    && isFiniteNumber(sample.gamma)
    && isFiniteNumber(sample.timeStamp)
  );
}

function createDelta({
  screenX = 0,
  screenY = 0,
  relativeAlpha = 0,
} = {}) {
  return {
    screenX: normalizeZero(screenX),
    screenY: normalizeZero(screenY),
    relativeAlpha: normalizeZero(relativeAlpha),
  };
}

function freezeDelta(delta) {
  return Object.freeze(createDelta(delta));
}

function smoothValue(current, target, filterWeight) {
  const next = current + (target - current) * filterWeight;

  if (Math.abs(target - next) < SNAP_DELTA_DEG) {
    return target;
  }

  return normalizeZero(next);
}

/**
 * Resolve an angle to a canonical clockwise quarter turn.
 *
 * @param {number} angle
 * @returns {0|90|180|270}
 */
export function normalizeScreenAngle(angle) {
  if (!isFiniteNumber(angle)) {
    throw new RangeError(
      "Screen angle must resolve to 0, 90, 180, or 270.",
    );
  }

  const normalized = normalizeZero(((angle % 360) + 360) % 360);

  if (![0, 90, 180, 270].includes(normalized)) {
    throw new RangeError(
      "Screen angle must resolve to 0, 90, 180, or 270.",
    );
  }

  return normalized;
}

/**
 * Return the signed shortest circular delta from baseline to current.
 *
 * @param {number} current
 * @param {number} baseline
 * @returns {number}
 */
export function shortestAngularDelta(current, baseline) {
  if (!isFiniteNumber(current) || !isFiniteNumber(baseline)) {
    throw new TypeError("Angles must be finite numbers.");
  }

  return normalizeZero(((current - baseline + 540) % 360) - 180);
}

/**
 * Remove low-amplitude input without creating a discontinuity at the boundary.
 *
 * @param {number} value
 * @param {number} deadZoneDeg
 * @returns {number}
 */
export function applySoftDeadZone(value, deadZoneDeg) {
  if (!isFiniteNumber(value)) {
    throw new TypeError("Dead-zone input must be a finite number.");
  }

  if (!isFiniteNumber(deadZoneDeg) || deadZoneDeg < 0) {
    throw new RangeError(
      "Dead-zone degrees must be a finite non-negative number.",
    );
  }

  const magnitude = Math.abs(value);

  if (magnitude <= deadZoneDeg) {
    return 0;
  }

  return normalizeZero(
    Math.sign(value) * (magnitude - deadZoneDeg),
  );
}

/**
 * Rotate a relative device vector by the negative canonical screen angle.
 *
 * @param {{
 *   deviceX: number,
 *   deviceY: number,
 *   screenAngle: number
 * }} options
 * @returns {{screenX:number, screenY:number}}
 */
export function mapDeviceDeltaToScreen({
  deviceX,
  deviceY,
  screenAngle,
}) {
  if (!isFiniteNumber(deviceX) || !isFiniteNumber(deviceY)) {
    throw new TypeError("Device deltas must be finite numbers.");
  }

  switch (normalizeScreenAngle(screenAngle)) {
    case 0:
      return {
        screenX: deviceX,
        screenY: deviceY,
      };
    case 90:
      return {
        screenX: normalizeZero(deviceY),
        screenY: normalizeZero(-deviceX),
      };
    case 180:
      return {
        screenX: normalizeZero(-deviceX),
        screenY: normalizeZero(-deviceY),
      };
    case 270:
      return {
        screenX: normalizeZero(-deviceY),
        screenY: normalizeZero(deviceX),
      };
    default:
      throw new RangeError(
        "Screen angle must resolve to 0, 90, 180, or 270.",
      );
  }
}

/**
 * Create a deterministic, presentation-only orientation model.
 *
 * @param {{
 *   deadZoneDeg?: number,
 *   smoothingTimeConstantMs?: number
 * }} options
 */
export function createGyroMotionModel({
  deadZoneDeg = DEFAULT_DEAD_ZONE_DEG,
  smoothingTimeConstantMs = DEFAULT_SMOOTHING_TIME_CONSTANT_MS,
} = {}) {
  if (!isFiniteNumber(deadZoneDeg) || deadZoneDeg < 0) {
    throw new RangeError(
      "deadZoneDeg must be a finite non-negative number.",
    );
  }

  if (
    !isFiniteNumber(smoothingTimeConstantMs)
    || smoothingTimeConstantMs <= 0
  ) {
    throw new RangeError(
      "smoothingTimeConstantMs must be a finite positive number.",
    );
  }

  let baseline = null;
  let targetDelta = createDelta();
  let currentDelta = createDelta();
  let alphaStable = false;
  let lastAlpha = null;
  let lastAlphaTimeStamp = null;

  const resetDeltaState = () => {
    targetDelta = createDelta();
    currentDelta = createDelta();
  };

  const calibrate = (sample, screenAngle) => {
    if (!isValidSample(sample)) {
      return;
    }

    const canonicalAngle = normalizeScreenAngle(screenAngle);
    const alphaEnabled = isValidAlpha(sample.alpha);

    baseline = Object.freeze({
      alpha: alphaEnabled ? sample.alpha : null,
      beta: sample.beta,
      gamma: sample.gamma,
      screenAngle: canonicalAngle,
      alphaEnabled,
    });
    alphaStable = alphaEnabled;
    lastAlpha = alphaEnabled ? sample.alpha : null;
    lastAlphaTimeStamp = alphaEnabled ? sample.timeStamp : null;
    resetDeltaState();
  };

  const setTarget = (sample, screenAngle) => {
    if (!isValidSample(sample)) {
      return false;
    }

    const canonicalAngle = normalizeScreenAngle(screenAngle);

    if (baseline === null) {
      calibrate(sample, canonicalAngle);
      return false;
    }

    const relativeBeta = shortestAngularDelta(
      sample.beta,
      baseline.beta,
    );
    const relativeGamma = sample.gamma - baseline.gamma;
    const screenDelta = mapDeviceDeltaToScreen({
      deviceX: relativeGamma,
      deviceY: relativeBeta,
      screenAngle: canonicalAngle,
    });
    let relativeAlpha = 0;
    let forceAlphaNeutral = !baseline.alphaEnabled || !alphaStable;

    if (
      baseline.alphaEnabled
      && alphaStable
      && isValidAlpha(sample.alpha)
    ) {
      const elapsedSinceLastAlpha =
        sample.timeStamp - lastAlphaTimeStamp;
      const sampleAlphaDelta = shortestAngularDelta(
        sample.alpha,
        lastAlpha,
      );

      if (
        elapsedSinceLastAlpha >= 0
        && elapsedSinceLastAlpha <= ALPHA_INSTABILITY_WINDOW_MS
        && Math.abs(sampleAlphaDelta) > ALPHA_INSTABILITY_DELTA_DEG
      ) {
        alphaStable = false;
        forceAlphaNeutral = true;
      } else {
        relativeAlpha = applySoftDeadZone(
          shortestAngularDelta(sample.alpha, baseline.alpha),
          deadZoneDeg,
        );
        lastAlpha = sample.alpha;
        lastAlphaTimeStamp = sample.timeStamp;
      }
    } else if (baseline.alphaEnabled && alphaStable) {
      forceAlphaNeutral = true;
    }

    targetDelta = createDelta({
      screenX: applySoftDeadZone(
        screenDelta.screenX,
        deadZoneDeg,
      ),
      screenY: applySoftDeadZone(
        screenDelta.screenY,
        deadZoneDeg,
      ),
      relativeAlpha,
    });

    if (forceAlphaNeutral) {
      currentDelta = createDelta({
        ...currentDelta,
        relativeAlpha: 0,
      });
    }

    return true;
  };

  const step = (deltaMs) => {
    const clampedDeltaMs =
      isFiniteNumber(deltaMs) && deltaMs > 0
        ? Math.min(deltaMs, MAX_STEP_DELTA_MS)
        : 0;
    const filterWeight =
      1
      - Math.exp(
        -clampedDeltaMs / smoothingTimeConstantMs,
      );

    currentDelta = createDelta({
      screenX: smoothValue(
        currentDelta.screenX,
        targetDelta.screenX,
        filterWeight,
      ),
      screenY: smoothValue(
        currentDelta.screenY,
        targetDelta.screenY,
        filterWeight,
      ),
      relativeAlpha: smoothValue(
        currentDelta.relativeAlpha,
        targetDelta.relativeAlpha,
        filterWeight,
      ),
    });

    return Object.freeze({
      rotateX: normalizeZero(
        clamp(
          currentDelta.screenY * ROTATE_X_GAIN,
          -MAX_ROTATE_X,
          MAX_ROTATE_X,
        ),
      ),
      rotateY: normalizeZero(
        clamp(
          currentDelta.screenX * ROTATE_Y_GAIN,
          -MAX_ROTATE_Y,
          MAX_ROTATE_Y,
        ),
      ),
      rotateZ: normalizeZero(
        clamp(
          currentDelta.relativeAlpha * ROTATE_Z_GAIN,
          -MAX_ROTATE_Z,
          MAX_ROTATE_Z,
        ),
      ),
    });
  };

  const reset = () => {
    baseline = null;
    alphaStable = false;
    lastAlpha = null;
    lastAlphaTimeStamp = null;
    resetDeltaState();
  };

  const getState = () => Object.freeze({
    calibrated: baseline !== null,
    baseline,
    targetDelta: freezeDelta(targetDelta),
    currentDelta: freezeDelta(currentDelta),
    alphaStable,
  });

  return Object.freeze({
    calibrate,
    setTarget,
    step,
    reset,
    getState,
  });
}
