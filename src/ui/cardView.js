import { CATEGORY_LABELS } from "../data/questionSchema.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const EDGE_NAMES = Object.freeze(["top", "right", "bottom", "left"]);
const GUIDE_TEXT = "慢慢說，我們在聽。";
const STAR_COUNT = 5;
const STAR_PATH =
  "M12 2.75l2.71 5.5 6.07.88-4.39 4.28 1.04 6.04L12 17.59l-5.43 2.86 1.04-6.04-4.39-4.28 6.07-.88L12 2.75Z";
const REQUIRED_RENDER_REFS = Object.freeze([
  "numberText",
  "categoryText",
  "questionText",
  "levelText",
  "starsRoot",
  "levelLabel",
  "guideText",
]);

function createElement(documentRef, tagName, classNames, text = "") {
  const element = documentRef.createElement(tagName);

  element.classList.add(...classNames);

  if (text !== "") {
    element.textContent = text;
  }

  return element;
}

/*
 * Corner ornaments follow the Final Visual Reference: a sparkle at three
 * corners and a heart at the lower left, rather than four identical
 * brackets. Each glyph is drawn upright in its own 32x32 box so the shared
 * CSS no longer has to rotate them into place.
 */
const CORNER_GLYPHS = Object.freeze({
  "top-left": "M16 3.5 18.3 13 27.5 15.5 18.3 18 16 27.5 13.7 18 4.5 15.5 13.7 13Z",
  "top-right": "M16 3.5 18.3 13 27.5 15.5 18.3 18 16 27.5 13.7 18 4.5 15.5 13.7 13Z",
  "bottom-right": "M16 3.5 18.3 13 27.5 15.5 18.3 18 16 27.5 13.7 18 4.5 15.5 13.7 13Z",
  "bottom-left": "M16 26C8.6 20.6 4.8 17.4 4.8 13.2A5.4 5.4 0 0 1 16 10.4a5.4 5.4 0 0 1 11.2 2.8C27.2 17.4 23.4 20.6 16 26Z",
});

function createCornerDecoration(documentRef, position) {
  const corner = documentRef.createElementNS(SVG_NAMESPACE, "svg");
  const path = documentRef.createElementNS(SVG_NAMESPACE, "path");

  corner.classList.add(
    "card-back__corner",
    `card-back__corner--${position}`,
  );
  corner.setAttribute("viewBox", "0 0 32 32");
  corner.setAttribute("aria-hidden", "true");
  corner.setAttribute("focusable", "false");

  path.setAttribute("d", CORNER_GLYPHS[position]);

  corner.append(path);
  return corner;
}

function createDifficultyStar(documentRef) {
  const star = documentRef.createElementNS(SVG_NAMESPACE, "svg");
  const path = documentRef.createElementNS(SVG_NAMESPACE, "path");

  star.classList.add(
    "card-question-face__star",
    "card-question-face__star--inactive",
  );
  star.setAttribute("viewBox", "0 0 24 24");
  star.setAttribute("aria-hidden", "true");
  star.setAttribute("focusable", "false");
  path.setAttribute("d", STAR_PATH);

  star.append(path);
  return star;
}

function createCardBack(documentRef) {
  const back = createElement(documentRef, "div", [
    "card-surface",
    "card-back",
  ]);
  const ring = createElement(documentRef, "span", [
    "card-back__ring",
  ]);
  const content = createElement(documentRef, "div", [
    "card-back__content",
  ]);
  const mark = createElement(documentRef, "span", [
    "card-back__brand-mark",
  ]);
  const divider = createElement(documentRef, "span", [
    "card-back__divider",
  ]);
  const brand = createElement(
    documentRef,
    "span",
    ["card-back__brand"],
    "我們還沒聊過",
  );
  const subbrand = createElement(
    documentRef,
    "span",
    ["card-back__subbrand"],
    "家庭互動對話卡牌",
  );
  const corners = [
    createCornerDecoration(documentRef, "top-left"),
    createCornerDecoration(documentRef, "top-right"),
    createCornerDecoration(documentRef, "bottom-right"),
    createCornerDecoration(documentRef, "bottom-left"),
  ];

  ring.setAttribute("aria-hidden", "true");
  mark.setAttribute("aria-hidden", "true");
  divider.setAttribute("aria-hidden", "true");

  content.append(mark, divider, brand, subbrand);
  back.append(...corners, ring, content);

  return back;
}

