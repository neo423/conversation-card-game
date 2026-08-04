import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const BOTANICAL_BASE_ROTATION = -7;
const BOTANICAL_ROTATION_CEILING = 0.25;
const BOTANICAL_X_CEILING = 4;
const BOTANICAL_Y_CEILING = 3;
const LIGHT_BASE_OPACITY = 0.42;
const LIGHT_OPACITY_CEILING = 0.015;
const REFLECTION_BASE_OPACITY = 0.14;
const REFLECTION_OPACITY_CEILING = 0.02;
const REFLECTION_X_CEILING = 2;

const CYCLES = Object.freeze([
  Object.freeze({
    keyframes: "environment-botanical-drift",
    selector: ".editorial-environment__botanical-shadow",
    duration: "18s",
  }),
  Object.freeze({
    keyframes: "environment-window-light-breathe",
    selector: ".editorial-environment__light",
    duration: "16s",
  }),
  Object.freeze({
    keyframes: "environment-warm-reflection-drift",
    selector: ".editorial-environment__reflection",
    duration: "20s",
  }),
]);

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function readBlockAt(source, open) {
  let depth = 0;

  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") {
      depth += 1;
    } else if (source[index] === "}") {
      depth -= 1;

      if (depth === 0) {
        return source.slice(open + 1, index);
      }
    }
  }

  throw new Error("Unbalanced CSS block");
}

/*
 * Resolves the standalone rule for a selector. A selector that also
 * appears as the final entry of a shared selector list must not resolve
 * to that shared rule, so only occurrences that begin a rule are used.
 */
function extractBlock(source, header) {
  let start = source.indexOf(header);

  while (start >= 0) {
    const preceding = source.slice(0, start).trimEnd().at(-1) ?? "";

    if (preceding !== ",") {
      return readBlockAt(source, source.indexOf("{", start));
    }

    start = source.indexOf(header, start + 1);
  }

  throw new Error(`Expected a standalone rule for ${header}`);
}

function withinCeiling(value, base, ceiling) {
  return Number(Math.abs(value - base).toFixed(6)) <= ceiling;
}

function parseStops(block) {
  const stops = [];
  const pattern = /([\d.]+)%\s*\{([^}]*)\}/g;
  let match = pattern.exec(block);

  while (match !== null) {
    stops.push({ at: Number(match[1]), body: match[2] });
    match = pattern.exec(block);
  }

  return stops;
}

function readOpacity(body) {
  const match = body.match(/opacity:\s*(-?[\d.]+)/);
  return match ? Number(match[1]) : null;
}

function readTranslate(body) {
  const match = body.match(
    /translate3d\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/,
  );

  return match
    ? { x: Number(match[1]), y: Number(match[2]), z: Number(match[3]) }
    : null;
}

function readRotation(body) {
  const match = body.match(/rotate\(\s*(-?[\d.]+)deg\s*\)/);
  return match ? Number(match[1]) : null;
}

