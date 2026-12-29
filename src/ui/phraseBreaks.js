const WORD_JOINER = "\u2060";
const ATTACHED_PARTICLES = new Set(["的", "了", "過", "著", "嗎", "呢", "吧"]);

function createSegmenter() {
  if (typeof Intl?.Segmenter !== "function") {
    return null;
  }

  return new Intl.Segmenter("zh-Hant", { granularity: "word" });
}

const defaultSegmenter = createSegmenter();

/**
 * Keep Chinese words whole when a question wraps.
 *
 * Browsers may break between any two Han characters, which splits words such
 * as 自己 across lines. An invisible word joiner inside each word removes only
 * those break opportunities; text without segmentation support is returned
 * unchanged and simply wraps the way it always did.
 *
 * @param {string} text
 * @param {{segment(text: string): Iterable<{segment: string}>}|null} [segmenter]
 * @returns {string}
 */
export function keepWordsTogether(text, segmenter = defaultSegmenter) {
  if (segmenter === null) {
    return text;
  }

  let result = "";

  for (const { segment } of segmenter.segment(text)) {
    if (result !== "" && ATTACHED_PARTICLES.has(segment)) {
      result += WORD_JOINER;
    }

    result += Array.from(segment).join(WORD_JOINER);
  }

  return result;
}
