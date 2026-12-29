import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createGameController } from "../src/controllers/gameController.js";
import { main } from "../src/main.js";
import { createLocalGameSession } from "../src/state/localGameSession.js";
import { createDeferred } from "./helpers/deferred.mjs";
import {
  createFakeAnimations,
} from "./helpers/fakeAnimations.mjs";
import { createFakeDocument } from "./helpers/fakeDom.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";
import {
  createFakeEventTarget,
  createFakeMediaQueryList,
  createFakeTimers,
} from "./helpers/fakeMotionEnvironment.mjs";

const LOCAL_QUESTIONS = JSON.parse(
  await readFile(
    new URL("../data/questions.json", import.meta.url),
    "utf8",
  ),
);

function createState(overrides = {}) {
  return {
    status: "deckReady",
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
    ...overrides,
  };
}

function createRepository(ids = [1, 2, 3]) {
  const questions = Object.freeze(
    ids.map((id) =>
      Object.freeze({
        id,
        category: "everyday",
        level: 1,
        question: `這是提供給控制器測試使用的第${id}個完整問題。`,
      }),
    ),
  );
  const byId = new Map(
    questions.map((question) => [question.id, question]),
  );

  return Object.freeze({
    questions,
    byId,
    getById(id) {
      const question = byId.get(id);

      if (!question) {
        throw new RangeError(`Unknown question id: ${id}`);
      }

      return question;
    },
  });
}

function createRecordingSession(
  initialState,
  {
    rejectOnceAt = null,
    trace = [],
  } = {},
) {
  const localSession = createLocalGameSession(initialState);
  const actions = [];
  let rejected = false;

  const session = Object.freeze({
    getState: localSession.getState,
    subscribe: localSession.subscribe,
    async dispatch(action) {
      actions.push(action);
      trace.push(`action:${action.type}`);

      if (!rejected && action.type === rejectOnceAt) {
        rejected = true;
        throw new Error(`Rejected ${action.type}`);
      }

      return localSession.dispatch(action);
    },
  });

  return {
    actions,
    session,
  };
}

function createSequenceRng(values) {
  let index = 0;

  return () => {
    if (index >= values.length) {
      throw new Error("Test RNG sequence exhausted.");
    }

    const value = values[index];
    index += 1;
    return value;
  };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function createProductionDocument({
  finePointer = true,
  permissionResult = "denied",
  reducedMotion = false,
  localStorage = null,
} = {}) {
  const baseDocument = createFakeDocument();
  const documentEvents = createFakeEventTarget({
    visibilityState: "visible",
  });
  const timers = createFakeTimers();
  const motionQuery = createFakeMediaQueryList(reducedMotion);
  const finePointerQuery = createFakeMediaQueryList(finePointer);
  const screenOrientation = createFakeEventTarget({ angle: 0 });
  const permissionCalls = [];

  function FakeDeviceOrientationEvent() {}
  FakeDeviceOrientationEvent.requestPermission = async () => {
    permissionCalls.push("request");
    return permissionResult;
  };

  const windowRef = createFakeEventTarget({
    isSecureContext: true,
    localStorage,
    DeviceOrientationEvent: FakeDeviceOrientationEvent,
    screen: { orientation: screenOrientation },
    setTimeout: timers.timers.setTimeout,
    clearTimeout: timers.timers.clearTimeout,
  });
  windowRef.matchMedia = (query) =>
    query === "(pointer: fine)" ? finePointerQuery : motionQuery;

  const documentRef = {
    ...baseDocument,
    addEventListener: documentEvents.addEventListener,
    removeEventListener: documentEvents.removeEventListener,
    dispatchEvent: documentEvents.dispatchEvent,
    listenerCount: documentEvents.listenerCount,
    get visibilityState() {
      return documentEvents.visibilityState;
    },
    defaultView: windowRef,
    activeElement: null,
  };
  const decorate = (element) => {
    const events = createFakeEventTarget();
    const capturedPointers = new Set();

    element.hidden = false;
    element.disabled = false;
    element.isConnected = true;
    element.addEventListener = events.addEventListener;
    element.removeEventListener = events.removeEventListener;
    element.dispatchEvent = events.dispatchEvent;
    element.listenerCount = events.listenerCount;
    element.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 240,
      height: 320,
      right: 240,
      bottom: 320,
    });
    element.setPointerCapture = (pointerId) => {
      capturedPointers.add(pointerId);
    };
    element.releasePointerCapture = (pointerId) => {
      capturedPointers.delete(pointerId);
    };
    element.hasPointerCapture = (pointerId) =>
      capturedPointers.has(pointerId);
    element.focus = () => {
      documentRef.activeElement = element;
    };
    return element;
  };
  const createElement = baseDocument.createElement.bind(baseDocument);
  const createElementNS = baseDocument.createElementNS.bind(baseDocument);

  documentRef.createElement = (tagName) => decorate(createElement(tagName));
  documentRef.createElementNS = (namespaceURI, tagName) =>
    decorate(createElementNS(namespaceURI, tagName));

  const createDiv = () => documentRef.createElement("div");
  const selectors = new Map([
    ["#app", documentRef.createElement("main")],
    ["[data-shell-status]", documentRef.createElement("p")],
    ["[data-home-hero]", createDiv()],
    ['[data-screen="home"]', documentRef.createElement("section")],
    ['[data-screen="table"]', documentRef.createElement("section")],
    ['[data-action="start"]', documentRef.createElement("button")],
    ["[data-start-label]", documentRef.createElement("span")],
    ['[data-action="start-new"]', documentRef.createElement("button")],
    ['[data-action="menu-order"]', documentRef.createElement("button")],
    ['[data-action="menu-change-deck"]', documentRef.createElement("button")],
    ["[data-deck-picker]", documentRef.createElement("fieldset")],
    ['[data-action="skip"]', documentRef.createElement("button")],
    ['[data-action="deck"]', documentRef.createElement("button")],
    ["[data-deck-mount]", createDiv()],
    ["[data-active-card-mount]", createDiv()],
    ["[data-discard-region]", createDiv()],
    ["[data-progress-text]", documentRef.createElement("p")],
    ["[data-status-text]", documentRef.createElement("p")],
    ["[data-interaction-hint]", documentRef.createElement("p")],
    ["[data-interaction-description]", documentRef.createElement("p")],
    ["[data-secondary-menu-mount]", createDiv()],
    ['[data-action="secondary-menu"]', documentRef.createElement("button")],
    ["[data-secondary-menu]", createDiv()],
    ['[data-action="menu-reshuffle"]', documentRef.createElement("button")],
    ['[data-action="reload"]', documentRef.createElement("button")],
    ["[data-game-live-region]", documentRef.createElement("p")],
    ["[data-complete-panel]", documentRef.createElement("section")],
    ["[data-complete-text]", documentRef.createElement("p")],
    ["[data-complete-hint]", documentRef.createElement("p")],
    ['[data-action="play-again"]', documentRef.createElement("button")],
    ['[data-action="return-home"]', documentRef.createElement("button")],
    ["[data-error-panel]", documentRef.createElement("section")],
    ["[data-error-text]", documentRef.createElement("p")],
    ["[data-home-brand-group]", documentRef.createElement("header")],
    [".home-screen__statement", documentRef.createElement("p")],
    ["[data-home-values]", documentRef.createElement("section")],
    ["[data-game-header]", documentRef.createElement("header")],
    ["[data-hint-region]", createDiv()],
  ]);
  const stackCards = Array.from({ length: 8 }, createDiv);

  documentRef.querySelector = (selector) => selectors.get(selector) ?? null;
  const deckOptions = ["family", "partner", "friends"].map((value) =>
    Object.assign(documentRef.createElement("input"), { value }));

  documentRef.querySelectorAll = (selector) => ({
    "[data-deck-proxy]": stackCards,
    "[data-deck-option]": deckOptions,
  })[selector] ?? [];

  return {
    deckOptions,
    documentRef,
    finePointerQuery,
    motionQuery,
    permissionCalls,
    screenOrientation,
    selectors,
    stackCards,
    windowRef,
  };
}

