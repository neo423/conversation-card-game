import { enterDeck } from "../../src/animations/deckAnimations.js";

const frame = document.querySelector("iframe");
const requestedDelay = Number(
  new URLSearchParams(window.location.search).get("startDelayMs") ?? 0,
);
const startDelayMs = Number.isFinite(requestedDelay)
  ? Math.min(Math.max(requestedDelay, 0), 2_000)
  : 0;

if (!frame) {
  throw new Error("Task 13 QA fixture requires its production iframe.");
}

frame.addEventListener("load", async () => {
  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument;
  const homeScreen = frameDocument.querySelector('[data-screen="home"]');
  const tableScreen = frameDocument.querySelector('[data-screen="table"]');
  const deckMount = frameDocument.querySelector("[data-deck-mount]");
  const deckButton = frameDocument.querySelector('[data-action="deck"]');
  const stackCards = Array.from(
    frameDocument.querySelectorAll("[data-deck-proxy]"),
  );

  if (
    !frameWindow?.gsap
    || !homeScreen
    || !tableScreen
    || !deckMount
    || !deckButton
    || stackCards.length !== 8
  ) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 13 QA fixture could not resolve production mounts.");
  }

  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  tableScreen.dataset.status = "entering";
  deckButton.disabled = true;
  deckButton.setAttribute("aria-disabled", "true");
  document.body.dataset.qaState = "ready";

  if (startDelayMs > 0) {
    await new Promise((resolve) => {
      window.setTimeout(resolve, startDelayMs);
    });
  }

  document.body.dataset.qaState = "running";

  await enterDeck({
    gsap: frameWindow.gsap,
    stackCards,
  });

  tableScreen.dataset.status = "deckReady";
  deckButton.disabled = false;
  deckButton.setAttribute("aria-disabled", "false");
  document.body.dataset.qaState = "complete";
}, { once: true });
