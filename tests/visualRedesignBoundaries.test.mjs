import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import { withoutCanonical, withoutFeedbackLink } from "../tools/build-release.mjs";

const ANIMATION_CONTEXT_METHODS = Object.freeze([
  "discardCard",
  "drawCard",
  "enterDeck",
  "finishImmediately",
  "flipCard",
  "resetDeck",
  "setDragTransform",
  "shuffleDeck",
  "springBack",
]);

const FORMAL_ASSET_PATHS = Object.freeze([
  "assets/backgrounds/editorial-tabletop-portrait.avif",
  "assets/backgrounds/editorial-tabletop-portrait.webp",
  "assets/backgrounds/editorial-tabletop-landscape.avif",
  "assets/backgrounds/editorial-tabletop-landscape.webp",
]);

const FORBIDDEN_ACTIONS = Object.freeze([
  "next",
  "previous",
  "reshuffle",
  "flip",
  "reveal",
  "discard",
  "gyro",
  "reduced",
]);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

async function collectSourceFiles(relativeDirectory) {
  const entries = await readdir(projectUrl(relativeDirectory), {
    withFileTypes: true,
  });
  const files = [];

  for (const entry of entries) {
    const childPath = `${relativeDirectory}/${entry.name}`;

    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(childPath)));
      continue;
    }

    if (entry.name.endsWith(".js")) {
      files.push(childPath);
    }
  }

  return files;
}

