import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { mountHomeHero } from "../src/ui/homeHero.js";
import { createFakeDocument } from "./helpers/fakeDom.mjs";

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function extractHomeMarkup(html) {
  const homeMarker = html.indexOf('data-screen="home"');
  const homeStart = html.lastIndexOf("<section", homeMarker);
  const tableMarker = html.indexOf('data-screen="table"');
  const tableStart = html.lastIndexOf("<section", tableMarker);

  assert.ok(homeStart >= 0, "Expected the production Home screen.");
  assert.ok(tableStart > homeStart, "Expected Table after Home.");
  return html.slice(homeStart, tableStart);
}

function createCardFactory(calls) {
  return (options) => {
    calls.push(options);

    return Object.freeze({
      root: options.documentRef.createElement("div"),
    });
  };
}

test("mounts three decorative shared cards in left, right, front order", () => {
  const documentRef = createFakeDocument();
  const container = documentRef.createElement("div");
  const calls = [];

  const hero = mountHomeHero({
    container,
    documentRef,
    createCard: createCardFactory(calls),
  });

  assert.equal(calls.length, 3);
  assert.ok(
    calls.every(
      (options) =>
        options.documentRef === documentRef &&
        options.ariaHidden === true,
    ),
  );
  assert.equal(hero.cards.length, 3);
  assert.ok(Object.isFrozen(hero.cards));
  assert.deepEqual(
    hero.cards.map((card) => card.root.dataset.stackPosition),
    ["left", "right", "front"],
  );
  assert.deepEqual(container.children, hero.cards.map((card) => card.root));
  assert.equal(hero.primaryCard, hero.cards[2]);
  assert.equal(
    hero.primaryCard.root.dataset.cardHandoff,
    "primary",
  );
});

test("homepage shared cards expose one neutral Float layer without interaction semantics", () => {
  const documentRef = createFakeDocument();
  const container = documentRef.createElement("div");

  const hero = mountHomeHero({
    container,
    documentRef,
  });

  assert.equal(hero.cards.length, 3);

  for (const card of hero.cards) {
    assert.ok(card.floatLayer.classList.contains("card-float"));
    assert.equal(card.floatLayer.parentElement, card.liftLayer);
    assert.equal(card.floatLayer.firstElementChild, card.tiltLayer);
    assert.equal(card.floatLayer.hasAttribute("role"), false);
    assert.equal(card.floatLayer.hasAttribute("tabindex"), false);
    assert.equal(card.root.getAttribute("aria-hidden"), "true");
  }
});

test("rejects a missing Home hero container with the fixed contract", () => {
  assert.throws(
    () => mountHomeHero({ container: null }),
    new TypeError("Home hero container is required."),
  );
});

test("replacing a mount leaves exactly three current shared cards", () => {
  const documentRef = createFakeDocument();
  const container = documentRef.createElement("div");
  const first = mountHomeHero({
    container,
    documentRef,
    createCard: createCardFactory([]),
  });
  const firstRoots = first.cards.map((card) => card.root);
  const second = mountHomeHero({
    container,
    documentRef,
    createCard: createCardFactory([]),
  });

  assert.equal(container.children.length, 3);
  assert.deepEqual(
    container.children,
    second.cards.map((card) => card.root),
  );
  assert.ok(
    firstRoots.every((root) => root.parentElement === null),
  );

  first.destroy();
  assert.equal(container.children.length, 3);
});

test("destroy removes only the three cards owned by the active mount", () => {
  const documentRef = createFakeDocument();
  const container = documentRef.createElement("div");
  const hero = mountHomeHero({
    container,
    documentRef,
    createCard: createCardFactory([]),
  });

  hero.destroy();
  assert.equal(container.children.length, 0);

  hero.destroy();
  assert.equal(container.children.length, 0);
});

