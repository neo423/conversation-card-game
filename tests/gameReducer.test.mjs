import assert from "node:assert/strict";
import test from "node:test";

import { gameReducer } from "../src/state/gameReducer.js";
import {
  assertGameState,
  createInitialState,
} from "../src/state/gameState.js";
import {
  canDiscard,
  canDraw,
  canEnterTable,
  canRestart,
  canReturnHome,
  canReveal,
  canShuffle,
  getRemainingCount,
  isInteractionLocked,
} from "../src/state/selectors.js";

const ALL_STATUSES = [
  "home",
  "deckEntering",
  "deckReady",
  "shuffling",
  "readyToDraw",
  "drawing",
  "cardBack",
  "flipping",
  "cardFront",
  "discarding",
  "complete",
  "error",
];

function createState(overrides = {}) {
  return {
    status: "readyToDraw",
    remainingIds: [1, 2],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
    ...overrides,
  };
}

function snapshotState(state) {
  return {
    ...state,
    remainingIds: [...state.remainingIds],
    drawnIds: [...state.drawnIds],
  };
}

function reduceWithoutMutation(state, action) {
  const snapshot = snapshotState(state);
  Object.freeze(state.remainingIds);
  Object.freeze(state.drawnIds);
  Object.freeze(state);

  const nextState = gameReducer(state, action);

  assert.deepEqual(state, snapshot);

  if (nextState !== state) {
    assert.notEqual(nextState.remainingIds, state.remainingIds);
    assert.notEqual(nextState.drawnIds, state.drawnIds);
  }

  return nextState;
}

function createStateForStatus(status) {
  if (status === "home") {
    return createInitialState();
  }

  if (status === "complete") {
    return createState({
      status,
      remainingIds: [],
      drawnIds: [1, 2, 3],
    });
  }

  if (status === "error") {
    return createState({
      status,
      errorMessage: "題目暫時無法載入。",
    });
  }

  if (["cardBack", "flipping", "cardFront", "discarding"].includes(status)) {
    return createState({
      status,
      remainingIds: [1],
      currentCardId: 2,
    });
  }

  return createState({ status });
}

test("creates the exact fresh initial game state", () => {
  const first = createInitialState();
  const second = createInitialState();

  assert.deepEqual(first, {
    status: "home",
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  });
  assert.notEqual(first, second);
  assert.notEqual(first.remainingIds, second.remainingIds);
  assert.notEqual(first.drawnIds, second.drawnIds);
  assert.doesNotThrow(() => assertGameState(first));
});

test("follows every legal transition through the first replacement card", () => {
  let state = createInitialState();

  state = reduceWithoutMutation(state, { type: "ENTER_TABLE_STARTED" });
  assert.equal(state.status, "deckEntering");

  state = reduceWithoutMutation(state, { type: "ENTER_TABLE_COMPLETED" });
  assert.equal(state.status, "deckReady");

  state = reduceWithoutMutation(state, { type: "SHUFFLE_STARTED" });
  assert.equal(state.status, "shuffling");

  state = reduceWithoutMutation(state, {
    type: "SHUFFLE_COMPLETED",
    order: [1, 2, 3],
  });
  assert.deepEqual(state, {
    status: "readyToDraw",
    remainingIds: [1, 2, 3],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  });

  state = reduceWithoutMutation(state, { type: "DRAW_STARTED" });
  assert.equal(state.status, "drawing");

  state = reduceWithoutMutation(state, {
    type: "DRAW_COMPLETED",
    cardId: 3,
  });
  assert.deepEqual(state, {
    status: "cardBack",
    remainingIds: [1, 2],
    drawnIds: [],
    currentCardId: 3,
    cycle: 0,
    errorMessage: null,
  });

  state = reduceWithoutMutation(state, { type: "REVEAL_STARTED" });
  assert.equal(state.status, "flipping");

  state = reduceWithoutMutation(state, { type: "REVEAL_COMPLETED" });
  assert.equal(state.status, "cardFront");

  state = reduceWithoutMutation(state, {
    type: "DISCARD_STARTED",
    direction: "left",
    source: "button",
  });
  assert.equal(state.status, "discarding");

  state = reduceWithoutMutation(state, { type: "DISCARD_COMPLETED" });
  assert.deepEqual(state, {
    status: "cardBack",
    remainingIds: [1],
    drawnIds: [3],
    currentCardId: 2,
    cycle: 0,
    errorMessage: null,
  });
  assert.doesNotThrow(() => assertGameState(state));
});

