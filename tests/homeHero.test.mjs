import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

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

test("Home shows one rendered, decorative picture of the cards", async () => {
  const [html, css, file] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/home.css"),
    readFile(projectUrl("assets/deck/home-cards.webp")),
  ]);
  const home = extractHomeMarkup(html);
  const pictures = home.match(/<img\b[^>]*>/g) ?? [];

  assert.equal(pictures.length, 1);
  assert.match(pictures[0], /src="\.\/assets\/deck\/home-cards\.webp"/);
  assert.match(pictures[0], /\balt=""/);
  assert.match(home, /class="home-screen__visual"\s+aria-hidden="true"/);

  // The reserved size must match the file, or the page shifts as it loads.
  assert.equal(file.toString("latin1", 8, 16), "WEBPVP8X");
  assert.equal(
    pictures[0].match(/width="(\d+)"/)[1],
    String(file.readUIntLE(24, 3) + 1),
  );
  assert.equal(
    pictures[0].match(/height="(\d+)"/)[1],
    String(file.readUIntLE(27, 3) + 1),
  );
  assert.ok(file.length <= 90_000, `Home picture weighs ${file.length} bytes`);

  assert.match(
    css,
    /\.home-card-stack__picture\s*\{[^}]*width:\s*175%[^}]*pointer-events:\s*none/s,
  );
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
    /<div\s+class="home-card-stack"\s+data-home-hero\s*>\s*<img\b/,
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

test("Home CSS establishes the content-driven layout", async () => {
  const [css, motionCss] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("styles/motion.css"),
  ]);

  // Resolved widths per viewport live in tests/responsiveContracts.test.mjs.
  assert.match(
    css,
    /width:\s*min\(62vw,\s*calc\(36dvh\s*\*\s*0\.62\),\s*168px\)/,
  );
  assert.match(
    css,
    /@media\s*\(min-width:\s*480px\)[\s\S]*?width:\s*min\(273px,\s*calc\(44dvh\s*\*\s*0\.62\)\)\s*;/,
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

  assert.ok(stackRule?.groups?.body, "Home stack rule must exist.");
  assert.match(
    stackRule.groups.body,
    /animation:\s*home-hero-idle\s+18s\b/,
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
