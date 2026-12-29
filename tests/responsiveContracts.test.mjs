import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const VIEWPORTS = Object.freeze([
  Object.freeze({ label: "320 × 568", width: 320, height: 568 }),
  Object.freeze({ label: "390 × 844", width: 390, height: 844 }),
  Object.freeze({ label: "768 × 1024", width: 768, height: 1024 }),
  Object.freeze({ label: "1440 × 900", width: 1440, height: 900 }),
]);

/*
 * The Hero box keeps its 0.62 ratio. The deck choice below it takes 52px, so
 * the box is smaller than the v1 one (162, 186, 273, 273) wherever the
 * screen would otherwise scroll before the Start button or the values.
 */
const HOME_HERO_TARGETS = Object.freeze({
  "320 × 568": Object.freeze({ value: 126.8, tolerance: 1 }),
  "390 × 844": Object.freeze({ value: 168, tolerance: 1 }),
  "768 × 1024": Object.freeze({ value: 254, tolerance: 1 }),
  "1440 × 900": Object.freeze({ value: 245.5, tolerance: 1 }),
});

const GAMEPLAY_CARD_TARGETS = Object.freeze({
  "320 × 568": Object.freeze({ width: 204.48, height: 272.64, tolerance: 2 }),
  "390 × 844": Object.freeze({ width: 265.2, height: 353.6, tolerance: 2 }),
  "768 × 1024": Object.freeze({ width: 300, height: 400, tolerance: 0 }),
  "1440 × 900": Object.freeze({ width: 300, height: 400, tolerance: 0 }),
});

const DECK_CENTER_BANDS = Object.freeze({
  "320 × 568": Object.freeze({ min: 244.24, max: 261.28 }),
  "390 × 844": Object.freeze({ min: 371.36, max: 388.24 }),
  "768 × 1024": Object.freeze({ min: 440.32, max: 471.04 }),
  "1440 × 900": Object.freeze({ min: 405, max: 432 }),
});

const CARD_ANATOMY_SELECTORS = Object.freeze([
  ".card-inner",
  ".card-lift",
  ".card-float",
  ".card-tilt",
  ".card-back",
  ".card-surface",
  ".card-edge",
  ".card-question-face",
]);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

/*
 * Evaluates the small subset of CSS length syntax the layout contracts
 * use, so the responsive matrix is verified as numbers instead of as
 * string matches: min(), calc() products, px, vw and dvh.
 */
function evaluateLength(expression, viewport) {
  const source = expression.trim();
  const minMatch = source.match(/^min\((.*)\)$/s);

  if (minMatch) {
    return Math.min(
      ...splitArguments(minMatch[1]).map((part) =>
        evaluateLength(part, viewport),
      ),
    );
  }

  const calcMatch = source.match(/^calc\((.*)\)$/s);

  if (calcMatch) {
    const [left, operator, right] = calcMatch[1]
      .trim()
      .split(/\s+(\*|\/)\s+/);
    const leftValue = evaluateLength(left, viewport);
    const rightValue = Number(right);

    return operator === "*" ? leftValue * rightValue : leftValue / rightValue;
  }

  const unitMatch = source.match(/^(-?[\d.]+)(px|vw|vh|dvh|dvw)?$/);

  assert.ok(unitMatch, `Unsupported CSS length: ${source}`);

  const value = Number(unitMatch[1]);

  switch (unitMatch[2]) {
    case "vw":
    case "dvw":
      return (value / 100) * viewport.width;
    case "vh":
    case "dvh":
      return (value / 100) * viewport.height;
    default:
      return value;
  }
}