test("production never imports a manual fixture or a remote resource", async () => {
  const sources = await collectSourceFiles("src");
  const html = await readProjectFile("index.html");
  const styleFiles = (
    await readdir(projectUrl("styles"))
  ).filter((name) => name.endsWith(".css"));

  assert.ok(sources.length > 0);

  for (const relativePath of sources) {
    const source = await readProjectFile(relativePath);

    assert.doesNotMatch(
      source,
      /tests\/manual|tests\//,
      `${relativePath} must not reference test fixtures`,
    );
    assert.doesNotMatch(
      source,
      /https?:\/\/(?!www\.w3\.org)/,
      `${relativePath} must not reference a remote resource`,
    );
  }

  assert.doesNotMatch(html, /tests\/manual/);
  assert.doesNotMatch(
    withoutFeedbackLink(withoutCanonical(html)),
    /https?:\/\/(?!www\.w3\.org)/,
  );

  for (const name of styleFiles) {
    const source = await readProjectFile(`styles/${name}`);

    assert.doesNotMatch(
      source,
      /https?:|@import|url\(\s*["']?(?:\/\/|https?:)/i,
      `styles/${name} must not load an external resource`,
    );

    // Local project assets are allowed; every url() must stay relative
    // and resolve inside the repository.
    for (const reference of source.match(/url\(\s*["']?([^"')]+)/g) ?? []) {
      const target = reference.replace(/url\(\s*["']?/, "");

      assert.match(
        target,
        /^\.{1,2}\//,
        `styles/${name} may only reference relative local assets`,
      );
    }
  }
});

test("production keeps the exact Card topology and no gameplay navigation controls", async () => {
  const html = await readProjectFile("index.html");
  const homeStart = html.indexOf('data-screen="home"');
  const tableStart = html.indexOf('data-screen="table"');
  const home = html.slice(homeStart, tableStart);

  assert.equal((html.match(/\bdata-deck-proxy\b/g) ?? []).length, 8);
  assert.equal((html.match(/\bdata-active-card-mount\b/g) ?? []).length, 1);
  assert.equal((html.match(/\bdata-home-hero\b/g) ?? []).length, 1);
  assert.equal(
    (html.match(/\bdata-editorial-environment(?=[\s>])/g) ?? []).length,
    1,
  );
  assert.equal((home.match(/<button\b/g) ?? []).length, 2);
  // Start, start-new, Deck, `•••` trigger, its three menu items, 先跳過, error
  // reload, and the two follow-up actions of the finished round.
  assert.equal((html.match(/<button\b/g) ?? []).length, 11);

  for (const action of FORBIDDEN_ACTIONS) {
    assert.doesNotMatch(html, new RegExp(`data-action="${action}"[^-]`));
  }

  assert.doesNotMatch(html, /下一題|上一題|nextButton|reshuffleButton/);

  // 重新洗牌 exists only as a menu item inside the `•••` secondary menu.
  assert.equal((html.match(/重新洗牌/g) ?? []).length, 1);
  assert.match(
    html,
    /role="menu"[\s\S]*role="menuitem"[\s\S]*data-action="menu-reshuffle"/,
  );
  assert.match(html, /data-secondary-menu-mount/);
});

test("Home adds no runtime and production has one of each", async () => {
  const mainSource = await readProjectFile("src/main.js");

  assert.equal(
    (mainSource.match(/createCardGyroFloat\(/g) ?? []).length,
    1,
    "exactly one production Card Motion runtime may exist",
  );
  assert.equal(
    (mainSource.match(/createCardTilt\(/g) ?? []).length,
    1,
  );
  assert.equal(
    (mainSource.match(/bindCardGestures\(/g) ?? []).length,
    1,
  );
  assert.equal(
    (mainSource.match(/matchMedia\(/g) ?? []).length,
    2,
    "main.js owns exactly the reduced-motion and fine-pointer queries",
  );
  assert.equal(
    (mainSource.match(/createDeviceOrientationSource\(/g) ?? []).length,
    1,
  );
  assert.equal(
    (mainSource.match(/activeBootstraps/g) ?? []).length >= 1,
    true,
  );
});

test("AnimationContext still exposes exactly the nine Controller methods", async () => {
  const { createAnimationContext } = await import(
    "../src/animations/animationContext.js"
  );
  const { createFakeGsap } = await import("./helpers/fakeGsap.mjs");
  const fake = createFakeGsap();
  const card = {
    root: { name: "root", ownerDocument: { defaultView: { innerWidth: 390 } } },
    contactShadow: {},
    liftLayer: {},
    floatLayer: {},
    tiltLayer: {},
    inner: {},
    back: {},
    questionFace: {},
  };
  const animations = createAnimationContext({
    gsap: fake.gsap,
    elements: {
      dom: {
        deckMount: {},
        stackCards: Array.from({ length: 8 }, (_, index) => ({ index })),
      },
      card,
    },
    motionQuery: { matches: false },
  });

  assert.deepEqual(Object.keys(animations).sort(), ANIMATION_CONTEXT_METHODS);
  assert.equal(Object.isFrozen(animations), true);
});

test("presentation layers never own domain state or Controller flow", async () => {
  const [render, screenTransition, animationContext] = await Promise.all([
    readProjectFile("src/ui/render.js"),
    readProjectFile("src/animations/screenTransition.js"),
    readProjectFile("src/animations/animationContext.js"),
  ]);

  assert.doesNotMatch(
    render,
    /gsap|timeline|style\.transform|createGameController/i,
  );
  assert.doesNotMatch(
    screenTransition,
    /gameReducer|localGameSession|gameController|questionRepository|GameState/i,
  );
  assert.doesNotMatch(
    animationContext,
    /gameReducer|localGameSession|gameController|questionRepository/i,
  );

  for (const [name, source] of [
    ["render.js", render],
    ["screenTransition.js", screenTransition],
    ["animationContext.js", animationContext],
  ]) {
    assert.doesNotMatch(
      source,
      /remainingIds\s*=|drawnIds\s*=|currentCardId\s*=/,
      `${name} must not mutate domain state`,
    );
  }
});

test("state and animation layers keep their import boundaries", async () => {
  const stateFiles = await collectSourceFiles("src/state");
  const animationFiles = await collectSourceFiles("src/animations");

  for (const relativePath of stateFiles) {
    const source = await readProjectFile(relativePath);

    assert.doesNotMatch(
      source,
      /\bdocument\b|\bwindow\b|\bgsap\b/,
      `${relativePath} must not import DOM or GSAP`,
    );
  }

  for (const relativePath of animationFiles) {
    const source = await readProjectFile(relativePath);

    assert.doesNotMatch(
      source,
      /questionRepository|gameReducer|localGameSession|questions\.json/,
      `${relativePath} must not import question or reducer modules`,
    );
  }
});

test("no second scheduler, ticker, sensor or visibility owner exists", async () => {
  const sources = await collectSourceFiles("src");
  const counters = {
    tickerAdd: 0,
    visibility: 0,
    deviceOrientation: 0,
    requestAnimationFrame: 0,
  };

  for (const relativePath of sources) {
    const source = await readProjectFile(relativePath);

    // Count registrations only; a matching removeEventListener is the
    // cleanup half of the same single owner.
    counters.tickerAdd += (source.match(/ticker\.add\(/g) ?? []).length;
    counters.visibility += (
      source.match(/addEventListener\(\s*\n?\s*["']visibilitychange["']/g) ?? []
    ).length;
    counters.deviceOrientation += (
      source.match(/addEventListener\(\s*\n?\s*["']deviceorientation["']/g) ?? []
    ).length;
    counters.requestAnimationFrame +=
      (source.match(/requestAnimationFrame/g) ?? []).length;
  }

  assert.ok(
    counters.tickerAdd <= 1,
    `expected at most one GSAP ticker owner, found ${counters.tickerAdd}`,
  );
  assert.ok(
    counters.visibility <= 1,
    `expected at most one visibility owner, found ${counters.visibility}`,
  );
  assert.ok(
    counters.deviceOrientation <= 1,
    `expected at most one sensor owner, found ${counters.deviceOrientation}`,
  );
  assert.equal(
    counters.requestAnimationFrame,
    0,
    "production uses the shared GSAP ticker, never a private RAF loop",
  );
});

test("protected gameplay contracts match the recorded Task 1 baseline", async () => {
  const manifest = JSON.parse(
    await readProjectFile("tests/manual/visual-redesign-protected-hashes.json"),
  );
  const entries = Object.entries(manifest.files);

  assert.equal(manifest.algorithm, "SHA-256");
  assert.equal(entries.length, 19);

  for (const [relativePath, expected] of entries) {
    const contents = await readFile(projectUrl(relativePath));
    const actual = createHash("sha256").update(contents).digest("hex");

    assert.equal(
      actual,
      expected,
      `${relativePath} changed since the redesign baseline`,
    );
  }
});

test("the formal asset gate stays all-or-none with no production reference", async () => {
  const [html, environment] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/environment.css"),
  ]);
  const presence = await Promise.all(
    FORMAL_ASSET_PATHS.map(async (relativePath) => {
      try {
        await readFile(projectUrl(relativePath));
        return true;
      } catch (error) {
        if (error?.code === "ENOENT") {
          return false;
        }

        throw error;
      }
    }),
  );
  const presentCount = presence.filter(Boolean).length;

  assert.ok(
    presentCount === 0 || presentCount === 4,
    `formal assets must be all-or-none, found ${presentCount}`,
  );

  if (presentCount === 0) {
    assert.doesNotMatch(
      `${html}\n${environment}`,
      /editorial-tabletop-(portrait|landscape)\.(avif|webp)/,
    );
    assert.doesNotMatch(html, /data-editorial-environment-asset/);
    assert.doesNotMatch(html, /<link[^>]+rel="preload"[^>]+assets\/backgrounds/i);
  } else {
    assert.match(html, /type="image\/avif"[\s\S]*type="image\/webp"/);
  }
});

test("no external font, framework or animation dependency entered production", async () => {
  const [html, packageJson] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("package.json"),
  ]);
  const manifest = JSON.parse(packageJson);
  const styleFiles = (
    await readdir(projectUrl("styles"))
  ).filter((name) => name.endsWith(".css"));

  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies, undefined);
  assert.doesNotMatch(html, /react|vue|svelte|jquery|cdn|unpkg|jsdelivr/i);

  for (const name of styleFiles) {
    const source = await readProjectFile(`styles/${name}`);

    assert.doesNotMatch(
      source,
      /@font-face|fonts\.googleapis|fonts\.gstatic/i,
      `styles/${name} must not load a web font`,
    );
  }

  assert.match(html, /\.\/assets\/vendor\/gsap\/gsap\.min\.js/);
});
