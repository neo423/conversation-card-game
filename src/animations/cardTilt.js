const MAX_ROTATE_X = 2;
const MAX_ROTATE_Y = 3;
const MOVE_DURATION = 0.12;
const RESET_DURATION = 0.25;
const TILT_EASE = "power2.out";

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

/**
 * Map a pointer position to the restrained Card tilt range.
 *
 * @param {{
 *   clientX: number,
 *   clientY: number,
 *   rect: {left:number, top:number, width:number, height:number}
 * }} options
 * @returns {{rotateX: number, rotateY: number}}
 */
export function calculateTilt({
  clientX,
  clientY,
  rect,
}) {
  if (!(rect.width > 0) || !(rect.height > 0)) {
    throw new RangeError("Card bounds must be positive.");
  }

  const normalizedX = clamp(
    (clientX - (rect.left + rect.width / 2)) / (rect.width / 2),
    -1,
    1,
  );
  const normalizedY = clamp(
    (clientY - (rect.top + rect.height / 2)) / (rect.height / 2),
    -1,
    1,
  );

  return {
    rotateX: normalizeZero(clamp(
      -normalizedY * MAX_ROTATE_X,
      -MAX_ROTATE_X,
      MAX_ROTATE_X,
    )),
    rotateY: normalizeZero(clamp(
      normalizedX * MAX_ROTATE_Y,
      -MAX_ROTATE_Y,
      MAX_ROTATE_Y,
    )),
  };
}

/**
 * Add a presentation-only pointer tilt capability to one Card.
 *
 * @param {{
 *   gsap: {killTweensOf: Function, set: Function, to: Function},
 *   element: HTMLElement,
 *   tiltLayer: HTMLElement,
 *   motionQuery: {matches: boolean}
 * }} options
 * @returns {{
 *   setEnabled: (enabled: boolean) => void,
 *   reset: () => Promise<void>,
 *   destroy: () => void
 * }}
 */
export function createCardTilt({
  gsap,
  element,
  tiltLayer,
  motionQuery,
}) {
  let destroyed = false;
  let enabled = !motionQuery.matches;

  const setNeutralImmediately = () => {
    gsap.killTweensOf(tiltLayer);
    gsap.set(tiltLayer, {
      rotationX: 0,
      rotationY: 0,
      willChange: "auto",
    });
  };

  const reset = () => {
    if (destroyed || motionQuery.matches) {
      return Promise.resolve();
    }

    gsap.killTweensOf(tiltLayer);

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) {
          return;
        }

        settled = true;
        gsap.set(tiltLayer, { willChange: "auto" });
        resolve();
      };

      gsap.to(tiltLayer, {
        duration: RESET_DURATION,
        rotationX: 0,
        rotationY: 0,
        ease: TILT_EASE,
        overwrite: true,
        onComplete: finish,
        onInterrupt: finish,
      });
    });
  };

  const handlePointerMove = (event) => {
    if (
      !enabled
      || destroyed
      || motionQuery.matches
      || (event.pointerType && event.pointerType !== "mouse")
    ) {
      return;
    }

    const tilt = calculateTilt({
      clientX: event.clientX,
      clientY: event.clientY,
      rect: element.getBoundingClientRect(),
    });

    gsap.to(tiltLayer, {
      duration: MOVE_DURATION,
      rotationX: tilt.rotateX,
      rotationY: tilt.rotateY,
      ease: TILT_EASE,
      overwrite: true,
      willChange: "transform",
    });
  };

  const handlePointerLeave = () => {
    if (enabled && !destroyed) {
      void reset();
    }
  };

  if (!motionQuery.matches) {
    element.addEventListener("pointermove", handlePointerMove);
    element.addEventListener("pointerleave", handlePointerLeave);
  }

  return Object.freeze({
    setEnabled(nextEnabled) {
      if (destroyed) {
        return;
      }

      if (motionQuery.matches) {
        enabled = false;
        return;
      }

      enabled = Boolean(nextEnabled) && !motionQuery.matches;
      if (!enabled) {
        setNeutralImmediately();
      }
    },

    reset,

    destroy() {
      if (destroyed) {
        return;
      }

      destroyed = true;
      enabled = false;
      element.removeEventListener("pointermove", handlePointerMove);
      element.removeEventListener("pointerleave", handlePointerLeave);
      setNeutralImmediately();
    },
  });
}
