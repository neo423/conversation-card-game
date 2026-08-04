import { createScreenTransition } from "../../src/animations/screenTransition.js";
import { enterDeck } from "../../src/animations/deckAnimations.js";
import { enterDeckReduced } from "../../src/animations/reducedMotion.js";

const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);
const mode = params.get("mode") === "reduced"
  ? "reduced"
  : params.get("mode") === "raw"
    ? "raw"
    : "standard";
const interruptAtMs = Math.min(
  Math.max(Number(params.get("interruptAtMs") ?? 0) || 0, 0),
  2_000,
);
const interruptAction = params.get("action") === "destroy"
  ? "destroy"
  : "finish";
const doublePlay = params.get("doublePlay") === "1";

if (!frame) {
  throw new Error("Task 7 QA fixture requires its production iframe.");
}

frame.addEventListener("load", async () => {
  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument;
  const markers = [];
  const targets = {
    homeScreen: frameDocument.querySelector('[data-screen="home"]'),
    homeBrand: frameDocument.querySelector("[data-home-brand-group]"),
    homeCopy: frameDocument.querySelector(".home-screen__statement"),
    homeHero: frameDocument.querySelector("[data-home-hero]"),
    startButton: frameDocument.querySelector('[data-action="start"]'),
    homeValues: frameDocument.querySelector("[data-home-values]"),
    tableScreen: frameDocument.querySelector('[data-screen="table"]'),
    tableHeader: frameDocument.querySelector("[data-game-header]"),
    tableDeck: frameDocument.querySelector("[data-deck-mount]"),
    hintRegion: frameDocument.querySelector("[data-hint-region]"),
  };
  const stackCards = Array.from(
    frameDocument.querySelectorAll("[data-deck-proxy]"),
  );

  if (
    !frameWindow?.gsap
    || stackCards.length !== 8
    || Object.values(targets).some((target) => !target)
  ) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 7 QA fixture could not resolve production mounts.");
  }

  const transition = createScreenTransition({
    gsap: frameWindow.gsap,
    elements: mode === "raw" ? {} : targets,
  });
  const startDeckEntrance = () => {
    markers.push("raw-start");
    return mode === "reduced"
      ? enterDeckReduced({ gsap: frameWindow.gsap, stackCards })
      : enterDeck({ gsap: frameWindow.gsap, stackCards });
  };

  // Present the dual-mounted deckEntering state exactly as the Task 6
  // Renderer contract renders it, without touching game state.
  targets.homeScreen.dataset.screenPresence = "exiting";
  targets.tableScreen.hidden = false;
  targets.tableScreen.inert = true;
  targets.tableScreen.setAttribute("aria-hidden", "true");
  targets.tableScreen.dataset.screenPresence = "entering";
  targets.tableScreen.dataset.status = "deckEntering";
  document.body.dataset.qaState = "ready";

  window.__fixture = { transition, markers, targets };

  if (interruptAtMs > 0) {
    window.setTimeout(() => {
      markers.push(`${interruptAction}-at-${interruptAtMs}ms`);
      if (interruptAction === "destroy") {
        transition.destroy();
      } else {
        transition.finishImmediately();
      }
    }, interruptAtMs);
  }

  document.body.dataset.qaState = "running";

  const playOptions = {
    reduced: mode === "reduced",
    startDeckEntrance,
  };
  const firstPlay = transition.play(playOptions);

  if (doublePlay) {
    const secondPlay = transition.play(playOptions);
    markers.push(
      secondPlay === firstPlay ? "double-play-shared" : "double-play-split",
    );
  }

  try {
    await firstPlay;
    markers.push("play-resolved");
  } catch (error) {
    markers.push(`play-rejected:${error?.name ?? "Error"}`);
    document.body.dataset.qaState = "error";
    throw error;
  }

  // Hand the stable Table state back, mirroring the deckReady render.
  targets.homeScreen.hidden = true;
  targets.homeScreen.inert = true;
  targets.homeScreen.setAttribute("aria-hidden", "true");
  targets.homeScreen.dataset.screenPresence = "absent";
  targets.tableScreen.inert = false;
  targets.tableScreen.removeAttribute("aria-hidden");
  targets.tableScreen.dataset.screenPresence = "stable";
  targets.tableScreen.dataset.status = "deckReady";
  document.body.dataset.qaState = interruptAtMs > 0
    ? "interrupted"
    : "complete";
}, { once: true });