function createQuestionFace(documentRef) {
  const questionFace = createElement(documentRef, "div", [
    "card-surface",
    "card-front",
    "card-question-face",
  ]);
  const metadata = createElement(documentRef, "div", [
    "card-question-face__metadata",
  ]);
  const numberText = createElement(documentRef, "span", [
    "card-question-face__number",
  ]);
  const categoryText = createElement(documentRef, "span", [
    "card-question-face__category",
  ]);
  const questionText = createElement(documentRef, "p", [
    "card-question-face__question",
  ]);
  const divider = createElement(documentRef, "span", [
    "card-question-face__divider",
  ]);
  const difficulty = createElement(documentRef, "div", [
    "card-question-face__difficulty",
  ]);
  const levelText = createElement(documentRef, "span", [
    "card-question-face__level",
  ]);
  const starsRoot = createElement(documentRef, "span", [
    "card-question-face__stars",
  ]);
  const levelLabel = createElement(documentRef, "span", [
    "visually-hidden",
    "card-question-face__level-label",
  ]);
  const guideText = createElement(documentRef, "p", [
    "card-question-face__guide",
  ]);
  const brandMark = createElement(documentRef, "span", [
    "card-question-face__brand-mark",
  ]);

  divider.setAttribute("aria-hidden", "true");
  levelText.setAttribute("aria-hidden", "true");
  starsRoot.setAttribute("aria-hidden", "true");
  brandMark.setAttribute("aria-hidden", "true");

  for (let index = 0; index < STAR_COUNT; index += 1) {
    starsRoot.append(createDifficultyStar(documentRef));
  }

  metadata.append(numberText, categoryText);
  difficulty.append(levelText, starsRoot, levelLabel);
  questionFace.append(
    metadata,
    questionText,
    divider,
    difficulty,
    guideText,
    brandMark,
  );

  return {
    questionFace,
    numberText,
    categoryText,
    questionText,
    divider,
    levelText,
    starsRoot,
    levelLabel,
    guideText,
    brandMark,
  };
}

function createEdges(documentRef) {
  return Object.freeze(
    EDGE_NAMES.map((edgeName) =>
      createElement(documentRef, "span", [
        "card-edge",
        `card-edge--${edgeName}`,
      ]),
    ),
  );
}

/**
 * Build the fixed five-position presentation model for a difficulty level.
 *
 * @param {number} level
 * @returns {Readonly<{
 *   active: readonly boolean[],
 *   levelText: string,
 *   label: string
 * }>}
 */
export function createDifficultyModel(level) {
  if (!Number.isInteger(level) || level < 1 || level > STAR_COUNT) {
    throw new RangeError("Level must be an integer from 1 to 5.");
  }

  return Object.freeze({
    active: Object.freeze(
      Array.from({ length: STAR_COUNT }, (_, index) => index < level),
    ),
    levelText: `Level ${level}`,
    label: `難度 ${level}，共 5 級`,
  });
}

/**
 * Map a validated Question to the existing shared Card presentation.
 *
 * @param {CardPresentationElements} elements
 * @param {{id: number, category: string, level: number, question: string}} question
 * @returns {void}
 */
