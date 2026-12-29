import assert from "node:assert/strict";
import test from "node:test";

import {
  bindDeckPicker,
  bindEntryAndDeckControls,
  bindRoundControls,
} from "../src/ui/controls.js";
import { createMotionAccessGate } from "../src/ui/startMotionGate.js";

function createController() {
  const calls = [];
  const controller = {};

  for (const method of [
    "enterTable",
    "shuffle",
    "draw",
    "reveal",
    "discard",
    "restart",
    "skipShuffle",
    "skip",
    "startNew",
  ]) {
    controller[method] = (...args) => {
      calls.push({ method, args });
      return Promise.resolve();
    };
  }

  return {
    controller,
    calls,
    count(method) {
      return calls.filter((call) => call.method === method).length;
    },
  };
}

function createFixture(initialStatus = "home") {
  const startButton = new EventTarget();
  const deckButton = new EventTarget();
  const activeCard = new EventTarget();
  const controllerFixture = createController();
  let state = { status: initialStatus };
  let dispatchCount = 0;

  return {
    elements: {
      startButton,
      deckButton,
      activeCard,
    },
    controllerFixture,
    session: {
      getState() {
        return state;
      },
      dispatch() {
        dispatchCount += 1;
        throw new Error("UI controls must not dispatch actions.");
      },
    },
    setStatus(status) {
      state = { status };
    },
    click(element) {
      element.dispatchEvent(new Event("click"));
    },
    get dispatchCount() {
      return dispatchCount;
    },
  };
}

test("start click sends only one enterTable intent to the Controller", () => {
  const fixture = createFixture();
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });

  fixture.click(fixture.elements.startButton);

  assert.equal(fixture.controllerFixture.count("enterTable"), 1);
  assert.equal(fixture.controllerFixture.calls.length, 1);
  assert.equal(fixture.dispatchCount, 0);

  cleanup();
});

test("deck click routes deckReady to shuffle and readyToDraw to draw", () => {
  const fixture = createFixture("deckReady");
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });

  fixture.click(fixture.elements.deckButton);
  fixture.setStatus("readyToDraw");
  fixture.click(fixture.elements.deckButton);

  assert.deepEqual(
    fixture.controllerFixture.calls.map(({ method }) => method),
    ["shuffle", "draw"],
  );
  assert.equal(fixture.dispatchCount, 0);

  cleanup();
});

test("deck click ignores every status outside its two intent states", () => {
  const fixture = createFixture();
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });
  const ignoredStatuses = [
    "home",
    "deckEntering",
    "drawing",
    "cardBack",
    "flipping",
    "cardFront",
    "discarding",
    "complete",
    "error",
  ];

  for (const status of ignoredStatuses) {
    fixture.setStatus(status);
    fixture.click(fixture.elements.deckButton);
  }

  assert.equal(fixture.controllerFixture.calls.length, 0);
  assert.equal(fixture.dispatchCount, 0);

  cleanup();
});

test("binding does not attach reveal, discard, restart, or hidden fallbacks", () => {
  const fixture = createFixture("cardFront");
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });

  fixture.click(fixture.elements.activeCard);
  fixture.click(fixture.elements.deckButton);

  assert.equal(fixture.controllerFixture.count("reveal"), 0);
  assert.equal(fixture.controllerFixture.count("discard"), 0);
  assert.equal(fixture.controllerFixture.count("restart"), 0);
  assert.equal(fixture.controllerFixture.calls.length, 0);

  cleanup();
});

test("cleanup is idempotent and removes both click listeners", () => {
  const fixture = createFixture("deckReady");
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });

  cleanup();
  cleanup();
  fixture.click(fixture.elements.startButton);
  fixture.click(fixture.elements.deckButton);

  assert.equal(fixture.controllerFixture.calls.length, 0);
});

test("an injected Motion Access Gate remains the single start-flow owner", async () => {
  const fixture = createFixture();
  const accessResults = [];
  const gate = createMotionAccessGate({
    requestAccess: async () => ({
      status: "denied",
      sensorAllowed: false,
    }),
    onAccess(result) {
      accessResults.push(result);
    },
    start: fixture.controllerFixture.controller.enterTable,
  });
  const gatedController = {
    ...fixture.controllerFixture.controller,
    enterTable: gate.run,
  };
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: gatedController,
    session: fixture.session,
  });

  fixture.click(fixture.elements.startButton);
  fixture.click(fixture.elements.startButton);
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(accessResults, [
    {
      status: "denied",
      sensorAllowed: false,
    },
  ]);
  assert.equal(fixture.controllerFixture.count("enterTable"), 1);

  cleanup();
});

test("fails fast when a required binding dependency is missing", () => {
  const fixture = createFixture();

  assert.throws(
    () => bindEntryAndDeckControls({
      elements: { startButton: fixture.elements.startButton },
      controller: fixture.controllerFixture.controller,
      session: fixture.session,
    }),
    new TypeError("Entry and deck controls require both buttons."),
  );
  assert.throws(
    () => bindEntryAndDeckControls({
      elements: fixture.elements,
      controller: {},
      session: fixture.session,
    }),
    new TypeError("Entry and deck controls require a Controller."),
  );
  assert.throws(
    () => bindEntryAndDeckControls({
      elements: fixture.elements,
      controller: fixture.controllerFixture.controller,
      session: {},
    }),
    new TypeError("Entry and deck controls require a Session."),
  );
});

test("a deck click during the shuffle skips it, but a double click does not", () => {
  const fixture = createFixture("shuffling");
  const cleanup = bindEntryAndDeckControls({
    elements: fixture.elements,
    controller: fixture.controllerFixture.controller,
    session: fixture.session,
  });
  const click = (detail) => fixture.elements.deckButton.dispatchEvent(
    Object.assign(new Event("click"), { detail }),
  );

  // Event has no detail of its own, so the assigned value is what a real
  // MouseEvent would report as its click count.
  click(2);
  assert.equal(fixture.controllerFixture.count("skipShuffle"), 0);
  click(1);
  assert.equal(fixture.controllerFixture.count("skipShuffle"), 1);
  cleanup();
});

test("round controls route their two intents and clean up", () => {
  const { controller, calls } = createController();
  const elements = {
    startNewButton: new EventTarget(),
    skipButton: new EventTarget(),
  };
  const cleanup = bindRoundControls({ elements, controller });

  elements.startNewButton.dispatchEvent(new Event("click"));
  elements.skipButton.dispatchEvent(new Event("click"));
  assert.deepEqual(calls.map(({ method }) => method), ["startNew", "skip"]);

  cleanup();
  elements.skipButton.dispatchEvent(new Event("click"));
  assert.equal(calls.length, 2);
  assert.throws(() => bindRoundControls({ elements, controller: {} }), TypeError);
  assert.throws(() => bindRoundControls({ controller }), TypeError);
});

test("the deck picker reports the chosen option until it is cleaned up", () => {
  const deckPicker = new EventTarget();
  const chosen = [];
  const cleanup = bindDeckPicker({
    elements: { deckPicker },
    onSelect: (deckId) => chosen.push(deckId),
  });
  const choose = (value) => {
    const event = new Event("change");

    Object.defineProperty(event, "target", { value: { value } });
    deckPicker.dispatchEvent(event);
  };

  choose("partner");
  assert.deepEqual(chosen, ["partner"]);

  cleanup();
  choose("friends");
  assert.deepEqual(chosen, ["partner"]);
  assert.throws(() => bindDeckPicker({ elements: { deckPicker } }), TypeError);
  assert.throws(() => bindDeckPicker({ onSelect() {} }), TypeError);
});
