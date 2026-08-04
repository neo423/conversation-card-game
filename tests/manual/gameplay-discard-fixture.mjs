import {
  discardCard,
  setDragTransform,
  springBack,
} from "../../src/animations/cardAnimations.js";
import { renderCard } from "../../src/ui/cardView.js";

const QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "哪一個選擇，最讓你感覺自己正在成為想成為的人？",
});

const DISCARD_MODES = new Set([
  "left-mid",
  "left-exit",
  "left-final",
  "left-interrupt",
  "left-repeat",
  "right-mid",
  "right-exit",
  "right-final",
  "right-interrupt",
  "right-repeat",
]);
const DRAG_MODES = new Set([
  "drag-left",
  "drag-right",
  "spring-mid",
  "spring-final",
  "spring-interrupt",
]);
const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);
const requestedMode = params.get("mode");
const mode = DISCARD_MODES.has(requestedMode) || DRAG_MODES.has(requestedMode)
  ? requestedMode
  : "start";

if (!frame) {
  throw new Error("Task 17 QA fixture requires its production iframe.");
}

function createElementRefs(root) {
  return Object.freeze({
    root,
    inner: root.querySelector(".card-inner"),
    questionText: root.querySelector(".card-question-face__question"),
  });
}

function latestTimeline(gsap) {
  return gsap.globalTimeline
    .getChildren(false, false, true)
    .at(-1);
}

function measure(frameDocument, gsap, root, inner, stackRoot) {
  const rootRect = root.getBoundingClientRect();
  const documentElement = frameDocument.documentElement;

  return Object.freeze({
    cardRootCount: frameDocument.querySelectorAll(".card-root").length,
    nodeCount: frameDocument.querySelectorAll("*").length,
    rootLeft: Number(rootRect.left.toFixed(2)),
    rootRight: Number(rootRect.right.toFixed(2)),
    rootX: Number(gsap.getProperty(root, "x")),
    rootRotation: Number(gsap.getProperty(root, "rotation")),
    rootOpacity: Number(gsap.getProperty(root, "opacity")),
    orientation: Number(gsap.getProperty(inner, "rotationY")),
    stackScale: Number(gsap.getProperty(stackRoot, "scale")),
    overflow: Math.max(0, documentElement.scrollWidth - frameDocument.defaultView.innerWidth),
  });
}

function publish(prefix, snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    const name = `${prefix}${key.charAt(0).toUpperCase()}${key.slice(1)}`;

    document.body.dataset[name] = String(value);
  }
}