test("homepage shell exposes the approved editorial content in reading order", async () => {
  const html = await readProjectFile("index.html");
  const home = extractHomeMarkup(html);
  const brandPosition = home.indexOf("data-home-brand-group");
  const heroPosition = home.indexOf("data-home-hero");
  const actionPosition = home.indexOf("data-home-action");
  const valuesPosition = home.indexOf("data-home-values");

  assert.match(
    home,
    /<div\s+class="home-card-stack"\s+data-home-hero\s*><\/div>/,
  );
  assert.doesNotMatch(home, /home-card-stack__card|home-card-back__/);
  assert.match(
    home,
    /<svg\s+class="home-brand__mark"[^>]*aria-hidden="true"[^>]*focusable="false"/,
  );
  assert.match(
    home,
    /class="home-brand__eyebrow"[^>]*>\s*我們從未聊過的故事\s*</,
  );
  assert.equal(
    (home.match(/<h1\b/g) ?? []).length,
    1,
  );
  assert.match(
    home,
    /<h1[^>]*id="home-title"[^>]*>\s*我們還沒聊過\s*<\/h1>/,
  );
  assert.match(
    home,
    /class="home-screen__statement"[^>]*>\s*<span>有些故事，<\/span>\s*<span>我們認識了一輩子，<\/span>\s*<span>卻從來沒有問過。<\/span>/,
  );
  assert.match(
    home,
    /<button\s+class="home-cta"\s+type="button"\s+data-action="start">[\s\S]*?開始對話[\s\S]*?<\/button>/,
  );
  assert.equal((home.match(/data-action="start"/g) ?? []).length, 1);
  assert.doesNotMatch(home, /Stories We Never Asked/i);
  assert.ok(brandPosition >= 0);
  assert.ok(brandPosition < heroPosition);
  assert.ok(heroPosition < actionPosition);
  assert.ok(actionPosition < valuesPosition);
});

test("homepage values use exact copy and decorative inline icons", async () => {
  const html = await readProjectFile("index.html");
  const home = extractHomeMarkup(html);
  const valueTitles = Array.from(
    home.matchAll(/class="home-value__title"[^>]*>\s*([^<]+?)\s*</g),
    (match) => match[1],
  );
  const valueDescriptions = Array.from(
    home.matchAll(/class="home-value__description"[^>]*>\s*([^<]+?)\s*</g),
    (match) => match[1],
  );
  const valueIcons = home.match(
    /<svg\s+class="home-value__icon"[^>]*aria-hidden="true"[^>]*focusable="false"/g,
  ) ?? [];

  assert.deepEqual(valueTitles, ["促進理解", "啟發對話", "珍藏回憶"]);
  // Superseded by the Final Visual Reference: the reference renders the value
  // column as single-line labels, which is what keeps the whole composition
  // inside one 390 x 844 screen. Full-sentence copy wrapped to two lines and
  // pushed the value row below the fold.
  assert.deepEqual(valueDescriptions, [
    "拉近彼此距離",
    "從卡牌開始",
    "創造更多連結",
  ]);
  assert.equal(valueIcons.length, 3);
  assert.equal((home.match(/class="home-value"/g) ?? []).length, 3);
  assert.doesNotMatch(
    home,
    /<(?:button|a)\b[^>]*class=["'][^"']*\bhome-value\b/i,
  );
  assert.doesNotMatch(home, /emoji|iconify|font-awesome/i);
});

test("approved visual reference stays outside the production dependency graph", async () => {
  const productionSources = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/home.css"),
    readProjectFile("src/main.js"),
  ]);

  assert.doesNotMatch(
    productionSources.join("\n"),
    /home-editorial-reference|92c12c2b-3aac-4a2e-bc27-103183bb12ab/i,
  );
});

