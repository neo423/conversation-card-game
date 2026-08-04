import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

/*
 * Reference targets measured from docs/references/home-editorial-reference.png
 * (853 x 1844 == a 390 x 844 viewport at 2.187x). Every value below is the
 * reference converted to CSS px at 390 wide.
 */
const REFERENCE = Object.freeze({
  viewport: Object.freeze({ width: 390, height: 844 }),
  titleFontSize: 39.5,
  statementFontSize: 12.9,
  eyebrowFontSize: 13.1,
  brandMarkWidth: 33,
  ctaWidth: 230,
  ctaMinHeight: 44,
  contentBottomLimit: 820,
});

const VIEWPORTS = Object.freeze([
  Object.freeze({ label: "320 × 568", width: 320, height: 568 }),
  Object.freeze({ label: "390 × 844", width: 390, height: 844 }),
  Object.freeze({ label: "768 × 1024", width: 768, height: 1024 }),
  Object.freeze({ label: "1440 × 900", width: 1440, height: 900 }),
]);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function splitArguments(source) {
  const parts = [];
  let depth = 0;
  let current = "";

  for (const character of source) {
    if (character === "(") depth += 1;
    else if (character === ")") depth -= 1;

    if (character === "," && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }

    current += character;
  }

  parts.push(current);
  return parts;
}

/* Evaluates the CSS length subset the Home layout uses. */
function evaluateLength(expression, viewport) {
  const source = expression.trim();

  for (const [name, reduce] of [
    ["clamp", (v) => Math.min(Math.max(v[0], v[1]), v[2])],
    ["min", (v) => Math.min(...v)],
    ["max", (v) => Math.max(...v)],
  ]) {
    const match = source.match(new RegExp(`^${name}\\((.*)\\)$`, "s"));

    if (match) {
      return reduce(
        splitArguments(match[1]).map((part) => evaluateLength(part, viewport)),
      );
    }
  }

  const calc = source.match(/^calc\((.*)\)$/s);

  if (calc) {
    const [left, operator, right] = calc[1].trim().split(/\s+(\*|\/|\+|-)\s+/);
    const a = evaluateLength(left, viewport);
    const b = evaluateLength(right, viewport);

    return operator === "*" ? a * b : operator === "/" ? a / b
      : operator === "+" ? a + b : a - b;
  }

  const unit = source.match(/^(-?[\d.]+)(px|rem|vw|vh|dvh|dvw)?$/);

  assert.ok(unit, `Unsupported CSS length: ${source}`);

  const value = Number(unit[1]);

  switch (unit[2]) {
    case "rem": return value * 16;
    case "vw": case "dvw": return (value / 100) * viewport.width;
    case "vh": case "dvh": return (value / 100) * viewport.height;
    default: return value;
  }
}

/*
 * Resolves the standalone rule for a selector. A selector that also appears
 * inside a shared selector list must not resolve to that grouped rule, so
 * occurrences preceded by a comma are skipped.
 */
