import { canDiscard, canReveal } from "../state/selectors.js";

const TAP_TOLERANCE_PX = 10;
const HORIZONTAL_AXIS_RATIO = 1.2;
const DISCARD_DISTANCE_RATIO = 0.25;
const DISCARD_VELOCITY_PX_PER_MS = 0.5;
const MAX_DRAG_ROTATION_DEG = 8;
const DRAGGING_CLASS = "is-dragging";
const DRAG_REASON = "drag";

const bindings = new WeakMap();

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

function assertGestureInput(input) {
  if (!input || (input.status !== "cardBack" && input.status !== "cardFront")) {
    throw new TypeError("Gesture status must be cardBack or cardFront.");
  }

  for (const name of ["deltaX", "deltaY", "durationMs", "cardWidth"]) {
    assertFinite(input[name], name);
  }

  if (input.durationMs < 0) {
    throw new TypeError("durationMs cannot be negative.");
  }

  if (input.cardWidth <= 0) {
    throw new TypeError("cardWidth must be greater than zero.");
  }
}

/**
 * Classify one completed pointer path without reading DOM or game state.
 *
 * @param {{
 *   status:'cardBack'|'cardFront',
 *   deltaX:number,
 *   deltaY:number,
 *   durationMs:number,
 *   cardWidth:number
 * }} input
 * @returns {'tap'|'left'|'right'|'springBack'|'ignore'}
 */
export function classifyGesture(input) {
  assertGestureInput(input);

  const {
    status,
    deltaX,
    deltaY,
    durationMs,
    cardWidth,
  } = input;
  const distance = Math.hypot(deltaX, deltaY);

  if (distance < TAP_TOLERANCE_PX) {
    return status === "cardBack" ? "tap" : "ignore";
  }

  if (status === "cardBack") {
    return "springBack";
  }

  const horizontalDistance = Math.abs(deltaX);
  const verticalDistance = Math.abs(deltaY);

  if (horizontalDistance <= HORIZONTAL_AXIS_RATIO * verticalDistance) {
    return "ignore";
  }

  const velocity = durationMs > 0
    ? horizontalDistance / durationMs
    : 0;
  const reachesDistance =
    horizontalDistance >= cardWidth * DISCARD_DISTANCE_RATIO;
  const reachesVelocity = velocity >= DISCARD_VELOCITY_PX_PER_MS;

  if (!reachesDistance && !reachesVelocity) {
    return "springBack";
  }

  return deltaX < 0 ? "left" : "right";
}

function assertDependencies({ element, session, controller, animations, motion }) {
  if (
    !element
    || typeof element.addEventListener !== "function"
    || typeof element.removeEventListener !== "function"
    || typeof element.getBoundingClientRect !== "function"
  ) {
    throw new TypeError("element must support pointer events and geometry reads.");
  }

  if (typeof session?.getState !== "function") {
    throw new TypeError("session.getState is required.");
  }

  if (
    typeof controller?.reveal !== "function"
    || typeof controller?.discard !== "function"
  ) {
    throw new TypeError("controller.reveal and controller.discard are required.");
  }

  if (
    typeof animations?.setDragTransform !== "function"
    || typeof animations?.springBack !== "function"
  ) {
    throw new TypeError(
      "animations.setDragTransform and animations.springBack are required.",
    );
  }

  if (!motion || typeof motion !== "object") {
    throw new TypeError("motion must be a Card Motion runtime object.");
  }

  if (typeof motion.suspend !== "function") {
    throw new TypeError("motion.suspend is required.");
  }

  if (typeof motion.resume !== "function") {
    throw new TypeError("motion.resume is required.");
  }
}

function isPrimaryPointer(event) {
  if (event.isPrimary === false) {
    return false;
  }

  return event.pointerType !== "mouse" || event.button === 0;
}

function readCardWidth(element) {
  const width = element.getBoundingClientRect().width;

  if (!Number.isFinite(width) || width <= 0) {
    throw new TypeError("The active Card must have a positive finite width.");
  }

  return width;
}

function hasHorizontalIntent(deltaX, deltaY) {
  return Math.abs(deltaX) > HORIZONTAL_AXIS_RATIO * Math.abs(deltaY);
}

function getDragRotation(deltaX, cardWidth) {
  return clamp(
    (deltaX / cardWidth) * MAX_DRAG_ROTATION_DEG,
    -MAX_DRAG_ROTATION_DEG,
    MAX_DRAG_ROTATION_DEG,
  );
}

function releaseCapture(element, pointerId) {
  if (typeof element.releasePointerCapture !== "function") {
    return;
  }

  if (
    typeof element.hasPointerCapture === "function"
    && !element.hasPointerCapture(pointerId)
  ) {
    return;
  }

  element.releasePointerCapture(pointerId);
}

/**
 * Bind the production active Card to pointer-only Reveal and discard intents.
 * Task 20 injects the Controller, AnimationContext, and the same Card Motion
 * runtime used by the active Card.
 *
 * @param {{
 *   element:HTMLElement,
 *   session:{getState:Function},
 *   controller:{reveal:Function, discard:Function},
 *   animations:{setDragTransform:Function, springBack:Function},
 *   motion:{suspend:Function, resume:Function}
 * }} options
 * @returns {() => void}
 */
