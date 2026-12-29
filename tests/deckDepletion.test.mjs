import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createCardPresentation, renderCard } from "../src/ui/cardView.js";
import { createAnnouncer } from "../src/ui/announcements.js";
import { createRenderer, deriveViewModel } from "../src/ui/render.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";

const PROXY_COUNT = 8;
const TOTAL_QUESTIONS = 20;

/* Statuses where the deck exists but has not been dealt yet. */
const PRE_DEAL_STATUSES = Object.freeze([
  "home",
  "deckEntering",
  "deckReady",
  "shuffling",
]);

/* Statuses that must never let a partial fade run over a GSAP-owned deck. */
const TRANSITION_STATUSES = Object.freeze([
  "readyToDraw",
  "drawing",
  "cardBack",
  "flipping",
  "cardFront",
  "discarding",
]);

const QUESTIONS = Object.freeze(
  Array.from({ length: TOTAL_QUESTIONS }, (_, index) =>
    Object.freeze({
      id: index + 1,
      category: "everyday",
      level: ((index % 5) + 1),
      question: `這是牌堆耗盡測試使用的第${index + 1}個完整問題。`,
    })),
);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function createRepository() {
  const byId = new Map(QUESTIONS.map((question) => [question.id, question]));

  return {
    questions: QUESTIONS,
    byId,
    getById(id) {
      const question = byId.get(id);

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

const HOLDS_CARD = new Set([
  "drawing",
  "cardBack",
  "flipping",
  "cardFront",
  "discarding",
]);

/*
 * Builds a valid dealt state with `remaining` cards still behind the card in
 * play. Ids stay mutually exclusive across remaining / current / drawn, which
 * the GameState invariants require.
 */
function createDealtState(status, remaining) {
  const ids = QUESTIONS.map((question) => question.id);
  const remainingIds = ids.slice(0, remaining);
  const rest = ids.slice(remaining);
  const needsCurrent = HOLDS_CARD.has(status) && rest.length > 0;

  return createState(status, {
    remainingIds,
    currentCardId: needsCurrent ? rest[0] : null,
    drawnIds: needsCurrent ? rest.slice(1) : rest,
  });
}

/*
 * The real progression: 20 remaining only ever occurs at readyToDraw, because
 * drawing the first card immediately moves one card into the hand.
 */
function stateForRemaining(remaining) {
  return remaining === TOTAL_QUESTIONS
    ? createDealtState("readyToDraw", remaining)
    : createDealtState("cardBack", remaining);
}

function expectedDepth(remaining) {
  return Math.min(
    PROXY_COUNT,
    Math.max(0, Math.ceil((remaining * PROXY_COUNT) / TOTAL_QUESTIONS)),
  );
}

function createUiFixture() {
  const documentRef = createFakeDocument();
  const createElement = () => documentRef.createElement("div");
  const stackCards = Array.from({ length: PROXY_COUNT }, createElement);
  const elements = {
    homeScreen: createElement(),
    tableScreen: createElement(),
    deckButton: documentRef.createElement("button"),
    deckMount: createElement(),
    stackCards,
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
    errorPanel: createElement(),
    errorText: createElement(),
  };
  const cardElements = createCardPresentation({ documentRef });

  elements.activeCardMount.append(cardElements.root);

  return { documentRef, elements, cardElements, stackCards };
}

function createTestRenderer() {
  const fixture = createUiFixture();
  const renderer = createRenderer({
    elements: fixture.elements,
    cardElements: fixture.cardElements,
    repository: createRepository(),
    renderCard,
    announcer: createAnnouncer(fixture.elements.liveRegion),
  });

  return { ...fixture, renderer };
}

function readLayers(stackCards) {
  return stackCards.map((card) => card.dataset.deckLayer);
}

function readRule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`, "g");
  let match = pattern.exec(css);

  while (match !== null) {
    if (css.slice(0, match.index).trimEnd().at(-1) !== ",") {
      return match[1];
    }

    match = pattern.exec(css);
  }

  throw new Error(`Expected a standalone CSS rule for ${selector}`);
}

test("deck depth maps every remaining count onto 0-8 layers", () => {
  const repository = createRepository();
  const table = [
    [20, 8], [19, 8], [18, 8],
    [17, 7], [16, 7],
    [15, 6], [14, 6], [13, 6],
    [12, 5], [11, 5],
    [10, 4], [9, 4], [8, 4],
    [7, 3], [6, 3],
    [5, 2], [4, 2], [3, 2],
    [2, 1], [1, 1],
    [0, 0],
  ];

  assert.equal(table.length, TOTAL_QUESTIONS + 1);

  for (const [remaining, depth] of table) {
    const viewModel = deriveViewModel(stateForRemaining(remaining), repository);

    assert.equal(
      viewModel.deck.depth,
      depth,
      `remaining ${remaining} should show ${depth} layers`,
    );
    assert.equal(viewModel.deck.depth, expectedDepth(remaining));
    assert.ok(viewModel.deck.depth >= 0 && viewModel.deck.depth <= PROXY_COUNT);
  }
});

test("the deck stays full until the cards have actually been dealt", () => {
  const repository = createRepository();

  for (const status of PRE_DEAL_STATUSES) {
    const viewModel = deriveViewModel(createState(status), repository);

    assert.equal(
      viewModel.deck.depth,
      PROXY_COUNT,
      `${status} must keep all ${PROXY_COUNT} layers for the deck animations`,
    );
  }

  // A restart re-enters `shuffling` while cards are still counted down; the
  // deck must jump straight back to full so the shuffle has something to move.
  const restarting = deriveViewModel(
    createDealtState("shuffling", 3),
    repository,
  );

  assert.equal(restarting.deck.depth, PROXY_COUNT);
});

test("the current card is never counted in the deck behind it", () => {
  const repository = createRepository();

  // remainingIds already excludes the in-hand card, so cardBack and cardFront
  // with the same remaining count must report the same depth as readyToDraw.
  for (const remaining of [12, 5, 1, 0]) {
    const depths = ["readyToDraw", "cardBack", "flipping", "cardFront", "discarding"]
      .map((status) =>
        deriveViewModel(createDealtState(status, remaining), repository)
          .deck.depth);

    assert.deepEqual(
      depths,
      Array(depths.length).fill(expectedDepth(remaining)),
      `remaining ${remaining} must not be adjusted for the in-hand card`,
    );
  }
});

test("the final cards and completion resolve to the approved depths", () => {
  const repository = createRepository();
  const depthAt = (status, remaining) =>
    deriveViewModel(createDealtState(status, remaining), repository).deck.depth;

  assert.equal(depthAt("cardBack", 2), 1, "last three cards");
  assert.equal(depthAt("cardBack", 1), 1, "last two cards");
  assert.equal(depthAt("cardBack", 0), 0, "last card in hand");
  assert.equal(depthAt("cardFront", 0), 0);
  assert.equal(depthAt("complete", 0), 0);
});

test("a full round never increases depth and never drops more than one layer", () => {
  const repository = createRepository();
  const sequence = [];

  for (let remaining = TOTAL_QUESTIONS; remaining >= 0; remaining -= 1) {
    sequence.push(
      deriveViewModel(stateForRemaining(remaining), repository).deck.depth,
    );
  }

  sequence.push(
    deriveViewModel(createDealtState("complete", 0), repository).deck.depth,
  );

  assert.equal(sequence.at(0), PROXY_COUNT);
  assert.equal(sequence.at(-1), 0);

  for (let index = 1; index < sequence.length; index += 1) {
    const drop = sequence[index - 1] - sequence[index];

    assert.ok(drop >= 0, `depth increased at step ${index}`);
    assert.ok(drop <= 1, `depth dropped ${drop} layers at step ${index}`);
  }
});

test("layers retire from the deepest proxy and keep the decorated top card", () => {
  const { renderer, stackCards, elements } = createTestRenderer();

  for (let remaining = TOTAL_QUESTIONS; remaining >= 0; remaining -= 1) {
    renderer.render(stateForRemaining(remaining));

    const depth = expectedDepth(remaining);
    const layers = readLayers(stackCards);

    assert.equal(layers.length, PROXY_COUNT, "the DOM keeps all 8 proxies");
    assert.equal(
      elements.deckMount.dataset.deckDepth,
      String(depth),
      `deck mount must publish depth ${depth}`,
    );
    assert.equal(
      layers.filter((layer) => layer === "active").length,
      depth,
    );

    // Retirement always starts at index 0 (the deepest layer).
    for (let index = 0; index < PROXY_COUNT; index += 1) {
      assert.equal(
        layers[index],
        index >= PROXY_COUNT - depth ? "active" : "retired",
        `proxy ${index} at depth ${depth}`,
      );
    }

    // Index 7 carries the full card-back artwork and must survive longest.
    if (depth >= 1) {
      assert.equal(layers.at(-1), "active");
    }
  }
});

test("the renderer writes no inline style onto any proxy", () => {
  const { renderer, stackCards } = createTestRenderer();

  renderer.render(createDealtState("cardBack", 4));

  for (const card of stackCards) {
    // GSAP clears inline transform/opacity after every deck animation, so a
    // renderer-owned inline style would be wiped. Depth must be attribute-led.
    assert.equal(card.getAttribute("style"), null);
    assert.equal(card.dataset.deckLayer !== undefined, true);
  }
});

test("restart returns the deck to a full eight layers immediately", () => {
  const { renderer, stackCards, elements } = createTestRenderer();

  renderer.render(createDealtState("cardBack", 2));
  assert.equal(elements.deckMount.dataset.deckDepth, "1");

  // RESTART_STARTED moves straight to `shuffling`.
  renderer.render(createDealtState("shuffling", 2));
  assert.equal(elements.deckMount.dataset.deckDepth, String(PROXY_COUNT));
  assert.deepEqual(
    readLayers(stackCards),
    Array(PROXY_COUNT).fill("active"),
  );

  // RESTART_COMPLETED refills remainingIds.
  renderer.render(createDealtState("readyToDraw", TOTAL_QUESTIONS));
  assert.equal(elements.deckMount.dataset.deckDepth, String(PROXY_COUNT));
});

test("the retired layer is a stylesheet rule, faded only on dealt statuses", async () => {
  const table = await readProjectFile("styles/table.css");
  const retired = readRule(
    table,
    '.table-deck__proxy[data-deck-layer="retired"]',
  );

  assert.match(retired, /opacity:\s*0\s*;/);
  assert.doesNotMatch(
    retired,
    /transform|display|visibility/,
    "retirement must not fight GSAP for transform ownership",
  );

  const transitionRule = table.match(
    /\.game-table:is\(([^)]*)\)\s*\.table-deck__proxy\s*\{([^}]*)\}/s,
  );

  assert.ok(transitionRule, "expected a status-scoped proxy transition");

  const statuses = [...transitionRule[1].matchAll(/data-status="([^"]+)"/g)]
    .map((match) => match[1]);

  assert.deepEqual(
    statuses.toSorted(),
    [...TRANSITION_STATUSES].toSorted(),
    "the fade must be armed on dealt statuses only",
  );

  // Entrance and shuffle own proxy opacity through GSAP; a transition there
  // would fight per-frame inline writes.
  for (const excluded of ["deckEntering", "shuffling", "home"]) {
    assert.ok(
      !statuses.includes(excluded),
      `${excluded} must not arm the proxy transition`,
    );
  }

  assert.match(transitionRule[2], /transition:\s*opacity/);
  assert.doesNotMatch(
    transitionRule[2],
    /transition:[^;]*transform/,
    "never transition transform; GSAP writes it every frame",
  );
});

test("reduced motion converges to the correct depth without a fade", async () => {
  const motion = await readProjectFile("styles/motion.css");
  const reduce = motion.match(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*)\}/,
  );

  assert.ok(reduce, "expected the reduced-motion block");
  assert.match(
    reduce[1],
    /\.table-deck__proxy,\s*\.game-table__deck-button\s*\{[^}]*transition:\s*none/s,
    "reduced motion must snap straight to the new layer count",
  );
});

test("the DOM topology contract is unchanged by depletion", async () => {
  const html = await readProjectFile("index.html");

  assert.equal((html.match(/\bdata-deck-proxy\b/g) ?? []).length, PROXY_COUNT);
  assert.equal((html.match(/\bdata-home-hero\b/g) ?? []).length, 1);
  assert.equal((html.match(/\bdata-active-card-mount\b/g) ?? []).length, 1);

  // Depletion adds no markup: the layer attribute is renderer-owned.
  assert.doesNotMatch(html, /data-deck-layer/);
});