function createProductionGsap() {
  const fake = createFakeGsap();
  const tickerCallbacks = new Set();

  fake.gsap.version = "3.12.5";
  fake.gsap.getProperty = (target, property) =>
    fake.read(target)[property] ?? 0;
  fake.gsap.ticker = {
    time: 0,
    add(callback) {
      tickerCallbacks.add(callback);
    },
    remove(callback) {
      tickerCallbacks.delete(callback);
    },
  };

  return {
    ...fake,
    tickerCallbacks,
  };
}

function createQuestionsFetch({ ok = true, json = LOCAL_QUESTIONS } = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return {
      ok,
      status: ok ? 200 : 503,
      async json() {
        return json;
      },
    };
  };

  return { calls, fetchImpl };
}

async function flushProductionWork() {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
}

async function finishNewTimelines(harness) {
  let idlePasses = 0;

  while (idlePasses < 2) {
    await flushProductionWork();

    if (harness.timelineCursor >= harness.gsap.timelines.length) {
      idlePasses += 1;
      continue;
    }

    idlePasses = 0;
    while (harness.timelineCursor < harness.gsap.timelines.length) {
      const timeline = harness.gsap.timelines[harness.timelineCursor];
      harness.timelineCursor += 1;
      timeline.complete();
      await flushProductionWork();
    }
  }
}

async function createProductionHarness(options = {}) {
  const dom = createProductionDocument(options.dom);
  const gsap = createProductionGsap();
  const questions = createQuestionsFetch(options.fetch);
  const cleanup = await main({
    documentRef: dom.documentRef,
    fetchImpl: questions.fetchImpl,
    gsap: gsap.gsap,
  });

  return {
    ...dom,
    cleanup,
    fetchCalls: questions.calls,
    gsap,
    timelineCursor: 0,
  };
}

function dispatchPointer(element, type, overrides = {}) {
  element.dispatchEvent({
    type,
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
    clientX: 120,
    clientY: 160,
    timeStamp: 0,
    preventDefault() {},
    ...overrides,
  });
}

test("runs the complete happy path in action and animation order", async () => {
  const trace = [];
  const recording = createRecordingSession(
    {
      status: "home",
      remainingIds: [],
      drawnIds: [],
      currentCardId: null,
      cycle: 0,
      errorMessage: null,
    },
    { trace },
  );
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  assert.deepEqual(
    Object.keys(controller).sort(),
    [
      "discard",
      "draw",
      "enterTable",
      "restart",
      "resume",
      "returnHome",
      "reveal",
      "setOrderMode",
      "shuffle",
      "skip",
      "skipShuffle",
    ],
  );

  await controller.enterTable();
  await controller.shuffle();
  await controller.reveal();
  await controller.discard("left", "button");

  assert.deepEqual(trace, [
    "action:ENTER_TABLE_STARTED",
    "animation:enterDeck",
    "action:ENTER_TABLE_COMPLETED",
    "action:SHUFFLE_STARTED",
    "animation:shuffleDeck",
    "action:SHUFFLE_COMPLETED",
    "action:DRAW_STARTED",
    "animation:drawCard",
    "action:DRAW_COMPLETED",
    "action:REVEAL_STARTED",
    "animation:flipCard",
    "action:REVEAL_COMPLETED",
    "action:DISCARD_STARTED",
    "animation:discardCard",
    "animation:drawCard",
    "action:DISCARD_COMPLETED",
  ]);

  assert.deepEqual(recording.actions[3], {
    type: "SHUFFLE_COMPLETED",
    order: [2, 3, 1],
  });
  assert.deepEqual(recording.actions[5], {
    type: "DRAW_COMPLETED",
    cardId: 1,
  });
  assert.deepEqual(recording.actions[8], {
    type: "DISCARD_STARTED",
    direction: "left",
    source: "button",
  });

  const replacementCall = fake.calls.find(
    ({ method, args }) =>
      method === "drawCard" && args[0]?.replacement === true,
  );
  assert.deepEqual(replacementCall, {
    method: "drawCard",
    args: [{ replacement: true }],
  });
  assert.deepEqual(recording.session.getState(), {
    status: "cardBack",
    remainingIds: [2],
    drawnIds: [1],
    currentCardId: 3,
    cycle: 0,
    errorMessage: null,
  });
});

test("uses injected deterministic RNG to create reproducible ordering", async () => {
  const ids = [1, 2, 3, 4, 5];
  const values = [0, 0.5, 0.25, 0.75];
  const first = createRecordingSession(createState());
  const second = createRecordingSession(createState());
  const firstFake = createFakeAnimations();
  const secondFake = createFakeAnimations();
  const firstController = createGameController({
    session: first.session,
    repository: createRepository(ids),
    animations: firstFake.animations,
    rng: createSequenceRng(values),
  });
  const secondController = createGameController({
    session: second.session,
    repository: createRepository(ids),
    animations: secondFake.animations,
    rng: createSequenceRng(values),
  });

  await firstController.shuffle();
  await secondController.shuffle();

  for (const { actions } of [first, second]) {
    assert.deepEqual(
      actions.find(({ type }) => type === "SHUFFLE_COMPLETED").order,
      [4, 2, 5, 3, 1],
    );
  }
});

