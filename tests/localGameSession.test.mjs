import assert from "node:assert/strict";
import test from "node:test";

import { gameReducer } from "../src/state/gameReducer.js";
import { createInitialState } from "../src/state/gameState.js";
import { createGameStore } from "../src/state/gameStore.js";
import {
  createLocalGameSession,
} from "../src/state/localGameSession.js";

function createReadyState() {
  return {
    status: "readyToDraw",
    remainingIds: [1, 2, 3],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  };
}

test("store validates and exposes one frozen initial snapshot", () => {
  const store = createGameStore(gameReducer, createInitialState());
  const snapshot = store.getState();

  assert.deepEqual(snapshot, {
    status: "home",
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  });
  assert.equal(store.getState(), snapshot);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.remainingIds));
  assert.ok(Object.isFrozen(snapshot.drawnIds));
  assert.throws(() => snapshot.remainingIds.push(1), TypeError);
});

test("store dispatches through the reducer and notifies once with the new snapshot", () => {
  const store = createGameStore(gameReducer, createInitialState());
  const initialSnapshot = store.getState();
  const received = [];
  store.subscribe((state) => received.push(state));

  const returned = store.dispatch({ type: "ENTER_TABLE_STARTED" });

  assert.notEqual(returned, initialSnapshot);
  assert.equal(returned, store.getState());
  assert.equal(returned.status, "deckEntering");
  assert.equal(received.length, 1);
  assert.equal(received[0], returned);
  assert.ok(Object.isFrozen(returned));
  assert.ok(Object.isFrozen(returned.remainingIds));
  assert.ok(Object.isFrozen(returned.drawnIds));
  assert.equal(initialSnapshot.status, "home");
});

test("store does not notify when the reducer returns the original state", () => {
  const store = createGameStore(gameReducer, createInitialState());
  const initialSnapshot = store.getState();
  let calls = 0;
  store.subscribe(() => {
    calls += 1;
  });

  const returned = store.dispatch({ type: "UNKNOWN_ACTION" });

  assert.equal(returned, initialSnapshot);
  assert.equal(store.getState(), initialSnapshot);
  assert.equal(calls, 0);
});

test("store notifies multiple listeners in registration order", () => {
  const store = createGameStore(gameReducer, createInitialState());
  const events = [];
  store.subscribe((state) => events.push(["first", state]));
  store.subscribe((state) => events.push(["second", state]));

  const snapshot = store.dispatch({ type: "ENTER_TABLE_STARTED" });

  assert.deepEqual(
    events.map(([name]) => name),
    ["first", "second"],
  );
  assert.equal(events[0][1], snapshot);
  assert.equal(events[1][1], snapshot);
});

test("unsubscribe is idempotent and does not disturb listener iteration", () => {
  const store = createGameStore(gameReducer, createInitialState());
  const events = [];
  let unsubscribeFirst;

  unsubscribeFirst = store.subscribe(() => {
    events.push("first");
    unsubscribeFirst();
  });
  store.subscribe(() => events.push("second"));

  store.dispatch({ type: "ENTER_TABLE_STARTED" });
  unsubscribeFirst();
  store.dispatch({ type: "ENTER_TABLE_COMPLETED" });

  assert.deepEqual(events, ["first", "second", "second"]);
});

test("store rejects an invalid reducer result without replacing state or notifying", () => {
  const invalidReducer = (state, action) => {
    if (action.type !== "RETURN_INVALID_STATE") {
      return state;
    }

    return {
      ...state,
      remainingIds: [1, 1],
    };
  };
  const store = createGameStore(invalidReducer, createInitialState());
  const initialSnapshot = store.getState();
  let calls = 0;
  store.subscribe(() => {
    calls += 1;
  });

  assert.throws(
    () => store.dispatch({ type: "RETURN_INVALID_STATE" }),
    /unique|exclusive/i,
  );
  assert.equal(store.getState(), initialSnapshot);
  assert.equal(calls, 0);
});

test("store rejects an invalid initial state before exposing it", () => {
  assert.throws(
    () =>
      createGameStore(gameReducer, {
        ...createInitialState(),
        cycle: -1,
      }),
    /cycle/i,
  );
});

test("LocalGameSession exposes only the Promise-based GameSession interface", async () => {
  const session = createLocalGameSession();

  assert.deepEqual(
    Object.keys(session).sort(),
    ["dispatch", "getState", "subscribe"],
  );
  assert.deepEqual(session.getState(), createInitialState());

  const dispatchResult = session.dispatch({
    type: "ENTER_TABLE_STARTED",
  });

  assert.ok(dispatchResult instanceof Promise);

  const resolved = await dispatchResult;

  assert.equal(resolved, session.getState());
  assert.equal(resolved.status, "deckEntering");
});

test("LocalGameSession does not notify for an unknown action", async () => {
  const session = createLocalGameSession();
  const initialSnapshot = session.getState();
  let calls = 0;
  session.subscribe(() => {
    calls += 1;
  });

  const resolved = await session.dispatch({ type: "UNKNOWN_ACTION" });

  assert.equal(resolved, initialSnapshot);
  assert.equal(session.getState(), initialSnapshot);
  assert.equal(calls, 0);
});

test("LocalGameSession subscriptions cannot mutate internal state arrays", async () => {
  const session = createLocalGameSession(createReadyState());
  let received;
  const unsubscribe = session.subscribe((snapshot) => {
    received = snapshot;
    assert.throws(() => snapshot.remainingIds.push(99), TypeError);
    assert.throws(() => {
      snapshot.status = "complete";
    }, TypeError);
  });

  const resolved = await session.dispatch({ type: "DRAW_STARTED" });

  assert.equal(received, resolved);
  assert.deepEqual(session.getState().remainingIds, [1, 2, 3]);
  assert.equal(session.getState().status, "drawing");

  unsubscribe();
  await session.dispatch({
    type: "DRAW_COMPLETED",
    cardId: 3,
  });
  assert.equal(received, resolved);
});
