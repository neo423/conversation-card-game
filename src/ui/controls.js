function canListen(element) {
  return (
    typeof element?.addEventListener === "function"
    && typeof element?.removeEventListener === "function"
  );
}

/**
 * Bind only the production Home CTA and deck click intents.
 *
 * Motion permission, Session composition, rendering, animation, Card
 * gestures, keyboard routing, and secondary actions remain external owners.
 *
 * @param {object} options
 * @param {{startButton: EventTarget, deckButton: EventTarget}} options.elements
 * @param {{
 *   enterTable(): Promise<void>,
 *   shuffle(): Promise<void>,
 *   draw(): Promise<void>
 * }} options.controller
 * @param {{getState(): Readonly<{status: string}>}} options.session
 * @returns {() => void}
 */
export function bindEntryAndDeckControls({
  elements,
  controller,
  session,
} = {}) {
  if (
    !canListen(elements?.startButton)
    || !canListen(elements?.deckButton)
  ) {
    throw new TypeError("Entry and deck controls require both buttons.");
  }

  if (
    typeof controller?.enterTable !== "function"
    || typeof controller?.shuffle !== "function"
    || typeof controller?.draw !== "function"
  ) {
    throw new TypeError("Entry and deck controls require a Controller.");
  }

  if (typeof session?.getState !== "function") {
    throw new TypeError("Entry and deck controls require a Session.");
  }

  function handleStart() {
    void controller.enterTable();
  }

  function handleDeck() {
    const { status } = session.getState();

    if (status === "deckReady") {
      void controller.shuffle();
    } else if (status === "readyToDraw") {
      void controller.draw();
    }
  }

  elements.startButton.addEventListener("click", handleStart);
  elements.deckButton.addEventListener("click", handleDeck);

  let active = true;

  return function cleanup() {
    if (!active) {
      return;
    }

    active = false;
    elements.startButton.removeEventListener("click", handleStart);
    elements.deckButton.removeEventListener("click", handleDeck);
  };
}
