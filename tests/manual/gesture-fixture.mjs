import { createAnimationContext } from "../../src/animations/animationContext.js";
import { bindCardGestures } from "../../src/ui/gestures.js";
import { renderCard } from "../../src/ui/cardView.js";

const QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "如果能保留一個人生習慣，你最希望它長久陪著你的是什麼？",
});
const VALID_FACES = new Set(["back", "front"]);
const frame = document.querySelector("iframe");
const params = new URLSearchParams(window.location.search);
const requestedFace = params.get("face");
const face = VALID_FACES.has(requestedFace) ? requestedFace : "front";
const reduced = params.get("motion") === "reduced";
const scenario = params.get("scenario") === "touch-left"
  ? "touch-left"
  : "manual";

if (!frame) {
  throw new Error("Task 19 QA fixture requires its production iframe.");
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

frame.addEventListener("load", () => {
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
    throw new Error("Task 19 QA fixture could not resolve production mounts.");
  }

  const card = resolveCard(root);
  const missingRef = Object.entries(card).find(([, value]) => !value);

  if (missingRef) {
    document.body.dataset.qaState = "error";
    throw new Error(`Task 19 QA fixture is missing ${missingRef[0]}.`);
  }

  renderCard(card, QUESTION);
  homeScreen.hidden = true;
  tableScreen.hidden = false;
  deckMount.hidden = false;
  activeCardMount.hidden = false;
  root.hidden = false;
  root.dataset.cardFace = face;
  root.dataset.qaGestureCard = "";
  tableScreen.dataset.status = face === "back" ? "cardBack" : "cardFront";
  frameWindow.gsap.set(root, { clearProps: "all", opacity: 1 });
  frameWindow.gsap.set(card.inner, {
    rotationY: face === "back" ? 0 : 180,
  });

  let state = Object.freeze({
    status: face === "back" ? "cardBack" : "cardFront",
    remainingIds: Object.freeze([12]),
    drawnIds: Object.freeze([]),
    currentCardId: 11,
    cycle: 1,
    errorMessage: null,
  });
  const trace = [];
  const reasons = new Set();
  let lastPointerType = "";
  const motion = Object.freeze({
    suspend(reason) {
      reasons.add(reason);
      trace.push(`suspend:${reason}`);
      publish();
      return Promise.resolve();
    },
    resume(reason) {
      reasons.delete(reason);
      trace.push(`resume:${reason}`);
      publish();
      return Promise.resolve();
    },
  });
  const dom = Object.freeze({
    deckMount,
    stackCards: Object.freeze(stackCards),
  });
  const baseAnimations = createAnimationContext({
    gsap: frameWindow.gsap,
    elements: { dom, card, motion },
    motionQuery: { matches: reduced },
  });

  function publish() {
    const documentElement = frameDocument.documentElement;

    Object.assign(document.body.dataset, {
      qaState: "ready",
      qaFace: root.dataset.cardFace,
      qaStatus: state.status,
      qaReduced: String(reduced),
      qaScenario: scenario,
      qaPointerType: lastPointerType,
      qaTrace: trace.join(","),
      qaMotionReasons: Array.from(reasons).join(","),
      qaRootX: String(Number(frameWindow.gsap.getProperty(root, "x"))),
      qaRootRotation: String(
        Number(frameWindow.gsap.getProperty(root, "rotation")),
      ),
      qaOrientation: String(
        Number(frameWindow.gsap.getProperty(card.inner, "rotationY")),
      ),
      qaOpacity: String(Number(frameWindow.gsap.getProperty(root, "opacity"))),
      qaDragging: String(root.classList.contains("is-dragging")),
      qaActiveCardRootCount: String(
        frameDocument.querySelectorAll(
          "[data-active-card-mount] > .card-root",
        ).length,
      ),
      qaDeckProxyCount: String(stackCards.length),
      qaOverflow: String(Math.max(
        0,
        documentElement.scrollWidth - frameWindow.innerWidth,
      )),
    });
  }

  const animations = Object.freeze({
    ...baseAnimations,
    setDragTransform(position) {
      trace.push(`drag:${Math.round(position.x)}`);
      baseAnimations.setDragTransform(position);
      publish();
    },
    async springBack() {
      trace.push("spring:start");
      publish();
      await baseAnimations.springBack();
      trace.push("spring:end");
      publish();
    },
  });
  const session = Object.freeze({
    getState() {
      return state;
    },
  });
  const controller = Object.freeze({
    async reveal() {
      trace.push("reveal:start");
      state = Object.freeze({ ...state, status: "flipping" });
      publish();
      await baseAnimations.flipCard();
      state = Object.freeze({ ...state, status: "cardFront" });
      root.dataset.cardFace = "front";
      tableScreen.dataset.status = "cardFront";
      trace.push("reveal:end");
      publish();
    },
    async discard(direction, source) {
      trace.push(`discard:${direction}:${source}:start`);
      state = Object.freeze({ ...state, status: "discarding" });
      publish();
      await baseAnimations.discardCard(direction);
      state = Object.freeze({
        ...state,
        status: "complete",
        remainingIds: Object.freeze([]),
        drawnIds: Object.freeze([11, 12]),
        currentCardId: null,
      });
      trace.push(`discard:${direction}:${source}:end`);
      publish();
    },
  });
  const unbind = bindCardGestures({
    element: root,
    session,
    controller,
    animations,
    motion,
  });

  root.addEventListener("pointerdown", (event) => {
    lastPointerType = event.pointerType;
  }, { capture: true });

  for (const eventName of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ]) {
    root.addEventListener(eventName, () => {
      queueMicrotask(publish);
      frameWindow.setTimeout(publish, reduced ? 200 : 1200);
    });
  }

  frameWindow.__gestureQa = Object.freeze({
    root,
    publish,
    unbind,
  });
  publish();

  if (scenario === "touch-left") {
    root.setPointerCapture = () => {};
    root.hasPointerCapture = () => false;
    root.releasePointerCapture = () => {};

    void (async () => {
      const rect = root.getBoundingClientRect();
      const startX = rect.left + rect.width / 2;
      const startY = rect.top + rect.height / 2;
      const dispatch = (type, clientX) => root.dispatchEvent(
        new frameWindow.PointerEvent(type, {
          bubbles: true,
          button: 0,
          clientX,
          clientY: startY,
          isPrimary: true,
          pointerId: 19,
          pointerType: "touch",
        }),
      );
      const wait = (duration) => new Promise((resolve) => {
        frameWindow.setTimeout(resolve, duration);
      });

      dispatch("pointerdown", startX);
      await wait(30);
      dispatch("pointermove", startX - rect.width * 0.14);
      await wait(30);
      dispatch("pointermove", startX - rect.width * 0.3);
      await wait(30);
      dispatch("pointerup", startX - rect.width * 0.3);
    })();
  }
}, { once: true });

if (frame.contentDocument?.readyState === "complete") {
  frame.dispatchEvent(new Event("load"));
}
