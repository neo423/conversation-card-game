import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertDeclaration(source, property, value) {
  const pattern = new RegExp(
    `${escapePattern(property)}\\s*:\\s*${escapePattern(value)}\\s*;`,
  );

  assert.match(source, pattern);
}

function extractRule(source, selector) {
  const pattern = new RegExp(
    `${escapePattern(selector)}\\s*\\{([\\s\\S]*?)\\}`,
  );
  const match = source.match(pattern);

  assert.ok(match, `Expected CSS rule for ${selector}.`);
  return match[1];
}

function countGradients(source) {
  return source.match(/(?:linear|radial)-gradient\(/g)?.length ?? 0;
}

test("defines the approved Editorial Tabletop palette and layer budgets", async () => {
  const tokens = await readProjectFile("styles/tokens.css");

  // Retuned against the Final Visual Reference (2026-08-04). The reference
  // backdrop is a lit photograph whose highlight reaches #FDF6E8 and whose
  // card zone sits near #E0D2C8; the previous palette read grey beside it.
  // Home-facing luminance and warmth floors are asserted in homePolish tests.
  const declarations = [
    ["--color-table-base", "#E6DACA"],
    ["--color-table-light", "#FCF5E9"],
    ["--color-table-warm-mid", "#E0D2C8"],
    ["--color-table-shadow", "#C0B0A2"],
    ["--color-table-cool-accent", "#C6C2B8"],
    ["--color-table-mid", "var(--color-table-warm-mid)"],
    ["--color-table-highlight", "var(--color-table-light)"],
    ["--tabletop-texture-opacity", "0.012"],
    ["--tabletop-editorial-shadow-opacity", "0.035"],
    ["--color-card-back", "var(--color-navy-900)"],
    ["--color-card-back-deep", "var(--color-navy-950)"],
    ["--color-question-face", "var(--color-ivory-100)"],
    ["--color-card-edge", "var(--color-ivory-200)"],
    ["--color-page", "var(--color-table-base)"],
    ["--focus-ring-color", "var(--color-navy-900)"],
    ["--focus-ring-offset-color", "var(--color-table-light)"],
  ];

  for (const [property, value] of declarations) {
    assertDeclaration(tokens, property, value);
  }
});

test("loads tabletop and environment styles once before shared Card and Home styles", async () => {
  const html = await readProjectFile("index.html");
  const stylesheets = [
    "./styles/tokens.css",
    "./styles/base.css",
    "./styles/tabletop.css",
    "./styles/environment.css",
    "./styles/card.css",
    "./styles/home.css",
  ];
  const positions = stylesheets.map((href) => html.indexOf(href));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.equal(
    html.split("./styles/environment.css").length - 1,
    1,
  );
  // Retuned with the UX Polish palette: theme-color must track --color-page,
  // which now resolves to #E6DACA. Enforced numerically in
  // tests/releaseArtifact.test.mjs.
  assert.match(
    html,
    /<meta\s+name="theme-color"\s+content="#E6DACA"\s*\/>/,
  );
  assert.match(html, /class="app-shell tabletop-surface"/);
});

test("keeps the shared tabletop fallback beneath a static editorial environment", async () => {
  const environment = await readProjectFile("styles/environment.css");

  assert.match(
    environment,
    /\.editorial-environment\s*\{[\s\S]*?pointer-events:\s*none\s*;/,
  );
  assert.match(
    environment,
    /\.tabletop-surface\s*>\s*\.screen\s*\{[\s\S]*?z-index:\s*1\s*;/,
  );
  assert.match(environment, /var\(--color-table-light\)/);
  assert.match(environment, /var\(--color-table-shadow\)/);
  assert.match(environment, /var\(--color-table-cool-accent\)/);
  assert.match(environment, /var\(--color-gold-300\)/);
  assert.doesNotMatch(
    environment,
    /url\(|image-set\(|will-change\s*:/i,
  );

  // The fallback composition itself stays static; only the three approved
  // Task 9 decorative cycles may animate, and only on environment layers.
  const animatedSelectors = (
    environment.match(/([^{}@]+)\{[^{}]*animation:[^;]*;/g) ?? []
  ).map((rule) => rule.slice(0, rule.indexOf("{")).trim());

  assert.deepEqual(animatedSelectors.toSorted(), [
    ".editorial-environment__botanical-shadow",
    ".editorial-environment__light",
    ".editorial-environment__reflection",
  ]);
});

test("uses a light Ink page foundation without regressing safe areas", async () => {
  const base = await readProjectFile("styles/base.css");

  assertDeclaration(base, "color-scheme", "light");
  assertDeclaration(base, "color", "var(--color-ink)");
  assert.match(base, /min-height:\s*100dvh\s*;/);
  assert.match(base, /env\(safe-area-inset-top\)/);
  assert.match(base, /env\(safe-area-inset-right\)/);
  assert.match(base, /env\(safe-area-inset-bottom\)/);
  assert.match(base, /env\(safe-area-inset-left\)/);
  assert.match(base, /max-width:\s*var\(--content-max-width\)\s*;/);
});

test("builds the five-layer static Editorial Tabletop composition", async () => {
  const tabletop = await readProjectFile("styles/tabletop.css");
  const surface = extractRule(tabletop, ".tabletop-surface");
  const texture = extractRule(tabletop, ".tabletop-surface::before");
  const editorialShadow = extractRule(
    tabletop,
    ".tabletop-surface::after",
  );
  const foreground = extractRule(tabletop, ".tabletop-surface > *");

  assert.match(tabletop, /\.tabletop-surface\s*\{/);
  assert.match(surface, /var\(--color-table-base\)/);
  assert.match(tabletop, /var\(--color-table-light\)/);
  assert.match(tabletop, /var\(--color-table-warm-mid\)/);
  assert.match(tabletop, /var\(--color-table-shadow\)/);
  assert.match(tabletop, /var\(--color-table-cool-accent\)/);
  assert.ok(
    countGradients(surface) >= 4,
    "Base surface must include softbox, ambient pool, warm falloff, and vignette.",
  );
  assert.ok(
    countGradients(texture) >= 3,
    "Texture must blend paper fiber, mineral haze, and low-frequency variation.",
  );
  assert.ok(
    countGradients(editorialShadow) >= 2,
    "Editorial shadow must use broad overlapping gradients.",
  );
  assert.match(
    texture,
    /opacity:\s*var\(--tabletop-texture-opacity\)\s*;/,
  );
  assert.match(texture, /pointer-events:\s*none\s*;/);
  assert.match(
    editorialShadow,
    /opacity:\s*var\(--tabletop-editorial-shadow-opacity\)\s*;/,
  );
  assert.match(editorialShadow, /pointer-events:\s*none\s*;/);
  assert.match(foreground, /z-index:\s*1\s*;/);
  assert.match(tabletop, /@media\s*\(min-width:\s*768px\)/);

  assert.doesNotMatch(
    tabletop,
    /https?:|data:image|url\(|\.jpe?g|\.png|video|canvas|webgl|@keyframes|animation(?:-name)?\s*:|background-attachment\s*:\s*fixed|backdrop-filter|filter\s*:/i,
  );
});

test("removes the dark page glow and keeps home copy readable on the Table", async () => {
  const home = await readProjectFile("styles/home.css");

  assert.doesNotMatch(home, /\.home-screen::before/);
  assert.match(
    home,
    /\.home-screen__subtitle\s*\{[\s\S]*?color:\s*var\(--color-ink\)\s*;/,
  );
  assert.match(
    home,
    /\.home-screen__title\s*\{[\s\S]*?color:\s*var\(--color-ink\)\s*;/,
  );
  assert.match(
    home,
    /\.home-screen__statement\s*\{[\s\S]*?color:\s*var\(--color-ink\)\s*;/,
  );
});