test("moves the last current card to drawn and enters complete", () => {
  const state = createState({
    status: "discarding",
    remainingIds: [],
    drawnIds: [3, 2],
    currentCardId: 1,
  });

  const nextState = reduceWithoutMutation(state, {
    type: "DISCARD_COMPLETED",
  });

  assert.deepEqual(nextState, {
    status: "complete",
    remainingIds: [],
    drawnIds: [3, 2, 1],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  });
  assert.doesNotThrow(() => assertGameState(nextState));
});

test("restart preserves the visible round while starting, then replaces it", () => {
  const state = createState({
    status: "cardFront",
    remainingIds: [1, 2],
    drawnIds: [4],
    currentCardId: 3,
    cycle: 2,
  });

  const started = reduceWithoutMutation(state, {
    type: "RESTART_STARTED",
  });

  assert.deepEqual(started, {
    status: "shuffling",
    remainingIds: [1, 2],
    drawnIds: [4],
    currentCardId: 3,
    cycle: 2,
    errorMessage: null,
  });

  const completed = reduceWithoutMutation(started, {
    type: "RESTART_COMPLETED",
    order: [4, 3, 2, 1],
  });

  assert.deepEqual(completed, {
    status: "readyToDraw",
    remainingIds: [4, 3, 2, 1],
    drawnIds: [],
    currentCardId: null,
    cycle: 3,
    errorMessage: null,
  });
});

test("allows restart to begin from every stable table status only", () => {
  const restartableStatuses = [
    "deckReady",
    "readyToDraw",
    "cardBack",
    "cardFront",
    "complete",
  ];

  for (const status of ALL_STATUSES) {
    const state = createStateForStatus(status);
    const nextState = gameReducer(state, { type: "RESTART_STARTED" });

    if (restartableStatuses.includes(status)) {
      assert.notEqual(nextState, state, `${status} should allow restart`);
      assert.equal(nextState.status, "shuffling");
    } else {
      assert.equal(nextState, state, `${status} should reject restart`);
    }
  }
});

test("rejects an invalid or non-top DRAW_COMPLETED card id", () => {
  const state = createState({
    status: "drawing",
    remainingIds: [1, 2, 3],
  });
  const invalidActions = [
    { type: "DRAW_COMPLETED" },
    { type: "DRAW_COMPLETED", cardId: 2 },
    { type: "DRAW_COMPLETED", cardId: 0 },
    { type: "DRAW_COMPLETED", cardId: "3" },
  ];

  for (const action of invalidActions) {
    assert.equal(gameReducer(state, action), state);
  }
});

test("rejects invalid shuffle orders and discard metadata", () => {
  const shuffling = createState({ status: "shuffling" });
  const invalidOrders = [
    undefined,
    [],
    [1, 1],
    [0, 1],
    [1, "2"],
  ];

  for (const order of invalidOrders) {
    assert.equal(
      gameReducer(shuffling, { type: "SHUFFLE_COMPLETED", order }),
      shuffling,
    );
    assert.equal(
      gameReducer(shuffling, { type: "RESTART_COMPLETED", order }),
      shuffling,
    );
  }

  const cardFront = createState({
    status: "cardFront",
    currentCardId: 3,
  });
  const invalidDiscardActions = [
    { type: "DISCARD_STARTED", direction: "up", source: "gesture" },
    { type: "DISCARD_STARTED", direction: "left", source: "keyboard" },
    { type: "DISCARD_STARTED", direction: "right" },
  ];

  for (const action of invalidDiscardActions) {
    assert.equal(gameReducer(cardFront, action), cardFront);
  }
});

