import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  createScreenTransition,
  ScreenTransitionConfigurationError,
  ScreenTransitionDestroyedError,
} from "../src/animations/screenTransition.js";
import { createDeferred } from "./helpers/deferred.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";

const TARGET_KEYS = Object.freeze([
  "homeScreen",
  "homeBrand",
  "homeCopy",
  "homeHero",
  "startButton",
  "homeValues",
  "tableScreen",
  "tableHeader",
  "tableDeck",
  "hintRegion",
]);

function createElements() {
  return Object.fromEntries(
    TARGET_KEYS.map((key) => [key, { name: key }]),
  );
}

function createHarness() {
  const fake = createFakeGsap();
  const elements = createElements();
  const transition = createScreenTransition({
    gsap: fake.gsap,
    elements,
  });

  return { fake, elements, transition };
}

function createRawEntrance() {
  const deferred = createDeferred();
  const calls = [];
  const startDeckEntrance = () => {
    calls.push("raw");
    return deferred.promise;
  };

  return { calls, deferred, startDeckEntrance };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("creates a frozen adapter and validates GSAP plus all-or-none targets", () => {
  const { fake, transition } = createHarness();

  assert.deepEqual(
    Object.keys(transition).sort(),
    ["destroy", "finishImmediately", "play"],
  );
  assert.equal(Object.isFrozen(transition), true);
  assert.equal(fake.setCalls.length, 0);
  assert.equal(fake.timelines.length, 0);

  assert.throws(
    () => createScreenTransition({
      gsap: { set() {} },
      elements: createElements(),
    }),
    TypeError,
  );

  for (const missingKey of TARGET_KEYS) {
    const partial = createElements();
    delete partial[missingKey];

    assert.throws(
      () => createScreenTransition({
        gsap: fake.gsap,
        elements: partial,
      }),
      (error) => {
        assert.equal(error instanceof ScreenTransitionConfigurationError, true);
        assert.equal(error.name, "ScreenTransitionConfigurationError");
        assert.match(error.message, new RegExp(missingKey));
        return true;
      },
    );
  }

  const rawOnly = createScreenTransition({
    gsap: fake.gsap,
    elements: {},
  });
  assert.equal(typeof rawOnly.play, "function");
});

test("play validates the raw entrance callback", () => {
  const { transition } = createHarness();

  assert.throws(
    () => transition.play({ reduced: false }),
    TypeError,
  );
  assert.throws(
    () => transition.play({
      reduced: false,
      startDeckEntrance: "not-a-function",
    }),
    TypeError,
  );
});

test("standard sequence hits every fixed boundary and defers to the raw promise", async () => {
  const { fake, elements, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  assert.equal(fake.timelines.length, 1);
  const timeline = fake.timelines.at(-1);
  assert.equal(timeline.duration(), 0.52);
  assert.deepEqual(
    [...timeline.labels.keys()].sort(),
    ["home-exit", "table-chrome", "table-reveal"],
  );

  assert.equal(fake.read(elements.tableDeck).opacity, 0);
  assert.equal(fake.read(elements.tableHeader).opacity, 0);
  assert.equal(fake.read(elements.hintRegion).opacity, 0);
  assert.equal(fake.read(elements.homeHero).willChange, "transform,opacity");
  assert.equal(fake.read(elements.homeBrand).willChange, "opacity");
  assert.equal(fake.read(elements.tableDeck).willChange, "opacity");

  timeline.advanceTo(0.18);
  assert.equal(fake.read(elements.startButton).opacity, 0);
  assert.equal(fake.read(elements.homeValues).opacity, 0);
  assert.equal(raw.calls.length, 0);

  timeline.advanceTo(0.22);
  assert.equal(fake.read(elements.homeBrand).opacity, 0);
  assert.equal(fake.read(elements.homeCopy).opacity, 0);
  assert.equal(raw.calls.length, 0);

  timeline.advanceTo(0.24);
  assert.equal(raw.calls.length, 1);

  timeline.advanceTo(0.28);
  assert.equal(fake.read(elements.homeHero).opacity, 0);
  assert.equal(fake.read(elements.homeHero).scale, 0.97);
  assert.equal(fake.read(elements.homeHero).y, -14);

  timeline.advanceTo(0.36);
  assert.equal(fake.read(elements.tableDeck).opacity, 1);

  timeline.complete();
  assert.equal(fake.read(elements.tableHeader).opacity, 1);
  assert.equal(fake.read(elements.hintRegion).opacity, 1);
  assert.equal(raw.calls.length, 1);

  let settled = false;
  playPromise.then(() => {
    settled = true;
  });
  await flushMicrotasks();
  assert.equal(settled, false, "play must wait for the raw promise");

  raw.deferred.resolve();
  await playPromise;

  for (const key of TARGET_KEYS) {
    assert.equal(
      fake.read(elements[key]).clearProps,
      "opacity,transform,willChange",
      `expected cleanup on ${key}`,
    );
  }
});

test("reduced sequence is opacity-only and completes at the fixed boundaries", async () => {
  const { fake, elements, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: true,
    startDeckEntrance: raw.startDeckEntrance,
  });
  const timeline = fake.timelines.at(-1);

  assert.equal(timeline.duration(), 0.14);
  assert.equal(fake.read(elements.tableScreen).opacity, 0);

  for (const entry of timeline.entries) {
    if (entry.type === "to" || entry.type === "set") {
      assert.equal("scale" in entry.vars, false);
      assert.equal("x" in entry.vars, false);
      assert.equal("y" in entry.vars, false);
      for (const target of entry.targets) {
        assert.equal(
          target === elements.homeScreen || target === elements.tableScreen,
          true,
          "reduced mode may only fade the two screens",
        );
      }
    }
  }

  timeline.advanceTo(0.05);
  assert.equal(raw.calls.length, 0);
  timeline.advanceTo(0.06);
  assert.equal(raw.calls.length, 1);
  timeline.advanceTo(0.07);
  assert.equal(fake.read(elements.homeScreen).opacity, 0);
  timeline.advanceTo(0.14);
  assert.equal(fake.read(elements.tableScreen).opacity, 1);

  timeline.complete();
  raw.deferred.resolve();
  await playPromise;

  assert.equal(
    fake.read(elements.homeScreen).clearProps,
    "opacity,transform,willChange",
  );
  assert.equal(
    fake.read(elements.tableScreen).clearProps,
    "opacity,transform,willChange",
  );
});

test("repeated play shares one operation and a later retry creates a clean one", async () => {
  const { fake, transition } = createHarness();
  const raw = createRawEntrance();
  const first = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });
  const second = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  assert.equal(first, second);
  assert.equal(fake.timelines.length, 1);

  fake.timelines.at(-1).complete();
  raw.deferred.resolve();
  await first;
  assert.equal(raw.calls.length, 1);

  const secondRaw = createRawEntrance();
  const retry = transition.play({
    reduced: false,
    startDeckEntrance: secondRaw.startDeckEntrance,
  });
  assert.notEqual(retry, first);
  assert.equal(fake.timelines.length, 2);

  fake.timelines.at(-1).complete();
  secondRaw.deferred.resolve();
  await retry;
  assert.equal(secondRaw.calls.length, 1);
});

