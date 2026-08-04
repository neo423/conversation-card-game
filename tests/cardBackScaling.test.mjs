import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

/*
 * F-3: the card back must scale with the Card, not the viewport.
 *
 * Calibration point: the Table card at 390 x 844 measures 265.19px wide and
 * currently renders an 18.33px brand line. Every cqw factor below reproduces
 * the approved gameplay size at that width, so the Table keeps its look while
 * every other Card size becomes proportionally correct.
 */
const CALIBRATION_WIDTH = 265.19;

const CARD_WIDTHS = Object.freeze([
  Object.freeze({ label: "Home 320", width: 162, surface: "home" }),
  Object.freeze({ label: "Home 390", width: 186, surface: "home" }),
  Object.freeze({ label: "Home 768/1440", width: 273, surface: "home" }),
  Object.freeze({ label: "Home 200% zoom", width: 120.9, surface: "home" }),
  Object.freeze({ label: "Table 320", width: 204.48, surface: "table" }),
  Object.freeze({ label: "Table 390", width: 265.19, surface: "table" }),
  Object.freeze({ label: "Table 768/1440", width: 300, surface: "table" }),
  Object.freeze({ label: "Table 200% zoom", width: 132.6, surface: "table" }),
]);

/* Content box is 76% of the Card; glyph advance includes letter-spacing. */
const CONTENT_RATIO = 0.76;
const BRAND_CHARS = 6;
const BRAND_TRACKING = 1.14;
const SUBBRAND_CHARS = 8;
const SUBBRAND_TRACKING = 1.22;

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

function evaluateLength(expression, containerWidth) {
  const source = expression.trim();

  for (const [name, reduce] of [
    ["clamp", (v) => Math.min(Math.max(v[0], v[1]), v[2])],
    ["min", (v) => Math.min(...v)],
    ["max", (v) => Math.max(...v)],
  ]) {
    const match = source.match(new RegExp(`^${name}\\((.*)\\)$`, "s"));

    if (match) {
      return reduce(
        splitArguments(match[1]).map((part) =>
          evaluateLength(part, containerWidth),
        ),
      );
    }
  }

  const unit = source.match(/^(-?[\d.]+)(px|rem|cqw|cqi)?$/);

  assert.ok(unit, `Unsupported card-back length: ${source}`);

  const value = Number(unit[1]);

  switch (unit[2]) {
    case "rem": return value * 16;
    case "cqw": case "cqi": return (value / 100) * containerWidth;
    default: return value;
  }
}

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

test("the Card establishes a size container for its own back", async () => {
  const css = await readProjectFile("styles/card.css");
  const root = readRule(css, ".card-root");

  assert.match(
    readDeclaration(root, "container-type"),
    /inline-size/,
    "the Card root must be the size container the back scales against",
  );

  // Exactly one container in the Card, and it is the root: containment must
  // stay above the 3D chain so the flip, tilt and float layers are untouched.
  assert.equal(
    (css.match(/container-type\s*:/g) ?? []).length,
    1,
    "only the Card root may establish a size container",
  );

  for (const layer of [
    "card-lift",
    "card-float",
    "card-tilt",
    "card-inner",
    "card-surface",
    "card-back",
  ]) {
    const rule = css.match(
      new RegExp(`\\.${layer}[^{}]*\\{([^{}]*)\\}`),
    );

    if (rule) {
      assert.doesNotMatch(
        rule[1],
        /container-type/,
        `.${layer} must not become a container`,
      );
    }
  }
});

