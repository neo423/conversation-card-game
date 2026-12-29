const RESTARTABLE_STATUSES = new Set([
  "deckReady",
  "readyToDraw",
  "cardBack",
  "cardFront",
  "complete",
]);

const REORDERABLE_STATUSES = new Set(["readyToDraw", "cardBack", "cardFront"]);

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isValidOrder(order) {
  return (
    Array.isArray(order)
    && order.length > 0
    && order.every(isPositiveInteger)
    && new Set(order).size === order.length
  );
}

function hasValidDiscardMetadata(action) {
  return (
    (action.direction === "left" || action.direction === "right")
    && (action.source === "gesture" || action.source === "button")
  );
}

function isSameIdSet(left, right) {
  return left.length === right.length
    && left.every((id) => right.includes(id));
}

function canReduce(state, action) {
  return (
    typeof state === "object"
    && state !== null
    && Array.isArray(state.remainingIds)
    && Array.isArray(state.drawnIds)
    && typeof action === "object"
    && action !== null
    && typeof action.type === "string"
  );
}

function transition(state, changes) {
  const remainingIds = Object.hasOwn(changes, "remainingIds")
    ? changes.remainingIds
    : state.remainingIds;
  const drawnIds = Object.hasOwn(changes, "drawnIds")
    ? changes.drawnIds
    : state.drawnIds;

  return {
    ...state,
    ...changes,
    remainingIds: [...remainingIds],
    drawnIds: [...drawnIds],
  };
}

/**
 * @typedef {Object} GameAction
 * @property {string} type
 */

/**
 * @param {import("./gameState.js").GameState} state
 * @param {GameAction} action
 * @returns {import("./gameState.js").GameState}
 */
export function gameReducer(state, action) {
  if (!canReduce(state, action)) {
    return state;
  }

  switch (action.type) {
    case "ENTER_TABLE_STARTED":
      return state.status === "home"
        ? transition(state, { status: "deckEntering" })
        : state;

    case "ENTER_TABLE_COMPLETED":
      return state.status === "deckEntering"
        ? transition(state, { status: "deckReady" })
        : state;

    case "ROUND_RESUMED":
      return (
        state.status === "deckEntering"
        && isValidOrder(action.order)
        && Array.isArray(action.drawnIds)
        && action.drawnIds.every(isPositiveInteger)
      )
        ? transition(state, {
          status: "readyToDraw",
          remainingIds: action.order,
          drawnIds: action.drawnIds,
          currentCardId: null,
        })
        : state;

    case "REMAINING_REORDERED":
      return (
        REORDERABLE_STATUSES.has(state.status)
        && isValidOrder(action.order)
        && isSameIdSet(action.order, state.remainingIds)
      )
        ? transition(state, { remainingIds: action.order })
        : state;

    case "SHUFFLE_STARTED":
      return state.status === "deckReady"
        ? transition(state, { status: "shuffling" })
        : state;

    case "SHUFFLE_COMPLETED":
      return state.status === "shuffling" && isValidOrder(action.order)
        ? transition(state, {
          status: "readyToDraw",
          remainingIds: action.order,
          drawnIds: [],
          currentCardId: null,
          errorMessage: null,
        })
        : state;

    case "DRAW_STARTED":
      return (
        state.status === "readyToDraw"
        && state.remainingIds.length > 0
        && state.currentCardId === null
      )
        ? transition(state, { status: "drawing" })
        : state;

    case "DRAW_COMPLETED": {
      const topCardId = state.remainingIds.at(-1);

      if (
        state.status !== "drawing"
        || !isPositiveInteger(action.cardId)
        || action.cardId !== topCardId
      ) {
        return state;
      }

      return transition(state, {
        status: "cardBack",
        remainingIds: state.remainingIds.slice(0, -1),
        currentCardId: action.cardId,
      });
    }

    case "REVEAL_STARTED":
      return state.status === "cardBack" && state.currentCardId !== null
        ? transition(state, { status: "flipping" })
        : state;

    case "REVEAL_COMPLETED":
      return state.status === "flipping" && state.currentCardId !== null
        ? transition(state, { status: "cardFront" })
        : state;

    case "DISCARD_STARTED":
      return (
        state.status === "cardFront"
        && state.currentCardId !== null
        && hasValidDiscardMetadata(action)
      )
        ? transition(state, { status: "discarding" })
        : state;

    case "DISCARD_COMPLETED": {
      if (
        state.status !== "discarding"
        || !isPositiveInteger(state.currentCardId)
      ) {
        return state;
      }

      const drawnIds = [...state.drawnIds, state.currentCardId];

      if (state.remainingIds.length === 0) {
        return transition(state, {
          status: "complete",
          drawnIds,
          currentCardId: null,
        });
      }

      return transition(state, {
        status: "cardBack",
        remainingIds: state.remainingIds.slice(0, -1),
        drawnIds,
        currentCardId: state.remainingIds.at(-1),
      });
    }

    case "SKIP_COMPLETED":
      // The card goes to the bottom of the deck and is not counted as played.
      return (
        state.status === "discarding"
        && isPositiveInteger(state.currentCardId)
        && state.remainingIds.length > 0
      )
        ? transition(state, {
          status: "cardBack",
          remainingIds: [
            state.currentCardId,
            ...state.remainingIds.slice(0, -1),
          ],
          currentCardId: state.remainingIds.at(-1),
        })
        : state;

    case "RESTART_STARTED":
      return RESTARTABLE_STATUSES.has(state.status)
        ? transition(state, { status: "shuffling" })
        : state;

    case "RESTART_COMPLETED":
      return state.status === "shuffling" && isValidOrder(action.order)
        ? transition(state, {
          status: "readyToDraw",
          remainingIds: action.order,
          drawnIds: [],
          currentCardId: null,
          cycle: state.cycle + 1,
          errorMessage: null,
        })
        : state;

    case "RETURN_HOME":
      return RESTARTABLE_STATUSES.has(state.status)
        ? transition(state, {
          status: "home",
          remainingIds: [],
          drawnIds: [],
          currentCardId: null,
        })
        : state;

    case "SESSION_FAILED":
      return (
        typeof action.message === "string"
        && action.message.trim() !== ""
      )
        ? transition(state, {
          status: "error",
          errorMessage: action.message,
        })
        : state;

    default:
      return state;
  }
}
