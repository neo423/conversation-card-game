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

const CATEGORY_SET = new Set(CATEGORIES);
const QUESTION_COUNT = 20;
const QUESTIONS_PER_LEVEL = 4;
const MIN_QUESTION_LENGTH = 12;
const MAX_QUESTION_LENGTH = 60;

function validateQuestion(input, index, seenIds, levelCounts) {
  if (
    typeof input !== "object"
    || input === null
    || Array.isArray(input)
  ) {
    throw new TypeError(`question[${index}] must be an object.`);
  }

  const { id, category, level, question } = input;

  if (!Number.isInteger(id) || id <= 0) {
    throw new TypeError(
      `question[${index}].id must be a positive integer.`,
    );
  }

  if (seenIds.has(id)) {
    throw new TypeError(`question[${index}].id must be unique.`);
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
  levelCounts.set(level, levelCounts.get(level) + 1);

  return Object.freeze({
    id,
    category,
    level,
    question: normalizedQuestion,
  });
}

export function validateQuestions(input) {
  if (!Array.isArray(input)) {
    throw new TypeError("questions must be an array.");
  }

  if (input.length !== QUESTION_COUNT) {
    throw new TypeError("questions must contain exactly 20 items.");
  }

  const seenIds = new Set();
  const levelCounts = new Map([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 0],
  ]);
  const questions = input.map((question, index) =>
    validateQuestion(question, index, seenIds, levelCounts),
  );

  for (const [level, count] of levelCounts) {
    if (count !== QUESTIONS_PER_LEVEL) {
      throw new TypeError(
        `questions level ${level} must contain exactly 4 items.`,
      );
    }
  }

  return Object.freeze(questions);
}