test("returns the original object for out-of-order and unknown actions", () => {
  const state = createInitialState();
  const invalidActions = [
    null,
    {},
    { type: "ENTER_TABLE_COMPLETED" },
    { type: "SHUFFLE_STARTED" },
    { type: "SHUFFLE_COMPLETED", order: [1, 2] },
    { type: "DRAW_STARTED" },
    { type: "DRAW_COMPLETED", cardId: 1 },
    { type: "REVEAL_STARTED" },
    { type: "REVEAL_COMPLETED" },
    { type: "DISCARD_STARTED", direction: "left", source: "button" },
    { type: "DISCARD_COMPLETED" },
    { type: "RESTART_STARTED" },
    { type: "RESTART_COMPLETED", order: [1, 2] },
    { type: "UNKNOWN_ACTION" },
  ];

  for (const action of invalidActions) {
    assert.equal(gameReducer(state, action), state);
  }
});

test("RETURN_HOME leaves every settled table and is refused mid-animation", () => {
  for (const status of ALL_STATUSES) {
    const state = createStateForStatus(status);
    const next = gameReducer(state, { type: "RETURN_HOME" });

    const settled = [
      "deckReady",
      "readyToDraw",
      "cardBack",
      "cardFront",
      "complete",
    ].includes(status);

    assert.equal(canReturnHome(state), settled, status);

    if (!settled) {
      assert.equal(next, state, status);
      continue;
    }

    assert.deepEqual(next, {
      ...state,
      status: "home",
      remainingIds: [],
      drawnIds: [],
      currentCardId: null,
    });
    assert.doesNotThrow(() => assertGameState(next));
  }
});

test("SESSION_FAILED enters error only for a non-empty message", () => {
  const state = createState({
    status: "cardBack",
    remainingIds: [1],
    drawnIds: [3],
    currentCardId: 2,
  });

  for (const message of [undefined, "", "   ", 503]) {
    assert.equal(
      gameReducer(state, { type: "SESSION_FAILED", message }),
      state,
    );
  }

  const failed = reduceWithoutMutation(state, {
    type: "SESSION_FAILED",
    message: "題目暫時無法載入。",
  });

  assert.equal(failed.status, "error");
  assert.equal(failed.errorMessage, "題目暫時無法載入。");
  assert.deepEqual(failed.remainingIds, [1]);
  assert.deepEqual(failed.drawnIds, [3]);
  assert.equal(failed.currentCardId, 2);
  assert.doesNotThrow(() => assertGameState(failed));
});

test("assertGameState enforces unique and mutually exclusive ids", () => {
  const invalidStates = [
    createState({ remainingIds: [1, 1] }),
    createState({ drawnIds: [3, 3] }),
    createState({ remainingIds: [1, 2], drawnIds: [2] }),
    createState({ remainingIds: [1, 2], currentCardId: 2 }),
    createState({ drawnIds: [3], currentCardId: 3 }),
  ];

  for (const state of invalidStates) {
    assert.throws(() => assertGameState(state), /unique|exclusive/i);
  }
});

test("assertGameState enforces current-card and complete invariants", () => {
  assert.throws(
    () => assertGameState(createState({ status: "cardBack" })),
    /currentCardId/i,
  );
  assert.throws(
    () => assertGameState(createState({ status: "cardFront" })),
    /currentCardId/i,
  );
  assert.throws(
    () =>
      assertGameState(
        createState({
          status: "complete",
          remainingIds: [1],
          currentCardId: null,
        }),
      ),
    /complete/i,
  );
  assert.throws(
    () =>
      assertGameState(
        createState({
          status: "complete",
          remainingIds: [],
          currentCardId: 1,
        }),
      ),
    /complete/i,
  );
});

