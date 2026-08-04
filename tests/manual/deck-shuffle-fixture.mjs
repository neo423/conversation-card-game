import { shuffleDeck } from "../../src/animations/deckAnimations.js";

const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);

function boundedNumber(name, fallback, min, max) {
  const value = Number(params.get(name) ?? fallback);

  return Number.isFinite(value)
    ? Math.min(Math.max(value, min), max)
    : fallback;
}

const startDelayMs = boundedNumber("startDelayMs", 0, 0, 4_000);
const playbackRate = boundedNumber("playbackRate", 1, 0.25, 1);
const requestedPauseAtMs = params.has("pauseAtMs")
  ? boundedNumber("pauseAtMs", 0, 0, 3_200)
  : null;
const runs = Math.trunc(boundedNumber("runs", 1, 1, 2));

if (!frame) {
  throw new Error("Task 14 QA fixture requires its production iframe.");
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
    throw new Error("Task 14 QA fixture could not resolve production mounts.");
  }

  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  tableScreen.dataset.status = "shuffling";
  deckButton.disabled = true;
  deckButton.setAttribute("aria-disabled", "true");
  frameWindow.gsap.globalTimeline.timeScale(playbackRate);
  document.body.dataset.qaState = "ready";

  if (startDelayMs > 0) {
    await new Promise((resolve) => {
      window.setTimeout(resolve, startDelayMs);
    });
  }

  for (let run = 1; run <= runs; run += 1) {
    document.body.dataset.qaRun = String(run);
    document.body.dataset.qaState = "running";

    const shuffle = shuffleDeck({
      gsap: frameWindow.gsap,
      stackCards,
    });

    if (requestedPauseAtMs !== null && run === 1) {
      window.setTimeout(() => {
        frameWindow.gsap.globalTimeline.pause();
        document.body.dataset.qaState = "paused";
        document.body.dataset.qaPauseAtMs = String(requestedPauseAtMs);
      }, requestedPauseAtMs / playbackRate);
    }

    await shuffle;

    if (run < runs) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, 120);
      });
    }
  }

  frameWindow.gsap.globalTimeline.timeScale(1);
  tableScreen.dataset.status = "readyToDraw";
  deckButton.disabled = false;
  deckButton.setAttribute("aria-disabled", "false");
  document.body.dataset.qaState = "complete";
}, { once: true });