test("finishImmediately before the raw start invokes the callback exactly once", async () => {
  const { fake, elements, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  assert.equal(raw.calls.length, 0);
  transition.finishImmediately();
  assert.equal(raw.calls.length, 1);
  await playPromise;

  fake.timelines.at(-1).complete();
  assert.equal(raw.calls.length, 1, "late timeline entries must not restart raw");

  for (const key of TARGET_KEYS) {
    assert.equal(
      fake.read(elements[key]).clearProps,
      "opacity,transform,willChange",
    );
  }
});

test("finishImmediately after the raw start never double-invokes", async () => {
  const { fake, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  fake.timelines.at(-1).advanceTo(0.24);
  assert.equal(raw.calls.length, 1);

  transition.finishImmediately();
  assert.equal(raw.calls.length, 1);
  await playPromise;
});

test("timeline interruption resolves through the finish path", async () => {
  const { fake, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  fake.timelines.at(-1).interrupt();
  assert.equal(raw.calls.length, 1);
  await playPromise;
});

test("raw rejection restores stable values and rejects with the original cause", async () => {
  const { fake, elements, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });
  const timeline = fake.timelines.at(-1);
  const failure = new Error("raw entrance failed");

  timeline.advanceTo(0.24);
  raw.deferred.reject(failure);

  await assert.rejects(playPromise, (error) => {
    assert.equal(error.cause, failure);
    return true;
  });

  for (const key of TARGET_KEYS) {
    assert.equal(
      fake.read(elements[key]).clearProps,
      "opacity,transform,willChange",
    );
  }
  assert.equal(fake.killTweensOfCalls.length > 0, true);

  const retryRaw = createRawEntrance();
  const retry = transition.play({
    reduced: false,
    startDeckEntrance: retryRaw.startDeckEntrance,
  });
  fake.timelines.at(-1).complete();
  retryRaw.deferred.resolve();
  await retry;
});

test("synchronous raw failure is contained and rejected with its cause", async () => {
  const { fake, transition } = createHarness();
  const failure = new Error("sync raw failure");
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: () => {
      throw failure;
    },
  });

  fake.timelines.at(-1).advanceTo(0.24);

  await assert.rejects(playPromise, (error) => {
    assert.equal(error.cause, failure);
    return true;
  });
});

