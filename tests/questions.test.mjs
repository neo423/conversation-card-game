import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CATEGORIES,
  CATEGORY_LABELS,
  DECKS,
  ROUND_SIZE,
  validateQuestions,
} from "../src/data/questionSchema.js";
import { loadQuestions } from "../src/data/questionRepository.js";

const QUESTIONS_PATH = new URL("../data/questions.json", import.meta.url);
const EXPECTED_CATEGORIES = [
  "memory",
  "everyday",
  "relationship",
  "identity",
  "values",
  "future",
];

function createValidQuestions() {
  return Array.from({ length: 20 }, (_, index) => ({
    id: index + 1,
    decks: ["family", "partner", "friends"],
    category: EXPECTED_CATEGORIES[index % EXPECTED_CATEGORIES.length],
    level: Math.floor(index / 4) + 1,
    question: `這是一個足夠長度的第${index + 1}個測試問題，適合驗證嗎？`,
  }));
}

function assertValidationError(input, fieldName) {
  assert.throws(
    () => validateQuestions(input),
    (error) => {
      assert.ok(error instanceof TypeError);
      assert.match(error.message, new RegExp(fieldName, "i"));
      return true;
    },
  );
}

test("exports the locked category enum and labels", () => {
  assert.deepEqual(CATEGORIES, EXPECTED_CATEGORIES);
  assert.deepEqual(CATEGORY_LABELS, {
    memory: "回憶",
    everyday: "日常",
    relationship: "關係",
    identity: "自我",
    values: "選擇",
    future: "未來",
  });
  assert.ok(Object.isFrozen(CATEGORIES));
  assert.ok(Object.isFrozen(CATEGORY_LABELS));
});

test("validates the 100-question dataset and its three decks", async () => {
  const source = await readFile(QUESTIONS_PATH, "utf8");
  const input = JSON.parse(source);
  const questions = validateQuestions(input);

  assert.equal(questions.length, 100);
  assert.equal(new Set(questions.map(({ id }) => id)).size, 100);
  assert.equal(new Set(questions.map(({ question }) => question)).size, 100);
  assert.deepEqual(DECKS.map(({ label }) => label), ["家人", "伴侶", "朋友"]);
  assert.equal(ROUND_SIZE, 20);

  for (const { id: deck } of DECKS) {
    const cards = questions.filter(({ decks }) => decks.includes(deck));

    assert.deepEqual(
      [1, 2, 3, 4, 5].map((level) =>
        cards.filter((card) => card.level === level).length),
      [10, 10, 10, 10, 10],
      deck,
    );
    assert.deepEqual(
      [...new Set(cards.map(({ category }) => category))].sort(),
      [...EXPECTED_CATEGORIES].sort(),
      deck,
    );
  }

  // A question written for one audience must not leak into another deck.
  for (const { decks, question } of questions) {
    if (/約會|感情裡|喜歡上我|被愛/.test(question)) {
      assert.deepEqual(decks, ["partner"], question);
    }
    if (/我們家|全家/.test(question)) {
      assert.deepEqual(decks, ["family"], question);
    }
  }
  assert.ok(Object.isFrozen(questions));
  assert.ok(questions.every(Object.isFrozen));
});

test("rejects a non-array root and a deck that cannot deal a full round", () => {
  assertValidationError({}, "questions");
  assertValidationError(createValidQuestions().slice(0, 19), "deck family");

  const thinDeck = createValidQuestions();
  thinDeck[0].decks = ["family", "friends"];
  assertValidationError(thinDeck, "deck partner");

  const larger = [...createValidQuestions(), {
    ...createValidQuestions()[0],
    id: 21,
    decks: ["friends"],
  }];
  assert.equal(validateQuestions(larger).length, 21);
});

test("rejects missing, empty, repeated and unknown decks", () => {
  for (const decks of [undefined, [], "family", ["family", "family"], ["work"]]) {
    const questions = createValidQuestions();

    questions[0].decks = decks;
    assertValidationError(questions, "decks");
  }
});

test("rejects missing, duplicate, non-integer, and non-positive ids", () => {
  const missingId = createValidQuestions();
  delete missingId[0].id;
  assertValidationError(missingId, "id");

  const duplicateId = createValidQuestions();
  duplicateId[1].id = duplicateId[0].id;
  assertValidationError(duplicateId, "id");

  const fractionalId = createValidQuestions();
  fractionalId[0].id = 1.5;
  assertValidationError(fractionalId, "id");

  const zeroId = createValidQuestions();
  zeroId[0].id = 0;
  assertValidationError(zeroId, "id");
});

