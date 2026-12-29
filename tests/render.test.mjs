import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createCardPresentation, renderCard } from "../src/ui/cardView.js";
import {
  createRenderer,
  deriveViewModel,
} from "../src/ui/render.js";
import { createAnnouncer } from "../src/ui/announcements.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";

const QUESTIONS = Object.freeze([
  Object.freeze({
    id: 1,
    category: "everyday",
    level: 1,
    question: "今天哪件小事讓你微笑？",
  }),
  Object.freeze({
    id: 2,
    category: "identity",
    level: 3,
    question: "你希望別人如何記得現在的你？",
  }),
]);

function createRepository() {
  const questions = new Map(QUESTIONS.map((question) => [
    question.id,
    question,
  ]));

  return {
    getById(id) {
      const question = questions.get(id);

      if (!question) {
        throw new RangeError(`Unknown question id: ${id}`);
      }

      return question;
    },
  };
}

function createState(status, overrides = {}) {
  return {
    status,
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
    ...overrides,
  };
}

function createUiFixture() {
  const documentRef = createFakeDocument();
  const createElement = () => documentRef.createElement("div");
  const elements = {
    homeScreen: createElement(),
    tableScreen: createElement(),
    deckButton: documentRef.createElement("button"),
    deckMount: createElement(),
    activeCardMount: createElement(),
    progressText: createElement(),
    statusText: createElement(),
    interactionHint: createElement(),
    interactionDescription: createElement(),
    secondaryMenuMount: createElement(),
    secondaryMenuTrigger: documentRef.createElement("button"),
    secondaryMenu: createElement(),
    reshuffleMenuItem: documentRef.createElement("button"),
    startLabel: createElement(),
    deckOptions: ["family", "partner", "friends"].map((value) =>
      Object.assign(documentRef.createElement("input"), { value })),
    startNewButton: documentRef.createElement("button"),
    skipButton: documentRef.createElement("button"),
    reloadButton: documentRef.createElement("button"),
    liveRegion: createElement(),
    completePanel: createElement(),
    completeText: createElement(),
    completeHint: createElement(),
    playAgainButton: documentRef.createElement("button"),
    returnHomeButton: documentRef.createElement("button"),
    errorPanel: createElement(),
    errorText: createElement(),
  };
  const cardElements = createCardPresentation({ documentRef });

  elements.activeCardMount.append(cardElements.root);

  return { documentRef, elements, cardElements };
}

function createMainDocument() {
  const documentRef = createFakeDocument();
  const createElement = () => documentRef.createElement("div");
  const selectors = new Map([
    ["#app", createElement()],
    ["[data-shell-status]", createElement()],
    ["[data-home-hero]", createElement()],
    ['[data-screen="home"]', createElement()],
    ['[data-screen="table"]', createElement()],
    ['[data-action="start"]', documentRef.createElement("button")],
    ["[data-start-label]", createElement()],
    ['[data-action="start-new"]', documentRef.createElement("button")],
    ['[data-action="menu-order"]', documentRef.createElement("button")],
    ['[data-action="menu-change-deck"]', documentRef.createElement("button")],
    ["[data-deck-picker]", createElement()],
    ['[data-action="skip"]', documentRef.createElement("button")],
    ['[data-action="deck"]', documentRef.createElement("button")],
    ["[data-deck-mount]", createElement()],
    ["[data-active-card-mount]", createElement()],
    ["[data-discard-region]", createElement()],
    ["[data-progress-text]", createElement()],
    ["[data-status-text]", createElement()],
    ["[data-interaction-hint]", createElement()],
    ["[data-interaction-description]", createElement()],
    ["[data-secondary-menu-mount]", createElement()],
    ['[data-action="secondary-menu"]', documentRef.createElement("button")],
    ["[data-secondary-menu]", createElement()],
    ['[data-action="menu-reshuffle"]', documentRef.createElement("button")],
    ['[data-action="reload"]', documentRef.createElement("button")],
    ["[data-game-live-region]", createElement()],
    ["[data-complete-panel]", createElement()],
    ["[data-complete-text]", createElement()],
    ["[data-complete-hint]", createElement()],
    ['[data-action="play-again"]', documentRef.createElement("button")],
    ['[data-action="return-home"]', documentRef.createElement("button")],
    ["[data-error-panel]", createElement()],
    ["[data-error-text]", createElement()],
  ]);
  const stackCards = Array.from({ length: 8 }, createElement);

  return {
    documentRef: {
      ...documentRef,
      querySelector(selector) {
        return selectors.get(selector) ?? null;
      },
      querySelectorAll(selector) {
        return selector === "[data-deck-proxy]" ? stackCards : [];
      },
    },
    selectors,
  };
}