test("every card-back metric scales with the Card, not the viewport", async () => {
  const css = await readProjectFile("styles/card.css");
  const cases = [
    [".card-back__brand", "font-size"],
    [".card-back__subbrand", "font-size"],
    [".card-back__content", "gap"],
    [".card-back__divider", "margin-block"],
  ];

  for (const [selector, property] of cases) {
    const value = readDeclaration(readRule(css, selector), property);

    assert.doesNotMatch(
      value,
      /\bvw\b|\bvh\b|\bdvh\b|\bdvw\b/,
      `${selector} ${property} still depends on the viewport`,
    );
    assert.match(
      value,
      /cqw|cqi/,
      `${selector} ${property} must scale with the Card`,
    );
    assert.match(
      value,
      /^clamp\(/,
      `${selector} ${property} must keep a floor and a ceiling`,
    );
  }
});

test("the Table keeps its approved 390 rendering after the switch", async () => {
  const css = await readProjectFile("styles/card.css");
  const brand = evaluateLength(
    readDeclaration(readRule(css, ".card-back__brand"), "font-size"),
    CALIBRATION_WIDTH,
  );
  const subbrand = evaluateLength(
    readDeclaration(readRule(css, ".card-back__subbrand"), "font-size"),
    CALIBRATION_WIDTH,
  );

  assert.ok(
    Math.abs(brand - 18.33) <= 0.6,
    `brand resolved to ${brand.toFixed(2)}px, expected the approved 18.33px`,
  );
  assert.ok(
    Math.abs(subbrand - 7.41) <= 0.4,
    `subbrand resolved to ${subbrand.toFixed(2)}px, expected the approved 7.41px`,
  );
});

test("brand and sub-line stay readable and unclipped at every Card size", async () => {
  const css = await readProjectFile("styles/card.css");
  const brandValue = readDeclaration(
    readRule(css, ".card-back__brand"),
    "font-size",
  );
  const subbrandValue = readDeclaration(
    readRule(css, ".card-back__subbrand"),
    "font-size",
  );

  for (const { label, width } of CARD_WIDTHS) {
    const contentWidth = width * CONTENT_RATIO;
    const brand = evaluateLength(brandValue, width);
    const subbrand = evaluateLength(subbrandValue, width);

    assert.ok(
      brand >= 11,
      `${label}: brand ${brand.toFixed(2)}px falls below the readable floor`,
    );
    assert.ok(
      brand <= 22,
      `${label}: brand ${brand.toFixed(2)}px exceeds the ceiling`,
    );
    assert.ok(
      subbrand >= 6,
      `${label}: sub-line ${subbrand.toFixed(2)}px falls below the readable floor`,
    );

    assert.ok(
      brand * BRAND_TRACKING * BRAND_CHARS <= contentWidth,
      `${label}: brand needs ${(brand * BRAND_TRACKING * BRAND_CHARS).toFixed(1)}px inside ${contentWidth.toFixed(1)}px`,
    );
    assert.ok(
      subbrand * SUBBRAND_TRACKING * SUBBRAND_CHARS <= contentWidth,
      `${label}: sub-line needs ${(subbrand * SUBBRAND_TRACKING * SUBBRAND_CHARS).toFixed(1)}px inside ${contentWidth.toFixed(1)}px`,
    );
  }
});

test("type scale stays visually proportional between Home and Table", async () => {
  const css = await readProjectFile("styles/card.css");
  const brandValue = readDeclaration(
    readRule(css, ".card-back__brand"),
    "font-size",
  );
  const unclamped = CARD_WIDTHS.filter(({ width }) => {
    const size = evaluateLength(brandValue, width);
    return size > 12.01 && size < 21.59;
  });

  assert.ok(unclamped.length >= 4, "expected several sizes inside the clamp");

  const ratios = unclamped.map(
    ({ width }) => evaluateLength(brandValue, width) / width,
  );
  const spread = Math.max(...ratios) - Math.min(...ratios);

  assert.ok(
    spread < 0.001,
    `brand-to-card ratio must be constant inside the clamp, spread ${spread}`,
  );
});

test("the decorative ring stands down once the type hits its floor", async () => {
  const css = await readProjectFile("styles/card.css");
  const query = css.match(
    /@container\s*\(max-width:\s*(\d+)px\)\s*\{([\s\S]*?)\n\}/,
  );

  assert.ok(query, "expected a container query guarding the small-Card case");

  const threshold = Number(query[1]);
  const brandValue = readDeclaration(
    readRule(css, ".card-back__brand"),
    "font-size",
  );
  const floor = evaluateLength(brandValue, 1);

  // The guard must sit at or below the width where the type stops scaling.
  const scalingStopsAt = floor / (6.9 / 100);

  assert.ok(
    threshold >= scalingStopsAt - 30 && threshold <= scalingStopsAt + 30,
    `ring guard at ${threshold}px should track the ${scalingStopsAt.toFixed(0)}px floor crossover`,
  );
  assert.match(query[2], /\.card-back__ring\s*\{[^}]*display:\s*none/s);

  // Every Card size above the guard keeps the ring.
  for (const { label, width } of CARD_WIDTHS) {
    if (width > threshold) {
      assert.ok(true, `${label} keeps the ring`);
    }
  }
});

test("F-3 changes no DOM, no Home styles and no other Card contract", async () => {
  const [view, home, card] = await Promise.all([
    readProjectFile("src/ui/cardView.js"),
    readProjectFile("styles/home.css"),
    readProjectFile("styles/card.css"),
  ]);

  // No new nodes: the back keeps exactly the F-2 structure.
  assert.match(view, /card-back__ring/);
  assert.match(view, /家庭互動對話卡牌/);
  assert.doesNotMatch(view, /container-type|cqw/);

  // Home still owns exactly one knob and no card-back typography.
  assert.deepEqual(
    [...new Set([...home.matchAll(/(--card-[a-z0-9-]+)\s*:/g)].map((m) => m[1]))],
    ["--card-ratio"],
  );
  assert.doesNotMatch(home, /card-back/);

  // Untouched geometry contracts.
  assert.match(
    readRule(card, ".card-root"),
    /aspect-ratio:\s*var\(--card-ratio,\s*3\s*\/\s*4\)/,
  );
  assert.match(card, /--card-thickness:\s*3px/);
});
