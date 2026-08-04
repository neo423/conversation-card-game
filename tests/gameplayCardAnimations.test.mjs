import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { bindGameplayCardFlip } from "../src/animations/gameplayCardAnimations.js";
import {
  createCardPresentation,
  renderCard,
} from "../src/ui/cardView.js";
import { createDeferred } from "./helpers/deferred.mjs";
import { createFakeDocument } from "./helpers/fakeDom.mjs";
import { createFakeGsap } from "./helpers/fakeGsap.mjs";

const QUESTION = Object.freeze({
  id: 11,
  category: "values",
  level: 3,
  question: "當安心和冒險只能選一個時，你通常會怎麼選？",
});

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

function createElements() {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  renderCard(elements, QUESTION);
  return elements;
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

test("exposes only the frozen gameplay flip port", () => {
  const binding = bindGameplayCardFlip({
    gsap: createFakeGsap().gsap,
    elements: createElements(),
    flip: () => Promise.resolve(),
  });

  assert.deepEqual(Object.keys(binding), ["flipCard", "finishImmediately"]);
  assert.equal(binding.flipCard.length, 0);
  assert.equal(binding.finishImmediately.length, 0);
  assert.ok(Object.isFrozen(binding));
});

test("delegates the same GSAP and shared Card refs to the Premium flip", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const calls = [];
  const binding = bindGameplayCardFlip({
    gsap: fake.gsap,
    elements,
    flip(options) {
      calls.push(options);
      return Promise.resolve();
    },
  });

  assert.equal(await binding.flipCard(), undefined);
  assert.deepEqual(calls, [{ gsap: fake.gsap, elements }]);
});

test("coalesces ten in-flight calls and permits a new run after completion", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const runs = [];
  const binding = bindGameplayCardFlip({
    gsap: fake.gsap,
    elements,
    flip() {
      const run = createDeferred();
      runs.push(run);
      return run.promise;
    },
  });

  const first = binding.flipCard();
  const repeated = Array.from({ length: 9 }, () => binding.flipCard());

  assert.equal(runs.length, 1);
  for (const operation of repeated) {
    assert.equal(operation, first);
  }

  runs[0].resolve();
  assert.equal(await first, undefined);

  const second = binding.flipCard();
  assert.notEqual(second, first);
  assert.equal(runs.length, 2);
  runs[1].resolve();
  assert.equal(await second, undefined);
});

test("finishImmediately applies the injected Premium end state and settles", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const source = createDeferred();
  const endCalls = [];
  const binding = bindGameplayCardFlip({
    gsap: fake.gsap,
    elements,
    flip: () => source.promise,
    applyEndState(options) {
      endCalls.push(options);
      fake.gsap.set(options.elements.inner, {
        rotationY: 180,
        willChange: "auto",
      });
    },
  });
  const pending = binding.flipCard();

  assert.equal(binding.finishImmediately(), undefined);
  await pending;

  assert.deepEqual(endCalls, [{ gsap: fake.gsap, elements }]);
  assert.deepEqual(
    fake.killTweensOfCalls,
    [
      elements.inner,
      elements.liftLayer,
      elements.contactShadow,
      elements.back,
      elements.questionFace,
    ],
  );
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(fake.read(elements.inner).willChange, "auto");
});

test("a failed Premium flip restores the end state, preserves the error, and unlocks", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const expectedError = new Error("flip failed");
  let attempt = 0;
  const binding = bindGameplayCardFlip({
    gsap: fake.gsap,
    elements,
    flip() {
      attempt += 1;
      return attempt === 1
        ? Promise.reject(expectedError)
        : Promise.resolve();
    },
  });

  await assert.rejects(binding.flipCard(), (error) => error === expectedError);
  assert.deepEqual(
    fake.killTweensOfCalls,
    [
      elements.inner,
      elements.liftLayer,
      elements.contactShadow,
      elements.back,
      elements.questionFace,
    ],
  );
  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(await binding.flipCard(), undefined);
  assert.equal(attempt, 2);
});

test("default adapter reuses the exact 700ms Premium timeline and final state", async () => {
  const fake = createFakeGsap();
  const elements = createElements();
  const questionNode = elements.questionText;
  const questionText = elements.questionText.textContent;
  const binding = bindGameplayCardFlip({
    gsap: fake.gsap,
    elements,
  });
  const pending = binding.flipCard();

  assert.equal(fake.timelines.length, 1);
  assert.equal(fake.timelines[0].duration(), 0.7);
  fake.timelines[0].complete();
  await pending;

  assert.equal(fake.read(elements.inner).rotationY, 180);
  assert.equal(elements.questionText, questionNode);
  assert.equal(elements.questionText.textContent, questionText);
});

test("adapter stays presentation-only and installs no interaction", async () => {
  const source = await readFile(
    projectUrl("src/animations/gameplayCardAnimations.js"),
    "utf8",
  );

  assert.match(source, /from "\.\/cardAnimations\.js"/);
  assert.doesNotMatch(
    source,
    /questionRepository|gameReducer|localGameSession|gameController|renderCard|currentCardId|remainingIds|drawnIds/i,
  );
  assert.doesNotMatch(
    source,
    /addEventListener|querySelector|textContent|replaceChildren|innerHTML|\b(?:document|window)\b/,
  );
});

test("production markup has no Flip or Reveal control", async () => {
  const html = await readFile(projectUrl("index.html"), "utf8");

  assert.doesNotMatch(html, /data-action=["'](?:flip|reveal)["']/i);
  assert.doesNotMatch(html, /<button[^>]*>\s*(?:Flip|Reveal|翻牌)\s*<\/button>/i);
});
