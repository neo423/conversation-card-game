import { assertGameState } from "./gameState.js";

function createFrozenSnapshot(state) {
  assertGameState(state);

  return Object.freeze({
    ...state,
    remainingIds: Object.freeze([...state.remainingIds]),
    drawnIds: Object.freeze([...state.drawnIds]),
  });
}

export function createGameStore(reducer, initialState) {
  if (typeof reducer !== "function") {
    throw new TypeError("reducer must be a function.");
  }

  let currentState = createFrozenSnapshot(initialState);
  const listeners = new Set();

  function getState() {
    return currentState;
  }

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("listener must be a function.");
    }

    listeners.add(listener);

    return function unsubscribe() {
      listeners.delete(listener);
    };
  }

  function dispatch(action) {
    const reducedState = reducer(currentState, action);

    if (reducedState === currentState) {
      return currentState;
    }

    const nextState = createFrozenSnapshot(reducedState);
    currentState = nextState;

    for (const listener of [...listeners]) {
      listener(currentState);
    }

    return currentState;
  }

  return Object.freeze({
    getState,
    subscribe,
    dispatch,
  });
}
