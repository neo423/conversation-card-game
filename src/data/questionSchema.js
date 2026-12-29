export const CATEGORIES = Object.freeze([
  "memory",
  "everyday",
  "relationship",
  "identity",
  "values",
  "future",
]);

export const CATEGORY_LABELS = Object.freeze({
  memory: "回憶",
  everyday: "日常",
  relationship: "關係",
  identity: "自我",
  values: "選擇",
  future: "未來",
});

/** The decks offered on Home. The first one is the default. */
export const DECKS = Object.freeze([
  Object.freeze({ id: "family", label: "家人" }),
  Object.freeze({ id: "partner", label: "伴侶" }),
  Object.freeze({ id: "friends", label: "朋友" }),
]);

const LEVELS = Object.freeze([1, 2, 3, 4, 5]);

/** A round deals this many questions of every level, whatever the deck. */
export const ROUND_QUESTIONS_PER_LEVEL = 4;
export const ROUND_SIZE = LEVELS.length * ROUND_QUESTIONS_PER_LEVEL;

const CATEGORY_SET = new Set(CATEGORIES);
const DECK_IDS = new Set(DECKS.map(({ id }) => id));
const MIN_QUESTION_LENGTH = 12;
const MAX_QUESTION_LENGTH = 60;

function validateQuestion(input, index, seenIds) {
  if (
    typeof input !== "object"
    || input === null
    || Array.isArray(input)
  ) {
    throw new TypeError(`question[${index}] must be an object.`);
  }

  const { id, decks, category, level, question } = input;

  if (!Number.isInteger(id) || id <= 0) {
    throw new TypeError(
      `question[${index}].id must be a positive integer.`,
    );
  }

  if (seenIds.has(id)) {
    throw new TypeError(`question[${index}].id must be unique.`);
  }

  if (
    !Array.isArray(decks)
    || decks.length === 0
    || new Set(decks).size !== decks.length
    || !decks.every((deck) => DECK_IDS.has(deck))
  ) {
    throw new TypeError(
      `question[${index}].decks must list supported decks once each.`,
    );
  }

  if (typeof category !== "string" || !CATEGORY_SET.has(category)) {
    throw new TypeError(
      `question[${index}].category must be a supported category.`,
    );
  }

  if (!Number.isInteger(level) || level < 1 || level > 5) {
    throw new TypeError(
      `question[${index}].level must be an integer from 1 to 5.`,
    );
  }

  if (typeof question !== "string") {
    throw new TypeError(
      `question[${index}].question must be a string.`,
    );
  }

  const normalizedQuestion = question.trim();
  const questionLength = Array.from(normalizedQuestion).length;

  if (
    questionLength < MIN_QUESTION_LENGTH
    || questionLength > MAX_QUESTION_LENGTH
  ) {
    throw new TypeError(
      `question[${index}].question must contain 12 to 60 characters.`,
    );
  }

  if (normalizedQuestion.includes("<") || normalizedQuestion.includes(">")) {
    throw new TypeError(
      `question[${index}].question must not contain HTML.`,
    );
  }

  seenIds.add(id);

  return Object.freeze({
    id,
    decks: Object.freeze([...decks]),
    category,
    level,
    question: normalizedQuestion,
  });
}

export function validateQuestions(input) {
  if (!Array.isArray(input)) {
    throw new TypeError("questions must be an array.");
  }

  const seenIds = new Set();
  const questions = input.map((question, index) =>
    validateQuestion(question, index, seenIds),
  );

  // Every deck must be able to deal a full round on its own.
  for (const { id: deck } of DECKS) {
    for (const level of LEVELS) {
      const count = questions.filter((question) =>
        question.level === level && question.decks.includes(deck)).length;

      if (count < ROUND_QUESTIONS_PER_LEVEL) {
        throw new TypeError(
          `questions for deck ${deck} need at least ${ROUND_QUESTIONS_PER_LEVEL} items at level ${level}.`,
        );
      }
    }
  }

  return Object.freeze(questions);
}