function resetActiveCard(gsap, root) {
  gsap.set(root, {
    clearProps: "transform,willChange",
    opacity: 1,
  });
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

  if (
    !frameWindow?.gsap
    || !homeScreen
    || !tableScreen
    || !deckMount
    || !activeCardMount
    || !root
  ) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 17 QA fixture could not resolve production mounts.");
  }

  const elements = createElementRefs(root);

  if (!elements.inner || !elements.questionText) {
    document.body.dataset.qaState = "error";
    throw new Error("Task 17 QA fixture could not resolve shared Card refs.");
  }

  renderCard({
    ...Object.fromEntries(
      [
        "contactShadow",
        "liftLayer",
        "floatLayer",
        "tiltLayer",
        "back",
        "questionFace",
        "numberText",
        "categoryText",
        "divider",
        "levelText",
        "starsRoot",
        "levelLabel",
        "guideText",
        "brandMark",
      ].map((key) => [key, root.querySelector({
        contactShadow: ".card-contact-shadow",
        liftLayer: ".card-lift",
        floatLayer: ".card-float",
        tiltLayer: ".card-tilt",
        back: ".card-back",
        questionFace: ".card-question-face",
        numberText: ".card-question-face__number",
        categoryText: ".card-question-face__category",
        divider: ".card-question-face__divider",
        levelText: ".card-question-face__level",
        starsRoot: ".card-question-face__stars",
        levelLabel: ".card-question-face__level-label",
        guideText: ".card-question-face__guide",
        brandMark: ".card-question-face__brand-mark",
      }[key])]),
    ),
    root,
    inner: elements.inner,
    questionText: elements.questionText,
    edges: Object.freeze(Array.from(root.querySelectorAll(".card-edge"))),
  }, QUESTION);

  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  activeCardMount.hidden = false;
  root.hidden = false;
  root.dataset.cardFace = "front";
  tableScreen.dataset.status = "cardFront";
  frameWindow.gsap.set(elements.inner, { rotationY: 180 });
  resetActiveCard(frameWindow.gsap, root);

  const initial = measure(
    frameDocument,
    frameWindow.gsap,
    root,
    elements.inner,
    deckMount,
  );
  const questionNode = elements.questionText;
  const questionText = elements.questionText.textContent;

  document.body.dataset.qaMode = mode;
  publish("initial", initial);

  if (mode === "start") {
    document.body.dataset.qaState = "start";
    return;
  }

  if (DRAG_MODES.has(mode)) {
    const x = mode === "drag-left" ? -72 : 72;
    const rotation = mode === "drag-left" ? -3 : 3;

    setDragTransform({
      gsap: frameWindow.gsap,
      activeCardRoot: root,
      x,
      rotation,
    });

    if (mode.startsWith("drag-")) {
      publish("final", measure(
        frameDocument,
        frameWindow.gsap,
        root,
        elements.inner,
        deckMount,
      ));
      document.body.dataset.qaState = "drag";
      return;
    }

    const pending = springBack({
      gsap: frameWindow.gsap,
      activeCardRoot: root,
    });
    const timeline = latestTimeline(frameWindow.gsap);

    if (!timeline) {
      throw new Error("Task 17 QA fixture could not resolve spring timeline.");
    }

    if (mode === "spring-mid") {
      timeline.pause(0.16);
      publish("mid", measure(
        frameDocument,
        frameWindow.gsap,
        root,
        elements.inner,
        deckMount,
      ));
      document.body.dataset.qaState = "spring-mid";
      return;
    }

    if (mode === "spring-interrupt") {
      timeline.pause(0.12);
      timeline.kill();
    }

    await pending;
    publish("final", measure(
      frameDocument,
      frameWindow.gsap,
      root,
      elements.inner,
      deckMount,
    ));
    document.body.dataset.qaQuestionPreserved = String(
      elements.questionText === questionNode
      && elements.questionText.textContent === questionText,
    );
    document.body.dataset.qaState = mode === "spring-interrupt"
      ? "spring-interrupt"
      : "spring-complete";
    return;
  }

  const direction = mode.startsWith("left") ? "left" : "right";
  const repeatCount = mode.endsWith("repeat") ? 10 : 1;

  for (let index = 0; index < repeatCount; index += 1) {
    resetActiveCard(frameWindow.gsap, root);
    const pending = discardCard({
      gsap: frameWindow.gsap,
      activeCardRoot: root,
      stackRoot: deckMount,
      direction,
    });
    const timeline = latestTimeline(frameWindow.gsap);

    if (!timeline) {
      throw new Error("Task 17 QA fixture could not resolve discard timeline.");
    }

    if (mode.endsWith("mid") || mode.endsWith("exit")) {
      timeline.pause(mode.endsWith("exit") ? 0.449 : 0.225);
      publish("mid", measure(
        frameDocument,
        frameWindow.gsap,
        root,
        elements.inner,
        deckMount,
      ));
      document.body.dataset.qaState = mode.endsWith("exit")
        ? `${direction}-exit`
        : `${direction}-mid`;
      return;
    }

    if (mode.endsWith("interrupt")) {
      timeline.pause(0.18);
      timeline.kill();
    }

    await pending;
  }

  const final = measure(
    frameDocument,
    frameWindow.gsap,
    root,
    elements.inner,
    deckMount,
  );

  publish("final", final);
  document.body.dataset.qaRepeatCount = String(repeatCount);
  document.body.dataset.qaCardCountStable = String(
    final.cardRootCount === initial.cardRootCount,
  );
  document.body.dataset.qaNodeCountStable = String(
    final.nodeCount === initial.nodeCount,
  );
  document.body.dataset.qaQuestionPreserved = String(
    elements.questionText === questionNode
    && elements.questionText.textContent === questionText,
  );
  document.body.dataset.qaState = mode.endsWith("interrupt")
    ? `${direction}-interrupt`
    : `${direction}-complete`;
}, { once: true });

if (frame.contentDocument?.readyState === "complete") {
  frame.dispatchEvent(new Event("load"));
}