test("locks conflicting operations while an animation is pending", async () => {
  const shuffleDeferred = createDeferred();
  const trace = [];
  const recording = createRecordingSession(createState(), { trace });
  const fake = createFakeAnimations({
    trace,
    behaviors: {
      shuffleDeck: () => shuffleDeferred.promise,
    },
  });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  const firstShuffle = controller.shuffle();
  await flushMicrotasks();

  assert.equal(recording.session.getState().status, "shuffling");
  assert.deepEqual(trace, [
    "action:SHUFFLE_STARTED",
    "animation:shuffleDeck",
  ]);

  await Promise.all([
    controller.shuffle(),
    controller.draw(),
    controller.restart(),
  ]);

  assert.deepEqual(trace, [
    "action:SHUFFLE_STARTED",
    "animation:shuffleDeck",
  ]);

  shuffleDeferred.resolve();
  await firstShuffle;

  assert.equal(recording.session.getState().status, "cardBack");
  assert.equal(
    recording.actions.filter(({ type }) => type === "SHUFFLE_STARTED").length,
    1,
  );
  assert.equal(
    recording.actions.filter(({ type }) => type === "SHUFFLE_COMPLETED").length,
    1,
  );
});

test("ignores intents that selectors reject", async () => {
  const cardBack = createRecordingSession(
    createState({
      status: "cardBack",
      remainingIds: [1],
      currentCardId: 2,
    }),
  );
  const cardBackFake = createFakeAnimations();
  const cardBackController = createGameController({
    session: cardBack.session,
    repository: createRepository(),
    animations: cardBackFake.animations,
    rng: () => 0,
  });

  await cardBackController.discard("left", "button");

  assert.deepEqual(cardBack.actions, []);
  assert.deepEqual(cardBackFake.calls, []);

  const cardFront = createRecordingSession(
    createState({
      status: "cardFront",
      remainingIds: [1],
      currentCardId: 2,
    }),
  );
  const cardFrontFake = createFakeAnimations();
  const cardFrontController = createGameController({
    session: cardFront.session,
    repository: createRepository(),
    animations: cardFrontFake.animations,
    rng: () => 0,
  });

  await cardFrontController.reveal();

  assert.deepEqual(cardFront.actions, []);
  assert.deepEqual(cardFrontFake.calls, []);
});

test("restart resets a current card before shuffling a new cycle", async () => {
  const trace = [];
  const recording = createRecordingSession(
    createState({
      status: "cardFront",
      remainingIds: [1],
      drawnIds: [3],
      currentCardId: 2,
      cycle: 4,
    }),
    { trace },
  );
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  await controller.restart();

  assert.deepEqual(trace, [
    "action:RESTART_STARTED",
    "animation:resetDeck",
    "animation:shuffleDeck",
    "action:RESTART_COMPLETED",
    "action:DRAW_STARTED",
    "animation:drawCard",
    "action:DRAW_COMPLETED",
  ]);
  assert.deepEqual(
    fake.calls.find(({ method }) => method === "shuffleDeck").args,
    [{ quick: true }],
    "a replay uses the short shuffle",
  );
  assert.deepEqual(recording.session.getState(), {
    status: "cardBack",
    remainingIds: [2, 3],
    drawnIds: [],
    currentCardId: 1,
    cycle: 5,
    errorMessage: null,
  });
});

test("restart skips resetDeck when there is no current card", async () => {
  const trace = [];
  const recording = createRecordingSession(
    createState({
      status: "complete",
      remainingIds: [],
      drawnIds: [1, 2, 3],
      cycle: 1,
    }),
    { trace },
  );
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  await controller.restart();

  assert.deepEqual(trace, [
    "action:RESTART_STARTED",
    "animation:shuffleDeck",
    "action:RESTART_COMPLETED",
    "action:DRAW_STARTED",
    "animation:drawCard",
    "action:DRAW_COMPLETED",
  ]);
  assert.equal(recording.session.getState().cycle, 2);
  assert.equal(recording.session.getState().status, "cardBack");
});

test("discard enters complete without drawing a replacement", async () => {
  const trace = [];
  const recording = createRecordingSession(
    createState({
      status: "cardFront",
      remainingIds: [],
      drawnIds: [2, 3],
      currentCardId: 1,
    }),
    { trace },
  );
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  await controller.discard("right", "gesture");

  assert.deepEqual(trace, [
    "action:DISCARD_STARTED",
    "animation:discardCard",
    "action:DISCARD_COMPLETED",
  ]);
  assert.equal(recording.session.getState().status, "complete");
  assert.equal(recording.session.getState().currentCardId, null);
});

test("animation rejection finishes its stage and still reaches stable state", async () => {
  const trace = [];
  const recording = createRecordingSession(
    createState({
      status: "cardBack",
      remainingIds: [1],
      currentCardId: 2,
    }),
    { trace },
  );
  const fake = createFakeAnimations({
    trace,
    behaviors: {
      flipCard: () => Promise.reject(new Error("flip failed")),
    },
  });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  await controller.reveal();

  assert.deepEqual(trace, [
    "action:REVEAL_STARTED",
    "animation:flipCard",
    "animation:finishImmediately:flip",
    "action:REVEAL_COMPLETED",
  ]);
  assert.equal(recording.session.getState().status, "cardFront");
  assert.equal(
    recording.actions.some(({ type }) => type === "SESSION_FAILED"),
    false,
  );
});

test("unrecoverable session failure dispatches SESSION_FAILED", async () => {
  const trace = [];
  const recording = createRecordingSession(
    createState({
      status: "readyToDraw",
      remainingIds: [1],
    }),
    {
      rejectOnceAt: "DRAW_COMPLETED",
      trace,
    },
  );
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => 0,
  });

  await controller.draw();

  assert.deepEqual(trace, [
    "action:DRAW_STARTED",
    "animation:drawCard",
    "action:DRAW_COMPLETED",
    "action:SESSION_FAILED",
  ]);
  assert.equal(recording.session.getState().status, "error");
  assert.equal(
    recording.session.getState().errorMessage,
    "Rejected DRAW_COMPLETED",
  );
});

test("shuffle dependency failure enters error without starting animation", async () => {
  const trace = [];
  const recording = createRecordingSession(createState(), { trace });
  const fake = createFakeAnimations({ trace });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
    rng: () => Number.NaN,
  });

  await controller.shuffle();

  assert.deepEqual(trace, [
    "action:SHUFFLE_STARTED",
    "action:SESSION_FAILED",
  ]);
  assert.equal(recording.session.getState().status, "error");
  assert.match(recording.session.getState().errorMessage, /rng/i);
  assert.deepEqual(fake.calls, []);
});

