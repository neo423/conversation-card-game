import { createAnimationContext } from "../../src/animations/animationContext.js";
import { renderCard } from "../../src/ui/cardView.js";

const QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "哪一個選擇，最讓你感覺自己正在成為想成為的人？",
});

const VALID_MODES = new Set([
  "standard-chain",
  "reduced-chain",
  "standard-edge",
  "standard-final",
  "reduced-final",
  "reduced-shuffle-mid",
  "reduced-discard-mid",
]);

const frame = document.querySelector("iframe");
const requestedMode = new URLSearchParams(window.location.search).get("mode");
const mode = VALID_MODES.has(requestedMode)
  ? requestedMode
  : "standard-final";

if (!frame) {
  throw new Error("Task 18 QA fixture requires its production iframe.");
}

function resolveCard(root) {
  const selectorByKey = {
    contactShadow: ".card-contact-shadow",
    liftLayer: ".card-lift",
    floatLayer: ".card-float",
    tiltLayer: ".card-tilt",
    inner: ".card-inner",
    back: ".card-back",
    questionFace: ".card-question-face",
    numberText: ".card-question-face__number",
    categoryText: ".card-question-face__category",
    questionText: ".card-question-face__question",
    divider: ".card-question-face__divider",
    levelText: ".card-question-face__level",
    starsRoot: ".card-question-face__stars",
    levelLabel: ".card-question-face__level-label",
    guideText: ".card-question-face__guide",
    brandMark: ".card-question-face__brand-mark",
  };
  const refs = Object.fromEntries(
    Object.entries(selectorByKey).map(([key, selector]) => [
      key,
      root.querySelector(selector),
    ]),
  );

  return Object.freeze({
    root,
    ...refs,
    edges: Object.freeze(Array.from(root.querySelectorAll(".card-edge"))),
  });
}

function latestTimeline(gsap) {
  return gsap.globalTimeline
    .getChildren(false, false, true)
    .at(-1);
}

function publish(frameDocument, gsap, card, dom, trace, elapsedMs = 0) {
  const documentElement = frameDocument.documentElement;

  Object.assign(document.body.dataset, {
    qaMode: mode,
    qaCardRootCount: String(
      frameDocument.querySelectorAll(".card-root").length,
    ),
    qaActiveCardRootCount: String(
      frameDocument.querySelectorAll(
        "[data-active-card-mount] > .card-root",
      ).length,
    ),
    qaDeckProxyCount: String(dom.stackCards.length),
    qaNodeCount: String(frameDocument.querySelectorAll("*").length),
    qaOrientation: String(Number(gsap.getProperty(card.inner, "rotationY"))),
    qaOpacity: String(Number(gsap.getProperty(card.root, "opacity"))),
    qaRootX: String(Number(gsap.getProperty(card.root, "x"))),
    qaRootRotation: String(Number(gsap.getProperty(card.root, "rotation"))),
    qaOverflow: String(Math.max(
      0,
      documentElement.scrollWidth - frameDocument.defaultView.innerWidth,
    )),
    qaElapsedMs: String(Math.round(elapsedMs)),
    qaMotionTrace: trace.join(","),
  });
}

async function runChain(animations) {
  await animations.enterDeck();
  await animations.shuffleDeck();
  await animations.drawCard();
  await animations.flipCard();
  animations.setDragTransform({ x: -18, rotation: -2 });
  await animations.springBack();
  animations.setDragTransform({ x: 22, rotation: 2.4 });
  await animations.discardCard("right");
  await animations.drawCard({ replacement: true });
  await animations.resetDeck();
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
    throw new Error("Task 18 QA fixture could not resolve production mounts.");
  }

  const card = resolveCard(root);
  const missingRef = Object.entries(card).find(([, value]) => !value);

  if (missingRef) {
    document.body.dataset.qaState = "error";
    throw new Error(`Task 18 QA fixture is missing ${missingRef[0]}.`);
  }

  renderCard(card, QUESTION);
  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  activeCardMount.hidden = false;
  root.hidden = false;
  tableScreen.dataset.status = "cardBack";
  root.dataset.cardFace = "back";
  frameWindow.gsap.set(root, { clearProps: "all", opacity: 1 });
  frameWindow.gsap.set(card.inner, { rotationY: 0 });

  const trace = [];
  const motion = Object.freeze({
    suspend(reason) {
      trace.push(`suspend:${reason}`);
      return Promise.resolve();
    },
    resume(reason) {
      trace.push(`resume:${reason}`);
      return Promise.resolve();
    },
  });
  const dom = Object.freeze({
    deckMount,
    stackCards: Object.freeze(stackCards),
  });
  const motionQuery = {
    matches: mode.startsWith("reduced"),
  };
  const animations = createAnimationContext({
    gsap: frameWindow.gsap,
    elements: { dom, card, motion },
    motionQuery,
  });
  const startedAt = performance.now();

  if (mode.endsWith("chain")) {
    await runChain(animations);
    publish(
      frameDocument,
      frameWindow.gsap,
      card,
      dom,
      trace,
      performance.now() - startedAt,
    );
    document.body.dataset.qaState = "chain-complete";
    return;
  }

  if (mode === "reduced-shuffle-mid") {
    void animations.shuffleDeck();
    latestTimeline(frameWindow.gsap)?.pause(0.15);
    publish(frameDocument, frameWindow.gsap, card, dom, trace);
    document.body.dataset.qaState = "shuffle-mid";
    return;
  }

  await animations.drawCard();

  if (mode === "reduced-discard-mid") {
    await animations.flipCard();
    void animations.discardCard("right");
    latestTimeline(frameWindow.gsap)?.pause(0.075);
    publish(frameDocument, frameWindow.gsap, card, dom, trace);
    document.body.dataset.qaState = "discard-mid";
    return;
  }

  const flipPending = animations.flipCard();
  await Promise.resolve();
  const flipTimeline = latestTimeline(frameWindow.gsap);

  if (mode === "standard-edge") {
    flipTimeline?.pause(0.35);
    publish(frameDocument, frameWindow.gsap, card, dom, trace);
    document.body.dataset.qaState = "edge";
    return;
  }

  await flipPending;
  root.dataset.cardFace = "front";
  tableScreen.dataset.status = "cardFront";
  publish(
    frameDocument,
    frameWindow.gsap,
    card,
    dom,
    trace,
    performance.now() - startedAt,
  );
  document.body.dataset.qaState = "flip-complete";
}, { once: true });

if (frame.contentDocument?.readyState === "complete") {
  frame.dispatchEvent(new Event("load"));
}