test("destroy cleans an active operation without starting raw work and poisons later play", async () => {
  const { fake, elements, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  transition.destroy();
  await playPromise;
  assert.equal(raw.calls.length, 0, "destroy must not start new raw work");

  fake.timelines.at(-1).complete();
  assert.equal(raw.calls.length, 0, "late timeline entries are suppressed");

  for (const key of TARGET_KEYS) {
    assert.equal(
      fake.read(elements[key]).clearProps,
      "opacity,transform,willChange",
    );
  }

  await assert.rejects(
    transition.play({
      reduced: false,
      startDeckEntrance: raw.startDeckEntrance,
    }),
    (error) => {
      assert.equal(error instanceof ScreenTransitionDestroyedError, true);
      assert.equal(error.name, "ScreenTransitionDestroyedError");
      return true;
    },
  );

  const fresh = createScreenTransition({
    gsap: fake.gsap,
    elements,
  });
  const freshRaw = createRawEntrance();
  const freshPlay = fresh.play({
    reduced: false,
    startDeckEntrance: freshRaw.startDeckEntrance,
  });
  fake.timelines.at(-1).complete();
  freshRaw.deferred.resolve();
  await freshPlay;
});

test("destroy after completion rejects nothing and stays idempotent", async () => {
  const { fake, transition } = createHarness();
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  fake.timelines.at(-1).complete();
  raw.deferred.resolve();
  await playPromise;

  transition.destroy();
  transition.destroy();
  await playPromise;
});

test("raw-only development path runs without screen refs or timelines", async () => {
  const fake = createFakeGsap();
  const transition = createScreenTransition({
    gsap: fake.gsap,
    elements: {},
  });
  const raw = createRawEntrance();
  const playPromise = transition.play({
    reduced: false,
    startDeckEntrance: raw.startDeckEntrance,
  });

  assert.equal(raw.calls.length, 1);
  assert.equal(fake.timelines.length, 0);
  assert.equal(fake.setCalls.length, 0);

  raw.deferred.resolve();
  await playPromise;
});

test("module owns no state, input, query, or fixture dependency", async () => {
  const source = await readFile(
    new URL("../src/animations/screenTransition.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /querySelector|setTimeout|setInterval|requestAnimationFrame|addEventListener/,
  );
  assert.doesNotMatch(
    source,
    /from "\.\.\/(?:controllers|state|ui|data)\//,
  );
  assert.doesNotMatch(source, /tests\/manual/);
});
