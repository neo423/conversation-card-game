import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { bindCardKeyboard } from "../src/ui/keyboard.js";
import { createFakeEventTarget } from "./helpers/fakeMotionEnvironment.mjs";

function createFixture({ status = "cardBack" } = {}) {
  const element = createFakeEventTarget();
  const calls = [];
  const controller = {};
  let state = { status, currentCardId: 1, remainingIds: [2], drawnIds: [] };

  for (const method of [
    "enterTable",
    "shuffle",
    "draw",
    "reveal",
    "discard",
    "restart",
  ]) {
    controller[method] = (...args) => {
      calls.push({ method, args });
      return Promise.resolve();
    };
  }

  return {
    element,
    controller,
    calls,
    session: {
      getState() {
        return state;
      },
      dispatch() {
        throw new Error("Keyboard routing must not dispatch actions.");
      },
    },
    setStatus(next) {
      state = { ...state, status: next };
    },
    press(key, extra = {}) {
      let prevented = false;

      element.dispatchEvent({
        type: "keydown",
        key,
        preventDefault() {
          prevented = true;
        },
        ...extra,
      });

      return prevented;
    },
    count(method) {
      return calls.filter((call) => call.method === method).length;
    },
  };
}

function bind(fixture, overrides = {}) {
  return bindCardKeyboard({
    element: fixture.element,
    session: fixture.session,
    controller: fixture.controller,
    ...overrides,
  });
}

test("binding validates its production dependencies", () => {
  const fixture = createFixture();

  assert.throws(() => bindCardKeyboard(), TypeError);
  assert.throws(() => bind(fixture, { element: {} }), TypeError);
  assert.throws(() => bind(fixture, { controller: {} }), TypeError);
  assert.throws(() => bind(fixture, { session: {} }), TypeError);
});

test("Card Back Enter and Space reveal exactly once each", () => {
  const fixture = createFixture({ status: "cardBack" });
  const cleanup = bind(fixture);

  assert.equal(fixture.press("Enter"), true);
  assert.equal(fixture.count("reveal"), 1);

  assert.equal(fixture.press(" "), true);
  assert.equal(fixture.count("reveal"), 2);

  assert.equal(fixture.press("Spacebar"), true);
  assert.equal(fixture.count("reveal"), 3);

  assert.equal(fixture.calls.length, 3);
  cleanup();
});

test("Question Face arrows discard with the keyboard compatibility source", () => {
  const fixture = createFixture({ status: "cardFront" });
  const cleanup = bind(fixture);

  assert.equal(fixture.press("ArrowLeft"), true);
  assert.equal(fixture.press("ArrowRight"), true);

  assert.deepEqual(
    fixture.calls.map((call) => [call.method, ...call.args]),
    [
      ["discard", "left", "button"],
      ["discard", "right", "button"],
    ],
  );

  cleanup();
});

test("each face ignores the other face's keys", () => {
  const back = createFixture({ status: "cardBack" });
  const backCleanup = bind(back);

  assert.equal(back.press("ArrowLeft"), false);
  assert.equal(back.press("ArrowRight"), false);
  assert.equal(back.calls.length, 0);
  backCleanup();

  const front = createFixture({ status: "cardFront" });
  const frontCleanup = bind(front);

  assert.equal(front.press("Enter"), false);
  assert.equal(front.press(" "), false);
  assert.equal(front.calls.length, 0);
  frontCleanup();
});

test("unrelated keys and modified presses never reach the Controller", () => {
  const fixture = createFixture({ status: "cardBack" });
  const cleanup = bind(fixture);

  for (const key of ["a", "Escape", "Tab", "ArrowUp", "ArrowDown", "Home"]) {
    assert.equal(fixture.press(key), false, `${key} must be ignored`);
  }

  assert.equal(fixture.press("Enter", { metaKey: true }), false);
  assert.equal(fixture.press("Enter", { ctrlKey: true }), false);
  assert.equal(fixture.press("Enter", { altKey: true }), false);
  assert.equal(fixture.press("ArrowLeft", { shiftKey: true }), false);
  assert.equal(fixture.press("Enter", { repeat: true }), false);
  assert.equal(fixture.calls.length, 0);

  cleanup();
});

test("locked and non-card statuses reject every gameplay key", () => {
  for (const status of [
    "home",
    "deckEntering",
    "deckReady",
    "shuffling",
    "readyToDraw",
    "drawing",
    "flipping",
    "discarding",
    "complete",
    "error",
  ]) {
    const fixture = createFixture({ status });
    const cleanup = bind(fixture);

    for (const key of ["Enter", " ", "ArrowLeft", "ArrowRight"]) {
      assert.equal(
        fixture.press(key),
        false,
        `${status} must ignore ${key}`,
      );
    }

    assert.equal(fixture.calls.length, 0, `${status} produced intents`);
    cleanup();
  }
});

test("cleanup is idempotent and stops all routing", () => {
  const fixture = createFixture({ status: "cardBack" });
  const cleanup = bind(fixture);

  assert.equal(fixture.element.listenerCount("keydown"), 1);

  cleanup();
  cleanup();

  assert.equal(fixture.element.totalListenerCount(), 0);
  fixture.press("Enter");
  assert.equal(fixture.calls.length, 0);
});

test("keyboard routing owns no state, animation, gesture or DOM query", async () => {
  const source = await readFile(
    new URL("../src/ui/keyboard.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(source, /querySelector|gsap|timeline|setDragTransform/i);
  assert.doesNotMatch(
    source,
    /gameReducer|localGameSession|questionRepository/,
  );
  assert.doesNotMatch(source, /session\.dispatch|pointerdown|setPointerCapture/);
  assert.doesNotMatch(source, /tests\/manual/);
});

test("production never adds a hidden keyboard fallback control", async () => {
  const html = await readFile(
    new URL("../index.html", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(html, /data-action="(?:next|previous|flip|reveal)"/);
  // 開始新的一輪 and 先跳過 are real controls that wait for their state.
  const alwaysOn = html
    .match(/<button[^>]*>/g)
    .filter((tag) => !/data-action="(?:start-new|skip)"/.test(tag));
  assert.ok(alwaysOn.every((tag) => !/\shidden/.test(tag)));
  assert.doesNotMatch(html, /class="visually-hidden"[^>]*>\s*<button/);
});