export function renderCard(elements, question) {
  if (
    typeof question !== "object"
    || question === null
    || Array.isArray(question)
  ) {
    throw new TypeError("Question is required for card rendering.");
  }

  for (const field of REQUIRED_RENDER_REFS) {
    if (
      typeof elements !== "object"
      || elements === null
      || !elements[field]
    ) {
      throw new TypeError(`Card presentation is missing: ${field}`);
    }
  }

  if (!Object.hasOwn(CATEGORY_LABELS, question.category)) {
    throw new RangeError(
      `Unknown question category: ${question.category}`,
    );
  }

  if (elements.starsRoot.children.length !== STAR_COUNT) {
    throw new TypeError("Card presentation is missing: starsRoot");
  }

  const difficulty = createDifficultyModel(question.level);

  elements.numberText.textContent = String(question.id).padStart(2, "0");
  elements.categoryText.textContent = CATEGORY_LABELS[question.category];
  elements.questionText.textContent = question.question;
  elements.levelText.textContent = difficulty.levelText;
  elements.levelLabel.textContent = difficulty.label;
  elements.guideText.textContent = GUIDE_TEXT;

  for (
    const [index, star]
    of Array.from(elements.starsRoot.children).entries()
  ) {
    const active = difficulty.active[index];

    star.classList.remove(
      "card-question-face__star--active",
      "card-question-face__star--inactive",
    );
    star.classList.add(
      active
        ? "card-question-face__star--active"
        : "card-question-face__star--inactive",
    );
  }
}

/**
 * @typedef {Object} CardPresentationElements
 * @property {HTMLElement} root
 * @property {HTMLElement} contactShadow
 * @property {HTMLElement} liftLayer
 * @property {HTMLElement} floatLayer
 * @property {HTMLElement} tiltLayer
 * @property {HTMLElement} inner
 * @property {HTMLElement} back
 * @property {HTMLElement} questionFace
 * @property {readonly HTMLElement[]} edges
 * @property {HTMLElement} numberText
 * @property {HTMLElement} categoryText
 * @property {HTMLElement} questionText
 * @property {HTMLElement} divider
 * @property {HTMLElement} levelText
 * @property {HTMLElement} starsRoot
 * @property {HTMLElement} levelLabel
 * @property {HTMLElement} guideText
 * @property {HTMLElement} brandMark
 */

/**
 * Create the shared Card presentation DOM without gameplay or animation logic.
 *
 * @param {object} [options]
 * @param {Document} [options.documentRef]
 * @param {boolean} [options.ariaHidden]
 * @returns {Readonly<CardPresentationElements>}
 */
export function createCardPresentation({
  documentRef = document,
  ariaHidden = false,
} = {}) {
  const root = createElement(documentRef, "div", ["card-root"]);
  const contactShadow = createElement(documentRef, "span", [
    "card-contact-shadow",
  ]);
  const liftLayer = createElement(documentRef, "div", ["card-lift"]);
  const floatLayer = createElement(documentRef, "div", ["card-float"]);
  const tiltLayer = createElement(documentRef, "div", ["card-tilt"]);
  const inner = createElement(documentRef, "div", ["card-inner"]);
  const back = createCardBack(documentRef);
  const {
    questionFace,
    numberText,
    categoryText,
    questionText,
    divider,
    levelText,
    starsRoot,
    levelLabel,
    guideText,
    brandMark,
  } = createQuestionFace(documentRef);
  const edges = createEdges(documentRef);

  if (ariaHidden) {
    root.setAttribute("aria-hidden", "true");
  }

  contactShadow.setAttribute("aria-hidden", "true");
  for (const edge of edges) {
    edge.setAttribute("aria-hidden", "true");
  }

  inner.append(back, questionFace, ...edges);
  tiltLayer.append(inner);
  floatLayer.append(tiltLayer);
  liftLayer.append(floatLayer);
  root.append(contactShadow, liftLayer);

  return Object.freeze({
    root,
    contactShadow,
    liftLayer,
    floatLayer,
    tiltLayer,
    inner,
    back,
    questionFace,
    edges,
    numberText,
    categoryText,
    questionText,
    divider,
    levelText,
    starsRoot,
    levelLabel,
    guideText,
    brandMark,
  });
}