test("Home CSS keeps shared Cards and establishes the content-driven layout", async () => {
  const [css, motionCss] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("styles/motion.css"),
  ]);

  assert.doesNotMatch(css, /\.home-card-stack__card|\.home-card-back__/);
  assert.doesNotMatch(
    css,
    /\.home-card-stack[\s\S]*?(conversation-mark\.svg|card-back__brand-mark)/,
  );
  assert.match(
    css,
    /\.home-card-stack\s*>\s*\.card-root\s*\{/,
  );
  assert.match(
    css,
    /\[data-stack-position="left"\][\s\S]*?rotate\(-4deg\)/,
  );
  assert.match(
    css,
    /\[data-stack-position="left"\][\s\S]*?translate\(-6%,\s*2%\)/,
  );
  assert.match(
    css,
    /\[data-stack-position="right"\][\s\S]*?rotate\(4deg\)/,
  );
  assert.match(
    css,
    /\[data-stack-position="right"\][\s\S]*?translate\(6%,\s*3%\)/,
  );
  assert.match(
    css,
    /\[data-stack-position="front"\][\s\S]*?rotate\(2deg\)/,
  );
  // Home Cards use the 0.62 ratio knob, so the width terms scale by it while
  // the Hero keeps its approved heights (300px at 390, 440px from 768).
  assert.match(
    css,
    /width:\s*min\(62vw,\s*calc\(46dvh\s*\*\s*0\.62\),\s*186px\)/,
  );
  assert.match(
    css,
    /@media\s*\(min-width:\s*480px\)[\s\S]*?width:\s*273px\s*;/,
  );
  assert.match(
    css,
    /\.home-screen\s*\{[^}]*grid-template-rows:\s*repeat\(4,\s*auto\)[^}]*overflow-x:\s*clip[^}]*overflow-y:\s*visible/s,
  );
  assert.doesNotMatch(css, /grid-template-rows:[^;]*minmax\(0,\s*1fr\)/);
  // Superseded by the Final Visual Reference: the reference CTA is a compact
  // 230 x 44 pill, not a full-width bar. Exact resolved values are asserted
  // numerically in tests/homePolish.test.mjs.
  assert.match(
    css,
    /\.home-cta\s*\{[^}]*width:\s*clamp\(10\.5rem,\s*59vw,\s*15rem\)[^}]*min-height:\s*2\.75rem/s,
  );
  assert.match(
    css,
    /\.home-values\s*\{[^}]*grid-template-columns:\s*1fr/s,
  );
  assert.match(
    css,
    /@media\s*\(min-width:\s*360px\)[\s\S]*?\.home-values\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s,
  );
  assert.match(
    css,
    /@media\s*\(min-width:\s*1024px\)[\s\S]*?\.home-screen\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(20\.625rem,\s*0\.9fr\)/s,
  );
  assert.match(
    css,
    /@media\s*\(min-width:\s*1024px\)[\s\S]*?\.home-values\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s,
  );
  assert.equal(
    (css.match(/@keyframes\s+home-hero-idle\b/g) ?? []).length,
    1,
  );
  const stackRule = css.match(
    /\.home-card-stack\s*\{(?<body>[^}]*)\}/s,
  );
  const reflectionOpacity = stackRule?.groups?.body.match(
    /--home-hero-reflection-opacity:\s*(?<value>0(?:\.\d+)?)\s*;/,
  );

  assert.ok(stackRule?.groups?.body, "Home stack rule must exist.");
  assert.ok(reflectionOpacity?.groups?.value, "Reflection budget must exist.");
  assert.ok(Number(reflectionOpacity.groups.value) > 0);
  assert.ok(Number(reflectionOpacity.groups.value) <= 0.04);
  assert.match(
    stackRule.groups.body,
    /animation:\s*home-hero-idle\s+18s\b/,
  );
  assert.match(
    css,
    /\.home-card-stack::after\s*\{[^}]*opacity:\s*var\(--home-hero-reflection-opacity\)[^}]*pointer-events:\s*none/s,
  );
  assert.match(
    css,
    /@keyframes\s+home-hero-idle\s*\{[\s\S]*?translateY\(-1\.5px\)[\s\S]*?rotateZ\(0\.18deg\)/,
  );
  assert.match(
    motionCss,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.home-card-stack\s*\{[^}]*animation-name:\s*none\s*!important/s,
  );
  assert.doesNotMatch(
    css,
    /\.home-card-stack[^,{]*\s+\.card-(?:back|lift|float|tilt|inner)\b/,
  );
  assert.doesNotMatch(css, /@font-face|https?:|url\(/i);
});

test("shell bootstrap keeps Hero presentation-only during production composition", async () => {
  const [source, heroSource] = await Promise.all([
    readProjectFile("src/main.js"),
    readProjectFile("src/ui/homeHero.js"),
  ]);

  assert.match(source, /mountHomeHero/);
  assert.match(source, /\[data-home-hero\]/);
  assert.match(source, /createLocalGameSession/);
  assert.match(source, /createGameController/);
  assert.match(source, /createCardGyroFloat/);
  assert.doesNotMatch(heroSource, /cardGyroFloat|cardTilt|gesture|scheduler/i);
  assert.doesNotMatch(
    source,
    /querySelectorAll\(["']\.home-card-stack .*card-root/,
  );
});