test("assertGameState rejects malformed state fields", () => {
  const invalidStates = [
    null,
    createState({ status: "paused" }),
    createState({ remainingIds: "1,2" }),
    createState({ remainingIds: [0, 1] }),
    createState({ drawnIds: [1.5] }),
    createState({ currentCardId: "2" }),
    createState({ cycle: -1 }),
    createState({ cycle: 1.5 }),
    createState({ errorMessage: 500 }),
    createState({ status: "error", errorMessage: "" }),
  ];

  for (const state of invalidStates) {
    assert.throws(() => assertGameState(state));
  }
});

test("selectors expose only the commands allowed by each status", () => {
  const restartableStatuses = new Set([
    "deckReady",
    "readyToDraw",
    "cardBack",
    "cardFront",
    "complete",
  ]);
  const lockedStatuses = new Set([
    "deckEntering",
    "shuffling",
    "drawing",
    "flipping",
    "discarding",
  ]);

  for (const status of ALL_STATUSES) {
    const state = createStateForStatus(status);

    assert.equal(canEnterTable(state), status === "home", status);
    assert.equal(canShuffle(state), status === "deckReady", status);
    assert.equal(canDraw(state), status === "readyToDraw", status);
    assert.equal(canReveal(state), status === "cardBack", status);
    assert.equal(canDiscard(state), status === "cardFront", status);
    assert.equal(canRestart(state), restartableStatuses.has(status), status);
    assert.equal(
      isInteractionLocked(state),
      lockedStatuses.has(status),
      status,
    );
  }
});

test("selectors account for required card data and remaining count", () => {
  assert.equal(
    canDraw(createState({ status: "readyToDraw", remainingIds: [] })),
    false,
  );
  assert.equal(
    canReveal(createState({ status: "cardBack", currentCardId: null })),
    false,
  );
  assert.equal(
    canDiscard(createState({ status: "cardFront", currentCardId: null })),
    false,
  );
  assert.equal(getRemainingCount(createState({ remainingIds: [4, 8, 15] })), 3);
});

test("the reducer is deterministic for the same state and action", () => {
  const firstState = createState({ status: "drawing", remainingIds: [1, 2] });
  const secondState = snapshotState(firstState);
  const action = { type: "DRAW_COMPLETED", cardId: 2 };

  assert.deepEqual(
    gameReducer(firstState, action),
    gameReducer(secondState, action),
  );
});

test("ROUND_RESUMED reopens a saved deck only while the table is entering", () => {
  const action = { type: "ROUND_RESUMED", order: [1, 2], drawnIds: [3] };
  const entering = {
    status: "deckEntering",
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  };
  const resumed = gameReducer(entering, action);

  assert.equal(resumed.status, "readyToDraw");
  assert.deepEqual(resumed.remainingIds, [1, 2]);
  assert.deepEqual(resumed.drawnIds, [3]);

  for (const rejected of [
    [{ ...entering, status: "home" }, action],
    [entering, { ...action, order: [] }],
    [entering, { ...action, drawnIds: ["3"] }],
    [entering, { ...action, drawnIds: undefined }],
  ]) {
    assert.equal(gameReducer(...rejected), rejected[0]);
  }
});

test("REMAINING_REORDERED accepts only a permutation of the cards left", () => {
  const state = {
    status: "cardBack",
    remainingIds: [1, 2, 3],
    drawnIds: [],
    currentCardId: 4,
    cycle: 0,
    errorMessage: null,
  };
  const reorder = (order, from = state) =>
    gameReducer(from, { type: "REMAINING_REORDERED", order });

  assert.deepEqual(reorder([3, 1, 2]).remainingIds, [3, 1, 2]);
  for (const order of [[1, 2], [1, 2, 4], [1, 2, 2], undefined]) {
    assert.equal(reorder(order), state);
  }
  const moving = { ...state, status: "discarding" };
  assert.equal(reorder([3, 1, 2], moving), moving);
});

test("SKIP_COMPLETED needs a card to swap with", () => {
  const lastCard = {
    status: "discarding",
    remainingIds: [],
    drawnIds: [1, 2],
    currentCardId: 3,
    cycle: 0,
    errorMessage: null,
  };

  assert.equal(gameReducer(lastCard, { type: "SKIP_COMPLETED" }), lastCard);
});
