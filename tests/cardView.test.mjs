import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { CATEGORY_LABELS } from "../src/data/questionSchema.js";
import * as cardView from "../src/ui/cardView.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";

const { createCardPresentation } = cardView;

// Rendered questions carry invisible word joiners; readers see the plain text.
const visibleText = (element) => element.textContent.replaceAll("\u2060", "");
const REQUIRED_REFS = Object.freeze([
  "root",
  "contactShadow",
  "liftLayer",
  "floatLayer",
  "tiltLayer",
  "inner",
  "back",
  "questionFace",
  "edges",
  "categoryText",
  "questionText",
  "divider",
  "levelText",
  "starsRoot",
  "levelLabel",
  "guideText",
  "brandMark",
]);
const GUIDE_TEXT = "慢慢說，我們在聽。";
const STAR_ACTIVE_CLASS = "card-question-face__star--active";
const STAR_INACTIVE_CLASS = "card-question-face__star--inactive";
const VALID_QUESTION = Object.freeze({
  id: 7,
  category: "identity",
  level: 2,
  question: "別人通常最先看見你的哪一面？那是真正的你嗎？",
});

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function hasClass(element, className) {
  return element.classList.contains(className);
}

function collectElements(root) {
  const elements = [];

  function visit(element) {
    elements.push(element);

    for (const child of element.children) {
      visit(child);
    }
  }

  visit(root);
  return elements;
}

test("creates the locked Card Object hierarchy and every public ref", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  assert.deepEqual(Object.keys(elements), REQUIRED_REFS);
  assert.ok(hasClass(elements.root, "card-root"));
  assert.equal(elements.root.children[0], elements.contactShadow);
  assert.equal(elements.root.children[1], elements.liftLayer);
  assert.equal(elements.liftLayer.firstElementChild, elements.floatLayer);
  assert.equal(elements.floatLayer.firstElementChild, elements.tiltLayer);
  assert.equal(elements.tiltLayer.firstElementChild, elements.inner);
  assert.ok(hasClass(elements.floatLayer, "card-float"));

  assert.equal(elements.back.parentElement, elements.inner);
  assert.equal(elements.questionFace.parentElement, elements.inner);
  assert.ok(hasClass(elements.back, "card-surface"));
  assert.ok(hasClass(elements.back, "card-back"));
  assert.ok(hasClass(elements.questionFace, "card-surface"));
  assert.ok(hasClass(elements.questionFace, "card-front"));
  assert.ok(hasClass(elements.questionFace, "card-question-face"));
});

test("creates one neutral non-interactive Float layer per shared Card", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });
  const floatLayers = collectElements(elements.root).filter((element) =>
    hasClass(element, "card-float"));

  assert.equal(floatLayers.length, 1);
  assert.equal(elements.floatLayer.tagName, "DIV");
  assert.equal(elements.floatLayer.children.length, 1);
  assert.equal(elements.floatLayer.firstElementChild, elements.tiltLayer);
  assert.equal(elements.floatLayer.hasAttribute("role"), false);
  assert.equal(elements.floatLayer.hasAttribute("tabindex"), false);
  assert.equal(elements.floatLayer.hasAttribute("aria-hidden"), false);
  assert.ok(Object.isFrozen(elements));
});

test("creates four named edges beside both pre-mounted surfaces", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });
  const expectedClasses = ["top", "right", "bottom", "left"];

  assert.equal(elements.edges.length, 4);
  assert.ok(Object.isFrozen(elements.edges));

  for (const [index, edgeName] of expectedClasses.entries()) {
    const edge = elements.edges[index];

    assert.equal(edge.parentElement, elements.inner);
    assert.ok(hasClass(edge, "card-edge"));
    assert.ok(hasClass(edge, `card-edge--${edgeName}`));
  }

  assert.equal(elements.inner.children.length, 6);
});

test("builds a complete Card Back brand without interactive behavior", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
    ariaHidden: true,
  });
  const descendants = collectElements(elements.root);

  assert.equal(elements.root.getAttribute("aria-hidden"), "true");
  assert.match(elements.back.textContent, /我們還沒聊過/);
  // Superseded by the Final Visual Reference: the product's card back
  // carries a Chinese category line, not an English subbrand.
  assert.match(elements.back.textContent, /家庭互動對話卡牌/);
  assert.doesNotMatch(elements.back.textContent, /STORIES WE NEVER ASKED/);
  assert.equal(
    descendants.some((element) => element.tagName === "BUTTON"),
    false,
  );
});

