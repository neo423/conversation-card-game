import assert from "node:assert/strict";
import test from "node:test";

import { shuffleIds } from "../src/state/shuffle.js";

function createSequenceRng(values) {
  let index = 0;

  return {
    rng() {
      if (index >= values.length) {
        throw new Error("Test RNG sequence exhausted.");
      }

      const value = values[index];
      index += 1;
      return value;
    },
    get callCount() {
      return index;
    },
  };
}

test("returns a new empty array without calling the RNG", () => {
  const input = Object.freeze([]);
  let calls = 0;
  const result = shuffleIds(input, () => {
    calls += 1;
    return 0;
  });

  assert.deepEqual(result, []);
  assert.notEqual(result, input);
  assert.equal(calls, 0);
});

test("returns a new single-item array without calling the RNG", () => {
  const input = Object.freeze([42]);
  let calls = 0;
  const result = shuffleIds(input, () => {
    calls += 1;
    return 0;
  });

  assert.deepEqual(result, [42]);
  assert.notEqual(result, input);
  assert.equal(calls, 0);
});

test("does not modify the input ordering", () => {
  const input = Object.freeze([1, 2, 3, 4, 5]);

  const result = shuffleIds(input, () => 0);

  assert.deepEqual(input, [1, 2, 3, 4, 5]);
  assert.notEqual(result, input);
});

test("preserves every input id exactly once", () => {
  const input = [9, 3, 14, 2, 20, 7];
  const sequence = createSequenceRng([0.2, 0.8, 0.4, 0.6, 0]);

  const result = shuffleIds(input, sequence.rng);

  assert.equal(result.length, input.length);
  assert.deepEqual(
    [...result].sort((left, right) => left - right),
    [...input].sort((left, right) => left - right),
  );
});

test("produces the hand-checked order for a deterministic RNG sequence", () => {
  const input = Object.freeze([1, 2, 3, 4, 5]);
  const values = [0, 0.5, 0.25, 0.75];
  const firstSequence = createSequenceRng(values);
  const secondSequence = createSequenceRng(values);

  const firstResult = shuffleIds(input, firstSequence.rng);
  const secondResult = shuffleIds(input, secondSequence.rng);

  assert.deepEqual(firstResult, [4, 2, 5, 3, 1]);
  assert.deepEqual(secondResult, [4, 2, 5, 3, 1]);
  assert.equal(firstSequence.callCount, 4);
  assert.equal(secondSequence.callCount, 4);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
});

test("uses the legal RNG extremes for predictable swaps", () => {
  const input = [1, 2, 3, 4];

  assert.deepEqual(shuffleIds(input, () => 0), [2, 3, 4, 1]);
  assert.deepEqual(
    shuffleIds(input, () => 1 - Number.EPSILON),
    [1, 2, 3, 4],
  );
});

test("rejects RNG results outside the finite number range [0, 1)", () => {
  const invalidValues = [
    -0.01,
    1,
    1.01,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    "0.5",
  ];

  for (const value of invalidValues) {
    assert.throws(
      () => shuffleIds([1, 2], () => value),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /rng/i);
        return true;
      },
    );
  }
});