function splitArguments(source) {
  const parts = [];
  let depth = 0;
  let current = "";

  for (const character of source) {
    if (character === "(") {
      depth += 1;
    } else if (character === ")") {
      depth -= 1;
    }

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

function readDeclaration(source, property) {
  const match = source.match(
    new RegExp(`${property.replace(/[-]/g, "\\-")}:\\s*([^;]+);`),
  );

  assert.ok(match, `Expected declaration ${property}`);
  return match[1].replace(/\s+/g, " ").trim();
}

function readAllDeclarations(source, property) {
  return [
    ...source.matchAll(
      new RegExp(`${property.replace(/[-]/g, "\\-")}:\\s*([^;]+);`, "g"),
    ),
  ].map((match) => match[1].replace(/\s+/g, " ").trim());
}

function resolveHomeHeroWidth(homeCss, viewport) {
  const narrow = homeCss.match(
    /@media\s*\(max-width:\s*479px\)\s*\{[\s\S]*?\.home-card-stack\s*\{([^}]*)\}/,
  );
  const wide = homeCss.match(
    /@media\s*\(min-width:\s*480px\)\s*\{[\s\S]*?\.home-card-stack\s*\{([^}]*)\}/,
  );

  const tablet = homeCss.match(
    /@media\s*\(min-width:\s*480px\)\s*and\s*\(max-width:\s*1023px\)\s*\{[\s\S]*?\.home-card-stack\s*\{([^}]*)\}/,
  );

  assert.ok(narrow && wide && tablet, "Expected every Home Hero width tier");

  const tier = [narrow, tablet, wide][
    [479, 1023, Infinity].findIndex((max) => viewport.width <= max)
  ];

  return evaluateLength(
    readDeclaration(tier[1], "width"),
    viewport,
  );
}

function resolveGameplayCardWidth(tableCss, viewport) {
  const base = tableCss.match(
    /\.game-table\s*\{([\s\S]*?)\}/,
  );
  const desktop = tableCss.match(
    /@media\s*\(min-width:\s*768px\)\s*\{[\s\S]*?\.game-table\s*\{([^}]*)\}/,
  );

  assert.ok(base && desktop, "Expected both gameplay Card width tiers");

  return evaluateLength(
    readDeclaration(
      viewport.width >= 768 ? desktop[1] : base[1],
      "--game-card-width",
    ),
    viewport,
  );
}

function resolveDeckAnchor(tableCss, viewport) {
  const compact = tableCss.match(
    /@media\s*\(max-width:\s*359px\)\s*and\s*\(max-height:\s*640px\)\s*\{[\s\S]*?\.game-table\s*\{([^}]*)\}/,
  );
  const base = tableCss.match(/\.game-table\s*\{([\s\S]*?)\}/);

  assert.ok(base, "Expected the base gameplay stage anchor");

  const useCompact =
    compact && viewport.width <= 359 && viewport.height <= 640;

  return evaluateLength(
    readDeclaration(
      useCompact ? compact[1] : base[1],
      "--deck-anchor-y",
    ),
    viewport,
  );
}

test("Home Hero front Card meets the approved width at every target viewport", async () => {
  const home = await readProjectFile("styles/home.css");

  for (const viewport of VIEWPORTS) {
    const target = HOME_HERO_TARGETS[viewport.label];
    const width = resolveHomeHeroWidth(home, viewport);

    assert.ok(
      Math.abs(width - target.value) <= target.tolerance,
      `${viewport.label} Home Hero resolved to ${width}px, expected ${target.value}px ±${target.tolerance}`,
    );
    assert.ok(
      width <= viewport.width - 32,
      `${viewport.label} Home Hero must leave horizontal safe space`,
    );
  }

  assert.match(
    home,
    /\.home-card-stack\s*\{[\s\S]*?aspect-ratio:\s*0\.62/,
  );
});

test("gameplay Card cap and derived height hold at every target viewport", async () => {
  const table = await readProjectFile("styles/table.css");

  assert.equal(
    readDeclaration(table, "--game-card-height"),
    "calc(var(--game-card-width) * 4 / 3)",
  );

  for (const viewport of VIEWPORTS) {
    const target = GAMEPLAY_CARD_TARGETS[viewport.label];
    const width = resolveGameplayCardWidth(table, viewport);
    const height = (width * 4) / 3;

    assert.ok(
      Math.abs(width - target.width) <= target.tolerance,
      `${viewport.label} Card width resolved to ${width}px, expected ${target.width}px`,
    );
    assert.ok(
      Math.abs(height - target.height) <= target.tolerance + 1,
      `${viewport.label} Card height resolved to ${height}px, expected ${target.height}px`,
    );
    assert.ok(
      Math.abs(width / height - 0.75) <= 0.01,
      `${viewport.label} Card must keep the 3:4 ratio`,
    );
    assert.ok(
      width <= 300,
      `${viewport.label} Card must never exceed the 300px desktop cap`,
    );
  }

  assert.match(
    table,
    /\.game-table__deck-button\s*\{[\s\S]*?aspect-ratio:\s*var\(--card-aspect-ratio\)/,
  );

  /*
   * The four canonical viewports are always bound by their vw or dvh
   * term, so the literal caps need their own coverage. These in-between
   * sizes are where each cap actually binds.
   */
  for (const [viewport, cap] of [
    [{ label: "520 × 900", width: 520, height: 900 }, 270],
    [{ label: "1024 × 1200", width: 1024, height: 1200 }, 300],
  ]) {
    const width = resolveGameplayCardWidth(table, viewport);

    assert.equal(
      width,
      cap,
      `${viewport.label} must be bound by the ${cap}px cap`,
    );
  }
});

test("deck visual center stays inside the approved band at every viewport", async () => {
  const table = await readProjectFile("styles/table.css");

  for (const viewport of VIEWPORTS) {
    const band = DECK_CENTER_BANDS[viewport.label];
    const center = resolveDeckAnchor(table, viewport);
    const percentage = (center / viewport.height) * 100;

    assert.ok(
      center >= band.min && center <= band.max,
      `${viewport.label} deck center resolved to ${center}px, expected ${band.min}–${band.max}px`,
    );
    assert.ok(
      percentage >= 43 && percentage <= 48,
      `${viewport.label} deck center is ${percentage}% of the viewport`,
    );
  }

  assert.match(
    table,
    /\.game-table__stage\s*\{[\s\S]*?top:\s*var\(--deck-anchor-y\)/,
  );
  assert.match(
    table,
    /\.game-table__stage\s*\{[\s\S]*?margin-block-start:\s*calc\(var\(--game-card-height\) \/ -2\)/,
  );
  assert.doesNotMatch(
    table,
    /\.game-table__deck\s*\{[^}]*transform\s*:/s,
  );
});

test("the active Card keeps the protected 26px reading endpoint", async () => {
  const table = await readProjectFile("styles/table.css");

  assert.match(
    table,
    /\.game-table__active-card\s*>\s*\.card-root\s*\{[^}]*transform:\s*translate3d\(0,\s*26px,\s*0\)/s,
  );
  assert.match(
    table,
    /\.game-table__active-card\s*>\s*\.card-root\s*\{[^}]*width:\s*var\(--game-card-width\)/s,
  );
});

test("shells, safe areas and the single-line wordmark stay protected", async () => {
  const [base, table, controls] = await Promise.all([
    readProjectFile("styles/base.css"),
    readProjectFile("styles/table.css"),
    readProjectFile("styles/controls.css"),
  ]);

  assert.match(base, /max-width:\s*var\(--content-max-width\)/);
  for (const side of ["top", "right", "bottom", "left"]) {
    assert.match(base, new RegExp(`env\\(safe-area-inset-${side}\\)`));
  }

  assert.match(
    table,
    /\.game-table__brand\s*\{[^}]*white-space:\s*nowrap/s,
  );
  assert.match(
    table,
    /\.game-table__hint-region\s*\{[\s\S]*?env\(safe-area-inset-left\)/,
  );
  assert.match(
    table,
    /\.game-table__hint-region\s*\{[\s\S]*?env\(safe-area-inset-right\)/,
  );
  assert.match(
    controls,
    /\.game-table__secondary-mount\s*\{[^}]*min-width:\s*var\(--touch-target\)[^}]*min-height:\s*var\(--touch-target\)/s,
  );
  assert.match(
    controls,
    /\.game-table__secondary-trigger\s*\{[^}]*min-width:\s*var\(--touch-target\)[^}]*min-height:\s*var\(--touch-target\)/s,
  );
  assert.match(
    controls,
    /\.game-table__menu-item\s*\{[^}]*min-height:\s*var\(--touch-target\)/s,
  );
  assert.match(
    controls,
    /\.game-table__status,\s*\.game-table__interaction-hint\s*\{[^}]*max-width:\s*28rem/s,
  );
  assert.match(
    controls,
    /\.game-table__status,\s*\.game-table__interaction-hint\s*\{[^}]*overflow-wrap:\s*anywhere/s,
  );
});

test("Home and Table stylesheets never redraw shared Card internals", async () => {
  const [home, table] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("styles/table.css"),
  ]);

  for (const [name, source] of [
    ["home.css", home],
    ["table.css", table],
  ]) {
    for (const selector of CARD_ANATOMY_SELECTORS) {
      assert.doesNotMatch(
        source,
        new RegExp(`\\${selector}\\s*(?:[,>+~][^{]*)?\\{`),
        `${name} must not redraw ${selector}`,
      );
    }
  }
});

test("responsive layout adds no production JavaScript measurement owner", async () => {
  const [main, render, dom, transition] = await Promise.all([
    readProjectFile("src/main.js"),
    readProjectFile("src/ui/render.js"),
    readProjectFile("src/ui/dom.js"),
    readProjectFile("src/animations/screenTransition.js"),
  ]);
  const mediaQueryOwners = [
    ...main.matchAll(/matchMedia\(/g),
  ].length;

  assert.equal(
    mediaQueryOwners,
    2,
    "main.js owns exactly the reduced-motion and fine-pointer queries",
  );

  for (const [name, source] of [
    ["render.js", render],
    ["dom.js", dom],
    ["screenTransition.js", transition],
  ]) {
    assert.doesNotMatch(
      source,
      /matchMedia|getBoundingClientRect|offsetWidth|offsetHeight|innerWidth|clientWidth/,
      `${name} must not measure layout`,
    );
  }
});

test("heavy browser zoom keeps Home copy inside the shell", async () => {
  const home = await readProjectFile("styles/home.css");
  const shell = home.match(/\.home-screen\s*\{([\s\S]*?)\}/);

  assert.ok(shell, "Expected the .home-screen rule");
  assert.match(
    shell[1],
    /grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    "the Home column must be capped by the shell, not by title max-content",
  );

  const desktop = home.match(
    /@media\s*\(min-width:\s*1024px\)\s*\{[\s\S]*?\.home-screen\s*\{([^}]*)\}/,
  );

  assert.ok(desktop, "Expected the desktop Home composition");
  assert.match(desktop[1], /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("sub-320px zoom keeps the wordmark off the Progress readout", async () => {
  const table = await readProjectFile("styles/table.css");
  const compact = table.match(
    /@media\s*\(max-width:\s*300px\)\s*\{([\s\S]*?)\n\}/,
  );

  assert.ok(
    compact,
    "Expected a sub-minimum-viewport Header rule for zoomed layouts",
  );
  assert.match(
    compact[1],
    /\.game-table__brand-mark\s*\{[^}]*display:\s*none/s,
    "the decorative mark yields before the wordmark",
  );
  assert.match(
    compact[1],
    /\.game-table__brand\s*\{[^}]*font-size:\s*0\.75rem/s,
  );
  assert.doesNotMatch(
    compact[1],
    /white-space:\s*(?:normal|wrap)/,
    "the wordmark must stay on one editorial line",
  );
  assert.doesNotMatch(
    compact[1],
    /secondary-mount/,
    "the reserved 44px secondary slot must never shrink",
  );

  // The rule may only engage below the 320px minimum supported viewport.
  assert.ok(
    Number(compact.input.match(/max-width:\s*(\d+)px\)\s*\{[\s\S]*?brand-mark/)[1])
      < 320,
  );
});

test("compact-height rules keep Question copy readable", async () => {
  const [controls, home] = await Promise.all([
    readProjectFile("styles/controls.css"),
    readProjectFile("styles/home.css"),
  ]);
  const fontSizes = readAllDeclarations(controls, "font-size").filter(
    (value) => value.includes("clamp("),
  );

  assert.ok(fontSizes.length > 0, "Hint copy must use a clamped font size");
  for (const value of fontSizes) {
    const floor = value.match(/clamp\(\s*([\d.]+)rem/);

    assert.ok(floor, `Unexpected clamp syntax: ${value}`);
    assert.ok(
      Number(floor[1]) * 16 >= 13,
      `Hint copy floor ${floor[1]}rem drops below the readable minimum`,
    );
  }

  assert.match(home, /@media\s*\(max-height:\s*619px\)/);
  assert.match(home, /@media\s*\(max-width:\s*359px\)/);
});

test("a phone held sideways gets a landscape Card that fits with its hint", async () => {
  const [table, controls, card] = await Promise.all([
    readProjectFile("styles/table.css"),
    readProjectFile("styles/controls.css"),
    readProjectFile("styles/card.css"),
  ]);
  const query =
    /@media\s*\(orientation:\s*landscape\)\s*and\s*\(max-height:\s*480px\)\s*\{([\s\S]*?)\n\}/;
  const tableRule = table.match(query);
  const controlsRule = controls.match(query);

  assert.ok(tableRule && controlsRule, "Expected both short landscape rules");
  assert.equal(readDeclaration(tableRule[1], "--card-ratio"), "7 / 4");
  assert.equal(readDeclaration(tableRule[1], "--card-aspect-ratio"), "7 / 4");
  assert.equal(
    readDeclaration(tableRule[1], "--game-card-height"),
    "calc(var(--game-card-width) * 4 / 7)",
  );

  // Both rules override wider ones by source order, so they must come last.
  assert.ok(table.search(query) > table.lastIndexOf("(min-width: 768px)"));
  assert.ok(controls.search(query) > controls.lastIndexOf("(min-width: 768px)"));

  // 26px of Card travel plus the part of the pile that shows below the Card.
  const hintGap = readDeclaration(tableRule[1], "--hint-flow-gap").match(
    /^calc\(26px \+ \(var\(--game-card-width\) \* ([\d.]+)\)\)$/,
  );
  assert.ok(hintGap, "Expected a hint gap that follows the Card width");
  const hintHeight = evaluateLength(
    readDeclaration(controlsRule[1], "min-height"),
    {},
  );

  for (const viewport of [
    { label: "568 × 320", width: 568, height: 320 },
    { label: "667 × 375", width: 667, height: 375 },
    { label: "844 × 390", width: 844, height: 390 },
    { label: "932 × 430", width: 932, height: 430 },
  ]) {
    const width = evaluateLength(
      readDeclaration(tableRule[1], "--game-card-width"),
      viewport,
    );
    const height = (width * 4) / 7;
    const hintBottom =
      resolveDeckAnchor(table, viewport) + height / 2
      + 26 + width * Number(hintGap[1]) + hintHeight;

    assert.ok(width >= 300, `${viewport.label} Card is only ${width}px wide`);
    assert.ok(
      hintBottom <= viewport.height,
      `${viewport.label} hint ends at ${hintBottom}px`,
    );
  }

  // The shared Card recomposes from its own shape, not from the viewport.
  const landscapeCard = card.match(
    /@container\s*\(orientation:\s*landscape\)\s*\{([\s\S]*?)\n\}/,
  );

  assert.ok(landscapeCard, "Expected the landscape Card composition");
  assert.match(
    landscapeCard[1],
    /\.card-question-face__guide,\s*\.card-question-face__brand-mark\s*\{[^}]*display:\s*none/s,
  );

  for (const size of [
    ...card.matchAll(/\.card-question-face__question\s*\{[^}]*?font-size:\s*([^;]+);/g),
  ].map((match) => match[1])) {
    assert.match(size, /cqw/);
    assert.doesNotMatch(size, /vw/);
  }
});

test("phase 2: short windows keep Start on screen and 先跳過 beside the Card", async () => {
  const [home, table] = await Promise.all([
    readProjectFile("styles/home.css"),
    readProjectFile("styles/table.css"),
  ]);

  assert.match(
    home,
    /@media \(orientation: landscape\) and \(max-height: 600px\) \{\s*\.home-screen \{\s*grid-template-columns:/,
  );
  assert.match(
    table,
    /@media \(orientation: landscape\) and \(max-height: 640px\) \{\s*\.game-table__skip \{[^}]*50% \+ \(var\(--game-card-width\) \/ 2\)/,
  );
});

test("phase 2: supporting text on the question face never drops below 12px", async () => {
  const card = await readProjectFile("styles/card.css");

  for (const name of ["category", "level", "guide"]) {
    const rule = card.match(
      new RegExp(`\\.card-question-face__${name} \\{[^}]*font-size:\\s*clamp\\(([\\d.]+)rem`),
    );

    assert.ok(rule, `Expected a clamped ${name} size`);
    assert.ok(Number(rule[1]) >= 0.75, `${name} floor is ${rule[1]}rem`);
  }
});

test("the deck is one rendered picture per orientation, repeated eight times", async () => {
  const [html, table] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/table.css"),
  ]);

  assert.equal((html.match(/<span class="table-deck__slab"><\/span>/g) ?? []).length, 8);

  let total = 0;
  for (const name of [
    "slab-portrait",
    "slab-landscape",
    "shadow-portrait",
    "shadow-landscape",
  ]) {
    const file = await readFile(
      new URL(`../assets/deck/${name}.webp`, import.meta.url),
    );

    assert.equal(file.toString("latin1", 8, 12), "WEBP");
    assert.ok(table.includes(`url("../assets/deck/${name}.webp")`), name);
    total += file.length;
  }
  assert.ok(total <= 120_000, `deck pictures weigh ${total} bytes`);

  // Home hides the deck, so its picture must be requested ahead of time.
  for (const name of ["slab-portrait", "slab-landscape"]) {
    assert.match(
      html,
      new RegExp(`<link\\s+rel="preload"\\s+as="image"[^>]*${name}\\.webp`),
    );
  }
});

test("a thinning pile sinks by the height that left and stays on the table", async () => {
  const table = await readProjectFile("styles/table.css");
  const sink = [...table.matchAll(
    /\[data-deck-depth="(\d)"\] \{\s*--deck-sink: ([\d.]+)px;/g,
  )].map(([, depth, value]) => [Number(depth), Number(value)]);

  assert.equal(sink.length, 8);
  for (const [depth, value] of sink) {
    assert.ok(Math.abs(value - (8 - depth) * 4.3) < 0.001);
  }
});
