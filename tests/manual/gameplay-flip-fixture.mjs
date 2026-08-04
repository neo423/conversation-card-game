import { bindGameplayCardFlip } from "../../src/animations/gameplayCardAnimations.js";
import { renderCard } from "../../src/ui/cardView.js";

const QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "當安心和冒險只能選一個時，你通常會怎麼選？",
});

const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);
const mode = ["edge", "progress", "final", "rapid", "finish"]
  .includes(params.get("mode"))
  ? params.get("mode")
  : "start";

if (!frame) {
  throw new Error("Task 16 QA fixture requires its production iframe.");
}

function createElementRefs(root) {
  return Object.freeze({
    root,
    contactShadow: root.querySelector(".card-contact-shadow"),
    liftLayer: root.querySelector(".card-lift"),
    floatLayer: root.querySelector(".card-float"),
    tiltLayer: root.querySelector(".card-tilt"),
    inner: root.querySelector(".card-inner"),
    back: root.querySelector(".card-back"),
    questionFace: root.querySelector(".card-question-face"),
    edges: Object.freeze(Array.from(root.querySelectorAll(".card-edge"))),
    numberText: root.querySelector(".card-question-face__number"),
    categoryText: root.querySelector(".card-question-face__category"),
    questionText: root.querySelector(".card-question-face__question"),
    divider: root.querySelector(".card-question-face__divider"),
    levelText: root.querySelector(".card-question-face__level"),
    starsRoot: root.querySelector(".card-question-face__stars"),
    levelLabel: root.querySelector(".card-question-face__level-label"),
    guideText: root.querySelector(".card-question-face__guide"),
    brandMark: root.querySelector(".card-question-face__brand-mark"),
  });
}

function latestTimeline(gsap) {
  return gsap.globalTimeline
    .getChildren(false, false, true)
    .at(-1);
}

function assertCompleteElements(elements) {
  const missing = Object.entries(elements)
    .filter(([key, value]) => key !== "edges" && value === null)
    .map(([key]) => key);

  if (missing.length > 0 || elements.edges.length !== 4) {
    throw new Error(`Task 16 QA fixture is missing Card refs: ${missing.join(", ")}`);
  }
}

frame.addEventListener("load", async () => {
  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument;
  const homeScreen = frameDocument.querySelector('[data-screen="home"]');
  const tableScreen = frameDocument.querySelector('[data-screen="table"]');
  const deckMount = frameDocument.querySelector("[data-deck-mount]");
  const activeCardMount = frameDocument.querySelector(
    "[data-active-card-mount]",
  );
  const root = activeCardMount?.querySelector(".card-root");
  const stackCards = Array.from(
    frameDocument.querySelectorAll("[data-deck-proxy]"),
  );

  if (
    !frameWindow?.gsap
    || !homeScreen
    || !tableScreen
    || !deckMount
    || !activeCardMount
    || !root
    || stackCards.length !== 8
  ) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 16 QA fixture could not resolve production mounts.");
  }

  const elements = createElementRefs(root);
  assertCompleteElements(elements);
  renderCard(elements, QUESTION);

  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  activeCardMount.hidden = false;
  root.hidden = false;
  root.style.setProperty("--card-orientation", "0deg");
  root.dataset.cardFace = "back";
  tableScreen.dataset.status = "cardBack";

  const questionNode = elements.questionText;
  const questionText = elements.questionText.textContent;
  const initialStackState = stackCards.map((card) => ({
    transform: card.style.transform,
    opacity: card.style.opacity,
    zIndex: card.style.zIndex,
  }));
  const binding = bindGameplayCardFlip({
    gsap: frameWindow.gsap,
    elements,
  });

  document.body.dataset.qaMode = mode;
  document.body.dataset.qaCardCount = String(
    activeCardMount.querySelectorAll(".card-root").length,
  );

  if (mode === "start") {
    document.body.dataset.qaState = "start";
    return;
  }

  tableScreen.dataset.status = "flipping";
  const operations = mode === "rapid"
    ? Array.from({ length: 10 }, () => binding.flipCard())
    : [binding.flipCard()];
  const timeline = latestTimeline(frameWindow.gsap);

  if (!timeline) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 16 QA fixture could not resolve its Flip timeline.");
  }

  document.body.dataset.qaTimelineCount = String(
    frameWindow.gsap.globalTimeline.getChildren(false, false, true).length,
  );
  document.body.dataset.qaSharedPromise = String(
    operations.every((operation) => operation === operations[0]),
  );

  if (mode === "edge" || mode === "progress") {
    const pauseSeconds = mode === "edge" ? 0.34 : 0.46;

    timeline.pause(pauseSeconds);
    document.body.dataset.qaOrientation = String(
      Number(frameWindow.gsap.getProperty(elements.inner, "rotationY"))
        .toFixed(2),
    );
    document.body.dataset.qaState = mode;
    return;
  }

  if (mode === "finish") {
    binding.finishImmediately();
  }

  await Promise.all(operations);
  tableScreen.dataset.status = "cardFront";
  root.dataset.cardFace = "front";

  document.body.dataset.qaOrientation = String(
    Number(frameWindow.gsap.getProperty(elements.inner, "rotationY"))
      .toFixed(2),
  );
  document.body.dataset.qaQuestionPreserved = String(
    elements.questionText === questionNode
    && elements.questionText.textContent === questionText,
  );
  document.body.dataset.qaDeckPreserved = String(
    stackCards.every((card, index) =>
      card.style.transform === initialStackState[index].transform
      && card.style.opacity === initialStackState[index].opacity
      && card.style.zIndex === initialStackState[index].zIndex
    ),
  );
  document.body.dataset.qaState = "complete";
}, { once: true });
