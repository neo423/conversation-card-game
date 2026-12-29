import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const FORMAL_ASSET_PATHS = Object.freeze([
  "assets/backgrounds/editorial-tabletop-portrait.avif",
  "assets/backgrounds/editorial-tabletop-portrait.webp",
  "assets/backgrounds/editorial-tabletop-landscape.avif",
  "assets/backgrounds/editorial-tabletop-landscape.webp",
]);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

async function readOptionalProjectFile(relativePath) {
  try {
    return await readProjectFile(relativePath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

async function pathExists(relativePath) {
  try {
    await access(projectUrl(relativePath));
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

function extractEnvironmentMarkup(html) {
  const match = html.match(
    /<div\s+class="editorial-environment"\s+data-editorial-environment\s+aria-hidden="true"\s*>([\s\S]*?)<\/div>/,
  );

  assert.ok(match, "Expected one static editorial environment wrapper.");
  return match[0];
}

function extractRule(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`));

  assert.ok(match, `Expected CSS rule for ${selector}.`);
  return match[1];
}

test("production owns one persistent decorative environment outside both screens", async () => {
  const html = await readProjectFile("index.html");
  const environmentMatches =
    html.match(/\bdata-editorial-environment(?=[\s>])/g) ?? [];
  const appPosition = html.indexOf('id="app"');
  const environmentPosition = html.indexOf("data-editorial-environment");
  const homePosition = html.indexOf('data-screen="home"');
  const tablePosition = html.indexOf('data-screen="table"');
  const environmentMarkup = extractEnvironmentMarkup(html);

  assert.equal(environmentMatches.length, 1);
  assert.ok(appPosition >= 0 && appPosition < environmentPosition);
  assert.ok(environmentPosition < homePosition);
  assert.ok(environmentPosition < tablePosition);
  assert.doesNotMatch(environmentMarkup, /\btabindex\b|\brole\s*=|<button\b|<a\b/i);
  assert.doesNotMatch(
    environmentMarkup,
    /Card Back|Question Face|開始對話|Stories We Never Asked|data-progress|data-action/i,
  );
});

test("environment stylesheet is loaded once between tabletop and shared Card styles", async () => {
  const html = await readProjectFile("index.html");
  const href = "./styles/environment.css";
  const occurrences = html.split(href).length - 1;
  const tabletopPosition = html.indexOf("./styles/tabletop.css");
  const environmentPosition = html.indexOf(href);
  const cardPosition = html.indexOf("./styles/card.css");

  assert.equal(occurrences, 1);
  assert.ok(tabletopPosition < environmentPosition);
  assert.ok(environmentPosition < cardPosition);
});

test("static CSS fallback stays pointer-safe below both production screens", async () => {
  const css = await readOptionalProjectFile("styles/environment.css");

  assert.notEqual(css, null, "Expected styles/environment.css to exist.");

  const root = extractRule(css, ".editorial-environment");
  const screens = extractRule(css, ".tabletop-surface > .screen");

  assert.match(root, /position:\s*absolute\s*;/);
  assert.match(root, /inset:\s*0\s*;/);
  assert.match(root, /z-index:\s*0\s*;/);
  assert.match(root, /pointer-events:\s*none\s*;/);
  assert.match(root, /overflow:\s*hidden\s*;/);
  assert.match(screens, /z-index:\s*1\s*;/);

  for (const selector of [
    ".editorial-environment__asset",
    ".editorial-environment__light",
    ".editorial-environment__botanical-shadow",
    ".editorial-environment__table-arc",
    ".editorial-environment__reflection",
  ]) {
    assert.match(css, new RegExp(selector.replaceAll(".", "\\.")));
  }

  assert.match(css, /(?:linear|radial)-gradient\(/);
  assert.doesNotMatch(
    css,
    /https?:|data:image|url\(|image-set\(|will-change\s*:|canvas|webgl|video/i,
  );

  // Task 9 owns the only approved environment motion; its amplitude,
  // period and Reduced Motion ceilings live in editorialMotion.test.mjs.
  const keyframeNames = (css.match(/@keyframes\s+([\w-]+)/g) ?? []).map(
    (declaration) => declaration.replace(/@keyframes\s+/, ""),
  );

  assert.deepEqual(keyframeNames.toSorted(), [
    "environment-botanical-drift",
    "environment-warm-reflection-drift",
    "environment-window-light-breathe",
  ]);
});

test("environment semantic tokens extend the Table without changing Card colors", async () => {
  const tokens = await readProjectFile("styles/tokens.css");

  for (const declaration of [
    "--editorial-environment-light-opacity: 0.42;",
    "--editorial-environment-ambient-opacity: 0.24;",
    "--editorial-environment-botanical-opacity: 0.08;",
    "--editorial-environment-arc-opacity: 0.3;",
    "--editorial-environment-reflection-opacity: 0.14;",
    "--editorial-environment-asset-opacity: 1;",
    "--editorial-environment-portrait-position: 50% 50%;",
    "--editorial-environment-landscape-position: 50% 46%;",
  ]) {
    assert.ok(tokens.includes(declaration), `Missing token: ${declaration}`);
  }

  assert.match(tokens, /--color-card-back:\s*var\(--color-navy-900\)/);
  assert.match(tokens, /--color-question-face:\s*var\(--color-ivory-100\)/);
});

test("asset gate emits no missing URL while retaining the four-file future contract", async () => {
  const [html, css, assetPresence] = await Promise.all([
    readProjectFile("index.html"),
    readOptionalProjectFile("styles/environment.css"),
    Promise.all(FORMAL_ASSET_PATHS.map(pathExists)),
  ]);
  const assetCount = assetPresence.filter(Boolean).length;

  assert.ok(assetCount === 0 || assetCount === 4);

  if (assetCount === 0) {
    assert.doesNotMatch(
      `${html}\n${css ?? ""}`,
      /editorial-tabletop-(portrait|landscape)\.(avif|webp)/,
    );
    assert.doesNotMatch(html, /<link[^>]+rel="preload"[^>]+assets\/backgrounds/i);
    assert.doesNotMatch(html, /data-editorial-environment-asset/);
  } else {
    assert.match(html, /type="image\/avif"[\s\S]*type="image\/webp"/);
  }
});

test("environment integration adds no JavaScript runtime owner", async () => {
  const [mainSource, domSource] = await Promise.all([
    readProjectFile("src/main.js"),
    readProjectFile("src/ui/dom.js"),
  ]);

  assert.doesNotMatch(
    `${mainSource}\n${domSource}`,
    /editorialEnvironment|data-editorial-environment|environmentRuntime/i,
  );
});
