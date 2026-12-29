import assert from "node:assert/strict";
import test from "node:test";

import {
  ORDER_GRADUAL,
  ORDER_RANDOM,
  createQuestionOrder,
  dealRound,
} from "../src/state/questionOrder.js";
import { createSavedRound } from "../src/state/savedRound.js";

const DECK_IDS = { family: [1, 2, 3, 4, 5], partner: [1, 2, 3, 4, 6] };
const OPTIONS = { decks: DECK_IDS, roundSize: 4 };

function createStorage() {
  const values = new Map();

  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function createState(status, overrides = {}) {
  return {
    status,
    remainingIds: [1, 2],
    drawnIds: [4],
    currentCardId: 3,
    ...overrides,
  };
}

test("gradual order deals every level from light to deep, random ignores it", () => {
  const questions = [5, 1, 3, 1, 5, 3].map((level, index) => ({
    id: index + 1,
    level,
  }));
  const levelOf = new Map(questions.map(({ id, level }) => [id, level]));

  for (let run = 0; run < 30; run += 1) {
    const dealt = createQuestionOrder(questions, ORDER_GRADUAL).reverse();
    assert.deepEqual(dealt.map((id) => levelOf.get(id)), [1, 1, 3, 3, 5, 5]);
  }

  const order = createQuestionOrder(questions, ORDER_RANDOM, () => 0);
  assert.deepEqual(order.toSorted(), [1, 2, 3, 4, 5, 6]);
  assert.notDeepEqual(
    order.toReversed().map((id) => levelOf.get(id)),
    [1, 1, 3, 3, 5, 5],
  );
});

test("a stable card state is saved with the card in hand back on top", () => {
  const saved = createSavedRound({ storage: createStorage(), ...OPTIONS });

  assert.equal(saved.load("family"), null);
  saved.track("family", createState("cardFront"));
  assert.deepEqual(saved.load("family"), { order: [1, 2, 3], drawnIds: [4] });

  // Animations in between keep the last stable card.
  saved.track("family", createState("discarding", { currentCardId: 2 }));
  assert.deepEqual(saved.load("family").order, [1, 2, 3]);

  saved.track("family", createState("shuffling"));
  assert.equal(saved.load("family"), null);

  saved.track("family", createState("cardBack"));
  saved.track("family", createState("complete"));
  assert.equal(saved.load("family"), null);
});

test("damaged, foreign and outdated saves are ignored", () => {
  const storage = createStorage();
  const saved = createSavedRound({ storage, ...OPTIONS });

  saved.track("family", createState("cardBack"));
  const key = "conversation-card-game.round.family";
  assert.ok(storage.values.has(key));

  for (const value of [
    "not json",
    "null",
    "[]",
    JSON.stringify({ version: 1, order: [1, 2, 3], drawnIds: [4] }),
    JSON.stringify({ version: 2, order: [1, 2, 9], drawnIds: [4] }),
    JSON.stringify({ version: 2, order: [1, 2, 2], drawnIds: [4] }),
    JSON.stringify({ version: 2, order: [1, 2], drawnIds: [4] }),
    JSON.stringify({ version: 2, order: [], drawnIds: [1, 2, 3, 4] }),
    JSON.stringify({ version: 2, order: "123", drawnIds: [4] }),
  ]) {
    storage.values.set(key, value);
    assert.equal(saved.load("family"), null, value);
  }
});

test("missing or blocked storage never reaches the game", () => {
  const blocked = () => {
    throw new Error("blocked");
  };

  for (const storage of [
    null,
    { getItem: blocked, setItem: blocked, removeItem: blocked },
  ]) {
    const saved = createSavedRound({ storage, ...OPTIONS });

    saved.track("family", createState("cardBack"));
    saved.track("family", createState("complete"));
    saved.saveOrderMode(ORDER_RANDOM);
    assert.equal(saved.load("family"), null);
    assert.equal(saved.loadOrderMode(), ORDER_GRADUAL);
    saved.track("family", createState("cardFront"));
    saved.saveDeck("partner");
    assert.deepEqual(saved.loadSeen(), []);
    assert.equal(saved.loadDeck(), "family");
  }
});

test("the order preference survives and rejects unknown values", () => {
  const storage = createStorage();
  const saved = createSavedRound({ storage, ...OPTIONS });

  assert.equal(saved.loadOrderMode(), ORDER_GRADUAL);
  saved.saveOrderMode(ORDER_RANDOM);
  assert.equal(saved.loadOrderMode(), ORDER_RANDOM);
  saved.saveOrderMode("sideways");
  assert.equal(saved.loadOrderMode(), ORDER_GRADUAL);
});

test("each deck keeps its own unfinished round", () => {
  const saved = createSavedRound({ storage: createStorage(), ...OPTIONS });

  saved.track("family", createState("cardBack"));
  saved.track("partner", createState("cardBack", { currentCardId: 6 }));
  assert.deepEqual(saved.load("family").order, [1, 2, 3]);
  assert.deepEqual(saved.load("partner").order, [1, 2, 6]);

  saved.clear("partner");
  assert.equal(saved.load("partner"), null);
  assert.deepEqual(saved.load("family").order, [1, 2, 3]);

  // Card 6 does not belong to the family deck.
  saved.track("family", createState("cardBack", { currentCardId: 6 }));
  assert.equal(saved.load("family"), null);
  assert.equal(saved.load("missing"), null);
});

test("the chosen deck and the opened questions survive a reload", () => {
  const storage = createStorage();
  const saved = createSavedRound({ storage, ...OPTIONS });

  assert.equal(saved.loadDeck(), "family");
  saved.saveDeck("partner");
  assert.equal(saved.loadDeck(), "partner");
  saved.saveDeck("removed-deck");
  assert.equal(saved.loadDeck(), "family");

  // Only a question that was turned over counts, most recent last.
  saved.track("family", createState("cardBack"));
  assert.deepEqual(saved.loadSeen(), []);
  saved.track("family", createState("cardFront"));
  saved.track("family", createState("cardFront", { currentCardId: 5 }));
  saved.track("family", createState("cardFront"));
  assert.deepEqual(saved.loadSeen(), [5, 3]);

  saved.track("family", createState("complete"));
  assert.deepEqual(saved.loadSeen(), [5, 3]);

  storage.values.set("conversation-card-game.seen", "{broken");
  assert.deepEqual(saved.loadSeen(), []);
});

test("a round takes unopened questions first, then the oldest ones", () => {
  const questions = Array.from({ length: 10 }, (_, index) => ({
    id: index + 1,
    level: index < 5 ? 1 : 2,
  }));
  const deal = (seenIds) =>
    dealRound(questions, { perLevel: 2, seenIds })
      .map(({ id }) => id)
      .toSorted((left, right) => left - right);

  for (let run = 0; run < 30; run += 1) {
    const fresh = deal([]);
    assert.equal(fresh.filter((id) => id <= 5).length, 2);
    assert.equal(fresh.length, 4);

    // One unopened card left per level: 3 and 8. Then the oldest: 5 and 10.
    assert.deepEqual(deal([5, 10, 1, 2, 4, 6, 7, 9]), [3, 5, 8, 10]);
  }

  assert.equal(new Set(
    Array.from({ length: 40 }, () => deal([]).join()),
  ).size > 1, true, "rounds must differ");
});