test("Task 20 composes one inactive production runtime and one binding set", async () => {
  const dom = createProductionDocument();
  const gsap = createProductionGsap();
  const questions = createQuestionsFetch();
  const firstBootstrap = main({
    documentRef: dom.documentRef,
    fetchImpl: questions.fetchImpl,
    gsap: gsap.gsap,
  });
  const repeatedBootstrap = main({
    documentRef: dom.documentRef,
    fetchImpl: questions.fetchImpl,
    gsap: gsap.gsap,
  });
  const [cleanup, repeatedCleanup] = await Promise.all([
    firstBootstrap,
    repeatedBootstrap,
  ]);
  const startButton = dom.selectors.get('[data-action="start"]');
  const deckButton = dom.selectors.get('[data-action="deck"]');
  const activeMount = dom.selectors.get("[data-active-card-mount]");
  const activeCard = activeMount.firstElementChild;
  const heroMount = dom.selectors.get("[data-home-hero]");

  assert.equal(cleanup, repeatedCleanup);
  assert.equal(questions.calls.length, 1);
  assert.equal(dom.selectors.get("#app").dataset.runtimeStatus, "ready");
  assert.equal(dom.selectors.get("#app").dataset.gsapVersion, "3.12.5");
  assert.equal(activeMount.children.length, 1);
  assert.equal(startButton.listenerCount("click"), 1);
  assert.equal(deckButton.listenerCount("click"), 1);
  assert.equal(activeCard.listenerCount("pointerdown"), 1);
  assert.equal(activeCard.listenerCount("pointerup"), 1);
  assert.equal(gsap.tickerCallbacks.size, 0);
  assert.equal(dom.permissionCalls.length, 0);
  assert.equal(dom.documentRef.listenerCount("visibilitychange"), 0);
  assert.equal(dom.windowRef.listenerCount("deviceorientation"), 0);
  // Home is static markup: bootstrapping must not add to it or listen on it.
  assert.equal(heroMount.children.length, 0);
  assert.equal(heroMount.listenerCount("pointerdown"), 0);
  assert.equal(heroMount.listenerCount("pointermove"), 0);

  cleanup();
  cleanup();

  assert.equal(startButton.listenerCount("click"), 0);
  assert.equal(deckButton.listenerCount("click"), 0);
  assert.equal(activeCard.listenerCount("pointerdown"), 0);
  assert.equal(activeCard.listenerCount("pointermove"), 0);
  assert.equal(activeCard.listenerCount("pointerup"), 0);
  assert.equal(dom.motionQuery.listenerCount("change"), 0);
  assert.equal(dom.finePointerQuery.listenerCount("change"), 0);
  assert.equal(gsap.tickerCallbacks.size, 0);
});

test("Task 20 gates Start once and completes the gesture-first production flow", async () => {
  const harness = await createProductionHarness();
  const home = harness.selectors.get('[data-screen="home"]');
  const table = harness.selectors.get('[data-screen="table"]');
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const activeMount = harness.selectors.get("[data-active-card-mount]");
  const activeCard = activeMount.firstElementChild;

  assert.equal(home.hidden, false);
  assert.equal(table.hidden, true);
  assert.equal(table.dataset.status, "home");

  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);

  assert.equal(harness.permissionCalls.length, 1);
  assert.equal(table.dataset.status, "deckReady");
  assert.equal(home.hidden, true);
  assert.equal(table.hidden, false);
  assert.equal(harness.documentRef.activeElement, deckButton);
  assert.equal(harness.gsap.tickerCallbacks.size, 1);
  assert.equal(harness.documentRef.listenerCount("visibilitychange"), 1);
  assert.equal(harness.screenOrientation.listenerCount("change"), 1);

  deckButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardBack");
  assert.equal(activeCard.dataset.cardFace, "back");
  assert.equal(
    harness.selectors.get("[data-progress-text]").textContent,
    "第 1 / 20 張",
  );

  dispatchPointer(activeCard, "pointerdown", { timeStamp: 100 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointerup", { timeStamp: 140 });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardFront");
  assert.equal(activeCard.dataset.cardFace, "front");

  dispatchPointer(activeCard, "pointerdown", { timeStamp: 200 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointermove", {
    clientX: 140,
    timeStamp: 300,
  });
  dispatchPointer(activeCard, "pointerup", {
    clientX: 140,
    timeStamp: 320,
  });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardFront");

  dispatchPointer(activeCard, "pointerdown", { timeStamp: 400 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointermove", {
    clientX: 205,
    timeStamp: 550,
  });
  dispatchPointer(activeCard, "pointerup", {
    clientX: 205,
    timeStamp: 570,
  });
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "cardBack");
  assert.equal(activeCard.dataset.cardFace, "back");
  assert.equal(
    harness.selectors.get("[data-progress-text]").textContent,
    "第 2 / 20 張",
  );
  assert.equal(activeMount.children.length, 1);

  harness.cleanup();
  assert.equal(harness.gsap.tickerCallbacks.size, 0);
  assert.equal(harness.documentRef.listenerCount("visibilitychange"), 0);
  assert.equal(harness.screenOrientation.listenerCount("change"), 0);
});

test("Task 6 keeps Home accessible during deckEntering and hands off at deckReady", async () => {
  const harness = await createProductionHarness();
  const home = harness.selectors.get('[data-screen="home"]');
  const table = harness.selectors.get('[data-screen="table"]');
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');

  assert.equal(home.hidden, false);
  assert.equal(home.inert, false);
  assert.equal(home.getAttribute("aria-hidden"), null);
  assert.equal(home.dataset.screenPresence, "stable");
  assert.equal(table.hidden, true);
  assert.equal(table.inert, true);
  assert.equal(table.getAttribute("aria-hidden"), "true");
  assert.equal(table.dataset.screenPresence, "absent");

  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  await flushProductionWork();

  assert.equal(table.dataset.status, "deckEntering");
  assert.equal(harness.permissionCalls.length, 1);
  assert.equal(home.hidden, false);
  assert.equal(home.inert, false);
  assert.equal(home.getAttribute("aria-hidden"), null);
  assert.equal(home.dataset.screenPresence, "exiting");
  assert.equal(table.hidden, false);
  assert.equal(table.inert, true);
  assert.equal(table.getAttribute("aria-hidden"), "true");
  assert.equal(table.dataset.screenPresence, "entering");
  assert.notEqual(harness.documentRef.activeElement, deckButton);

  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "deckReady");
  assert.equal(home.hidden, true);
  assert.equal(home.inert, true);
  assert.equal(home.getAttribute("aria-hidden"), "true");
  assert.equal(home.dataset.screenPresence, "absent");
  assert.equal(table.hidden, false);
  assert.equal(table.inert, false);
  assert.equal(table.getAttribute("aria-hidden"), null);
  assert.equal(table.dataset.screenPresence, "stable");
  assert.equal(harness.documentRef.activeElement, deckButton);

  harness.cleanup();
});

