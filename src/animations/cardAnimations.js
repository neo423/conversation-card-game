const SHADOW_STATES = Object.freeze({
  resting: Object.freeze({
    contact: Object.freeze({
      width: "86%",
      filter: "blur(11px)",
      opacity: 1,
      x: 0,
      y: 7,
      scaleX: 1,
      scaleY: 0.68,
    }),
    floating: Object.freeze({
      boxShadow:
        "0 10px 24px rgba(6, 21, 34, 0.21), "
        + "0 3px 5px rgba(6, 21, 34, 0.12)",
    }),
  }),
  lift: Object.freeze({
    contact: Object.freeze({
      width: "96%",
      filter: "blur(20px)",
      opacity: 0.67,
      x: 0,
      y: 16,
      scaleX: 1,
      scaleY: 0.68,
    }),
    floating: Object.freeze({
      boxShadow:
        "0 26px 48px rgba(6, 21, 34, 0.16), "
        + "0 8px 14px rgba(6, 21, 34, 0.11)",
    }),
  }),
  edge: Object.freeze({
    contact: Object.freeze({
      width: "96%",
      filter: "blur(20px)",
      opacity: 0.67,
      x: 8,
      y: 16,
      scaleX: 0.72,
      scaleY: 0.68,
    }),
    floating: Object.freeze({
      boxShadow:
        "0 26px 48px rgba(6, 21, 34, 0), "
        + "0 8px 14px rgba(6, 21, 34, 0)",
    }),
  }),
  settle: Object.freeze({
    contact: Object.freeze({
      width: "86%",
      filter: "blur(11px)",
      opacity: 1,
      x: 0,
      y: 7,
      scaleX: 1,
      scaleY: 0.68,
    }),
    floating: Object.freeze({
      boxShadow:
        "0 10px 24px rgba(6, 21, 34, 0.21), "
        + "0 3px 5px rgba(6, 21, 34, 0.12)",
    }),
  }),
});

const STAGE_TIME = Object.freeze({
  lift: 0,
  firstRotation: 0.11,
  edgeMoment: 0.3,
  questionFace: 0.38,
  settle: 0.61,
  settleReturn: 0.655,
});

const DISCARD_DURATION_SECONDS = 0.45;
const DISCARD_DISTANCE_MULTIPLIER = 1.2;
const DISCARD_ROTATION_DEGREES = 10;
const DISCARD_EASE = "power2.in";
const DRAG_RETURN_DURATION_SECONDS = 0.32;
const DRAG_RETURN_EASE = "back.out(1.4)";
const dragWriters = new WeakMap();

function assertAnimationRoot(root, name) {
  if (!root || (typeof root !== "object" && typeof root !== "function")) {
    throw new TypeError(`${name} requires an active card root.`);
  }
}

function assertTimelineGsap(gsap, name) {
  if (
    typeof gsap?.set !== "function"
    || typeof gsap?.timeline !== "function"
  ) {
    throw new TypeError(`${name} requires gsap.set and gsap.timeline.`);
  }
}

function markDragWriterInactive(activeCardRoot) {
  const writer = dragWriters.get(activeCardRoot);

  if (writer) {
    writer.active = false;
  }
}

function applyDiscardEndState({ gsap, activeCardRoot, stackRoot }) {
  markDragWriterInactive(activeCardRoot);
  gsap.set(activeCardRoot, {
    clearProps: "transform,willChange",
    opacity: 0,
  });
  gsap.set(stackRoot, {
    clearProps: "transform,willChange",
  });
}

function applySpringBackEndState({ gsap, activeCardRoot }) {
  markDragWriterInactive(activeCardRoot);
  gsap.set(activeCardRoot, {
    clearProps: "transform,willChange",
  });
}

function createSettledTimeline({ createTimeline, applyEndState }) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (operationError) => {
      if (settled) {
        return;
      }

      settled = true;
      let cleanupError;

      try {
        applyEndState();
      } catch (error) {
        cleanupError = error;
      }

      const error = operationError ?? cleanupError;

      if (error) {
        reject(error);
        return;
      }

      resolve();
    };

    try {
      createTimeline({
        onComplete: () => finish(),
        onInterrupt: () => finish(),
      });
    } catch (error) {
      finish(error);
    }
  });
}