test("keeps non-decorative roots neutral and returns fresh DOM each time", () => {
  const documentRef = createFakeDocument();
  const first = createCardPresentation({ documentRef });
  const second = createCardPresentation({ documentRef });

  assert.equal(first.root.hasAttribute("aria-hidden"), false);
  assert.notEqual(first, second);

  for (const refName of REQUIRED_REFS) {
    if (refName === "edges") {
      assert.notEqual(first.edges, second.edges);
      continue;
    }

    assert.notEqual(first[refName], second[refName]);
  }
});

test("creates deterministic difficulty models for every supported level", () => {
  for (let level = 1; level <= 5; level += 1) {
    const model = cardView.createDifficultyModel(level);

    assert.deepEqual(
      model.active,
      Array.from({ length: 5 }, (_, index) => index < level),
    );
    assert.equal(model.levelText, `Level ${level}`);
    assert.equal(model.label, `難度 ${level}，共 5 級`);
    assert.ok(Object.isFrozen(model));
    assert.ok(Object.isFrozen(model.active));
  }
});

test("rejects every invalid difficulty level with the locked error", () => {
  for (const level of [0, 6, 1.5, "3", Number.NaN, null]) {
    assert.throws(
      () => cardView.createDifficultyModel(level),
      {
        name: "RangeError",
        message: "Level must be an integer from 1 to 5.",
      },
    );
  }
});

test("pre-mounts exactly five decorative inline SVG stars", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  assert.equal(elements.starsRoot.children.length, 5);
  assert.equal(elements.starsRoot.getAttribute("aria-hidden"), "true");

  for (const star of elements.starsRoot.children) {
    assert.equal(star.localName, "svg");
    assert.equal(star.namespaceURI, "http://www.w3.org/2000/svg");
    assert.equal(star.getAttribute("viewBox"), "0 0 24 24");
    assert.equal(star.getAttribute("aria-hidden"), "true");
    assert.equal(star.getAttribute("focusable"), "false");
    assert.equal(star.children.length, 1);
    assert.equal(star.firstElementChild.localName, "path");
    assert.ok(star.firstElementChild.getAttribute("d"));
  }
});

test("maps a Question into the shared Question Face in the fixed order", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  const result = cardView.renderCard(elements, VALID_QUESTION);

  assert.equal(result, undefined);
  assert.equal(
    elements.categoryText.textContent,
    CATEGORY_LABELS[VALID_QUESTION.category],
  );
  assert.equal(visibleText(elements.questionText), VALID_QUESTION.question);
  assert.equal(elements.levelText.textContent, "Level 2");
  assert.equal(elements.levelLabel.textContent, "難度 2，共 5 級");
  assert.equal(elements.guideText.textContent, GUIDE_TEXT);
  assert.deepEqual(
    elements.starsRoot.children.map((star) =>
      hasClass(star, STAR_ACTIVE_CLASS)),
    [true, true, false, false, false],
  );
  assert.deepEqual(
    elements.questionFace.children,
    [
      elements.categoryText.parentElement,
      elements.questionText,
      elements.divider,
      elements.levelText.parentElement,
      elements.guideText,
      elements.brandMark,
    ],
  );
});

test("updates existing Question Face nodes without duplication or mutation", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });
  const initialStars = [...elements.starsRoot.children];
  const question = Object.freeze({
    id: 20,
    category: "future",
    level: 5,
    question: "如果未來的生活只能保留一種現在的感受，你最希望留下什麼？",
  });
  const before = JSON.stringify(question);

  cardView.renderCard(elements, {
    ...VALID_QUESTION,
    id: 1,
    category: "memory",
    level: 1,
  });
  cardView.renderCard(elements, question);

  assert.equal(elements.starsRoot.children.length, 5);
  assert.deepEqual(elements.starsRoot.children, initialStars);
  assert.equal(
    elements.starsRoot.children.every((star) =>
      hasClass(star, STAR_ACTIVE_CLASS)),
    true,
  );
  assert.equal(
    elements.starsRoot.children.some((star) =>
      hasClass(star, STAR_INACTIVE_CLASS)),
    false,
  );
  assert.equal(JSON.stringify(question), before);
});

test("fails fast for missing presentation refs and invalid Question inputs", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });

  for (const question of [null, undefined, "question", []]) {
    assert.throws(
      () => cardView.renderCard(elements, question),
      {
        name: "TypeError",
        message: "Question is required for card rendering.",
      },
    );
  }

  for (const field of [
    "categoryText",
    "questionText",
    "levelText",
    "starsRoot",
    "levelLabel",
    "guideText",
  ]) {
    assert.throws(
      () => cardView.renderCard({ ...elements, [field]: null }, VALID_QUESTION),
      {
        name: "TypeError",
        message: `Card presentation is missing: ${field}`,
      },
    );
  }

  assert.throws(
    () => cardView.renderCard(elements, {
      ...VALID_QUESTION,
      category: "unknown",
    }),
    {
      name: "RangeError",
      message: "Unknown question category: unknown",
    },
  );
});