test("derives one literal UI contract for every GameStatus", () => {
  const repository = createRepository();
  const cases = [
    ["home", createState("home"), "home", "", true, true],
    [
      "deckEntering",
      createState("deckEntering"),
      "table",
      "正在準備牌堆…",
      true,
      true,
    ],
    [
      "deckReady",
      createState("deckReady"),
      "table",
      "點一下洗牌",
      false,
      true,
    ],
    [
      "shuffling",
      createState("shuffling"),
      "table",
      "正在洗牌…點一下可略過",
      false,
      true,
    ],
    [
      "readyToDraw",
      createState("readyToDraw", { remainingIds: [1, 2] }),
      "table",
      "再點一下，抽一張",
      false,
      true,
    ],
    [
      "drawing",
      createState("drawing", { remainingIds: [1, 2] }),
      "table",
      "正在抽牌…",
      true,
      true,
    ],
    [
      "cardBack",
      createState("cardBack", {
        remainingIds: [2],
        currentCardId: 1,
      }),
      "table",
      "點一下卡牌翻面",
      true,
      false,
    ],
    [
      "flipping",
      createState("flipping", {
        remainingIds: [2],
        currentCardId: 1,
      }),
      "table",
      "正在翻牌…",
      true,
      true,
    ],
    [
      "cardFront",
      createState("cardFront", {
        remainingIds: [2],
        currentCardId: 1,
      }),
      "table",
      "向左或向右滑動卡牌，繼續下一張",
      true,
      false,
    ],
    [
      "discarding",
      createState("discarding", {
        remainingIds: [2],
        currentCardId: 1,
      }),
      "table",
      "正在準備下一張…",
      true,
      true,
    ],
    [
      "complete",
      createState("complete", {
        drawnIds: Array.from({ length: 20 }, (_, index) => index + 1),
      }),
      "table",
      "",
      true,
      true,
    ],
    [
      "error",
      createState("error", { errorMessage: "Repository failed." }),
      "table",
      "",
      true,
      true,
    ],
  ];

  for (
    const [
      status,
      state,
      screen,
      primaryMessage,
      deckDisabled,
      cardDisabled,
    ] of cases
  ) {
    const viewModel = deriveViewModel(state, repository);
    const primaryMessages = [
      viewModel.statusText,
      viewModel.interactionHint,
    ].filter((message) => message !== "");
    const renderedPrimaryMessage = primaryMessages[0] ?? "";

    assert.equal(viewModel.status, status);
    assert.equal(viewModel.screen, screen);
    assert.equal(renderedPrimaryMessage, primaryMessage);
    assert.equal(primaryMessages.length, primaryMessage === "" ? 0 : 1);
    assert.equal(viewModel.deck.disabled, deckDisabled);
    assert.equal(viewModel.activeCard.disabled, cardDisabled);
    assert.equal(
      Object.hasOwn(viewModel, "nextButton"),
      false,
    );
    assert.equal(
      Object.hasOwn(viewModel, "reshuffleButton"),
      false,
    );
  }
});

