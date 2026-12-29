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

  function handleDeck(event) {
    const { status } = session.getState();

    if (status === "deckReady") {
      void controller.shuffle();
    } else if (status === "readyToDraw") {
      void controller.draw();
    } else if (status === "shuffling" && !(event?.detail > 1)) {
      // The second click of a double click must not cut its own shuffle short.
      controller.skipShuffle?.();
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

/**
 * Bind the deck choice on Home. The Renderer owns which option is checked.
 *
 * @param {object} options
 * @param {{deckPicker: EventTarget}} options.elements
 * @param {(deckId: string) => void} options.onSelect
 * @returns {() => void}
 */
export function bindDeckPicker({ elements, onSelect } = {}) {
  const picker = elements?.deckPicker;

  if (!canListen(picker) || typeof onSelect !== "function") {
    throw new TypeError("The deck picker requires its element and a handler.");
  }

  const handleChange = (event) => onSelect(event.target.value);

  picker.addEventListener("change", handleChange);

  return function cleanup() {
    picker.removeEventListener("change", handleChange);
  };
}

/**
 * Bind the two round-level buttons: leaving a saved round behind on Home, and
 * putting the open question back into the deck.
 *
 * @param {object} options
 * @param {{startNewButton: EventTarget, skipButton: EventTarget}} options.elements
 * @param {{startNew(): Promise<void>, skip(): Promise<void>}} options.controller
 * @returns {() => void}
 */
export function bindRoundControls({ elements, controller } = {}) {
  if (
    !canListen(elements?.startNewButton)
    || !canListen(elements?.skipButton)
  ) {
    throw new TypeError("Round controls require both buttons.");
  }

  if (
    typeof controller?.startNew !== "function"
    || typeof controller?.skip !== "function"
  ) {
    throw new TypeError("Round controls require a Controller.");
  }

  const handleStartNew = () => void controller.startNew();
  const handleSkip = () => void controller.skip();

  elements.startNewButton.addEventListener("click", handleStartNew);
  elements.skipButton.addEventListener("click", handleSkip);

  return function cleanup() {
    elements.startNewButton.removeEventListener("click", handleStartNew);
    elements.skipButton.removeEventListener("click", handleSkip);
  };
}