test("uses textContent for a near-limit Question without duplicating schema rules", () => {
  const elements = createCardPresentation({
    documentRef: createFakeDocument(),
  });
  const nearLimitText =
    "如果多年後回頭看現在這段日子，你希望自己記得哪些選擇、哪些陪伴，以及哪一種沒有被忙碌帶走的真實感受？";
  const displayQuestion = Object.freeze({
    id: 9,
    category: "values",
    level: 3,
    question: nearLimitText,
  });
  const literalTextQuestion = {
    ...displayQuestion,
    question: "<strong>這段文字只應被當成內容，不是 HTML。</strong>",
  };

  cardView.renderCard(elements, displayQuestion);
  assert.equal(visibleText(elements.questionText), nearLimitText);
  assert.equal(elements.questionText.children.length, 0);

  cardView.renderCard(elements, literalTextQuestion);
  assert.equal(
    visibleText(elements.questionText),
    literalTextQuestion.question,
  );
  assert.equal(elements.questionText.children.length, 0);
});

test("ships the 3D, thickness, surface, shadow, and brand CSS contracts", async () => {
  const css = await readProjectFile("styles/card.css");

  // The ratio is now a single documented knob whose default keeps the
  // approved gameplay 3:4 geometry.
  assert.match(css, /aspect-ratio:\s*var\(--card-ratio,\s*3\s*\/\s*4\)\s*;/);
  assert.match(css, /perspective:\s*1100px\s*;/);
  assert.match(css, /transform-style:\s*preserve-3d\s*;/);
  assert.match(
    css,
    /\.card-float\s*\{[^}]*width:\s*100%\s*;[^}]*height:\s*100%\s*;[^}]*transform-style:\s*preserve-3d\s*;[^}]*transform:\s*translate3d\(0,\s*0,\s*0\)\s+rotateZ\(0deg\)\s*;/s,
  );
  assert.match(
    css,
    /\.card-lift,\s*\.card-float,\s*\.card-tilt,\s*\.card-inner\s*\{[^}]*-webkit-transform-style:\s*preserve-3d\s*;/s,
  );
  assert.match(css, /--card-thickness:\s*3px\s*;/);
  assert.match(
    css,
    /@media\s*\(min-width:\s*480px\)[\s\S]*?--card-thickness:\s*4px\s*;/,
  );
  assert.match(css, /backface-visibility:\s*hidden\s*;/);
  assert.match(css, /-webkit-backface-visibility:\s*hidden\s*;/);
  assert.match(
    css,
    /\.card-question-face[\s\S]*?rotateY\(180deg\)/,
  );
  assert.match(
    css,
    /url\(["']?\.\.\/assets\/icons\/conversation-mark\.svg["']?\)/,
  );
  assert.match(css, /\.card-contact-shadow\s*\{/);
  assert.match(css, /width:\s*86%\s*;/);
  assert.match(
    css,
    /\.card-question-face\s*\{[\s\S]*?padding:\s*[^;]*12%[^;]*;/,
  );
  assert.match(
    css,
    /\.card-question-face__question\s*\{[\s\S]*?font-family:\s*var\(--font-serif\)[\s\S]*?font-size:\s*clamp\(1\.125rem,[\s\S]*?line-height:\s*1\.(?:5[5-9]|6(?:[0-5])?)/,
  );
  assert.match(css, /\.card-question-face__star--active\s*\{/);
  assert.match(css, /\.card-question-face__star--inactive\s*\{/);
});

test("keeps Card presentation independent from Domain and animation code", async () => {
  const source = await readProjectFile("src/ui/cardView.js");

  assert.match(
    source,
    /import\s*\{\s*CATEGORY_LABELS\s*\}\s*from\s*["']\.\.\/data\/questionSchema\.js["']/,
  );
  assert.doesNotMatch(
    source,
    /src\/state|src\/controllers|questionRepository|localGameSession|gameController|gsap/i,
  );
  assert.doesNotMatch(
    source,
    /addEventListener|onclick|onpointer|DeviceOrientation|deviceorientation/i,
  );
});

test("loads shared Card CSS after the Table and before page-specific Home CSS", async () => {
  const html = await readProjectFile("index.html");
  const stylesheets = [
    "./styles/tabletop.css",
    "./styles/card.css",
    "./styles/home.css",
  ];
  const positions = stylesheets.map((href) => html.indexOf(href));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});
