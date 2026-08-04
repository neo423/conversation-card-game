import {
  applyCardFlipEndState,
  flipCard,
} from "./cardAnimations.js";

/**
 * Bind the production gameplay Card refs to the existing Premium Flip.
 *
 * Task 18 owns Reduced Motion selection and the complete AnimationContext.
 * This adapter owns only one standard in-flight Flip operation.
 *
 * @param {object} options
 * @param {{set: Function}} options.gsap
 * @param {import("../ui/cardView.js").CardPresentationElements} options.elements
 * @param {typeof flipCard} [options.flip]
 * @param {typeof applyCardFlipEndState} [options.applyEndState]
 * @returns {Readonly<{
 *   flipCard: () => Promise<void>,
 *   finishImmediately: () => void
 * }>}
 */
export function bindGameplayCardFlip({
  gsap,
  elements,
  flip = flipCard,
  applyEndState = applyCardFlipEndState,
} = {}) {
  if (typeof flip !== "function") {
    throw new TypeError("flip must be a function.");
  }

  if (typeof applyEndState !== "function") {
    throw new TypeError("applyEndState must be a function.");
  }

  let activeOperation = null;

  const stopVisualTweens = () => {
    if (typeof gsap?.killTweensOf !== "function") {
      return;
    }

    gsap.killTweensOf([
      elements.inner,
      elements.liftLayer,
      elements.contactShadow,
      elements.back,
      elements.questionFace,
    ]);
  };

  const settle = (operation, kind, error) => {
    if (operation.settled) {
      return;
    }

    operation.settled = true;
    if (activeOperation === operation) {
      activeOperation = null;
    }

    if (kind === "reject") {
      operation.reject(error);
      return;
    }

    operation.resolve();
  };

  const restoreAfterFailure = (operation, error) => {
    try {
      stopVisualTweens();
      applyEndState({ gsap, elements });
    } catch {
      // Preserve the original Premium Flip error for Controller recovery.
    }

    settle(operation, "reject", error);
  };

  const runFlip = () => {
    if (activeOperation !== null) {
      return activeOperation.promise;
    }

    let resolveOperation;
    let rejectOperation;
    const promise = new Promise((resolve, reject) => {
      resolveOperation = resolve;
      rejectOperation = reject;
    });
    const operation = {
      promise,
      resolve: resolveOperation,
      reject: rejectOperation,
      settled: false,
    };

    activeOperation = operation;

    try {
      const result = flip({ gsap, elements });

      Promise.resolve(result).then(
        () => settle(operation, "resolve"),
        (error) => restoreAfterFailure(operation, error),
      );
    } catch (error) {
      restoreAfterFailure(operation, error);
    }

    return promise;
  };

  const finishImmediately = () => {
    stopVisualTweens();
    applyEndState({ gsap, elements });

    if (activeOperation !== null) {
      settle(activeOperation, "resolve");
    }
  };

  return Object.freeze({
    flipCard: runFlip,
    finishImmediately,
  });
}