test("progress names the card on the table instead of the finished count", () => {
  const viewModel = deriveViewModel(
    createState("cardBack", {
      remainingIds: [2],
      drawnIds: [3, 4, 5],
      currentCardId: 1,
    }),
    createRepository(),
  );

  assert.equal(viewModel.progressText, "第 4 / 20 張");
  assert.equal(viewModel.progressLabel, "第 4 張，共 20 張");

  const textFor = (state) => deriveViewModel(state, createRepository()).progressText;

  assert.equal(textFor(createState("deckReady")), "家人 · 共 20 張");
  assert.equal(
    textFor(createState("cardBack", { remainingIds: [2], currentCardId: 1 })),
    "第 1 / 20 張",
    "the first question must not read as zero",
  );
  assert.equal(textFor(createState("complete")), "20 張全部聊完");
});

test("a saved round turns Start into Continue and offers a fresh one", () => {
  const { elements, cardElements } = createUiFixture();
  let saved = { order: [1, 2], drawnIds: [3, 4, 5] };
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
    loadSavedRound: () => saved,
  });

  renderer.render(createState("home"));
  assert.equal(elements.startLabel.textContent, "繼續第 4 張");
  assert.equal(elements.startNewButton.hidden, false);

  saved = null;
  renderer.render(createState("home"));
  assert.equal(elements.startLabel.textContent, "開始對話");
  assert.equal(elements.startNewButton.hidden, true);
});

test("Home checks the chosen deck and the table names it before the deal", () => {
  const { elements, cardElements } = createUiFixture();
  let deck = { id: "partner", label: "伴侶" };
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
    getDeck: () => deck,
  });
  const checked = () => elements.deckOptions.map((option) => option.checked);

  renderer.render(createState("home"));
  assert.deepEqual(checked(), [false, true, false]);

  deck = { id: "friends", label: "朋友" };
  renderer.render(createState("home"));
  assert.deepEqual(checked(), [false, false, true]);

  renderer.render(createState("deckReady"));
  assert.equal(elements.progressText.textContent, "朋友 · 共 20 張");
  assert.equal(
    elements.progressText.getAttribute("aria-label"),
    "朋友牌組，這一輪共 20 張",
  );
});

test("skip is offered only on an open question that can be swapped", () => {
  const visible = (status, overrides) =>
    deriveViewModel(createState(status, overrides), createRepository())
      .skipVisible;

  assert.equal(visible("cardFront", { remainingIds: [2], currentCardId: 1 }), true);
  assert.equal(visible("cardFront", { currentCardId: 1 }), false);
  assert.equal(visible("cardBack", { remainingIds: [2], currentCardId: 1 }), false);
  assert.equal(visible("discarding", { remainingIds: [2], currentCardId: 1 }), false);
});

test("preloads the drawing card and keeps current-card states on one Question", () => {
  const repository = createRepository();
  const drawing = deriveViewModel(
    createState("drawing", { remainingIds: [1, 2] }),
    repository,
  );
  const cardBack = deriveViewModel(
    createState("cardBack", {
      remainingIds: [2],
      currentCardId: 1,
    }),
    repository,
  );
  const cardFront = deriveViewModel(
    createState("cardFront", {
      remainingIds: [2],
      currentCardId: 1,
    }),
    repository,
  );

  assert.equal(drawing.question, QUESTIONS[1]);
  assert.equal(drawing.activeCard.face, "back");
  assert.equal(cardBack.question, QUESTIONS[0]);
  assert.equal(cardBack.activeCard.face, "back");
  assert.equal(cardFront.question, QUESTIONS[0]);
  assert.equal(cardFront.activeCard.face, "front");
  assert.match(cardBack.interactionDescription, /Enter.*Space/);
  assert.match(cardFront.interactionDescription, /Left.*Right/);
});

