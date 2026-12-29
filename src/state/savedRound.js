import { ORDER_GRADUAL, isOrderMode } from "./questionOrder.js";

const ROUND_KEY = "conversation-card-game.round";
const ORDER_KEY = "conversation-card-game.order";
const DECK_KEY = "conversation-card-game.deck";
const SEEN_KEY = "conversation-card-game.seen";
const VERSION = 2;
const SAVED_STATUSES = new Set(["readyToDraw", "cardBack", "cardFront"]);
const CLEARED_STATUSES = new Set(["shuffling", "complete"]);

function isIdList(value) {
  return Array.isArray(value) && value.every(Number.isInteger);
}

/**
 * Keep the player's progress on this device: one unfinished round per deck,
 * the questions already opened, and the deck and order preferences.
 *
 * Storage is optional: private browsing, a full quota or a blocked store must
 * never stop the game, so every access fails silently into "nothing saved".
 *
 * @param {object} options
 * @param {{getItem: Function, setItem: Function, removeItem: Function}|null} options.storage
 * @param {Readonly<Record<string, readonly number[]>>} options.decks
 *   every question id of each deck; the first deck is the default
 * @param {number} options.roundSize
 */
export function createSavedRound({ storage = null, decks, roundSize }) {
  const deckIds = Object.keys(decks);
  const roundKey = (deckId) => `${ROUND_KEY}.${deckId}`;

  const attempt = (operation, fallback = null) => {
    try {
      return storage === null ? fallback : operation();
    } catch {
      return fallback;
    }
  };

  const clear = (deckId) => {
    attempt(() => storage.removeItem(roundKey(deckId)));
  };

  const loadSeen = () => {
    const seen = attempt(() => JSON.parse(storage.getItem(SEEN_KEY)));

    return isIdList(seen) ? seen : [];
  };

  const markSeen = (id) => {
    attempt(() => storage.setItem(SEEN_KEY, JSON.stringify([
      ...loadSeen().filter((seenId) => seenId !== id),
      id,
    ])));
  };

  return Object.freeze({
    clear,

    /** Opened question ids across all decks, most recent last. */
    loadSeen,

    /** Follow the session: stable card states are saved, ended rounds go. */
    track(deckId, state) {
      if (CLEARED_STATUSES.has(state.status)) {
        clear(deckId);
        return;
      }

      if (!SAVED_STATUSES.has(state.status)) {
        return;
      }

      if (state.status === "cardFront") {
        markSeen(state.currentCardId);
      }

      // The card in hand goes back on top, so a resumed round deals it again.
      const order = state.currentCardId === null
        ? state.remainingIds
        : [...state.remainingIds, state.currentCardId];

      attempt(() => storage.setItem(roundKey(deckId), JSON.stringify({
        version: VERSION,
        order,
        drawnIds: state.drawnIds,
      })));
    },

    /** @returns {{order: number[], drawnIds: number[]}|null} */
    load(deckId) {
      const saved = attempt(() => JSON.parse(storage.getItem(roundKey(deckId))));

      if (
        saved?.version !== VERSION
        || !isIdList(saved.order)
        || !isIdList(saved.drawnIds)
        || saved.order.length === 0
      ) {
        return null;
      }

      // A round is only worth resuming while its deck still has every card.
      const ids = [...saved.order, ...saved.drawnIds];
      const matchesDeck =
        ids.length === roundSize
        && new Set(ids).size === roundSize
        && ids.every((id) => decks[deckId]?.includes(id));

      return matchesDeck
        ? { order: saved.order, drawnIds: saved.drawnIds }
        : null;
    },

    loadDeck() {
      const deckId = attempt(() => storage.getItem(DECK_KEY));

      return deckIds.includes(deckId) ? deckId : deckIds[0];
    },

    saveDeck(deckId) {
      attempt(() => storage.setItem(DECK_KEY, deckId));
    },

    loadOrderMode() {
      const mode = attempt(() => storage.getItem(ORDER_KEY));

      return isOrderMode(mode) ? mode : ORDER_GRADUAL;
    },

    saveOrderMode(mode) {
      attempt(() => storage.setItem(ORDER_KEY, mode));
    },
  });
}
