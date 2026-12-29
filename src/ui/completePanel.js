function canListen(element) {
  return (
    typeof element?.addEventListener === "function"
    && typeof element?.removeEventListener === "function"
  );
}

/**
 * Bind the two follow-up actions offered once a round is finished.
 *
 * The Controller owns whether either intent is allowed, so the panel holds no
 * state of its own.
 *
 * @param {object} options
 * @param {{
 *   playAgainButton: EventTarget,
 *   returnHomeButton: EventTarget
 * }} options.elements
 * @param {{
 *   restart(): Promise<void>,
 *   returnHome(): Promise<void>
 * }} options.controller
 * @returns {() => void}
 */
export function bindCompletePanel({ elements, controller } = {}) {
  const playAgainButton = elements?.playAgainButton;
  const returnHomeButton = elements?.returnHomeButton;

  if (!canListen(playAgainButton) || !canListen(returnHomeButton)) {
    throw new TypeError("The complete panel requires both action buttons.");
  }

  if (
    typeof controller?.restart !== "function"
    || typeof controller?.returnHome !== "function"
  ) {
    throw new TypeError("The complete panel requires a Controller.");
  }

  function handlePlayAgain() {
    void controller.restart();
  }

  function handleReturnHome() {
    void controller.returnHome();
  }

  playAgainButton.addEventListener("click", handlePlayAgain);
  returnHomeButton.addEventListener("click", handleReturnHome);

  let active = true;

  return function cleanup() {
    if (!active) {
      return;
    }

    active = false;
    playAgainButton.removeEventListener("click", handlePlayAgain);
    returnHomeButton.removeEventListener("click", handleReturnHome);
  };
}
