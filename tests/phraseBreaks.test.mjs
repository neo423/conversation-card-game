import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { keepWordsTogether } from "../src/ui/phraseBreaks.js";

const WORD_JOINER = "\u2060";

function fakeSegmenter(...segments) {
  return { segment: () => segments.map((segment) => ({ segment })) };
}

test("joins the characters of a word but leaves breaks between words", () => {
  assert.equal(
    keepWordsTogether("證明自己", fakeSegmenter("證明", "自己")),
    `證${WORD_JOINER}明自${WORD_JOINER}己`,
  );
});

test("a trailing particle stays with the word before it", () => {
  assert.equal(
    keepWordsTogether("你的習慣", fakeSegmenter("你", "的", "習慣")),
    `你${WORD_JOINER}的習${WORD_JOINER}慣`,
  );
  assert.equal(keepWordsTogether("的", fakeSegmenter("的")), "的");
});

test("text is untouched when the browser cannot segment words", () => {
  assert.equal(keepWordsTogether("證明自己", null), "證明自己");
});

test("every shipped question reads the same once joiners are removed", async () => {
  const questions = JSON.parse(
    await readFile(new URL("../data/questions.json", import.meta.url), "utf8"),
  );

  for (const { question } of questions) {
    const result = keepWordsTogether(question);

    assert.equal(result.replaceAll(WORD_JOINER, ""), question);
    assert.ok(result.includes(WORD_JOINER), question);
  }
});
