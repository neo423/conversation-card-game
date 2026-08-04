const GAME_STATUSES = new Set([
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
]);

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

/**
 * @typedef {'home'|'deckEntering'|'deckReady'|'shuffling'|'readyToDraw'|
 *   'drawing'|'cardBack'|'flipping'|'cardFront'|'discarding'|'complete'|
 *   'error'} GameStatus
 *
 * @typedef {Object} GameState
 * @property {GameStatus} status
 * @property {number[]} remainingIds
 * @property {number[]} drawnIds
 * @property {number|null} currentCardId
 * @property {number} cycle
 * @property {string|null} errorMessage
 */

/**
 * @returns {GameState}
 */
export function createInitialState() {
  return {
    status: "home",
    remainingIds: [],
    drawnIds: [],
    currentCardId: null,
    cycle: 0,
    errorMessage: null,
  };
}

/**
 * @param {GameState} state
 * @returns {void}
 */
export function assertGameState(state) {
  if (typeof state !== "object" || state === null || Array.isArray(state)) {
    throw new TypeError("GameState must be an object.");
  }

  if (!GAME_STATUSES.has(state.status)) {
    throw new TypeError("GameState.status must be a supported status.");
  }

  if (!Array.isArray(state.remainingIds) || !Array.isArray(state.drawnIds)) {
    throw new TypeError(
      "GameState remainingIds and drawnIds must be arrays.",
    );
  }

  if (
    !state.remainingIds.every(isPositiveInteger)
    || !state.drawnIds.every(isPositiveInteger)
  ) {
    throw new TypeError("GameState arrays must contain positive integer ids.");
  }

  if (
    state.currentCardId !== null
    && !isPositiveInteger(state.currentCardId)
  ) {
    throw new TypeError(
      "GameState.currentCardId must be a positive integer or null.",
    );
  }

  if (!Number.isInteger(state.cycle) || state.cycle < 0) {
    throw new TypeError("GameState.cycle must be a non-negative integer.");
  }

  if (
    state.errorMessage !== null
    && typeof state.errorMessage !== "string"
  ) {
    throw new TypeError("GameState.errorMessage must be a string or null.");
  }

  if (
    state.status === "error"
    && (
      typeof state.errorMessage !== "string"
      || state.errorMessage.trim() === ""
    )
  ) {
    throw new TypeError(
      "GameState.errorMessage must be non-empty in the error status.",
    );
  }

  const allIds = [
    ...state.remainingIds,
    ...state.drawnIds,
    ...(state.currentCardId === null ? [] : [state.currentCardId]),
  ];

  if (new Set(allIds).size !== allIds.length) {
    throw new Error(
      "GameState ids must be unique and mutually exclusive.",
    );
  }

  if (
    (state.status === "cardBack" || state.status === "cardFront")
    && state.currentCardId === null
  ) {
    throw new Error(
      `GameState.currentCardId is required for ${state.status}.`,
    );
  }

  if (
    state.status === "complete"
    && (state.remainingIds.length !== 0 || state.currentCardId !== null)
  ) {
    throw new Error(
      "GameState complete requires no remaining or current card.",
    );
  }
}