test("converts an unknown required Question id into the fixed error view", () => {
  const viewModel = deriveViewModel(
    createState("cardBack", { currentCardId: 999 }),
    createRepository(),
  );

  assert.equal(viewModel.status, "error");
  assert.equal(viewModel.errorVisible, true);
  assert.equal(viewModel.activeCard.hidden, true);
  assert.equal(
    viewModel.errorText,
    "題目暫時無法載入，請重新整理頁面。",
  );
});

test("announces only the four stable states and deduplicates a repeated status", () => {
  const writes = [];
  const liveRegion = {
    dataset: { questionLevel: "3" },
    get textContent() {
      return writes.at(-1) ?? "";
    },
    set textContent(value) {
      writes.push(String(value));
    },
  };
  const announcer = createAnnouncer(liveRegion);
  const ready = createState("readyToDraw", { remainingIds: [1, 2] });
  const cardBack = createState("cardBack", { currentCardId: 1 });
  const cardFront = createState("cardFront", { currentCardId: 1 });
  const complete = createState("complete");

  announcer.announce(ready, createState("shuffling"));
  announcer.announce({ ...ready }, ready);
  announcer.announce(cardBack, ready);
  announcer.announce(createState("flipping", { currentCardId: 1 }), cardBack);
  announcer.announce(cardFront, createState("flipping", { currentCardId: 1 }));
  announcer.announce(complete, cardFront);

  assert.deepEqual(writes, [
    "牌堆已洗好。",
    "已抽出卡牌，點擊翻面。",
    "問題已顯示，難度 3，共 5 級。",
    "本輪題目已全部完成。",
  ]);
});

test("renderer updates the existing shell and shared Card without transforms", () => {
  const { elements, cardElements } = createUiFixture();
  const calls = [];
  const announcer = {
    announce(state, previousState) {
      calls.push([state.status, previousState?.status ?? null]);
    },
  };
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer,
  });
  const cardBack = createState("cardBack", {
    remainingIds: [2],
    drawnIds: [3],
    currentCardId: 1,
  });

  renderer.render(cardBack);
  renderer.render({ ...cardBack });

  assert.equal(elements.homeScreen.hidden, true);
  assert.equal(elements.tableScreen.hidden, false);
  assert.equal(elements.progressText.textContent, "第 2 / 20 張");
  assert.equal(
    elements.progressText.getAttribute("aria-label"),
    "第 2 張，共 20 張",
  );
  assert.equal(elements.statusText.hidden, true);
  assert.equal(elements.interactionHint.textContent, "點一下卡牌翻面");
  assert.equal(elements.activeCardMount.hidden, false);
  assert.equal(
    cardElements.questionText.textContent.replaceAll("\u2060", ""),
    QUESTIONS[0].question,
  );
  assert.equal(
    cardElements.root.getAttribute("aria-label"),
    "翻開對話卡牌",
  );
  assert.equal(cardElements.root.getAttribute("aria-disabled"), "false");
  assert.equal(
    cardElements.root.getAttribute("aria-describedby"),
    "table-interaction-description",
  );
  assert.equal(cardElements.inner.getAttribute("style"), null);
  assert.deepEqual(calls, [
    ["cardBack", null],
    ["cardBack", "cardBack"],
  ]);
});

test("repeated render keeps one visible Hint owner and one live announcement", () => {
  const { elements, cardElements } = createUiFixture();
  const announcementWrites = [];
  const liveRegion = {
    dataset: {},
    get textContent() {
      return announcementWrites.at(-1) ?? "";
    },
    set textContent(value) {
      announcementWrites.push(String(value));
    },
  };
  elements.liveRegion = liveRegion;
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(liveRegion),
  });
  const state = createState("cardFront", {
    remainingIds: [1],
    currentCardId: 2,
  });

  renderer.render(state);
  renderer.render({ ...state });

  assert.equal(elements.statusText.hidden, true);
  assert.equal(elements.statusText.textContent, "");
  assert.equal(elements.interactionHint.hidden, false);
  assert.equal(
    elements.interactionHint.textContent,
    "向左或向右滑動卡牌，繼續下一張",
  );
  assert.match(elements.interactionDescription.textContent, /Left.*Right/);
  assert.deepEqual(announcementWrites, ["問題已顯示，難度 3，共 5 級。"]);
});

