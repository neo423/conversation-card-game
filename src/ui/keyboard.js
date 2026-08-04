const REVEAL_KEYS = new Set(["Enter", " ", "Spacebar"]);
const DISCARD_DIRECTIONS = Object.freeze({
  ArrowLeft: "left",
  ArrowRight: "right",
});

function canListen(element) {
  return (
    typeof element?.addEventListener === "function"
    && typeof element?.removeEventListener === "function"
  );
}

function hasModifier(event) {
  return (
    event.altKey === true
    || event.ctrlKey === true
    || event.metaKey === true
    || event.shiftKey === true
  );
}

/**
 * Route the active Card's keyboard equivalents to the Controller.
 *
 * Card Back accepts Enter/Space as the Reveal equivalent of a Tap; Question
 * Face accepts Left/Right as the equivalent of a Swipe. `"button"` is the
 * existing Controller compatibility token for a non-pointer intent and never
 * implies a visible navigation control.
 *
 * @param {object} options
 * @param {EventTarget} options.element
 * @param {{getState(): Readonly<{status: string}>}} options.session
 * @param {{
 *   reveal(): Promise<void>,
 *   discard(direction: "left"|"right", source: string): Promise<void>
 * }} options.controller
 * @returns {() => void}
 */
export function bindCardKeyboard({ element, session, controller } = {}) {
  if (!canListen(element)) {
    throw new TypeError("Card keyboard routing requires an element.");
  }

  if (
    typeof controller?.reveal !== "function"
    || typeof controller?.discard !== "function"
  ) {
    throw new TypeError("Card keyboard routing requires a Controller.");
  }

  if (typeof session?.getState !== "function") {
    throw new TypeError("Card keyboard routing requires a Session.");
  }

  function handleKeydown(event) {
    if (event.repeat === true || hasModifier(event)) {
      return;
    }

    const { status } = session.getState();

    if (status === "cardBack" && REVEAL_KEYS.has(event.key)) {
      event.preventDefault?.();
      void controller.reveal();
      return;
    }

    if (status === "cardFront" && event.key in DISCARD_DIRECTIONS) {
      event.preventDefault?.();
      void controller.discard(DISCARD_DIRECTIONS[event.key], "button");
    }
  }

  element.addEventListener("keydown", handleKeydown);

  let active = true;

  return function cleanup() {
    if (!active) {
      return;
    }

    active = false;
    element.removeEventListener("keydown", handleKeydown);
  };
}