export function bindCardGestures(options = {}) {
  assertDependencies(options);
  const {
    element,
    session,
    controller,
    animations,
    motion,
  } = options;

  bindings.get(element)?.();

  let activeGesture = null;
  let unbound = false;

  function removeDraggingClass() {
    element.classList?.remove(DRAGGING_CLASS);
  }

  function resumeDragOnce(gesture) {
    if (!gesture.motionOwned || gesture.motionResumed) {
      return Promise.resolve();
    }

    gesture.motionResumed = true;
    return Promise.resolve(motion.resume(DRAG_REASON));
  }

  function settleGesture(gesture, operation = null) {
    if (gesture.settlePromise) {
      return gesture.settlePromise;
    }

    gesture.finishing = true;
    gesture.settlePromise = (async () => {
      let primaryError = null;

      try {
        if (operation) {
          await operation();
        }
      } catch (error) {
        primaryError = error;
      }

      try {
        releaseCapture(element, gesture.pointerId);
      } catch (error) {
        primaryError ??= error;
      }

      removeDraggingClass();

      try {
        await resumeDragOnce(gesture);
      } catch (error) {
        primaryError ??= error;
      }

      if (activeGesture === gesture) {
        activeGesture = null;
      }

      if (primaryError) {
        throw primaryError;
      }
    })();

    return gesture.settlePromise;
  }

  function springGesture(gesture) {
    return settleGesture(gesture, () => animations.springBack());
  }

  async function handlePointerDown(event) {
    if (unbound || activeGesture !== null || !isPrimaryPointer(event)) {
      return;
    }

    const snapshot = session.getState();
    const status = canReveal(snapshot)
      ? "cardBack"
      : canDiscard(snapshot)
        ? "cardFront"
        : null;

    if (status === null) {
      return;
    }

    const gesture = {
      pointerId: event.pointerId,
      status,
      startX: event.clientX,
      startY: event.clientY,
      startTime: event.timeStamp,
      deltaX: 0,
      deltaY: 0,
      durationMs: 0,
      cardWidth: readCardWidth(element),
      transformApplied: false,
      motionOwned: false,
      motionResumed: false,
      finishing: false,
      settlePromise: null,
    };
    activeGesture = gesture;

    try {
      if (typeof element.setPointerCapture === "function") {
        element.setPointerCapture(gesture.pointerId);
      }

      if (status === "cardFront") {
        gesture.motionOwned = true;
        await motion.suspend(DRAG_REASON);
      }
    } catch (error) {
      try {
        await settleGesture(gesture);
      } catch {
        // Preserve the pointer or suspension failure that started cleanup.
      }
      throw error;
    }
  }

  async function handlePointerMove(event) {
    const gesture = activeGesture;

    if (
      unbound
      || !gesture
      || gesture.finishing
      || event.pointerId !== gesture.pointerId
    ) {
      return;
    }

    if (element.isConnected === false) {
      return springGesture(gesture);
    }

    gesture.deltaX = event.clientX - gesture.startX;
    gesture.deltaY = event.clientY - gesture.startY;
    gesture.durationMs = Math.max(0, event.timeStamp - gesture.startTime);

    if (
      gesture.status !== "cardFront"
      || !hasHorizontalIntent(gesture.deltaX, gesture.deltaY)
    ) {
      return;
    }

    try {
      animations.setDragTransform({
        x: gesture.deltaX,
        rotation: getDragRotation(gesture.deltaX, gesture.cardWidth),
      });
      gesture.transformApplied = true;
      element.classList?.add(DRAGGING_CLASS);
      event.preventDefault?.();
    } catch (error) {
      try {
        await springGesture(gesture);
      } catch {
        // Preserve the drag-transform failure that started cleanup.
      }
      throw error;
    }
  }

  async function handlePointerUp(event) {
    const gesture = activeGesture;

    if (
      unbound
      || !gesture
      || gesture.finishing
      || event.pointerId !== gesture.pointerId
    ) {
      return;
    }

    gesture.deltaX = event.clientX - gesture.startX;
    gesture.deltaY = event.clientY - gesture.startY;
    gesture.durationMs = Math.max(0, event.timeStamp - gesture.startTime);

    if (element.isConnected === false) {
      return springGesture(gesture);
    }

    const result = classifyGesture({
      status: gesture.status,
      deltaX: gesture.deltaX,
      deltaY: gesture.deltaY,
      durationMs: gesture.durationMs,
      cardWidth: gesture.cardWidth,
    });
    const snapshot = session.getState();

    if (gesture.transformApplied) {
      event.preventDefault?.();
    }

    if (gesture.status === "cardBack") {
      if (result === "tap" && canReveal(snapshot)) {
        return settleGesture(gesture, () => controller.reveal());
      }

      if (result === "springBack") {
        return springGesture(gesture);
      }

      return settleGesture(gesture);
    }

    if (
      (result === "left" || result === "right")
      && canDiscard(snapshot)
    ) {
      return settleGesture(
        gesture,
        () => controller.discard(result, "gesture"),
      );
    }

    if (result === "springBack" || gesture.transformApplied) {
      return springGesture(gesture);
    }

    return settleGesture(gesture);
  }

  function cancelPointer(event) {
    const gesture = activeGesture;

    if (
      unbound
      || !gesture
      || gesture.finishing
      || event.pointerId !== gesture.pointerId
    ) {
      return;
    }

    return springGesture(gesture);
  }

  const listeners = Object.freeze({
    pointerdown: handlePointerDown,
    pointermove: handlePointerMove,
    pointerup: handlePointerUp,
    pointercancel: cancelPointer,
    lostpointercapture: cancelPointer,
  });

  for (const [type, listener] of Object.entries(listeners)) {
    element.addEventListener(type, listener);
  }

  const unbind = () => {
    if (unbound) {
      return;
    }

    unbound = true;
    for (const [type, listener] of Object.entries(listeners)) {
      element.removeEventListener(type, listener);
    }

    const gesture = activeGesture;
    if (gesture && !gesture.finishing) {
      void springGesture(gesture).catch(() => {
        // The synchronous unbind contract cannot surface an async cleanup error.
      });
    }

    if (bindings.get(element) === unbind) {
      bindings.delete(element);
    }
  };

  bindings.set(element, unbind);
  return unbind;
}
