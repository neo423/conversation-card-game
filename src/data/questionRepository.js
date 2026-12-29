import { validateQuestions } from "./questionSchema.js";

function createReadonlyMap(source) {
  const view = {
    get size() {
      return source.size;
    },
    get(key) {
      return source.get(key);
    },
    has(key) {
      return source.has(key);
    },
    entries() {
      return source.entries();
    },
    keys() {
      return source.keys();
    },
    values() {
      return source.values();
    },
    forEach(callback, thisArg) {
      source.forEach((value, key) => {
        callback.call(thisArg, value, key, view);
      });
    },
    [Symbol.iterator]() {
      return source[Symbol.iterator]();
    },
  };

  return Object.freeze(view);
}

export async function loadQuestions(
  url = "./data/questions.json",
  fetchImpl = fetch,
) {
  const response = await fetchImpl(url);

  if (!response?.ok) {
    const status = response?.status ?? "unknown";
    throw new Error(`Failed to load questions: HTTP ${status}`);
  }

  const input = await response.json();
  const questions = validateQuestions(input);
  const questionMap = new Map(
    questions.map((question) => [question.id, question]),
  );
  const byId = createReadonlyMap(questionMap);

  return Object.freeze({
    questions,
    byId,
    /** Every question that belongs to one deck. */
    getDeck(deckId) {
      return questions.filter(({ decks }) => decks.includes(deckId));
    },
    getById(id) {
      const question = questionMap.get(id);

      if (!question) {
        throw new RangeError(`Unknown question id: ${id}`);
      }

      return question;
    },
  });
}