function getDragWriter({ gsap, activeCardRoot }) {
  const existing = dragWriters.get(activeCardRoot);

  if (existing?.gsap === gsap) {
    return existing;
  }

  const writer = {
    gsap,
    setX: gsap.quickSetter(activeCardRoot, "x", "px"),
    setRotation: gsap.quickSetter(activeCardRoot, "rotation", "deg"),
    active: false,
  };

  dragWriters.set(activeCardRoot, writer);
  return writer;
}

/**
 * Apply a gesture-owned horizontal drag transform to the active Card root.
 *
 * @param {{
 *   gsap: {set: Function, quickSetter: Function},
 *   activeCardRoot: HTMLElement,
 *   x: number,
 *   rotation: number
 * }} options
 * @returns {void}
 */
export function setDragTransform({ gsap, activeCardRoot, x, rotation } = {}) {
  assertAnimationRoot(activeCardRoot, "setDragTransform");

  if (
    typeof gsap?.set !== "function"
    || typeof gsap?.quickSetter !== "function"
  ) {
    throw new TypeError("setDragTransform requires gsap.set and gsap.quickSetter.");
  }

  if (!Number.isFinite(x) || !Number.isFinite(rotation)) {
    throw new TypeError("setDragTransform requires finite x and rotation values.");
  }

  const writer = getDragWriter({ gsap, activeCardRoot });

  if (!writer.active) {
    gsap.set(activeCardRoot, {
      willChange: "transform",
    });
    writer.active = true;
  }

  writer.setX(x);
  writer.setRotation(rotation);
}

/**
 * Return a below-threshold drag to the active Card's resting position.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   activeCardRoot: HTMLElement
 * }} options
 * @returns {Promise<void>}
 */
export function springBack({ gsap, activeCardRoot } = {}) {
  assertAnimationRoot(activeCardRoot, "springBack");
  assertTimelineGsap(gsap, "springBack");

  return createSettledTimeline({
    applyEndState: () => applySpringBackEndState({ gsap, activeCardRoot }),
    createTimeline: (callbacks) => {
      gsap.set(activeCardRoot, {
        willChange: "transform",
      });
      const timeline = gsap.timeline(callbacks);

      timeline.to(activeCardRoot, {
        duration: DRAG_RETURN_DURATION_SECONDS,
        x: 0,
        rotation: 0,
        ease: DRAG_RETURN_EASE,
      }, 0);
    },
  });
}

/**
 * Move the revealed active Card beyond the selected viewport edge while the
 * remaining deck returns from its recessed replacement position.
 *
 * @param {{
 *   gsap: {set: Function, timeline: Function},
 *   activeCardRoot: HTMLElement,
 *   stackRoot: HTMLElement,
 *   direction: "left" | "right"
 * }} options
 * @returns {Promise<void>}
 */
export function discardCard({
  gsap,
  activeCardRoot,
  stackRoot,
  direction,
} = {}) {
  assertAnimationRoot(activeCardRoot, "discardCard");
  assertAnimationRoot(stackRoot, "discardCard stackRoot");
  assertTimelineGsap(gsap, "discardCard");

  if (direction !== "left" && direction !== "right") {
    throw new TypeError("discardCard direction must be left or right.");
  }

  const viewportWidth = Number(
    activeCardRoot.ownerDocument?.defaultView?.innerWidth,
  );

  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    throw new TypeError("discardCard requires a positive viewport width.");
  }

  const sign = direction === "left" ? -1 : 1;
  const targetX = viewportWidth * DISCARD_DISTANCE_MULTIPLIER * sign;
  const targetRotation = DISCARD_ROTATION_DEGREES * sign;

  return createSettledTimeline({
    applyEndState: () => applyDiscardEndState({
      gsap,
      activeCardRoot,
      stackRoot,
    }),
    createTimeline: (callbacks) => {
      gsap.set(activeCardRoot, {
        opacity: 1,
        willChange: "transform, opacity",
      });
      gsap.set(stackRoot, {
        scale: 0.96,
        willChange: "transform",
      });

      const timeline = gsap.timeline(callbacks);

      timeline
        .to(activeCardRoot, {
          duration: DISCARD_DURATION_SECONDS,
          x: targetX,
          rotation: targetRotation,
          ease: DISCARD_EASE,
        }, 0)
        .to(stackRoot, {
          duration: DISCARD_DURATION_SECONDS,
          scale: 1,
          ease: DISCARD_EASE,
        }, 0);
    },
  });
}

