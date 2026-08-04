import {
  drawCard,
  resetDeck,
} from "../../src/animations/deckAnimations.js";

const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);

function boundedNumber(name, fallback, min, max) {
  const value = Number(params.get(name) ?? fallback);

  return Number.isFinite(value)
    ? Math.min(Math.max(value, min), max)
    : fallback;
}

const mode = params.get("mode") === "replacement"
  ? "replacement"
  : params.get("mode") === "reset"
    ? "reset"
    : "draw";
const startDelayMs = boundedNumber("startDelayMs", 0, 0, 4_000);
const playbackRate = boundedNumber("playbackRate", 1, 0.25, 1);
const pauseAtMs = params.has("pauseAtMs")
  ? boundedNumber("pauseAtMs", 0, 0, 750)
  : null;
const interruptAtMs = params.has("interruptAtMs")
  ? boundedNumber("interruptAtMs", 0, 0, 750)
  : null;
const runs = Math.trunc(boundedNumber("runs", 1, 1, 2));

if (!frame) {
  throw new Error("Task 15 QA fixture requires its production iframe.");
}

function getLatestTimeline(gsap) {
  return gsap.globalTimeline
    .getChildren(false, false, true)
    .at(-1);
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

frame.addEventListener("load", async () => {
  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument;
  const homeScreen = frameDocument.querySelector('[data-screen="home"]');
  const tableScreen = frameDocument.querySelector('[data-screen="table"]');
  const deckMount = frameDocument.querySelector("[data-deck-mount]");
  const deckButton = frameDocument.querySelector('[data-action="deck"]');
  const activeCardMount = frameDocument.querySelector(
    "[data-active-card-mount]",
  );
  const activeCardRoot = activeCardMount?.querySelector(".card-root");
  const stackCards = Array.from(
    frameDocument.querySelectorAll("[data-deck-proxy]"),
  );

  if (
    !frameWindow?.gsap
    || !homeScreen
    || !tableScreen
    || !deckMount
    || !deckButton
    || !activeCardMount
    || !activeCardRoot
    || stackCards.length !== 8
  ) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 15 QA fixture could not resolve production mounts.");
  }

  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  activeCardMount.hidden = false;
  activeCardRoot.hidden = false;
  activeCardRoot.style.setProperty("--card-orientation", "0deg");
  activeCardRoot.dataset.cardFace = "back";
  tableScreen.dataset.status = mode === "reset" ? "restarting" : "drawing";
  deckButton.disabled = true;
  deckButton.setAttribute("aria-disabled", "true");
  frameWindow.gsap.globalTimeline.timeScale(playbackRate);
  document.body.dataset.qaMode = mode;
  document.body.dataset.qaState = "ready";

  if (startDelayMs > 0) {
    await wait(startDelayMs);
  }

  for (let run = 1; run <= runs; run += 1) {
    document.body.dataset.qaRun = String(run);
    document.body.dataset.qaState = "running";

    const animation = mode === "reset"
      ? resetDeck({
        gsap: frameWindow.gsap,
        stackCards,
        activeCardRoot,
      })
      : drawCard({
        gsap: frameWindow.gsap,
        stackCards,
        activeCardRoot,
        replacement: mode === "replacement",
      });
    const timeline = getLatestTimeline(frameWindow.gsap);

    if (!timeline) {
      document.body.dataset.qaState = "error";
      throw new Error("Task 15 QA fixture could not resolve its timeline.");
    }

    if (pauseAtMs !== null && run === 1) {
      timeline.pause(pauseAtMs / 1_000);
      document.body.dataset.qaState = "paused";
      document.body.dataset.qaPauseAtMs = String(pauseAtMs);
      return;
    }

    if (interruptAtMs !== null && run === 1) {
      window.setTimeout(() => {
        timeline.kill();
        document.body.dataset.qaInterrupted = "true";
      }, interruptAtMs / playbackRate);
    }

    await animation;

    if (run < runs) {
      await wait(120);
    }
  }

  frameWindow.gsap.globalTimeline.timeScale(1);
  if (mode === "reset") {
    activeCardMount.hidden = true;
    activeCardRoot.hidden = true;
    tableScreen.dataset.status = "readyToDraw";
  } else {
    tableScreen.dataset.status = "cardBack";
  }
  deckButton.disabled = false;
  deckButton.setAttribute("aria-disabled", "false");
  document.body.dataset.qaState = "complete";
}, { once: true });
