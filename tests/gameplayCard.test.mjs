import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { validateQuestions } from "../src/data/questionSchema.js";
import {
  createCardPresentation,
  renderCard,
} from "../src/ui/cardView.js";
import { mountGameplayCard } from "../src/ui/gameplayCard.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";

const STAR_ACTIVE_CLASS = "card-question-face__star--active";

// Rendered questions carry invisible word joiners; readers see the plain text.
const visibleText = (element) => element.textContent.replaceAll("\u2060", "");

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

function createMountFixture() {
  const documentRef = createFakeDocument();
  const container = documentRef.createElement("div");

  return { container, documentRef };
}

function countActiveStars(elements) {
  return elements.starsRoot.children.filter((star) =>
    star.classList.contains(STAR_ACTIVE_CLASS)).length;
}

test("mounts one complete shared Premium Card as the production active card", () => {
  const { container, documentRef } = createMountFixture();

  const elements = mountGameplayCard({ container, documentRef });

  assert.equal(container.children.length, 1);
  assert.equal(container.firstElementChild, elements.root);
  assert.equal(elements.root.classList.contains("card-root"), true);
  assert.equal(elements.root.hasAttribute("aria-hidden"), false);
  assert.equal(elements.root.hasAttribute("tabindex"), false);
  assert.equal(elements.root.children[0], elements.contactShadow);
  assert.equal(elements.root.children[1], elements.liftLayer);
  assert.equal(elements.liftLayer.firstElementChild, elements.floatLayer);
  assert.equal(elements.floatLayer.firstElementChild, elements.tiltLayer);
  assert.equal(elements.tiltLayer.firstElementChild, elements.inner);
  assert.equal(elements.back.parentElement, elements.inner);
  assert.equal(elements.questionFace.parentElement, elements.inner);
  assert.equal(elements.edges.length, 4);
  assert.equal(
    elements.edges.every((edge) => edge.parentElement === elements.inner),
    true,
  );
  assert.equal(Object.isFrozen(elements), true);
});

test("repeated mounting reuses the existing active Card without duplication", () => {
  const { container, documentRef } = createMountFixture();
  let createCount = 0;
  const createCard = (options) => {
    createCount += 1;
    return createCardPresentation(options);
  };

  const first = mountGameplayCard({
    container,
    documentRef,
    createCard,
  });
  const second = mountGameplayCard({
    container,
    documentRef,
    createCard,
  });

  assert.equal(second, first);
  assert.equal(createCount, 1);
  assert.equal(container.children.length, 1);
  assert.equal(container.firstElementChild, first.root);
});

test("separate active-card mounts receive fresh shared presentations", () => {
  const firstFixture = createMountFixture();
  const secondFixture = createMountFixture();

  const first = mountGameplayCard(firstFixture);
  const second = mountGameplayCard(secondFixture);

  assert.notEqual(first, second);
  assert.notEqual(first.root, second.root);
  assert.equal(firstFixture.container.children.length, 1);
  assert.equal(secondFixture.container.children.length, 1);
});

test("reuses renderCard for short questions and Level 1, 3, and 5 stars", () => {
  const { container, documentRef } = createMountFixture();
  const elements = mountGameplayCard({ container, documentRef });
  const cases = [
    {
      id: 1,
      category: "everyday",
      level: 1,
      question: "今天哪件小事讓你微笑？",
      expectedCategory: "日常",
    },
    {
      id: 7,
      category: "identity",
      level: 3,
      question: "你希望別人如何記得現在的你？",
      expectedCategory: "自我",
    },
    {
      id: 20,
      category: "future",
      level: 5,
      question: "多年後回頭看，你希望今天的選擇留下什麼？",
      expectedCategory: "未來",
    },
  ];

  for (const question of cases) {
    renderCard(elements, question);

    assert.equal(
      elements.categoryText.textContent,
      question.expectedCategory,
    );
    assert.equal(visibleText(elements.questionText), question.question);
    assert.equal(elements.questionText.children.length, 0);
    assert.equal(elements.levelText.textContent, `Level ${question.level}`);
    assert.equal(
      elements.levelLabel.textContent,
      `難度 ${question.level}，共 5 級`,
    );
    assert.equal(countActiveStars(elements), question.level);
    assert.equal(elements.starsRoot.children.length, 5);
  }
});

test("renders every validated local Question through the same mounted nodes", async () => {
  const rawQuestions = JSON.parse(
    await readFile(projectUrl("data/questions.json"), "utf8"),
  );
  const questions = validateQuestions(rawQuestions);
  const { container, documentRef } = createMountFixture();
  const elements = mountGameplayCard({ container, documentRef });
  const originalRoot = elements.root;
  const originalStars = [...elements.starsRoot.children];

  for (const question of questions) {
    renderCard(elements, question);

    assert.equal(visibleText(elements.questionText), question.question);
    assert.equal(countActiveStars(elements), question.level);
  }

  assert.equal(container.children.length, 1);
  assert.equal(elements.root, originalRoot);
  assert.deepEqual(elements.starsRoot.children, originalStars);
});

test("keeps gameplay mounting independent from interaction and animation layers", async () => {
  const source = await readFile(
    projectUrl("src/ui/gameplayCard.js"),
    "utf8",
  );

  assert.match(
    source,
    /from\s+["']\.\/cardView\.js["']/,
  );
  assert.doesNotMatch(
    source,
    /addEventListener|onclick|onpointer|gsap|DeviceOrientation|controller|session|questionRepository|renderCard/i,
  );
});

test("keeps the active shared Card on the same responsive geometry as the deck", async () => {
  const source = await readFile(projectUrl("styles/table.css"), "utf8");

  assert.match(
    source,
    /--game-card-width:\s*min\(68vw,\s*calc\(48dvh \* 0\.75\),\s*270px\)/,
  );
  assert.match(
    source,
    /\.game-table__deck-button\s*\{[^}]*width:\s*var\(--game-card-width\)/s,
  );
  assert.match(
    source,
    /\.game-table__active-card\s*>\s*\.card-root\s*\{[^}]*width:\s*var\(--game-card-width\)[^}]*transform:\s*translate3d\(0,\s*26px,\s*0\)/s,
  );
  assert.match(
    source,
    /@media\s*\(min-width:\s*768px\)[\s\S]*--game-card-width:\s*min\(42vw,\s*calc\(54dvh \* 0\.75\),\s*300px\)/,
  );
  assert.match(source, /--game-card-height:\s*calc\(var\(--game-card-width\) \* 4 \/ 3\)/);
  assert.match(source, /--deck-anchor-y:\s*45dvh/);
  assert.match(
    source,
    /\.game-table__stage\s*\{[^}]*top:\s*var\(--deck-anchor-y\)[^}]*margin-block-start:\s*calc\(var\(--game-card-height\) \/ -2\)/s,
  );
  assert.doesNotMatch(
    source,
    /\.game-table__deck\s*\{[^}]*transform\s*:/s,
  );
  assert.equal(
    (source.match(/\.game-table__active-card\s*>\s*\.card-root\s*\{/g) ?? []).length,
    1,
  );
});
