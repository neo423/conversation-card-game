import { shuffleIds } from "./shuffle.js";

export const ORDER_GRADUAL = "gradual";
export const ORDER_RANDOM = "random";

export function isOrderMode(mode) {
  return mode === ORDER_GRADUAL || mode === ORDER_RANDOM;
}

/**
 * Pick the questions of one round: the same number from every level, starting
 * with those not opened yet and then those opened longest ago.
 *
 * @template {{id: number, level: number}} T
 * @param {readonly T[]} questions
 * @param {object} options
 * @param {number} options.perLevel
 * @param {readonly number[]} [options.seenIds] opened ids, most recent last
 * @param {() => number} [options.rng]
 * @returns {T[]}
 */
export function dealRound(
  questions,
  { perLevel, seenIds = [], rng = Math.random },
) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const levels = new Set(questions.map(({ level }) => level));

  return [...levels].flatMap((level) =>
    shuffleIds(
      questions.filter((question) => question.level === level)
        .map(({ id }) => id),
      rng,
    )
      // An unopened id has index -1, so it sorts ahead of every opened one.
      .sort((left, right) => seenIds.indexOf(left) - seenIds.indexOf(right))
      .slice(0, perLevel)
      .map((id) => byId.get(id)));
}

/**
 * Shuffle questions into a deck order. The last id is the top card.
 *
 * `gradual` keeps the order random within a level while the round moves from
 * light questions to deep ones; `random` ignores the level entirely.
 *
 * @param {readonly {id: number, level: number}[]} questions
 * @param {"gradual"|"random"} mode
 * @param {() => number} rng
 * @returns {number[]}
 */
export function createQuestionOrder(questions, mode, rng = Math.random) {
  if (mode === ORDER_RANDOM) {
    return shuffleIds(questions.map(({ id }) => id), rng);
  }

  const levels = [...new Set(questions.map(({ level }) => level))]
    .sort((left, right) => right - left);

  return levels.flatMap((level) =>
    shuffleIds(
      questions.filter((question) => question.level === level)
        .map(({ id }) => id),
      rng,
    ));
}