test("Task 8 composes the screen transition into the production Start flow", async () => {
  const harness = await createProductionHarness();
  const home = harness.selectors.get('[data-screen="home"]');
  const table = harness.selectors.get('[data-screen="table"]');
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const homeBrand = harness.selectors.get("[data-home-brand-group]");
  const tableHeader = harness.selectors.get("[data-game-header]");

  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  startButton.dispatchEvent({ type: "click" });
  await flushProductionWork();

  assert.equal(table.dataset.status, "deckEntering");
  assert.equal(harness.permissionCalls.length, 1);
  assert.equal(
    harness.gsap.timelines.length,
    1,
    "one composed screen timeline owns the entry",
  );
  assert.equal(harness.gsap.timelines[0].duration(), 0.52);

  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "deckReady");
  assert.equal(
    harness.gsap.timelines.length,
    2,
    "the screen timeline starts exactly one raw entrance",
  );
  assert.equal(harness.gsap.timelines[1].duration(), 0.9);
  assert.equal(home.hidden, true);
  assert.equal(table.hidden, false);
  assert.equal(harness.documentRef.activeElement, deckButton);
  assert.equal(
    harness.gsap.read(homeBrand).clearProps,
    "opacity,transform,willChange",
  );
  assert.equal(
    harness.gsap.read(tableHeader).clearProps,
    "opacity,transform,willChange",
  );
  for (const proxy of harness.stackCards) {
    assert.equal(
      harness.gsap.read(proxy).clearProps,
      "transform,opacity,willChange,zIndex,xPercent",
    );
  }

  harness.cleanup();
});

test("Task 8 reduced production entry uses the composed opacity-only sequence", async () => {
  const harness = await createProductionHarness({
    dom: { reducedMotion: true },
  });
  const table = harness.selectors.get('[data-screen="table"]');
  const startButton = harness.selectors.get('[data-action="start"]');

  startButton.dispatchEvent({ type: "click" });
  await flushProductionWork();

  assert.equal(table.dataset.status, "deckEntering");
  assert.equal(harness.permissionCalls.length, 0);
  assert.equal(harness.gsap.timelines.length, 1);
  assert.equal(harness.gsap.timelines[0].duration(), 0.14);

  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "deckReady");
  assert.equal(harness.gsap.timelines.length, 2);
  assert.equal(harness.gsap.timelines[1].duration(), 0.12);

  harness.cleanup();
});

test("Task 8 cleanup during deckEntering settles the composed entry safely", async () => {
  const harness = await createProductionHarness();
  const startButton = harness.selectors.get('[data-action="start"]');
  const homeBrand = harness.selectors.get("[data-home-brand-group]");

  startButton.dispatchEvent({ type: "click" });
  await flushProductionWork();
  assert.equal(
    harness.selectors.get('[data-screen="table"]').dataset.status,
    "deckEntering",
  );

  harness.cleanup();
  harness.cleanup();

  for (const timeline of harness.gsap.timelines) {
    timeline.complete();
  }
  await flushProductionWork();

  assert.equal(
    harness.gsap.read(homeBrand).clearProps,
    "opacity,transform,willChange",
  );
});

test("Task 11 completes a whole 20-card round through the composed production flow", async () => {
  const harness = await createProductionHarness();
  const home = harness.selectors.get('[data-screen="home"]');
  const table = harness.selectors.get('[data-screen="table"]');
  const progress = harness.selectors.get("[data-progress-text]");
  const liveRegion = harness.selectors.get("[data-game-live-region]");
  const completePanel = harness.selectors.get("[data-complete-panel]");
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const activeMount = harness.selectors.get("[data-active-card-mount]");
  const activeCard = activeMount.firstElementChild;
  const announcements = [];
  const seenQuestions = new Set();
  const originalLive = Object.getOwnPropertyDescriptor(
    liveRegion,
    "textContent",
  );

  Object.defineProperty(liveRegion, "textContent", {
    configurable: true,
    get: () => announcements.at(-1) ?? "",
    set(value) {
      if (String(value) !== "") {
        announcements.push(String(value));
      }
    },
  });

  startButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "deckReady");
  assert.equal(home.hidden, true);

  deckButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardBack");

  const deckMount = harness.selectors.get("[data-deck-mount]");
  const deckDepths = [Number(deckMount.dataset.deckDepth)];

  for (let round = 0; round < 20; round += 1) {
    assert.equal(
      table.dataset.status,
      "cardBack",
      `round ${round + 1} must start on a Card Back`,
    );
    assert.equal(progress.textContent, `第 ${round + 1} / 20 張`);
    deckDepths.push(Number(deckMount.dataset.deckDepth));

    const timeStamp = 1000 + round * 1000;

    dispatchPointer(activeCard, "pointerdown", { timeStamp });
    await flushProductionWork();
    dispatchPointer(activeCard, "pointerup", { timeStamp: timeStamp + 40 });
    await finishNewTimelines(harness);

    assert.equal(table.dataset.status, "cardFront");
    assert.equal(activeCard.dataset.cardFace, "front");
    seenQuestions.add(activeCard.getAttribute("aria-label"));

    const direction = round % 2 === 0 ? 1 : -1;

    dispatchPointer(activeCard, "pointerdown", { timeStamp: timeStamp + 100 });
    await flushProductionWork();
    dispatchPointer(activeCard, "pointermove", {
      clientX: 120 + direction * 85,
      timeStamp: timeStamp + 250,
    });
    dispatchPointer(activeCard, "pointerup", {
      clientX: 120 + direction * 85,
      timeStamp: timeStamp + 270,
    });
    await finishNewTimelines(harness);
  }

  assert.equal(table.dataset.status, "complete");
  assert.equal(progress.textContent, "20 張全部聊完");
  assert.equal(
    harness.selectors.get("[data-deck-mount]").dataset.deckDepth,
    "0",
    "the deck is visually empty once every card has been played",
  );
  assert.equal(completePanel.hidden, false);
  assert.equal(
    harness.selectors.get("[data-complete-text]").textContent,
    "這一輪，我們聊完了。",
  );
  assert.equal(
    harness.selectors.get("[data-complete-hint]").textContent,
    "再聊一輪，會先抽還沒聊過的題目。",
  );
  assert.equal(activeMount.children.length, 1);
  assert.equal(harness.stackCards.length, 8);
  assert.equal(seenQuestions.size, 20, "every question must be unique");

  // The deck must thin out smoothly across the round: never thicker than
  // before, never losing more than one visible layer in a single step.
  deckDepths.push(Number(deckMount.dataset.deckDepth));
  assert.equal(deckDepths.at(0), 8, "a fresh deck shows all eight layers");
  assert.equal(deckDepths.at(-1), 0, "the exhausted deck shows none");

  for (let index = 1; index < deckDepths.length; index += 1) {
    const drop = deckDepths[index - 1] - deckDepths[index];

    assert.ok(drop >= 0, `deck thickened at step ${index}`);
    assert.ok(drop <= 1, `deck lost ${drop} layers at step ${index}`);
  }
  assert.equal(
    announcements.filter((message) => message === "本輪題目已全部完成。")
      .length,
    1,
  );
  assert.equal(
    announcements.filter((message) => message === "牌堆已洗好。")
      .length,
    1,
  );

  if (originalLive) {
    Object.defineProperty(liveRegion, "textContent", originalLive);
  }

  harness.cleanup();
});

