const STATIC_ANNOUNCEMENTS = Object.freeze({
  readyToDraw: "牌堆已洗好，可以抽一張。",
  cardBack: "已抽出卡牌，點擊翻面。",
  complete: "本輪題目已全部完成。",
});

function getAnnouncement(state, liveRegion) {
  if (state.status === "cardFront") {
    const level = Number(liveRegion.dataset.questionLevel);

    return Number.isInteger(level) && level >= 1 && level <= 5
      ? `問題已顯示，難度 ${level}，共 5 級。`
      : "";
  }

  return STATIC_ANNOUNCEMENTS[state.status] ?? "";
}

/**
 * Publish only meaningful stable-state changes through the existing polite
 * live region. Question difficulty is staged by the renderer as presentation
 * metadata so GameState remains ID-only.
 *
 * @param {HTMLElement} liveRegion
 * @returns {Readonly<{
 *   announce(
 *     state: import("../state/gameState.js").GameState,
 *     previousState?: import("../state/gameState.js").GameState|null
 *   ): void
 * }>}
 */
export function createAnnouncer(liveRegion) {
  if (!liveRegion || !("textContent" in liveRegion)) {
    throw new TypeError("A live region is required.");
  }

  return Object.freeze({
    announce(state, previousState = null) {
      if (previousState?.status === state.status) {
        return;
      }

      const message = getAnnouncement(state, liveRegion);

      if (message !== "") {
        liveRegion.textContent = message;
      }
    },
  });
}