function readRule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`, "g");
  let match = pattern.exec(css);

  while (match !== null) {
    if (css.slice(0, match.index).trimEnd().at(-1) !== ",") {
      return match[1];
    }

    match = pattern.exec(css);
  }

  throw new Error(`Expected a standalone CSS rule for ${selector}`);
}

function readDeclaration(body, property) {
  const source = body.replace(/\/\*[\s\S]*?\*\//g, "");
  const match = source.match(
    new RegExp(`(?:^|;)\\s*${property.replace(/-/g, "\\-")}:\\s*([^;]+);`),
  );

  assert.ok(match, `Expected declaration ${property}`);
  return match[1].replace(/\s+/g, " ").trim();
}

function extractHome(html) {
  const homeMarker = html.indexOf('data-screen="home"');
  const homeStart = html.lastIndexOf("<section", homeMarker);
  const tableMarker = html.indexOf('data-screen="table"');
  const tableStart = html.lastIndexOf("<section", tableMarker);

  return html.slice(homeStart, tableStart);
}

test("A: the editorial type scale resolves to the reference at 390 x 844", async () => {
  const css = await readProjectFile("styles/home.css");
  const viewport = REFERENCE.viewport;
  const cases = [
    [".home-screen__title", "font-size", REFERENCE.titleFontSize, 1.5],
    [".home-screen__statement", "font-size", REFERENCE.statementFontSize, 1],
    [".home-brand__eyebrow", "font-size", REFERENCE.eyebrowFontSize, 1],
    [".home-brand__mark", "width", REFERENCE.brandMarkWidth, 1.5],
  ];

  for (const [selector, property, target, tolerance] of cases) {
    const resolved = evaluateLength(
      readDeclaration(readRule(css, selector), property),
      viewport,
    );

    assert.ok(
      Math.abs(resolved - target) <= tolerance,
      `${selector} ${property} resolved to ${resolved.toFixed(2)}px, expected ${target}px ±${tolerance}`,
    );
  }
});

test("A: the CTA matches the reference footprint and keeps its touch target", async () => {
  const css = await readProjectFile("styles/home.css");
  const body = readRule(css, ".home-cta");
  const width = evaluateLength(
    readDeclaration(body, "width"),
    REFERENCE.viewport,
  );
  const minHeight = evaluateLength(
    readDeclaration(body, "min-height"),
    REFERENCE.viewport,
  );

  assert.ok(
    Math.abs(width - REFERENCE.ctaWidth) <= 4,
    `CTA width resolved to ${width.toFixed(2)}px, expected ${REFERENCE.ctaWidth}px`,
  );
  assert.equal(minHeight, REFERENCE.ctaMinHeight);

  for (const viewport of VIEWPORTS) {
    const resolved = evaluateLength(
      readDeclaration(body, "min-height"),
      viewport,
    );

    assert.ok(
      resolved >= 44,
      `${viewport.label} CTA height ${resolved} drops below the 44px target`,
    );
  }

  // At 200% browser zoom a 390px phone becomes a 195px CSS viewport; the CTA
  // must still fit inside the screen clip.
  const zoomed = { width: 195, height: 422 };
  const zoomedWidth = evaluateLength(readDeclaration(body, "width"), zoomed);

  assert.ok(
    zoomedWidth <= zoomed.width - 16,
    `CTA resolves to ${zoomedWidth}px inside a ${zoomed.width}px viewport`,
  );

  // No compact-height override may reduce the CTA below the touch minimum.
  const compact = css.match(
    /@media\s*\(max-height:\s*619px\)\s*\{([\s\S]*?)\n\}/,
  );

  assert.ok(compact, "Expected the compact-height block");
  assert.doesNotMatch(compact[1], /\.home-cta\s*\{[^}]*min-height/s);
});

test("A: the vertical rhythm starts at the reference offset", async () => {
  const css = await readProjectFile("styles/home.css");
  const padding = readDeclaration(
    readRule(css, ".home-screen"),
    "padding-block-start",
  );
  const inner = padding.match(/max\(\s*(clamp\([^)]*\))/);

  assert.ok(inner, "Expected a clamped top rhythm inside the safe-area max()");

  const resolved = evaluateLength(inner[1], REFERENCE.viewport);

  assert.ok(
    Math.abs(resolved - 72) <= 3,
    `Home top rhythm resolved to ${resolved.toFixed(2)}px, expected 72px`,
  );
});

test("B: the tabletop palette is brightened and warmed toward the reference", async () => {
  const tokens = await readProjectFile("styles/tokens.css");
  const read = (name) => {
    const match = tokens.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(match, `Expected token ${name}`);
    return match[1].toUpperCase();
  };
  const luminance = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const warmth = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return ((n >> 16) & 255) - (n & 255);
  };

  const light = read("--color-table-light");
  const base = read("--color-table-base");
  const warmMid = read("--color-table-warm-mid");

  // Reference bright zone measured #FDF6E8 (L 246.5), card-area #E0D2C8 (L 213).
  assert.ok(
    luminance(light) >= 240,
    `--color-table-light L=${luminance(light).toFixed(1)} is still darker than the reference highlight`,
  );
  assert.ok(
    luminance(base) >= 212,
    `--color-table-base L=${luminance(base).toFixed(1)} is still darker than the reference card zone`,
  );
  assert.ok(warmth(light) >= 18, "the highlight must read warm, not grey");
  assert.ok(warmth(base) >= 22, "the base must read warm, not grey");
  assert.equal(warmMid, "#E0D2C8");

  // The Question Face must stay clearly lighter than the table it sits on.
  const questionFace = "#F7F2E8";

  assert.ok(
    luminance(questionFace) - luminance(base) >= 18,
    "the ivory Question Face must keep separation from the tabletop",
  );
});

test("C: the decorative ornaments exist and stay outside the accessibility tree", async () => {
  const [html, css] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/home.css"),
  ]);
  const home = extractHome(html);

  // Gold rule with a centre diamond beneath the brand mark.
  assert.match(home, /class="home-brand__rule"[^>]*aria-hidden="true"/);
  assert.match(css, /\.home-brand__rule\s*\{/);
  assert.match(css, /\.home-brand__rule::(?:before|after)\s*\{/);

  // Sparkle at the upper right of the title, drawn as a pseudo-element so the
  // heading keeps exactly one text node.
  assert.match(css, /\.home-screen__title::after\s*\{[^}]*clip-path:\s*polygon/s);
  assert.match(
    home,
    /<h1[^>]*id="home-title"[^>]*>\s*我們還沒聊過\s*<\/h1>/,
    "the heading must remain a single text node",
  );

  // CTA ornaments become sparkles rather than plain rules.
  assert.match(
    css,
    /\.home-cta__label::before,\s*\.home-cta__label::after\s*\{[^}]*clip-path:\s*polygon/s,
  );

  // Scroll hint.
  assert.match(home, /class="home-scroll-hint"[^>]*aria-hidden="true"/);
  assert.match(css, /\.home-scroll-hint\s*\{/);

  // Nothing decorative may be focusable or interactive.
  for (const marker of [
    "home-brand__rule",
    "home-scroll-hint",
  ]) {
    const tag = home.match(new RegExp(`<([a-z0-9]+)[^>]*class="${marker}"[^>]*>`));

    assert.ok(tag, `Expected a ${marker} element`);
    assert.equal(tag[1], "span", `${marker} must be a decorative span`);
  }

  assert.equal((home.match(/<button\b/g) ?? []).length, 1);
  assert.doesNotMatch(home, /tabindex=/);
});

test("D: the value column uses the reference copy and decorative icons", async () => {
  const html = await readProjectFile("index.html");
  const home = extractHome(html);
  const titles = Array.from(
    home.matchAll(/class="home-value__title"[^>]*>\s*([^<]+?)\s*</g),
    (match) => match[1],
  );
  const descriptions = Array.from(
    home.matchAll(/class="home-value__description"[^>]*>\s*([^<]+?)\s*</g),
    (match) => match[1],
  );

  assert.deepEqual(titles, ["促進理解", "啟發對話", "珍藏回憶"]);
  assert.deepEqual(descriptions, [
    "拉近彼此距離",
    "從卡牌開始",
    "創造更多連結",
  ]);

  for (const description of descriptions) {
    assert.ok(
      description.length <= 7,
      `"${description}" must stay a single-line label`,
    );
    assert.doesNotMatch(description, /。/, "labels carry no full stop");
  }

  const icons = home.match(
    /<svg\s+class="home-value__icon"[^>]*aria-hidden="true"[^>]*focusable="false"/g,
  ) ?? [];

  assert.equal(icons.length, 3);
});

test("E: the Hero gains a decorative deck depth layer behind the shared Cards", async () => {
  const [css, html, heroSource] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("index.html"),
    readProjectFile("src/ui/homeHero.js"),
  ]);
  const depth = readRule(css, ".home-card-stack::before");

  assert.match(depth, /repeating-linear-gradient\(/);
  assert.match(depth, /pointer-events:\s*none/);
  assert.match(depth, /content:\s*""/);
  assert.match(depth, /z-index:\s*0/);

  // The layer must reach past the rotated front Card so real card edges show.
  const inset = readDeclaration(depth, "inset").split(/\s+/);

  assert.equal(inset.length, 4, "expected a four-value inset");
  assert.ok(
    Number.parseFloat(inset[1]) <= -10,
    `depth layer must extend past the Card, got inset-inline-end ${inset[1]}`,
  );
  assert.ok(
    Number.parseFloat(inset[3]) >= 8,
    "depth layer must start behind the Card, not beside it",
  );

  // The depth layer must sit behind every shared Card.
  for (const position of ["left", "right", "front"]) {
    const rule = readRule(css, `.home-card-stack > [data-stack-position="${position}"]`);
    const zIndex = Number(readDeclaration(rule, "z-index"));

    assert.ok(zIndex >= 1, `${position} card must stay above the depth layer`);
  }

  // The Hero still mounts exactly three shared Cards and no extra DOM.
  assert.equal(
    (heroSource.match(/STACK_POSITIONS/g) ?? []).length >= 1,
    true,
  );
  assert.match(
    heroSource,
    /\["left",\s*"right",\s*"front"\]/,
    "the shared Card contract stays at three decorative Cards",
  );
  assert.match(
    html,
    /<div\s+class="home-card-stack"\s+data-home-hero\s*><\/div>/,
    "the Hero mount stays empty in markup",
  );
  assert.doesNotMatch(heroSource, /cardGyroFloat|cardTilt|gesture|scheduler|addEventListener/i);
});

test("F: the Card exposes one geometry knob whose default keeps gameplay 3:4", async () => {
  const card = await readProjectFile("styles/card.css");
  const root = readRule(card, ".card-root");

  assert.equal(
    readDeclaration(root, "aspect-ratio"),
    "var(--card-ratio, 3 / 4)",
  );
});

test("F: only Home may set a Card custom property, and only --card-ratio", async () => {
  const [home, table, controls, environment, motion, tabletop] =
    await Promise.all([
      readProjectFile("styles/home.css"),
      readProjectFile("styles/table.css"),
      readProjectFile("styles/controls.css"),
      readProjectFile("styles/environment.css"),
      readProjectFile("styles/motion.css"),
      readProjectFile("styles/tabletop.css"),
    ]);

  const declaredCardVars = (source) =>
    [...source.matchAll(/(--card-[a-z0-9-]+)\s*:/g)].map((m) => m[1]);

  // Home's allowlist. Adding a knob must update this list on purpose.
  assert.deepEqual(
    [...new Set(declaredCardVars(home))].toSorted(),
    ["--card-ratio"],
  );

  // Gameplay and every shared surface must run the Card defaults untouched.
  for (const [name, source] of [
    ["table.css", table],
    ["controls.css", controls],
    ["environment.css", environment],
    ["motion.css", motion],
    ["tabletop.css", tabletop],
  ]) {
    assert.deepEqual(
      declaredCardVars(source).filter((v) => v === "--card-ratio"),
      [],
      `${name} must never override the Card ratio`,
    );
  }
});

test("F: Home never redraws shared Card anatomy or decoration", async () => {
  const home = await readProjectFile("styles/home.css");

  for (const selector of [
    "card-back",
    "card-inner",
    "card-lift",
    "card-float",
    "card-tilt",
    "card-surface",
    "card-edge",
    "card-question-face",
  ]) {
    assert.doesNotMatch(
      home,
      new RegExp(`\\.${selector}[^-a-z]`),
      `home.css must not style .${selector}`,
    );
  }
});

test("F: the shared card back carries the reference ornaments", async () => {
  const [card, view, html] = await Promise.all([
    readProjectFile("styles/card.css"),
    readProjectFile("src/ui/cardView.js"),
    readProjectFile("index.html"),
  ]);

  // Chinese category line replaces the English subbrand everywhere.
  assert.match(view, /家庭互動對話卡牌/);
  assert.doesNotMatch(view, /STORIES WE NEVER ASKED/);
  assert.doesNotMatch(html, /STORIES WE NEVER ASKED/);

  // Central gold ring.
  assert.match(view, /card-back__ring/);
  assert.match(html, /card-back__ring/);
  const ring = readRule(card, ".card-back__ring");
  assert.match(ring, /border-radius:\s*50%/);
  assert.match(ring, /pointer-events:\s*none/);
  // Height-driven so the ring encircles the mark and clears the wordmark at
  // both the Table 3:4 ratio and the narrower Home ratio.
  assert.ok(
    Number.parseFloat(readDeclaration(ring, "height")) >= 20,
    "the ring must read as a large centre motif",
  );
  assert.match(readDeclaration(ring, "aspect-ratio"), /^1$/);

  // Four distinct corner glyphs, no rotated duplicates.
  const glyphs = [
    ...view.matchAll(/"(?:top|bottom)-(?:left|right)":\s*"([^"]+)"/g),
  ].map((m) => m[1]);

  assert.equal(glyphs.length, 4);
  assert.equal(
    new Set(glyphs).size >= 2,
    true,
    "corners must not all share one glyph",
  );
  assert.doesNotMatch(
    readRule(card, ".card-back__corner--top-right"),
    /transform:\s*rotate/,
  );

  // Top-lit navy gradient on the shared back.
  assert.match(
    readRule(card, ".card-back"),
    /linear-gradient\(\s*178deg/,
    "the card back must carry a top-lit gradient",
  );
});

test("polish introduces no external asset, font or protected-file dependency", async () => {
  const [css, html] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("index.html"),
  ]);

  assert.doesNotMatch(css, /@font-face|https?:|url\(/i);
  assert.doesNotMatch(
    css,
    /\.home-card-stack[^,{]*\s+\.card-(?:back|lift|float|tilt|inner)\b/,
    "Home CSS must not redraw protected Card anatomy",
  );
  assert.doesNotMatch(html, /editorial-tabletop-(portrait|landscape)/);
  assert.doesNotMatch(html, /placeholder/i);
});