test("repeated renderer updates reuse Question nodes and reveal fixed panels", () => {
  const { elements, cardElements } = createUiFixture();
  const originalStars = [...cardElements.starsRoot.children];
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });

  renderer.render(createState("cardFront", { currentCardId: 2 }));
  renderer.render(createState("cardFront", { currentCardId: 2 }));

  assert.deepEqual(cardElements.starsRoot.children, originalStars);
  assert.equal(elements.liveRegion.textContent, "問題已顯示，難度 3，共 5 級。");
  assert.equal(elements.completePanel.hidden, true);
  assert.equal(elements.errorPanel.hidden, true);

  renderer.render(createState("complete"));
  assert.equal(elements.completePanel.hidden, false);
  assert.equal(elements.completeText.textContent, "這一輪，我們聊完了。");
  assert.equal(
    elements.completeHint.textContent,
    "再聊一輪，會先抽還沒聊過的題目。",
  );
  assert.equal(elements.activeCardMount.hidden, true);

  renderer.render(
    createState("error", { errorMessage: "Repository failed." }),
  );
  assert.equal(elements.errorPanel.hidden, false);
  assert.equal(
    elements.errorText.textContent,
    "題目暫時無法載入，請重新整理頁面。",
  );
});

test("the secondary menu trigger stays mounted and reflects availability", () => {
  const { elements, cardElements } = createUiFixture();
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });
  const cases = [
    ["home", createState("home"), true],
    ["deckEntering", createState("deckEntering"), true],
    ["deckReady", createState("deckReady"), false],
    ["shuffling", createState("shuffling"), true],
    [
      "readyToDraw",
      createState("readyToDraw", { remainingIds: [1] }),
      false,
    ],
    [
      "cardBack",
      createState("cardBack", { remainingIds: [2], currentCardId: 1 }),
      false,
    ],
    [
      "flipping",
      createState("flipping", { remainingIds: [2], currentCardId: 1 }),
      true,
    ],
    [
      "cardFront",
      createState("cardFront", { remainingIds: [2], currentCardId: 1 }),
      false,
    ],
    [
      "discarding",
      createState("discarding", { remainingIds: [2], currentCardId: 1 }),
      true,
    ],
    ["complete", createState("complete"), false],
    ["error", createState("error", { errorMessage: "x" }), true],
  ];

  for (const [status, state, expectedDisabled] of cases) {
    renderer.render(state);

    assert.equal(
      elements.secondaryMenuMount.hidden,
      false,
      `${status} must keep the reserved secondary slot mounted`,
    );
    assert.equal(
      elements.secondaryMenuTrigger.disabled,
      expectedDisabled,
      `${status} trigger disabled state`,
    );
    assert.equal(
      elements.secondaryMenuTrigger.getAttribute("aria-disabled"),
      String(expectedDisabled),
    );
  }
});

test("the complete and error panels expose their fixed recovery copy", () => {
  const { elements, cardElements } = createUiFixture();
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });

  renderer.render(createState("cardBack", { currentCardId: 1 }));

  assert.equal(elements.completePanel.hidden, true);
  assert.equal(elements.errorPanel.hidden, true);
  assert.equal(elements.completeText.textContent, "");
  assert.equal(elements.errorText.textContent, "");

  renderer.render(
    createState("complete", {
      drawnIds: Array.from({ length: 20 }, (_, index) => index + 1),
    }),
  );

  assert.equal(elements.completePanel.hidden, false);
  assert.equal(elements.completeText.textContent, "這一輪，我們聊完了。");
  assert.equal(
    elements.completeHint.textContent,
    "再聊一輪，會先抽還沒聊過的題目。",
  );
  assert.equal(elements.errorPanel.hidden, true);
  assert.equal(elements.deckMount.hidden, true);
  assert.equal(elements.activeCardMount.hidden, true);
  assert.equal(elements.progressText.textContent, "20 張全部聊完");

  renderer.render(createState("error", { errorMessage: "boom" }));

  assert.equal(elements.errorPanel.hidden, false);
  assert.equal(
    elements.errorText.textContent,
    "題目暫時無法載入，請重新整理頁面。",
  );
  assert.equal(elements.completePanel.hidden, true);
  assert.equal(elements.deckMount.hidden, true);
  assert.equal(elements.activeCardMount.hidden, true);
});