function collectRulesWithAnimation(source) {
  const rules = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match = pattern.exec(source);

  while (match !== null) {
    if (/animation(?:-name)?\s*:/.test(match[2])) {
      rules.push({
        selector: match[1].replace(/\/\*[\s\S]*?\*\//g, "").trim(),
        body: match[2],
      });
    }

    match = pattern.exec(source);
  }

  return rules;
}

test("environment declares the three approved independent micro-motion cycles", async () => {
  const environment = await readProjectFile("styles/environment.css");
  const durations = new Set();

  for (const cycle of CYCLES) {
    const keyframeMatches =
      environment.match(
        new RegExp(`@keyframes\\s+${cycle.keyframes}\\b`, "g"),
      ) ?? [];

    assert.equal(
      keyframeMatches.length,
      1,
      `Expected exactly one @keyframes ${cycle.keyframes}`,
    );

    const rule = extractBlock(environment, `${cycle.selector} {`);

    assert.match(
      rule,
      new RegExp(`animation:[^;]*${cycle.keyframes}`),
      `${cycle.selector} must run ${cycle.keyframes}`,
    );
    assert.match(rule, /animation:[^;]*infinite/);
    assert.match(
      rule,
      new RegExp(`animation:[^;]*var\\(--environment-[a-z-]+-duration\\)`),
    );
    durations.add(cycle.duration);
  }

  const shell = extractBlock(environment, ".app-shell {");

  assert.match(shell, /--environment-botanical-duration:\s*18s\s*;/);
  assert.match(shell, /--environment-window-light-duration:\s*16s\s*;/);
  assert.match(shell, /--environment-warm-reflection-duration:\s*20s\s*;/);
  assert.equal(durations.size, 3, "each layer needs a distinct period");
});

test("botanical drift stays inside the approved amplitude ceiling", async () => {
  const environment = await readProjectFile("styles/environment.css");
  const stops = parseStops(
    extractBlock(environment, "@keyframes environment-botanical-drift"),
  );

  assert.ok(stops.length >= 4, "expected asymmetric multi-stop keyframes");

  for (const stop of stops) {
    const translate = readTranslate(stop.body);
    const rotation = readRotation(stop.body);

    assert.ok(translate, `missing translate3d at ${stop.at}%`);
    assert.ok(rotation !== null, `missing rotate at ${stop.at}%`);
    assert.ok(
      withinCeiling(translate.x, 0, BOTANICAL_X_CEILING),
      `x ${translate.x}px exceeds ${BOTANICAL_X_CEILING}px`,
    );
    assert.ok(
      withinCeiling(translate.y, 0, BOTANICAL_Y_CEILING),
      `y ${translate.y}px exceeds ${BOTANICAL_Y_CEILING}px`,
    );
    assert.equal(translate.z, 0);
    assert.ok(
      withinCeiling(
        rotation,
        BOTANICAL_BASE_ROTATION,
        BOTANICAL_ROTATION_CEILING,
      ),
      `rotation ${rotation}deg leaves the approved band`,
    );
    assert.equal(readOpacity(stop.body), null, "botanical opacity is static");
  }

  assert.equal(stops.at(0).at, 0);
  assert.equal(stops.at(-1).at, 100);
  assert.deepEqual(
    readTranslate(stops.at(0).body),
    readTranslate(stops.at(-1).body),
    "the cycle must loop without a snap",
  );
  assert.equal(
    readRotation(stops.at(0).body),
    readRotation(stops.at(-1).body),
  );
});

test("window light breathes within the approved opacity band and never moves", async () => {
  const environment = await readProjectFile("styles/environment.css");
  const block = extractBlock(
    environment,
    "@keyframes environment-window-light-breathe",
  );
  const stops = parseStops(block);

  assert.ok(stops.length >= 3);
  assert.doesNotMatch(block, /transform|translate|scale|rotate/);

  for (const stop of stops) {
    const opacity = readOpacity(stop.body);

    assert.ok(opacity !== null, `missing opacity at ${stop.at}%`);
    assert.ok(
      withinCeiling(opacity, LIGHT_BASE_OPACITY, LIGHT_OPACITY_CEILING),
      `opacity ${opacity} leaves the ±${LIGHT_OPACITY_CEILING} band`,
    );
  }

  assert.equal(readOpacity(stops.at(0).body), readOpacity(stops.at(-1).body));
});

test("warm reflection stays inside its opacity and drift ceilings", async () => {
  const environment = await readProjectFile("styles/environment.css");
  const stops = parseStops(
    extractBlock(
      environment,
      "@keyframes environment-warm-reflection-drift",
    ),
  );

  assert.ok(stops.length >= 3);

  for (const stop of stops) {
    const opacity = readOpacity(stop.body);
    const translate = readTranslate(stop.body);

    assert.ok(opacity !== null, `missing opacity at ${stop.at}%`);
    assert.ok(translate, `missing translate3d at ${stop.at}%`);
    assert.ok(
      withinCeiling(
        opacity,
        REFLECTION_BASE_OPACITY,
        REFLECTION_OPACITY_CEILING,
      ),
      `opacity ${opacity} leaves the ±${REFLECTION_OPACITY_CEILING} band`,
    );
    assert.ok(
      withinCeiling(translate.x, 0, REFLECTION_X_CEILING),
      `x ${translate.x}px exceeds ${REFLECTION_X_CEILING}px`,
    );
    assert.equal(translate.y, 0, "reflection must not drift vertically");
    assert.equal(readRotation(stop.body), null);
  }

  assert.equal(readOpacity(stops.at(0).body), readOpacity(stops.at(-1).body));
  assert.deepEqual(
    readTranslate(stops.at(0).body),
    readTranslate(stops.at(-1).body),
  );
});

test("micro-motion animates only transform and opacity on decorative layers", async () => {
  const environment = await readProjectFile("styles/environment.css");
  const animatedSelectors = collectRulesWithAnimation(environment)
    .map((rule) => rule.selector)
    .sort();

  assert.deepEqual(
    animatedSelectors,
    CYCLES.map((cycle) => cycle.selector).sort(),
    "only the three decorative environment layers may animate",
  );

  for (const cycle of CYCLES) {
    const block = extractBlock(environment, `@keyframes ${cycle.keyframes}`);

    assert.doesNotMatch(
      block,
      /filter|background|inset|width|height|margin|padding|box-shadow|border|top|left|right|bottom|z-index/i,
      `${cycle.keyframes} may only change transform and opacity`,
    );
  }

  assert.doesNotMatch(environment, /will-change\s*:/i);
  assert.doesNotMatch(
    environment,
    /https?:|data:image|url\(|image-set\(|canvas|webgl|video/i,
  );
  assert.match(
    environment,
    /\.editorial-environment\s*\{[\s\S]*?pointer-events:\s*none\s*;/,
  );
  assert.doesNotMatch(
    environment,
    /@keyframes[^{]*\{[\s\S]*?\.card-|animation:[^;]*;\s*\}[\s\S]*?\.card-root[^{]*\{[^}]*animation/i,
  );
});

test("environment micro-motion never targets Card or screen presentation", async () => {
  const environment = await readProjectFile("styles/environment.css");

  for (const rule of collectRulesWithAnimation(environment)) {
    assert.doesNotMatch(
      rule.selector,
      /\.card-|\.home-card-stack|\[data-screen|\.screen\b|\.game-table/,
      `${rule.selector} must not own Card or screen motion`,
    );
  }

  const home = await readProjectFile("styles/home.css");
  const homeIdleMatches = home.match(/@keyframes\s+home-hero-idle\b/g) ?? [];

  assert.equal(
    homeIdleMatches.length,
    1,
    "Task 3 remains the sole owner of the Home Hero idle cycle",
  );
  assert.doesNotMatch(home, /@keyframes\s+environment-/);
});

test("Reduced Motion completely stops the environment layers", async () => {
  const motion = await readProjectFile("styles/motion.css");
  const reduceBlock = motion.match(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*)\}/,
  )?.[1];

  assert.ok(reduceBlock, "expected a reduced-motion media block");

  for (const cycle of CYCLES) {
    assert.ok(
      reduceBlock.includes(cycle.selector),
      `${cycle.selector} must be cancelled under Reduce`,
    );
  }

  const cancellation = reduceBlock.slice(
    reduceBlock.indexOf(".editorial-environment__"),
  );

  assert.match(cancellation, /animation:\s*none\s*!important/);
  assert.match(
    cancellation,
    /\.editorial-environment__botanical-shadow\s*\{[^}]*transform:\s*rotate\(-7deg\)/,
    "the approved static botanical projection must remain",
  );
  assert.match(
    cancellation,
    /\.editorial-environment__reflection\s*\{[^}]*transform:\s*none/,
  );
  assert.match(
    cancellation,
    /opacity:\s*var\(--editorial-environment-light-opacity\)/,
  );
  assert.match(
    cancellation,
    /opacity:\s*var\(--editorial-environment-reflection-opacity\)/,
  );
});

test("environment micro-motion adds no JavaScript or scripting owner", async () => {
  const [mainSource, contextSource, transitionSource, motionSource] =
    await Promise.all([
      readProjectFile("src/main.js"),
      readProjectFile("src/animations/animationContext.js"),
      readProjectFile("src/animations/screenTransition.js"),
      readProjectFile("src/animations/reducedMotion.js"),
    ]);
  const combined = [
    mainSource,
    contextSource,
    transitionSource,
    motionSource,
  ].join("\n");

  for (const cycle of CYCLES) {
    assert.ok(
      !combined.includes(cycle.keyframes),
      `${cycle.keyframes} must stay CSS-only`,
    );
  }

  assert.doesNotMatch(
    combined,
    /editorial-environment|editorialEnvironment/i,
  );
});
