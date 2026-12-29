const TAU = Math.PI * 2;

const IDLE_LIMITS = Object.freeze({
  translateY: 2,
  translateZ: 1.25,
  rotateZ: 0.12,
});
const GYRO_LIMITS = Object.freeze({
  rotateX: 2,
  rotateY: 3,
});
const COMBINED_ROTATE_Z_LIMIT = 0.6;
const SHADOW_LIMITS = Object.freeze({
  x: 1.5,
  y: 0.75,
});
const SHADOW_TRANSLATE =
  "var(--card-shadow-parallax-x) "
  + "var(--card-shadow-parallax-y)";
const SUSPEND_DURATION_SECONDS = 0.12;
const RESUME_DURATION_SECONDS = 0.26;
const MOTION_TRANSITION_EASE = "power2.out";

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOrZero(value) {
  return Number.isFinite(value) ? value : 0;
}

function normalizeZero(value) {
  return value === 0 || Object.is(value, -0) ? 0 : value;
}

function bounded(value, limit) {
  return normalizeZero(clamp(finiteOrZero(value), -limit, limit));
}

function wave(elapsedMs, periodMs, phase = 0) {
  return Math.sin((TAU * elapsedMs) / periodMs + phase);
}

function formatPx(value) {
  return `${normalizeZero(value)}px`;
}

function assertDependencies({
  gsap,
  elements,
  orientationSource,
  scheduler,
  motionModel,
}) {
  if (
    typeof gsap?.set !== "function"
    || typeof gsap?.to !== "function"
    || typeof gsap?.killTweensOf !== "function"
  ) {
    throw new TypeError("gsap.set, gsap.to, and gsap.killTweensOf are required.");
  }

  for (const key of [
    "root",
    "contactShadow",
    "liftLayer",
    "floatLayer",
    "tiltLayer",
    "inner",
  ]) {
    if (!elements?.[key]) {
      throw new TypeError(`Card presentation is missing: ${key}`);
    }
  }

  if (
    typeof orientationSource?.start !== "function"
    || typeof orientationSource?.stop !== "function"
    || typeof orientationSource?.subscribe !== "function"
    || typeof orientationSource?.destroy !== "function"
  ) {
    throw new TypeError("orientationSource has an invalid contract.");
  }

  if (
    typeof scheduler?.add !== "function"
    || typeof scheduler?.remove !== "function"
    || typeof scheduler?.now !== "function"
  ) {
    throw new TypeError("scheduler has an invalid contract.");
  }

  if (
    typeof motionModel?.setTarget !== "function"
    || typeof motionModel?.step !== "function"
    || typeof motionModel?.reset !== "function"
  ) {
    throw new TypeError("motionModel has an invalid contract.");
  }
}

function subscribeMediaQuery(mediaQuery, listener) {
  if (typeof mediaQuery?.addEventListener === "function") {
    mediaQuery.addEventListener("change", listener);
    return () => {
      mediaQuery.removeEventListener("change", listener);
    };
  }

  if (typeof mediaQuery?.addListener === "function") {
    mediaQuery.addListener(listener);
    return () => {
      mediaQuery.removeListener(listener);
    };
  }

  return () => {};
}

/**
 * Select the single presentation writer available for one Card.
 *
 * @param {{
 *   reduced: boolean,
 *   finePointer: boolean,
 *   sensorReady: boolean
 * }} options
 * @returns {'stable'|'pointer-idle'|'gyro-idle'|'idle-only'}
 */
export function selectCardMotionMode({
  reduced,
  finePointer,
  sensorReady,
}) {
  if (reduced) {
    return "stable";
  }

  if (finePointer) {
    return "pointer-idle";
  }

  return sensorReady ? "gyro-idle" : "idle-only";
}

/**
 * Calculate deterministic low-amplitude Idle Float motion.
 *
 * @param {number} elapsedMs
 * @returns {Readonly<{
 *   translateY: number,
 *   translateZ: number,
 *   rotateZ: number
 * }>}
 */
export function calculateIdleFloat(elapsedMs) {
  const time = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const translateY =
    1.35 * wave(time, 5_700)
    + 0.65 * wave(time, 6_800, Math.PI);
  const translateZ =
    0.8 * wave(time, 4_900)
    + 0.45 * wave(time, 6_400, Math.PI);
  const rotateZ =
    0.08 * wave(time, 6_800)
    + 0.04 * wave(time, 5_700, Math.PI);

  return Object.freeze({
    translateY: bounded(translateY, IDLE_LIMITS.translateY),
    translateZ: bounded(translateZ, IDLE_LIMITS.translateZ),
    rotateZ: bounded(rotateZ, IDLE_LIMITS.rotateZ),
  });
}