const HOME_STABLE_PRESENCE = Object.freeze({
  accessible: "home",
  home: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "stable",
  }),
  table: Object.freeze({
    hidden: true,
    ariaHidden: true,
    inert: true,
    phase: "absent",
  }),
});
const DECK_ENTERING_PRESENCE = Object.freeze({
  accessible: "home",
  home: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "exiting",
  }),
  table: Object.freeze({
    hidden: false,
    ariaHidden: true,
    inert: true,
    phase: "entering",
  }),
});
const TABLE_STABLE_PRESENCE = Object.freeze({
  accessible: "table",
  home: Object.freeze({
    hidden: true,
    ariaHidden: true,
    inert: true,
    phase: "absent",
  }),
  table: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "stable",
  }),
});

function createPresenceStates() {
  return [
    ["home", createState("home"), HOME_STABLE_PRESENCE],
    ["deckEntering", createState("deckEntering"), DECK_ENTERING_PRESENCE],
    ["deckReady", createState("deckReady"), TABLE_STABLE_PRESENCE],
    ["shuffling", createState("shuffling"), TABLE_STABLE_PRESENCE],
    [
      "readyToDraw",
      createState("readyToDraw", { remainingIds: [1, 2] }),
      TABLE_STABLE_PRESENCE,
    ],
    [
      "drawing",
      createState("drawing", { remainingIds: [1, 2] }),
      TABLE_STABLE_PRESENCE,
    ],
    [
      "cardBack",
      createState("cardBack", { remainingIds: [2], currentCardId: 1 }),
      TABLE_STABLE_PRESENCE,
    ],
    [
      "flipping",
      createState("flipping", { remainingIds: [2], currentCardId: 1 }),
      TABLE_STABLE_PRESENCE,
    ],
    [
      "cardFront",
      createState("cardFront", { remainingIds: [2], currentCardId: 1 }),
      TABLE_STABLE_PRESENCE,
    ],
    [
      "discarding",
      createState("discarding", { remainingIds: [2], currentCardId: 1 }),
      TABLE_STABLE_PRESENCE,
    ],
    ["complete", createState("complete"), TABLE_STABLE_PRESENCE],
    [
      "error",
      createState("error", { errorMessage: "Repository failed." }),
      TABLE_STABLE_PRESENCE,
    ],
  ];
}

test("derives the exact frozen screen-presence record for every GameStatus", () => {
  const repository = createRepository();

  for (const [status, state, expectedPresence] of createPresenceStates()) {
    const viewModel = deriveViewModel(state, repository);
    const repeated = deriveViewModel(state, repository);

    assert.deepEqual(
      viewModel.screenPresence,
      expectedPresence,
      `screenPresence mismatch for ${status}`,
    );
    assert.deepEqual(repeated.screenPresence, viewModel.screenPresence);
    assert.equal(Object.isFrozen(viewModel.screenPresence), true);
    assert.equal(Object.isFrozen(viewModel.screenPresence.home), true);
    assert.equal(Object.isFrozen(viewModel.screenPresence.table), true);
    assert.equal(
      viewModel.screen,
      status === "home" ? "home" : "table",
    );
  }
});