test("Task 11 recovers a fresh cycle through restart after completion", async () => {
  const repository = createRepository([1, 2]);
  const session = createLocalGameSession(
    createState({
      status: "cardFront",
      remainingIds: [],
      drawnIds: [2],
      currentCardId: 1,
    }),
  );
  const fake = createFakeAnimations();
  const controller = createGameController({
    session,
    repository,
    animations: fake.animations,
    rng: createSequenceRng([0, 0]),
  });

  await controller.discard("left", "gesture");
  assert.equal(session.getState().status, "complete");
  assert.equal(session.getState().currentCardId, null);

  const cycleBefore = session.getState().cycle;
  await controller.restart();
  const restarted = session.getState();

  assert.equal(restarted.status, "cardBack");
  assert.equal(restarted.cycle, cycleBefore + 1);
  assert.equal(restarted.drawnIds.length, 0);
  assert.equal(restarted.remainingIds.length, 1);
  assert.notEqual(restarted.currentCardId, null);
});

test("Task 21 restarts a fresh round from the production secondary menu", async () => {
  const harness = await createProductionHarness();
  const table = harness.selectors.get('[data-screen="table"]');
  const trigger = harness.selectors.get('[data-action="secondary-menu"]');
  const menu = harness.selectors.get("[data-secondary-menu]");
  const reshuffle = harness.selectors.get('[data-action="menu-reshuffle"]');
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const progress = harness.selectors.get("[data-progress-text]");
  const activeCard = harness.selectors
    .get("[data-active-card-mount]")
    .firstElementChild;

  startButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  deckButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);

  dispatchPointer(activeCard, "pointerdown", { timeStamp: 100 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointerup", { timeStamp: 140 });
  await finishNewTimelines(harness);
  dispatchPointer(activeCard, "pointerdown", { timeStamp: 200 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointermove", {
    clientX: 205,
    timeStamp: 350,
  });
  dispatchPointer(activeCard, "pointerup", {
    clientX: 205,
    timeStamp: 370,
  });
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "cardBack");
  assert.equal(progress.textContent, "第 2 / 20 張");
  assert.equal(trigger.disabled, false);

  trigger.dispatchEvent({ type: "click" });
  assert.equal(menu.hidden, false);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");

  reshuffle.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  assert.equal(progress.textContent, "第 2 / 20 張", "the first tap only asks");

  reshuffle.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(progress.textContent, "第 1 / 20 張");
  assert.equal(table.dataset.status, "cardBack");
  assert.equal(
    harness.selectors.get("[data-active-card-mount]").children.length,
    1,
  );

  harness.cleanup();
  assert.equal(trigger.listenerCount("click"), 0);
  assert.equal(reshuffle.listenerCount("click"), 0);
});

test("the finished round offers another round and a way back Home", async () => {
  const harness = await createProductionHarness();
  const home = harness.selectors.get('[data-screen="home"]');
  const table = harness.selectors.get('[data-screen="table"]');
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const playAgain = harness.selectors.get('[data-action="play-again"]');
  const returnHome = harness.selectors.get('[data-action="return-home"]');
  const activeCard = harness.selectors
    .get("[data-active-card-mount]")
    .firstElementChild;
  const press = async (key) => {
    activeCard.dispatchEvent({ type: "keydown", key, preventDefault() {} });
    await finishNewTimelines(harness);
  };
  const click = async (button) => {
    button.dispatchEvent({ type: "click" });
    await finishNewTimelines(harness);
  };
  const finishRound = async () => {
    for (let index = 0; index < 20; index += 1) {
      await press("Enter");
      await press("ArrowLeft");
    }

    assert.equal(table.dataset.status, "complete");
    assert.equal(harness.documentRef.activeElement, playAgain);
  };

  await click(startButton);

  await click(deckButton);
  await finishRound();

  await click(playAgain);
  assert.equal(table.dataset.status, "cardBack");
  await finishRound();

  await click(returnHome);
  assert.equal(table.dataset.status, "home");
  assert.equal(home.hidden, false);
  assert.equal(table.hidden, true);
  assert.equal(harness.documentRef.activeElement, startButton);

  // Start works a second time without asking for motion access again.
  await click(startButton);
  assert.equal(table.dataset.status, "deckReady");
  assert.equal(home.hidden, true);
  assert.equal(harness.permissionCalls.length, 1);
  await click(deckButton);
  await finishRound();

  harness.cleanup();
  assert.equal(playAgain.listenerCount("click"), 0);
  assert.equal(returnHome.listenerCount("click"), 0);
});

test("Task 23 completes a keyboard-only round with the approved focus rules", async () => {
  const harness = await createProductionHarness();
  const table = harness.selectors.get('[data-screen="table"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const trigger = harness.selectors.get('[data-action="secondary-menu"]');
  const activeCard = harness.selectors
    .get("[data-active-card-mount]")
    .firstElementChild;
  const press = (element, key) => {
    element.dispatchEvent({
      type: "keydown",
      key,
      preventDefault() {},
    });
  };

  harness.selectors.get('[data-action="start"]').dispatchEvent({
    type: "click",
  });
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "deckReady");
  assert.equal(harness.documentRef.activeElement, deckButton);

  deckButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardBack");
  assert.equal(
    harness.documentRef.activeElement,
    activeCard,
    "a drawn Card takes focus",
  );
  assert.equal(activeCard.getAttribute("role"), "button");
  assert.equal(activeCard.getAttribute("tabindex"), "0");
  assert.equal(activeCard.getAttribute("aria-keyshortcuts"), "Enter Space");

  press(activeCard, "Enter");
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "cardFront");
  assert.equal(
    activeCard.getAttribute("aria-keyshortcuts"),
    "ArrowLeft ArrowRight",
  );
  assert.match(
    activeCard.getAttribute("aria-label"),
    /使用左右方向鍵前往下一張/,
  );

  press(activeCard, "ArrowRight");
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "cardBack");
  assert.equal(
    harness.selectors.get("[data-progress-text]").textContent,
    "第 2 / 20 張",
  );

  press(activeCard, " ");
  await finishNewTimelines(harness);
  assert.equal(table.dataset.status, "cardFront");

  press(activeCard, "ArrowLeft");
  await finishNewTimelines(harness);

  assert.equal(table.dataset.status, "cardBack");
  assert.equal(
    harness.selectors.get("[data-progress-text]").textContent,
    "第 3 / 20 張",
  );
  assert.equal(
    harness.selectors.get("[data-active-card-mount]").children.length,
    1,
  );
  assert.equal(trigger.disabled, false);

  assert.equal(activeCard.listenerCount("keydown"), 1);
  harness.cleanup();
  assert.equal(activeCard.listenerCount("keydown"), 0);
});