test("rejects missing, blank, non-string, and unknown categories", () => {
  const missingCategory = createValidQuestions();
  delete missingCategory[0].category;
  assertValidationError(missingCategory, "category");

  const blankCategory = createValidQuestions();
  blankCategory[0].category = "   ";
  assertValidationError(blankCategory, "category");

  const numericCategory = createValidQuestions();
  numericCategory[0].category = 1;
  assertValidationError(numericCategory, "category");

  const unknownCategory = createValidQuestions();
  unknownCategory[0].category = "daily";
  assertValidationError(unknownCategory, "category");
});

test("rejects levels outside 1–5, non-integer levels, and wrong distribution", () => {
  const levelZero = createValidQuestions();
  levelZero[0].level = 0;
  assertValidationError(levelZero, "level");

  const levelSix = createValidQuestions();
  levelSix[0].level = 6;
  assertValidationError(levelSix, "level");

  const stringLevel = createValidQuestions();
  stringLevel[0].level = "1";
  assertValidationError(stringLevel, "level");

  const wrongDistribution = createValidQuestions();
  wrongDistribution[4].level = 1;
  assertValidationError(wrongDistribution, "level");
});

test("rejects missing, non-string, blank, short, long, and HTML questions", () => {
  const missingQuestion = createValidQuestions();
  delete missingQuestion[0].question;
  assertValidationError(missingQuestion, "question");

  const numericQuestion = createValidQuestions();
  numericQuestion[0].question = 123;
  assertValidationError(numericQuestion, "question");

  const blankQuestion = createValidQuestions();
  blankQuestion[0].question = "   ";
  assertValidationError(blankQuestion, "question");

  const shortQuestion = createValidQuestions();
  shortQuestion[0].question = "問".repeat(11);
  assertValidationError(shortQuestion, "question");

  const longQuestion = createValidQuestions();
  longQuestion[0].question = "問".repeat(61);
  assertValidationError(longQuestion, "question");

  const htmlQuestion = createValidQuestions();
  htmlQuestion[0].question = "這是一個含有<strong>標籤</strong>的問題嗎？";
  assertValidationError(htmlQuestion, "question");
});

test("returns trimmed frozen copies without mutating the input", () => {
  const input = createValidQuestions();
  const originalQuestion = input[0].question;
  input[0].question = `  ${originalQuestion}  `;

  const questions = validateQuestions(input);

  assert.equal(questions[0].question, originalQuestion);
  assert.notEqual(questions[0], input[0]);
  assert.equal(input[0].question, `  ${originalQuestion}  `);
  assert.ok(Object.isFrozen(questions));
  assert.ok(questions.every(Object.isFrozen));
});

test("rejects a non-success HTTP response", async () => {
  const fetchImpl = async () => ({
    ok: false,
    status: 503,
  });

  await assert.rejects(
    loadQuestions("/questions.json", fetchImpl),
    /503/,
  );
});

test("propagates invalid JSON failures", async () => {
  const fetchImpl = async () => ({
    ok: true,
    async json() {
      throw new SyntaxError("Unexpected token in JSON");
    },
  });

  await assert.rejects(
    loadQuestions("/questions.json", fetchImpl),
    SyntaxError,
  );
});

test("loads a frozen repository and resolves known ids", async () => {
  const input = createValidQuestions();
  const fetchImpl = async (url) => {
    assert.equal(url, "/questions.json");
    return {
      ok: true,
      async json() {
        return input;
      },
    };
  };

  const repository = await loadQuestions("/questions.json", fetchImpl);

  assert.ok(Object.isFrozen(repository));
  assert.ok(Object.isFrozen(repository.questions));
  assert.ok(Object.isFrozen(repository.byId));
  assert.equal(repository.questions.length, 20);
  assert.equal(repository.byId.size, 20);
  assert.equal(repository.byId.set, undefined);
  assert.equal(repository.getById(7).id, 7);
  assert.equal(repository.getDeck("friends").length, 20);
  assert.equal(repository.getDeck("unknown").length, 0);
  assert.equal(repository.byId.get(7), repository.getById(7));
});

test("throws the fixed RangeError for an unknown id", async () => {
  const fetchImpl = async () => ({
    ok: true,
    async json() {
      return createValidQuestions();
    },
  });
  const repository = await loadQuestions("/questions.json", fetchImpl);

  assert.throws(
    () => repository.getById(999),
    new RangeError("Unknown question id: 999"),
  );
});
