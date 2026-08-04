import { gameReducer } from "./gameReducer.js";
import { createInitialState } from "./gameState.js";
import { createGameStore } from "./gameStore.js";

export function createLocalGameSession(initialState = createInitialState()) {
  const store = createGameStore(gameReducer, initialState);

  return Object.freeze({
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(action) {
      return Promise.resolve(store.dispatch(action));
    },
  });
}
