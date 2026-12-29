const RESTARTABLE_STATUSES = new Set([
  "deckReady",
  "readyToDraw",
  "cardBack",
  "cardFront",
  "complete",
]);

const LOCKED_STATUSES = new Set([
  "deckEntering",
  "shuffling",
  "drawing",
  "flipping",
  "discarding",
]);

export function canEnterTable(state) {
  return state.status === "home";
}

export function canShuffle(state) {
  return state.status === "deckReady";
}

export function canDraw(state) {
  return (
    state.status === "readyToDraw"
    && state.currentCardId === null
    && state.remainingIds.length > 0
  );
}

export function canReveal(state) {
  return state.status === "cardBack" && state.currentCardId !== null;
}

export function canDiscard(state) {
  return state.status === "cardFront" && state.currentCardId !== null;
}

/** The last card has nothing to swap with, so it cannot be put back. */
export function canSkip(state) {
  return canDiscard(state) && state.remainingIds.length > 0;
}

/** True when a restart would throw away cards the players already opened. */
export function hasRoundProgress(state) {
  return (
    state.status !== "complete"
    && (state.drawnIds.length > 0 || state.status === "cardFront")
  );
}

export function canRestart(state) {
  return RESTARTABLE_STATUSES.has(state.status);
}

export function canReturnHome(state) {
  return RESTARTABLE_STATUSES.has(state.status);
}

export function isInteractionLocked(state) {
  return LOCKED_STATUSES.has(state.status);
}

export function getRemainingCount(state) {
  return state.remainingIds.length;
}