test("Task 20 cleanup cancels an active drag and removes temporary presentation", async () => {
  const harness = await createProductionHarness();
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');
  const activeCard = harness.selectors.get(
    "[data-active-card-mount]",
  ).firstElementChild;

  startButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  deckButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);
  dispatchPointer(activeCard, "pointerdown", { timeStamp: 100 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointerup", { timeStamp: 140 });
  await finishNewTimelines(harness);

  dispatchPointer(activeCard, "pointerdown", { timeStamp: 200 });
  await flushProductionWork();
  dispatchPointer(activeCard, "pointermove", {
    clientX: 135,
    timeStamp: 280,
  });
  assert.equal(activeCard.classList.contains("is-dragging"), true);

  harness.cleanup();
  harness.cleanup();

  assert.equal(activeCard.classList.contains("is-dragging"), false);
  assert.equal(activeCard.listenerCount("pointermove"), 0);
  assert.equal(harness.gsap.tickerCallbacks.size, 0);
  assert.equal(harness.documentRef.listenerCount("visibilitychange"), 0);
  assert.equal(harness.screenOrientation.listenerCount("change"), 0);
});

test("Task 20 failure path renders the fixed product error without controls", async () => {
  const harness = await createProductionHarness({
    fetch: { ok: false },
  });
  const table = harness.selectors.get('[data-screen="table"]');
  const errorPanel = harness.selectors.get("[data-error-panel]");
  const startButton = harness.selectors.get('[data-action="start"]');
  const deckButton = harness.selectors.get('[data-action="deck"]');

  assert.equal(table.dataset.status, "error");
  assert.equal(errorPanel.hidden, false);
  assert.equal(
    harness.selectors.get("[data-error-text]").textContent,
    "題目暫時無法載入，請重新整理頁面。",
  );
  assert.equal(startButton.listenerCount("click"), 0);
  assert.equal(deckButton.listenerCount("click"), 0);
  assert.equal(harness.gsap.tickerCallbacks.size, 0);

  // The reload action is the only recovery path and stays bound even when
  // bootstrap itself failed before the rest of the application composed.
  assert.equal(
    harness.selectors.get('[data-action="reload"]').listenerCount("click"),
    1,
  );
  assert.equal(
    harness.selectors
      .get('[data-action="menu-reshuffle"]')
      .listenerCount("click"),
    0,
  );

  harness.cleanup();
  assert.equal(
    harness.selectors.get('[data-action="reload"]').listenerCount("click"),
    0,
  );
});

test("Task 20 contains invalid GSAP and schema failures in the renderer", async () => {
  const invalidGsapDom = createProductionDocument();
  const validQuestions = createQuestionsFetch();
  const invalidGsapCleanup = await main({
    documentRef: invalidGsapDom.documentRef,
    fetchImpl: validQuestions.fetchImpl,
    gsap: { version: "3.12.4" },
  });

  assert.equal(validQuestions.calls.length, 0);
  assert.equal(
    invalidGsapDom.selectors.get('[data-screen="table"]').dataset.status,
    "error",
  );
  assert.equal(
    invalidGsapDom.selectors.get("[data-error-panel]").hidden,
    false,
  );
  invalidGsapCleanup();

  const invalidSchema = await createProductionHarness({
    fetch: { json: [] },
  });

  assert.equal(
    invalidSchema.selectors.get('[data-screen="table"]').dataset.status,
    "error",
  );
  assert.equal(
    invalidSchema.selectors.get("[data-error-panel]").hidden,
    false,
  );
  invalidSchema.cleanup();
});

test("Task 20 Reduced Motion starts without prompting or scheduling motion", async () => {
  const harness = await createProductionHarness({
    dom: { reducedMotion: true },
  });
  const startButton = harness.selectors.get('[data-action="start"]');

  startButton.dispatchEvent({ type: "click" });
  await finishNewTimelines(harness);

  assert.equal(harness.permissionCalls.length, 0);
  assert.equal(
    harness.selectors.get('[data-screen="table"]').dataset.status,
    "deckReady",
  );
  assert.equal(harness.gsap.tickerCallbacks.size, 0);
  assert.equal(harness.documentRef.listenerCount("visibilitychange"), 0);
  assert.equal(harness.windowRef.listenerCount("deviceorientation"), 0);

  harness.cleanup();
});

test("Task 20 source shares one motion identity and imports no QA fixture", async () => {
  const source = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );

  assert.equal(
    source.match(/createCardGyroFloat\s*\(/g)?.length,
    1,
  );
  assert.match(
    source,
    /motion\s*=\s*createCardGyroFloat\s*\(/,
  );
  assert.match(
    source,
    /createAnimationContext\s*\([\s\S]*?motion[\s\S]*?\)/,
  );
  assert.match(
    source,
    /bindCardGestures\s*\([\s\S]*?motion[\s\S]*?\)/,
  );
  assert.doesNotMatch(source, /tests\/manual|fixture|nextButton|reshuffleButton/i);
});

function createMemoryStorage() {
  const values = new Map();

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test("skip puts the open card at the bottom and does not count it", async () => {
  const recording = createRecordingSession(createState({
    status: "cardFront",
    remainingIds: [1, 2],
    drawnIds: [4],
    currentCardId: 3,
  }));
  const fake = createFakeAnimations();
  const controller = createGameController({
    session: recording.session,
    repository: createRepository([1, 2, 3, 4]),
    animations: fake.animations,
  });

  await controller.skip();

  const state = recording.session.getState();
  assert.equal(state.status, "cardBack");
  assert.deepEqual(state.remainingIds, [3, 1]);
  assert.equal(state.currentCardId, 2);
  assert.deepEqual(state.drawnIds, [4]);

  await controller.skip();
  assert.equal(
    recording.session.getState().currentCardId,
    2,
    "an unopened card cannot be skipped",
  );
});

test("skipShuffle ends only a running shuffle and still deals the card", async () => {
  const shuffleDeferred = createDeferred();
  const recording = createRecordingSession(createState());
  const fake = createFakeAnimations({
    behaviors: {
      shuffleDeck: () => shuffleDeferred.promise,
      finishImmediately: () => shuffleDeferred.resolve(),
    },
  });
  const controller = createGameController({
    session: recording.session,
    repository: createRepository(),
    animations: fake.animations,
  });
  const finishes = () =>
    fake.calls.filter(({ method }) => method === "finishImmediately").length;

  controller.skipShuffle();
  assert.equal(finishes(), 0);

  const shuffle = controller.shuffle();
  await flushMicrotasks();
  controller.skipShuffle();
  await shuffle;

  assert.equal(finishes(), 1);
  assert.equal(recording.session.getState().status, "cardBack");
  controller.skipShuffle();
  assert.equal(finishes(), 1);
});

test("setOrderMode reorders only the cards still in the deck", async () => {
  const questions = LOCAL_QUESTIONS;
  const level = new Map(questions.map(({ id, level: value }) => [id, value]));
  const ids = questions.map(({ id }) => id);
  const recording = createRecordingSession(createState({
    status: "cardBack",
    remainingIds: ids.slice(0, 18),
    drawnIds: [ids[18]],
    currentCardId: ids[19],
  }));
  const controller = createGameController({
    session: recording.session,
    repository: { questions },
    animations: createFakeAnimations().animations,
    initialOrderMode: "random",
  });

  await controller.setOrderMode("gradual");

  const state = recording.session.getState();
  const upcoming = [...state.remainingIds].reverse().map((id) => level.get(id));
  assert.deepEqual(upcoming, upcoming.toSorted((a, b) => a - b));
  assert.deepEqual(state.remainingIds.toSorted((a, b) => a - b), ids.slice(0, 18));
  assert.equal(state.currentCardId, ids[19]);
  assert.equal(state.status, "cardBack");

  const count = recording.actions.length;
  await controller.setOrderMode("gradual");
  await controller.setOrderMode("nonsense");
  assert.equal(recording.actions.length, count);
});

test("a reload offers the unfinished round and continues it on the same card", async () => {
  const localStorage = createMemoryStorage();
  const click = async (harness, action) => {
    harness.selectors.get(`[data-action="${action}"]`)
      .dispatchEvent({ type: "click" });
    await finishNewTimelines(harness);
  };
  const press = async (harness, key) => {
    harness.selectors.get("[data-active-card-mount]").firstElementChild
      .dispatchEvent({ type: "keydown", key, preventDefault() {} });
    await finishNewTimelines(harness);
  };
  const progress = (harness) =>
    harness.selectors.get("[data-progress-text]").textContent;
  const label = (harness) =>
    harness.selectors.get("[data-active-card-mount]").firstElementChild
      .getAttribute("aria-label");
  const startLabel = (harness) =>
    harness.selectors.get("[data-start-label]").textContent;

  const first = await createProductionHarness({ dom: { localStorage } });
  assert.equal(startLabel(first), "開始對話");
  await click(first, "start");
  await click(first, "deck");
  await press(first, "Enter");
  await press(first, "ArrowLeft");
  await press(first, "Enter");
  const openQuestion = label(first);
  first.cleanup();

  const second = await createProductionHarness({ dom: { localStorage } });
  assert.equal(startLabel(second), "繼續第 2 張");
  assert.equal(
    second.selectors.get('[data-action="start-new"]').hidden,
    false,
  );
  await click(second, "start");
  assert.equal(
    second.selectors.get('[data-screen="table"]').dataset.status,
    "cardBack",
  );
  assert.equal(progress(second), "第 2 / 20 張");
  await press(second, "Enter");
  assert.equal(label(second), openQuestion);
  second.cleanup();

  // 開始新的一輪 drops the saved round and starts from an undealt deck.
  const third = await createProductionHarness({ dom: { localStorage } });
  await click(third, "start-new");
  assert.equal(
    third.selectors.get('[data-screen="table"]').dataset.status,
    "deckReady",
  );
  third.cleanup();

  const fourth = await createProductionHarness({ dom: { localStorage } });
  assert.equal(startLabel(fourth), "開始對話");
  fourth.cleanup();
});

test("each deck deals its own questions, keeps its round and avoids repeats", async () => {
  const localStorage = createMemoryStorage();
  const harness = await createProductionHarness({
    dom: { localStorage },
  });
  const decksOf = new Map(
    LOCAL_QUESTIONS.map(({ question, decks }) => [question, decks]),
  );
  const table = harness.selectors.get('[data-screen="table"]');
  const card = harness.selectors.get("[data-active-card-mount]").firstElementChild;
  const startLabel = harness.selectors.get("[data-start-label]");
  const click = async (action) => {
    harness.selectors.get(`[data-action="${action}"]`)
      .dispatchEvent({ type: "click" });
    await finishNewTimelines(harness);
  };
  const press = async (key) => {
    card.dispatchEvent({ type: "keydown", key, preventDefault() {} });
    await finishNewTimelines(harness);
  };
  const choose = (value) => harness.selectors.get("[data-deck-picker]")
    .dispatchEvent({ type: "change", target: { value } });
  const readQuestion = () =>
    card.getAttribute("aria-label").match(/^問題：(.+)。使用左右/)[1];
  const playRound = async () => {
    const seen = [];

    for (let index = 0; index < 20; index += 1) {
      await press("Enter");
      seen.push(readQuestion());
      await press("ArrowLeft");
    }

    assert.equal(table.dataset.status, "complete");
    return seen;
  };

  assert.deepEqual(
    harness.deckOptions.map(({ checked }) => checked),
    [true, false, false],
  );
  choose("partner");
  assert.deepEqual(
    harness.deckOptions.map(({ checked }) => checked),
    [false, true, false],
  );

  await click("start");
  await click("deck");
  const first = await playRound();
  assert.ok(first.every((text) => decksOf.get(text).includes("partner")));

  await click("play-again");
  const second = await playRound();
  assert.equal(new Set([...first, ...second]).size, 40, "no repeats in 40 cards");

  // Leave the third round on an open card and look at another deck.
  await click("play-again");
  await press("Enter");
  const open = readQuestion();
  choose("friends");
  assert.equal(harness.deckOptions[1].checked, true, "a dealt deck is fixed");
  await click("secondary-menu");
  await click("menu-change-deck");
  assert.equal(table.dataset.status, "home");
  assert.equal(startLabel.textContent, "繼續第 1 張");

  choose("friends");
  assert.equal(startLabel.textContent, "開始對話");
  await click("start");
  await click("deck");
  await press("Enter");
  assert.ok(decksOf.get(readQuestion()).includes("friends"));

  await click("secondary-menu");
  await click("menu-change-deck");
  choose("partner");
  assert.equal(startLabel.textContent, "繼續第 1 張");
  await click("start");
  await press("Enter");
  assert.equal(readQuestion(), open);
  harness.cleanup();
  assert.equal(
    harness.selectors.get("[data-deck-picker]").listenerCount("change"),
    0,
  );

  const reloaded = await createProductionHarness({
    dom: { localStorage },
  });
  assert.equal(reloaded.deckOptions[1].checked, true, "the choice is remembered");
  reloaded.cleanup();
});