/**
 * Put the shared Card Object in the stable Question Face orientation.
 *
 * @param {{
 *   gsap: {set: Function},
 *   elements: import("../ui/cardView.js").CardPresentationElements
 * }} options
 * @returns {void}
 */
export function applyCardFlipEndState({ gsap, elements }) {
  gsap.set(elements.inner, {
    rotationY: 180,
    willChange: "auto",
  });
  gsap.set(elements.liftLayer, {
    y: 0,
    z: 0,
    rotationX: 0,
    ...SHADOW_STATES.settle.floating,
    willChange: "auto",
  });
  gsap.set(elements.contactShadow, {
    ...SHADOW_STATES.settle.contact,
    willChange: "auto",
  });
  gsap.set([elements.back, elements.questionFace], {
    willChange: "auto",
  });
}

/**
 * Play the standard 700ms Card Back to Question Face flip.
 *
 * @param {{
 *   gsap: {timeline: Function, set: Function},
 *   elements: import("../ui/cardView.js").CardPresentationElements
 * }} options
 * @returns {Promise<void>}
 */
export function flipCard({ gsap, elements }) {
  return new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) {
        return;
      }

      finished = true;
      applyCardFlipEndState({ gsap, elements });
      resolve();
    };
    const timeline = gsap.timeline({
      onComplete: finish,
      onInterrupt: finish,
    });

    timeline
      .addLabel("lift", STAGE_TIME.lift)
      .addLabel("firstRotation", STAGE_TIME.firstRotation)
      .addLabel("edgeMoment", STAGE_TIME.edgeMoment)
      .addLabel("questionFace", STAGE_TIME.questionFace)
      .addLabel("settle", STAGE_TIME.settle)
      .set(elements.liftLayer, {
        willChange: "transform, box-shadow",
      }, STAGE_TIME.lift)
      .set(elements.inner, {
        willChange: "transform",
      }, STAGE_TIME.lift)
      .set([elements.back, elements.questionFace], {
        willChange: "transform",
      }, STAGE_TIME.lift)
      .set(elements.contactShadow, {
        willChange: "transform, width, opacity, filter",
      }, STAGE_TIME.lift)
      .to(elements.liftLayer, {
        duration: 0.11,
        y: -4,
        z: 20,
        rotationX: -1,
        ...SHADOW_STATES.lift.floating,
        ease: "power2.out",
      }, STAGE_TIME.lift)
      .to(elements.contactShadow, {
        duration: 0.11,
        ...SHADOW_STATES.lift.contact,
        ease: "power2.out",
      }, STAGE_TIME.lift)
      .to(elements.inner, {
        duration: 0.19,
        rotationY: 86,
        ease: "power2.in",
      }, STAGE_TIME.firstRotation)
      .to(elements.liftLayer, {
        duration: 0.08,
        ...SHADOW_STATES.edge.floating,
        ease: "power1.inOut",
      }, 0.22)
      .to(elements.inner, {
        duration: 0.08,
        rotationY: 94,
        ease: "power1.inOut",
      }, STAGE_TIME.edgeMoment)
      .to(elements.contactShadow, {
        duration: 0.08,
        ...SHADOW_STATES.edge.contact,
        ease: "power1.inOut",
      }, STAGE_TIME.edgeMoment)
      .to(elements.inner, {
        duration: 0.23,
        rotationY: 180,
        ease: "power2.out",
      }, STAGE_TIME.questionFace)
      .to(elements.liftLayer, {
        duration: 0.23,
        ...SHADOW_STATES.lift.floating,
        ease: "power2.out",
      }, STAGE_TIME.questionFace)
      .to(elements.contactShadow, {
        duration: 0.23,
        ...SHADOW_STATES.lift.contact,
        ease: "power2.out",
      }, STAGE_TIME.questionFace)
      .to(elements.inner, {
        duration: 0.045,
        rotationY: 182.5,
        ease: "power2.out",
      }, STAGE_TIME.settle)
      .to(elements.inner, {
        duration: 0.045,
        rotationY: 180,
        ease: "power2.out",
      }, STAGE_TIME.settleReturn)
      .to(elements.liftLayer, {
        duration: 0.09,
        y: 0,
        z: 0,
        rotationX: 0,
        ...SHADOW_STATES.settle.floating,
        ease: "power2.out",
      }, STAGE_TIME.settle)
      .to(elements.contactShadow, {
        duration: 0.09,
        ...SHADOW_STATES.settle.contact,
        ease: "power2.out",
      }, STAGE_TIME.settle);
  });
}