/**
 * Compose filtered Gyro output and deterministic Idle Float for one Card.
 *
 * @param {{
 *   gsap: {
 *     set: Function,
 *     to: Function,
 *     killTweensOf: Function,
 *     getProperty?: Function
 *   },
 *   elements: import("../ui/cardView.js").CardPresentationElements,
 *   pointerTilt: {
 *     setEnabled: Function,
 *     reset: Function,
 *     destroy: Function
 *   },
 *   orientationSource: object,
 *   motionQuery: {matches: boolean},
 *   finePointerQuery: {matches: boolean},
 *   scheduler: {add:Function, remove:Function, now:Function},
 *   motionModel: {setTarget:Function, step:Function, reset:Function}
 * }} options
 */
export function createCardGyroFloat({
  gsap,
  elements,
  pointerTilt,
  orientationSource,
  motionQuery,
  finePointerQuery,
  scheduler,
  motionModel,
}) {
  assertDependencies({
    gsap,
    elements,
    orientationSource,
    scheduler,
    motionModel,
  });

  if (
    typeof pointerTilt?.setEnabled !== "function"
    || typeof pointerTilt?.reset !== "function"
    || typeof pointerTilt?.destroy !== "function"
  ) {
    throw new TypeError("pointerTilt has an invalid contract.");
  }

  let active = false;
  let destroyed = false;
  let schedulerActive = false;
  let sensorReady = false;
  let visibilityPaused = false;
  let waitForBaselineBeforeResume = false;
  let mode = "stable";
  let startedAt = 0;
  let previousTickAt = 0;
  let accessResult = null;
  let pointerEnabled = false;
  let pointerStateKnown = false;
  let sourceCommandInProgress = false;
  let transitionVersion = 0;
  let activeTransition = null;
  const suspensionReasons = new Set();
  const influence = { value: 1 };

  const isReduced = () => motionQuery?.matches === true;
  const isFinePointer = () => finePointerQuery?.matches === true;
  const needsSensorBaseline = () =>
    accessResult?.sensorAllowed === true
    && !isFinePointer()
    && !isReduced();

  const updateMode = () => {
    if (!active || visibilityPaused) {
      mode = "stable";
      return mode;
    }

    mode = selectCardMotionMode({
      reduced: isReduced(),
      finePointer: isFinePointer(),
      sensorReady,
    });
    return mode;
  };

  const setPointerEnabled = (enabled, force = false) => {
    const nextEnabled = enabled === true;

    if (!force && pointerStateKnown && pointerEnabled === nextEnabled) {
      return;
    }

    pointerTilt.setEnabled(nextEnabled);
    pointerEnabled = nextEnabled;
    pointerStateKnown = true;
  };

  const readTransformValue = (target, property) => {
    if (typeof gsap.getProperty !== "function") {
      return 0;
    }

    const value = Number(gsap.getProperty(target, property));
    return Number.isFinite(value) ? value : 0;
  };

  /*
   * gsap.set reads the computed style back for every custom property and for
   * will-change, which forces a style recalculation on each frame. The shadow
   * values therefore go straight to the inline style, and only when they
   * changed; will-change is armed once per motion run instead of per frame.
   */
  let layersArmed = false;
  let writtenShadow = null;

  const armLayers = () => {
    if (layersArmed) {
      return;
    }

    layersArmed = true;
    gsap.set(elements.floatLayer, { willChange: "transform" });

    if (mode === "gyro-idle") {
      gsap.set(elements.contactShadow, {
        translate: SHADOW_TRANSLATE,
        willChange: "transform",
      });
    }
  };

  const disarmLayers = () => {
    layersArmed = false;
    writtenShadow = null;
  };

  const writeShadow = (x, y) => {
    const nextShadow = `${x} ${y}`;

    if (nextShadow === writtenShadow) {
      return;
    }

    writtenShadow = nextShadow;
    elements.contactShadow.style.setProperty("--card-shadow-parallax-x", x);
    elements.contactShadow.style.setProperty("--card-shadow-parallax-y", y);
  };

  const writeNeutral = () => {
    disarmLayers();
    gsap.set(elements.floatLayer, {
      y: 0,
      z: 0,
      rotationZ: 0,
      willChange: "auto",
    });
    gsap.set(elements.tiltLayer, {
      rotationX: 0,
      rotationY: 0,
      willChange: "auto",
    });
    gsap.set(elements.contactShadow, {
      "--card-shadow-parallax-x": "0px",
      "--card-shadow-parallax-y": "0px",
      translate: SHADOW_TRANSLATE,
      willChange: "auto",
    });
  };

  const render = () => {
    if (
      !active
      || destroyed
      || visibilityPaused
      || mode === "stable"
      || suspensionReasons.size > 0
      // The Card is off the table during entrance and shuffle; moving it
      // there would only take frame time away from the deck.
      || elements.root.hidden === true
    ) {
      return;
    }

    armLayers();
    const now = finiteOrZero(scheduler.now());
    const deltaMs = Math.max(0, now - previousTickAt);
    const elapsedMs = Math.max(0, now - startedAt);
    const motionInfluence = bounded(influence.value, 1);
    previousTickAt = now;

    const idle = calculateIdleFloat(elapsedMs);
    const gyro = mode === "gyro-idle"
      ? motionModel.step(deltaMs)
      : { rotateX: 0, rotateY: 0, rotateZ: 0 };
    const rotateX =
      bounded(gyro.rotateX, GYRO_LIMITS.rotateX) * motionInfluence;
    const rotateY =
      bounded(gyro.rotateY, GYRO_LIMITS.rotateY) * motionInfluence;
    const gyroRotateZ = finiteOrZero(gyro.rotateZ) * motionInfluence;
    const idleRotateZ = idle.rotateZ * motionInfluence;
    const combinedRotateZ = bounded(
      gyroRotateZ + idleRotateZ,
      COMBINED_ROTATE_Z_LIMIT,
    );
    const shadowX = bounded(
      (-rotateY / GYRO_LIMITS.rotateY) * SHADOW_LIMITS.x,
      SHADOW_LIMITS.x,
    );
    const shadowY = bounded(
      (-rotateX / GYRO_LIMITS.rotateX) * SHADOW_LIMITS.y,
      SHADOW_LIMITS.y,
    );

    gsap.set(elements.floatLayer, {
      y: idle.translateY * motionInfluence,
      z: idle.translateZ * motionInfluence,
      rotationZ: combinedRotateZ,
    });

    if (mode === "gyro-idle") {
      gsap.set(elements.tiltLayer, {
        rotationX: rotateX,
        rotationY: rotateY,
      });
      writeShadow(formatPx(shadowX), formatPx(shadowY));
    }
  };

  const startScheduler = (resetClock = true) => {
    if (
      schedulerActive
      || destroyed
      || !active
      || visibilityPaused
      || mode === "stable"
      || suspensionReasons.size > 0
    ) {
      return;
    }

    if (resetClock) {
      startedAt = finiteOrZero(scheduler.now());
      previousTickAt = startedAt;
    }
    scheduler.add(render);
    schedulerActive = true;
  };

  const stopScheduler = () => {
    if (!schedulerActive) {
      return;
    }

    scheduler.remove(render);
    schedulerActive = false;
  };

  const cancelTransition = () => {
    transitionVersion += 1;

    if (!activeTransition) {
      return;
    }

    const transition = activeTransition;
    activeTransition = null;

    for (const tween of transition.tweens) {
      tween?.kill?.();
    }

    for (const target of transition.targets) {
      gsap.killTweensOf(target);
    }

    transition.resolve();
  };

  const runTransition = (specifications, duration, onFinished) => {
    cancelTransition();
    const version = transitionVersion + 1;
    transitionVersion = version;
    let resolveTransition;
    let rejectTransition;
    const promise = new Promise((resolve, reject) => {
      resolveTransition = resolve;
      rejectTransition = reject;
    });
    const transition = {
      version,
      targets: specifications.map(({ target }) => target),
      tweens: [],
      resolve: resolveTransition,
      promise,
    };
    activeTransition = transition;
    let remaining = specifications.length;

    const finishOne = () => {
      remaining -= 1;

      if (
        remaining > 0
        || activeTransition !== transition
        || transition.version !== transitionVersion
      ) {
        return;
      }

      activeTransition = null;

      try {
        onFinished?.();
        resolveTransition();
      } catch (error) {
        rejectTransition(error);
      }
    };

    try {
      for (const { target, vars } of specifications) {
        let settled = false;
        const settle = () => {
          if (settled) {
            return;
          }

          settled = true;
          finishOne();
        };

        const tween = gsap.to(target, {
          ...vars,
          duration,
          ease: MOTION_TRANSITION_EASE,
          overwrite: true,
          onComplete: settle,
          onInterrupt: settle,
        });
        transition.tweens.push(tween);
      }
    } catch (error) {
      if (activeTransition === transition) {
        activeTransition = null;
      }
      rejectTransition(error);
    }

    return promise;
  };

  const neutralizePresentation = (duration = 0) => {
    cancelTransition();
    stopScheduler();
    const capturedRotationX = readTransformValue(
      elements.tiltLayer,
      "rotationX",
    );
    const capturedRotationY = readTransformValue(
      elements.tiltLayer,
      "rotationY",
    );
    setPointerEnabled(false);
    influence.value = 0;
    disarmLayers();

    if (!(duration > 0) || destroyed || !active) {
      writeNeutral();
      return Promise.resolve();
    }

    gsap.set(elements.tiltLayer, {
      rotationX: capturedRotationX,
      rotationY: capturedRotationY,
      willChange: "transform",
    });

    return runTransition([
      {
        target: elements.floatLayer,
        vars: {
          y: 0,
          z: 0,
          rotationZ: 0,
          willChange: "auto",
        },
      },
      {
        target: elements.tiltLayer,
        vars: {
          rotationX: 0,
          rotationY: 0,
          willChange: "auto",
        },
      },
      {
        target: elements.contactShadow,
        vars: {
          "--card-shadow-parallax-x": "0px",
          "--card-shadow-parallax-y": "0px",
          translate: SHADOW_TRANSLATE,
          willChange: "auto",
        },
      },
    ], duration);
  };

  const restorePresentation = () => {
    updateMode();

    if (
      destroyed
      || !active
      || visibilityPaused
      || mode === "stable"
      || suspensionReasons.size > 0
      || (waitForBaselineBeforeResume && !sensorReady)
    ) {
      return Promise.resolve();
    }

    waitForBaselineBeforeResume = false;
    influence.value = 0;
    setPointerEnabled(false);
    startedAt = finiteOrZero(scheduler.now());
    previousTickAt = startedAt;

    return runTransition([
      {
        target: influence,
        vars: {
          value: 1,
          onUpdate: render,
        },
      },
    ], RESUME_DURATION_SECONDS, () => {
      if (
        destroyed
        || !active
        || visibilityPaused
        || suspensionReasons.size > 0
        || isReduced()
      ) {
        return;
      }

      influence.value = 1;
      updateMode();
      render();
      setPointerEnabled(mode === "pointer-idle");
      startScheduler(false);
    });
  };

  const effectiveSourceAccess = () => Object.freeze({
    status: accessResult?.status ?? "unsupported",
    sensorAllowed:
      accessResult?.sensorAllowed === true
      && !isFinePointer()
      && !isReduced(),
  });

  const pauseForVisibility = () => {
    if (visibilityPaused || destroyed || !active) {
      return;
    }

    visibilityPaused = true;
    sensorReady = false;
    waitForBaselineBeforeResume = needsSensorBaseline();
    motionModel.reset();
    mode = "stable";
    void neutralizePresentation(0);
  };

  const prepareForRecalibration = () => {
    if (destroyed || !active) {
      return;
    }

    visibilityPaused = false;
    sensorReady = false;
    motionModel.reset();
    waitForBaselineBeforeResume = needsSensorBaseline();
    void neutralizePresentation(0);
    updateMode();

    if (!waitForBaselineBeforeResume && !isReduced()) {
      void restorePresentation();
    }
  };

  const handleSensorUnavailable = () => {
    if (
      destroyed
      || !active
      || visibilityPaused
      || isReduced()
      || sourceCommandInProgress
    ) {
      return;
    }

    sensorReady = false;
    waitForBaselineBeforeResume = false;
    motionModel.reset();
    updateMode();
    void neutralizePresentation(SUSPEND_DURATION_SECONDS).then(() => {
      if (
        active
        && !destroyed
        && !visibilityPaused
        && suspensionReasons.size === 0
        && !isReduced()
      ) {
        void restorePresentation();
      }
    });
  };

  const unsubscribe = orientationSource.subscribe((event) => {
    if (!active || destroyed) {
      return;
    }

    if (event?.type === "sample") {
      if (visibilityPaused || isReduced() || isFinePointer()) {
        return;
      }

      motionModel.setTarget(event.sample, event.screenAngle);
      sensorReady = true;
      updateMode();

      if (
        waitForBaselineBeforeResume
        && suspensionReasons.size === 0
      ) {
        waitForBaselineBeforeResume = false;
        void restorePresentation();
      }
      return;
    }

    if (event?.type === "recalibrate") {
      prepareForRecalibration();
      return;
    }

    if (event?.type !== "status") {
      return;
    }

    if (event.status === "hidden") {
      pauseForVisibility();
      return;
    }

    if (event.status === "timed-out" || event.status === "stopped") {
      handleSensorUnavailable();
    }
  });

  const handleMotionPreferenceChange = () => {
    if (!active || destroyed) {
      return;
    }

    if (isReduced()) {
      sourceCommandInProgress = true;
      orientationSource.stop();
      sourceCommandInProgress = false;
      sensorReady = false;
      waitForBaselineBeforeResume = false;
      motionModel.reset();
      mode = "stable";
      void neutralizePresentation(0);
      return;
    }

    visibilityPaused = false;
    sensorReady = false;
    motionModel.reset();
    waitForBaselineBeforeResume = needsSensorBaseline();
    void neutralizePresentation(0);
    updateMode();
    orientationSource.start(effectiveSourceAccess());

    if (
      !visibilityPaused
      && !waitForBaselineBeforeResume
      && suspensionReasons.size === 0
    ) {
      void restorePresentation();
    }
  };

  const handlePointerCapabilityChange = () => {
    if (!active || destroyed || isReduced()) {
      return;
    }

    sensorReady = false;
    motionModel.reset();
    waitForBaselineBeforeResume = needsSensorBaseline();
    void neutralizePresentation(0);
    updateMode();
    orientationSource.start(effectiveSourceAccess());

    if (
      !visibilityPaused
      && !waitForBaselineBeforeResume
      && suspensionReasons.size === 0
    ) {
      void restorePresentation();
    }
  };

  const removeMotionPreferenceListener = subscribeMediaQuery(
    motionQuery,
    handleMotionPreferenceChange,
  );
  const removePointerCapabilityListener = subscribeMediaQuery(
    finePointerQuery,
    handlePointerCapabilityChange,
  );

  const disable = () => {
    if (destroyed || !active) {
      return;
    }

    active = false;
    visibilityPaused = false;
    sensorReady = false;
    waitForBaselineBeforeResume = false;
    suspensionReasons.clear();
    influence.value = 0;
    cancelTransition();
    stopScheduler();
    setPointerEnabled(false);
    sourceCommandInProgress = true;
    orientationSource.stop();
    sourceCommandInProgress = false;
    motionModel.reset();
    writeNeutral();
    accessResult = null;
    mode = "stable";
  };

  return Object.freeze({
    enable(nextAccessResult) {
      if (destroyed) {
        return "stable";
      }

      if (active) {
        return mode;
      }

      active = true;
      visibilityPaused = false;
      accessResult = nextAccessResult;
      sensorReady = false;
      waitForBaselineBeforeResume = false;
      suspensionReasons.clear();
      influence.value = 1;
      motionModel.reset();
      updateMode();

      if (mode === "stable") {
        setPointerEnabled(false, true);
        writeNeutral();
        return mode;
      }

      setPointerEnabled(mode === "pointer-idle", true);
      orientationSource.start(effectiveSourceAccess());

      if (!visibilityPaused) {
        startScheduler();
      }
      return mode;
    },

    disable,

    suspend(reason) {
      if (destroyed || !active || typeof reason !== "string" || !reason) {
        return Promise.resolve();
      }

      if (suspensionReasons.has(reason)) {
        return activeTransition?.promise ?? Promise.resolve();
      }

      const hadSuspension = suspensionReasons.size > 0;
      suspensionReasons.add(reason);

      if (hadSuspension || isReduced() || visibilityPaused) {
        return activeTransition?.promise ?? Promise.resolve();
      }

      return neutralizePresentation(SUSPEND_DURATION_SECONDS);
    },

    resume(reason) {
      if (destroyed || !active || typeof reason !== "string" || !reason) {
        return Promise.resolve();
      }

      suspensionReasons.delete(reason);

      if (suspensionReasons.size > 0) {
        return Promise.resolve();
      }

      return restorePresentation();
    },

    recalibrate(reason = "manual") {
      if (!active || destroyed) {
        return;
      }

      orientationSource.recalibrate?.(reason);
    },

    destroy() {
      if (destroyed) {
        return;
      }

      disable();
      removeMotionPreferenceListener();
      removePointerCapabilityListener();
      unsubscribe();
      pointerTilt.destroy();
      orientationSource.destroy();
      destroyed = true;
    },

    getMode() {
      return mode;
    },
  });
}