test("deckEntering keeps both screens mounted while only Home stays accessible", () => {
  const viewModel = deriveViewModel(
    createState("deckEntering"),
    createRepository(),
  );

  assert.equal(viewModel.screenPresence.accessible, "home");
  assert.equal(viewModel.screenPresence.home.hidden, false);
  assert.equal(viewModel.screenPresence.table.hidden, false);
  assert.equal(viewModel.screenPresence.home.ariaHidden, false);
  assert.equal(viewModel.screenPresence.table.ariaHidden, true);
  assert.equal(viewModel.screenPresence.table.inert, true);
  assert.equal(viewModel.screen, "table");
  assert.equal(viewModel.statusText, "正在準備牌堆…");
  assert.equal(viewModel.interactionHint, "");
});

test("renderer applies the screen-presence contract across the entry handoff", () => {
  const { elements, cardElements } = createUiFixture();
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });

  renderer.render(createState("home"));

  assert.equal(elements.homeScreen.hidden, false);
  assert.equal(elements.homeScreen.inert, false);
  assert.equal(elements.homeScreen.getAttribute("aria-hidden"), null);
  assert.equal(
    elements.homeScreen.getAttribute("data-screen-presence"),
    "stable",
  );
  assert.equal(elements.tableScreen.hidden, true);
  assert.equal(elements.tableScreen.inert, true);
  assert.equal(elements.tableScreen.getAttribute("aria-hidden"), "true");
  assert.equal(
    elements.tableScreen.getAttribute("data-screen-presence"),
    "absent",
  );

  renderer.render(createState("deckEntering"));
  renderer.render(createState("deckEntering"));

  assert.equal(elements.homeScreen.hidden, false);
  assert.equal(elements.homeScreen.inert, false);
  assert.equal(elements.homeScreen.getAttribute("aria-hidden"), null);
  assert.equal(
    elements.homeScreen.getAttribute("data-screen-presence"),
    "exiting",
  );
  assert.equal(elements.tableScreen.hidden, false);
  assert.equal(elements.tableScreen.inert, true);
  assert.equal(elements.tableScreen.getAttribute("aria-hidden"), "true");
  assert.equal(
    elements.tableScreen.getAttribute("data-screen-presence"),
    "entering",
  );
  assert.equal(elements.statusText.textContent, "正在準備牌堆…");
  assert.equal(elements.statusText.hidden, false);

  renderer.render(createState("deckReady"));

  assert.equal(elements.homeScreen.hidden, true);
  assert.equal(elements.homeScreen.inert, true);
  assert.equal(elements.homeScreen.getAttribute("aria-hidden"), "true");
  assert.equal(
    elements.homeScreen.getAttribute("data-screen-presence"),
    "absent",
  );
  assert.equal(elements.tableScreen.hidden, false);
  assert.equal(elements.tableScreen.inert, false);
  assert.equal(elements.tableScreen.getAttribute("aria-hidden"), null);
  assert.equal(
    elements.tableScreen.getAttribute("data-screen-presence"),
    "stable",
  );
});

test("main.js never writes Home or Table screen visibility or accessibility state", async () => {
  const source = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(source, /(?:homeScreen|tableScreen)\s*\.\s*hidden\s*=/);
  assert.doesNotMatch(
    source,
    /(?:homeScreen|tableScreen)[^\n]*setAttribute\(\s*["']aria-hidden/,
  );
  assert.doesNotMatch(source, /(?:homeScreen|tableScreen)\s*\.\s*inert\s*=/);
  assert.doesNotMatch(source, /screenPresence/);
});

test("the active Card is a keyboard-accessible surface with per-face shortcuts", () => {
  const { elements, cardElements } = createUiFixture();
  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });

  renderer.render(
    createState("cardBack", { remainingIds: [2], currentCardId: 1 }),
  );

  assert.equal(cardElements.root.getAttribute("role"), "button");
  assert.equal(cardElements.root.getAttribute("tabindex"), "0");
  assert.equal(
    cardElements.root.getAttribute("aria-keyshortcuts"),
    "Enter Space",
  );
  assert.equal(cardElements.root.getAttribute("aria-label"), "翻開對話卡牌");
  assert.equal(
    cardElements.root.getAttribute("aria-describedby"),
    "table-interaction-description",
  );

  renderer.render(
    createState("cardFront", { remainingIds: [2], currentCardId: 1 }),
  );

  assert.equal(cardElements.root.getAttribute("role"), "button");
  assert.equal(cardElements.root.getAttribute("tabindex"), "0");
  assert.equal(
    cardElements.root.getAttribute("aria-keyshortcuts"),
    "ArrowLeft ArrowRight",
  );
  assert.match(
    cardElements.root.getAttribute("aria-label"),
    /使用左右方向鍵前往下一張/,
  );

  renderer.render(createState("complete"));
  assert.equal(cardElements.root.getAttribute("aria-keyshortcuts"), null);
});

test("focus follows the approved stable-state rules exactly once per change", () => {
  const { elements, cardElements } = createUiFixture();
  const focused = [];
  const track = (name, element) => {
    element.focus = () => focused.push(name);
  };

  track("deck", elements.deckButton);
  track("activeCard", cardElements.root);
  elements.startButton = {};
  track("start", elements.startButton);
  track("playAgain", elements.playAgainButton);
  track("reload", elements.reloadButton);

  const renderer = createRenderer({
    elements,
    cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(elements.liveRegion),
  });

  renderer.render(createState("home"));
  assert.deepEqual(focused, []);

  renderer.render(createState("deckEntering"));
  assert.deepEqual(focused, []);

  renderer.render(createState("deckReady"));
  assert.deepEqual(focused, ["deck"]);

  renderer.render(createState("deckReady"));
  assert.deepEqual(focused, ["deck"], "repeat renders must not steal focus");

  renderer.render(createState("shuffling"));
  renderer.render(createState("readyToDraw", { remainingIds: [1, 2] }));
  assert.deepEqual(focused, ["deck", "deck"]);

  renderer.render(createState("drawing", { remainingIds: [1, 2] }));
  renderer.render(
    createState("cardBack", { remainingIds: [2], currentCardId: 1 }),
  );
  assert.deepEqual(focused, ["deck", "deck", "activeCard"]);

  renderer.render(
    createState("flipping", { remainingIds: [2], currentCardId: 1 }),
  );
  renderer.render(
    createState("cardFront", { remainingIds: [2], currentCardId: 1 }),
  );
  assert.deepEqual(
    focused,
    ["deck", "deck", "activeCard"],
    "revealing must not move focus away from the Card",
  );

  renderer.render(
    createState("discarding", { remainingIds: [2], currentCardId: 1 }),
  );
  renderer.render(
    createState("cardBack", { remainingIds: [], currentCardId: 2 }),
  );
  assert.deepEqual(focused, [
    "deck",
    "deck",
    "activeCard",
    "activeCard",
  ], "a replacement Card takes focus");

  renderer.render(createState("complete"));
  assert.equal(focused.at(-1), "playAgain");

  renderer.render(createState("home"));
  assert.equal(focused.at(-1), "start", "returning Home hands focus to Start");

  renderer.render(createState("error", { errorMessage: "boom" }));
  assert.equal(focused.at(-1), "reload");
});

test("main mounts one gameplay Card before its single initial subscription render", async () => {
  const source = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );
  const mountIndex = source.indexOf("mountGameplayCard({");
  const rendererIndex = source.indexOf("createRenderer({");
  const bindingIndex = source.indexOf("bindCardGestures({");
  const initialRenderIndex = source.lastIndexOf("subscribeAndRender();");

  assert.ok(mountIndex >= 0);
  assert.ok(rendererIndex > mountIndex);
  assert.ok(bindingIndex > rendererIndex);
  assert.ok(initialRenderIndex > bindingIndex);
  assert.match(source, /renderSnapshot\(session\.getState\(\)\)/);
});
