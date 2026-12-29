import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { DECKS } from "../src/data/questionSchema.js";
import { getDom } from "../src/ui/dom.js";

const REQUIRED_SELECTORS = [
  '[data-screen="home"]',
  '[data-screen="table"]',
  '[data-action="start"]',
  "[data-start-label]",
  '[data-action="start-new"]',
  '[data-action="deck"]',
  "[data-deck-mount]",
  "[data-active-card-mount]",
  "[data-discard-region]",
  "[data-progress-text]",
  "[data-status-text]",
  "[data-interaction-hint]",
  "[data-interaction-description]",
  "[data-secondary-menu-mount]",
  '[data-action="secondary-menu"]',
  "[data-secondary-menu]",
  '[data-action="menu-reshuffle"]',
  '[data-action="menu-order"]',
  '[data-action="menu-change-deck"]',
  "[data-deck-picker]",
  '[data-action="skip"]',
  '[data-action="reload"]',
  "[data-game-live-region]",
  "[data-complete-panel]",
  "[data-complete-text]",
  "[data-complete-hint]",
  '[data-action="play-again"]',
  '[data-action="return-home"]',
  "[data-error-panel]",
  "[data-error-text]",
  "[data-home-brand-group]",
  ".home-screen__statement",
  "[data-home-hero]",
  "[data-home-values]",
  "[data-game-header]",
  "[data-hint-region]",
];

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

function createElement(attributes = {}) {
  return {
    getAttribute(name) {
      return attributes[name] ?? null;
    },
  };
}

function createContractDocument({ missingSelector = null, stackCount = 8, deckCount = 3 } = {}) {
  const elements = new Map(
    REQUIRED_SELECTORS.map((selector) => [selector, createElement()]),
  );
  elements.delete(missingSelector);

  const stackCards = Array.from({ length: stackCount }, () =>
    createElement({ "aria-hidden": "true" }),
  );
  const deckOptions = Array.from({ length: deckCount }, () => createElement());

  return {
    querySelector(selector) {
      return elements.get(selector) ?? null;
    },
    querySelectorAll(selector) {
      if (selector === "[data-deck-option]") {
        return deckOptions;
      }

      return selector === "[data-deck-proxy]" ? stackCards : [];
    },
  };
}

test("getDom returns the complete stable production shell contract", () => {
  const documentRef = createContractDocument();
  const dom = getDom(documentRef);

  assert.equal(dom.homeScreen, documentRef.querySelector('[data-screen="home"]'));
  assert.equal(
    dom.tableScreen,
    documentRef.querySelector('[data-screen="table"]'),
  );
  assert.equal(
    dom.startButton,
    documentRef.querySelector('[data-action="start"]'),
  );
  assert.equal(
    dom.deckButton,
    documentRef.querySelector('[data-action="deck"]'),
  );
  assert.equal(dom.deckMount, documentRef.querySelector("[data-deck-mount]"));
  assert.equal(
    dom.activeCardMount,
    documentRef.querySelector("[data-active-card-mount]"),
  );
  assert.equal(
    dom.discardRegion,
    documentRef.querySelector("[data-discard-region]"),
  );
  assert.equal(
    dom.progressText,
    documentRef.querySelector("[data-progress-text]"),
  );
  assert.equal(
    dom.statusText,
    documentRef.querySelector("[data-status-text]"),
  );
  assert.equal(
    dom.interactionHint,
    documentRef.querySelector("[data-interaction-hint]"),
  );
  assert.equal(
    dom.interactionDescription,
    documentRef.querySelector("[data-interaction-description]"),
  );
  assert.equal(
    dom.secondaryMenuMount,
    documentRef.querySelector("[data-secondary-menu-mount]"),
  );
  assert.equal(
    dom.liveRegion,
    documentRef.querySelector("[data-game-live-region]"),
  );
  assert.equal(
    dom.completePanel,
    documentRef.querySelector("[data-complete-panel]"),
  );
  assert.equal(
    dom.errorPanel,
    documentRef.querySelector("[data-error-panel]"),
  );
  assert.equal(
    dom.secondaryMenuTrigger,
    documentRef.querySelector('[data-action="secondary-menu"]'),
  );
  assert.equal(
    dom.secondaryMenu,
    documentRef.querySelector("[data-secondary-menu]"),
  );
  assert.equal(
    dom.reshuffleMenuItem,
    documentRef.querySelector('[data-action="menu-reshuffle"]'),
  );
  assert.equal(
    dom.reloadButton,
    documentRef.querySelector('[data-action="reload"]'),
  );
  assert.equal(
    dom.completeText,
    documentRef.querySelector("[data-complete-text]"),
  );
  assert.equal(
    dom.completeHint,
    documentRef.querySelector("[data-complete-hint]"),
  );
  assert.equal(
    dom.playAgainButton,
    documentRef.querySelector('[data-action="play-again"]'),
  );
  assert.equal(
    dom.returnHomeButton,
    documentRef.querySelector('[data-action="return-home"]'),
  );
  assert.equal(
    dom.errorText,
    documentRef.querySelector("[data-error-text]"),
  );
  assert.equal(dom.stackCards.length, 8);
  assert.ok(
    dom.stackCards.every(
      (stackCard) => stackCard.getAttribute("aria-hidden") === "true",
    ),
  );
});

test("getDom reports the exact selector when a required mount is missing", () => {
  const missingSelector = "[data-active-card-mount]";

  assert.throws(
    () => getDom(createContractDocument({ missingSelector })),
    new Error(`Missing required element: ${missingSelector}`),
  );
});

test("getDom exposes the exact screen-transition target contract", () => {
  const documentRef = createContractDocument();
  const dom = getDom(documentRef);

  assert.equal(
    dom.homeBrand,
    documentRef.querySelector("[data-home-brand-group]"),
  );
  assert.equal(
    dom.homeCopy,
    documentRef.querySelector(".home-screen__statement"),
  );
  assert.equal(dom.homeHero, documentRef.querySelector("[data-home-hero]"));
  assert.equal(
    dom.homeValues,
    documentRef.querySelector("[data-home-values]"),
  );
  assert.equal(
    dom.tableHeader,
    documentRef.querySelector("[data-game-header]"),
  );
  assert.equal(
    dom.hintRegion,
    documentRef.querySelector("[data-hint-region]"),
  );

  assert.throws(
    () => getDom(
      createContractDocument({ missingSelector: "[data-home-brand-group]" }),
    ),
    new Error("Missing required element: [data-home-brand-group]"),
  );
  assert.throws(
    () => getDom(
      createContractDocument({ missingSelector: "[data-hint-region]" }),
    ),
    new Error("Missing required element: [data-hint-region]"),
  );
});

test("Home offers exactly the decks the question set knows", async () => {
  const html = await readProjectFile("index.html");
  const values = [...html.matchAll(/<input\b[^>]*data-deck-option[^>]*>/g)]
    .map(([input]) => {
      assert.match(input, /type="radio"/);
      assert.match(input, /name="deck"/);
      return input.match(/value="([^"]+)"/)[1];
    });

  assert.deepEqual(values, DECKS.map(({ id }) => id));
  assert.equal(getDom(createContractDocument()).deckOptions.length, 3);
  assert.throws(
    () => getDom(createContractDocument({ deckCount: 2 })),
    /exactly 3 deck options/,
  );
});

test("getDom rejects a deck shell that does not contain exactly eight proxies", () => {
  assert.throws(
    () => getDom(createContractDocument({ stackCount: 7 })),
    new Error("Expected exactly 8 deck proxy cards."),
  );
});

test("production HTML exposes the gesture-first shell without QA controls", async () => {
  const html = await readProjectFile("index.html");
  const proxyTags =
    html.match(/<[^>]*data-deck-proxy[^>]*aria-hidden="true"[^>]*>/g) ?? [];

  assert.match(html, /data-screen="table"[^>]*hidden/);
  assert.equal(proxyTags.length, 8);
  assert.doesNotMatch(html, /data-question-id/);
  assert.match(
    html,
    /data-action="deck"[^>]*aria-describedby="table-interaction-description"/,
  );
  assert.match(
    html,
    /id="table-interaction-description"[^>]*data-interaction-description/,
  );
  // Task 21 fills the reserved slot with the approved `•••` trigger and a
  // single menu item; 重新洗牌 lives inside that menu, never as a control.
  assert.match(html, /data-secondary-menu-mount\s*\n?\s*>/);
  assert.match(html, /data-action="secondary-menu"/);
  assert.equal((html.match(/data-action="menu-reshuffle"/g) ?? []).length, 1);

  for (const action of [
    "next",
    "reshuffle",
    "previous",
    "flip",
    "gyro",
    "reduced",
  ]) {
    assert.doesNotMatch(html, new RegExp(`data-action="${action}"[^-]`));
  }

  assert.doesNotMatch(
    html,
    /下一題|上一題|Card Back|Question Face|Gyro toggle|Reduced toggle/,
  );
});

test("production table exposes the compact brand header and stable workspace mounts", async () => {
  const [html, tableStyles, controlStyles, motionStyles] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/table.css"),
    readProjectFile("styles/controls.css"),
    readProjectFile("styles/motion.css"),
  ]);
  const tableMarker = html.indexOf('data-screen="table"');
  const tableStart = html.lastIndexOf("<section", tableMarker);
  const table = html.slice(tableStart);
  const headerStart = table.indexOf("<header");
  const headerEnd = table.indexOf("</header>", headerStart);
  const header = table.slice(headerStart, headerEnd);

  assert.ok(tableStart >= 0);
  assert.match(header, /data-game-header/);
  assert.match(
    header,
    /src="\.\/assets\/icons\/conversation-mark\.svg"[^>]*aria-hidden="true"/,
  );
  assert.match(header, />\s*還沒聊過\s*</);
  assert.doesNotMatch(header, /Stories We Never Asked/i);
  assert.match(header, /data-progress-text/);
  assert.match(header, /data-secondary-menu-mount/);
  assert.match(header, /aria-label="更多選項"[\s\S]*aria-haspopup="menu"/);

  assert.equal((table.match(/\bdata-game-workspace\b/g) ?? []).length, 1);
  assert.equal((table.match(/\bdata-hint-region\b/g) ?? []).length, 1);
  assert.ok(table.indexOf("data-game-workspace") < table.indexOf("data-game-stage"));
  assert.ok(table.indexOf("data-game-stage") < table.indexOf("data-hint-region"));
  const hintStart = table.indexOf("data-hint-region");
  const hintEnd = table.indexOf("</div>", hintStart);
  const hintRegion = table.slice(hintStart, hintEnd);
  for (const selector of [
    "data-status-text",
    "data-interaction-hint",
    "data-interaction-description",
    "data-game-live-region",
  ]) {
    assert.equal((hintRegion.match(new RegExp(`\\b${selector}\\b`, "g")) ?? []).length, 1);
  }
  assert.match(
    hintRegion,
    /class="visually-hidden"[^>]*data-interaction-description/,
  );
  assert.match(
    hintRegion,
    /class="visually-hidden"[^>]*data-game-live-region[^>]*aria-live="polite"[^>]*aria-atomic="true"/s,
  );
  assert.doesNotMatch(hintRegion, /<(?:button|a)\b|\btabindex=/i);
  assert.match(
    controlStyles,
    /\.game-table__secondary-mount\s*\{[^}]*width:\s*var\(--touch-target\)[^}]*min-width:\s*var\(--touch-target\)[^}]*min-height:\s*var\(--touch-target\)/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__secondary-trigger\s*\{[^}]*min-width:\s*var\(--touch-target\)[^}]*min-height:\s*var\(--touch-target\)/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__hint-region\s*\{[^}]*box-sizing:\s*border-box[^}]*padding-block-start:\s*24px[^}]*pointer-events:\s*none[^}]*transition:\s*opacity\s+160ms\s+var\(--ease-standard\)/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__hint-region::before,\s*\.game-table__hint-region::after\s*\{[^}]*content:\s*""[^}]*pointer-events:\s*none/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__hint-region::before\s*\{[^}]*width:\s*clamp\(28px,[^,]+,\s*40px\)[^}]*background:\s*var\(--color-gold-500\)/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__hint-region::after\s*\{[^}]*border:\s*1px\s+solid\s+var\(--color-gold-500\)[^}]*rotate\(45deg\)/s,
  );
  assert.match(
    controlStyles,
    /\.game-table__status,\s*\.game-table__interaction-hint\s*\{[^}]*max-width:\s*28rem[^}]*font-size:\s*clamp\([^}]*line-height:\s*1\.55[^}]*overflow-wrap:\s*anywhere/s,
  );
  assert.doesNotMatch(
    controlStyles,
    /\.game-table__(?:status|interaction-hint)\s*\{[^}]*overflow:\s*hidden/s,
  );
  assert.match(
    tableStyles,
    /--hint-flow-gap:\s*28px/,
  );
  for (const status of [
    "drawing",
    "cardBack",
    "flipping",
    "cardFront",
    "discarding",
  ]) {
    assert.match(
      tableStyles,
      new RegExp(`\\[data-status="${status}"\\]`),
    );
  }
  assert.match(
    tableStyles,
    /--hint-flow-gap:\s*calc\(26px \+ \(var\(--game-card-width\) \* 0\.15\)\)/,
  );
  assert.match(
    controlStyles,
    /@media\s*\(min-width:\s*768px\)[\s\S]*\.game-table__hint-region\s*\{[^}]*min-height:\s*64px/s,
  );
  assert.match(
    motionStyles,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.game-table__hint-region\s*\{[^}]*transition-duration:\s*1ms/s,
  );
  assert.doesNotMatch(
    motionStyles,
    /\.game-table__hint-region\s*\{[^}]*transform\s*:/s,
  );
});

test("production HTML owns one persistent decorative environment outside both screens", async () => {
  const html = await readProjectFile("index.html");
  const matches =
    html.match(/\bdata-editorial-environment(?=[\s>])/g) ?? [];
  const environmentPosition = html.indexOf("data-editorial-environment");
  const homePosition = html.indexOf('data-screen="home"');
  const tablePosition = html.indexOf('data-screen="table"');

  assert.equal(matches.length, 1);
  assert.ok(environmentPosition > html.indexOf('id="app"'));
  assert.ok(environmentPosition < homePosition);
  assert.ok(environmentPosition < tablePosition);
  assert.match(
    html,
    /class="editorial-environment"\s+data-editorial-environment\s+aria-hidden="true"/,
  );
});

test("production Home owns one editorial hierarchy and one visible Start action", async () => {
  const html = await readProjectFile("index.html");
  const homeMarker = html.indexOf('data-screen="home"');
  const homeStart = html.lastIndexOf("<section", homeMarker);
  const tableMarker = html.indexOf('data-screen="table"');
  const tableStart = html.lastIndexOf("<section", tableMarker);
  const home = html.slice(homeStart, tableStart);
  const markers = [
    "data-home-brand-group",
    "data-home-hero",
    "data-home-action",
    "data-home-values",
  ];

  assert.ok(homeStart >= 0 && tableStart > homeStart);
  assert.deepEqual(
    markers.map((marker) => (home.match(new RegExp(marker, "g")) ?? []).length),
    [1, 1, 1, 1],
  );
  assert.deepEqual(
    markers.map((marker) => home.indexOf(marker)),
    markers.map((marker) => home.indexOf(marker)).toSorted((a, b) => a - b),
  );
  // The second button only appears when a saved round is waiting.
  assert.equal((home.match(/<button\b/g) ?? []).length, 2);
  assert.match(home, /data-action="start-new"\s+hidden/);
  assert.equal((home.match(/data-action="start"/g) ?? []).length, 1);
  assert.doesNotMatch(
    home,
    /data-action="(?:next|previous|reshuffle|flip|reveal|discard|gyro|reduced|environment)"/,
  );
  assert.equal(
    (html.match(/\bdata-editorial-environment(?=[\s>])/g) ?? []).length,
    1,
  );
  assert.equal((html.match(/\bdata-deck-proxy\b/g) ?? []).length, 8);
  assert.equal((html.match(/\bdata-active-card-mount\b/g) ?? []).length, 1);
});

test("table styles load before controls and reuse the shared Card contract", async () => {
  const [html, tableStyles, controlStyles] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/table.css"),
    readProjectFile("styles/controls.css"),
  ]);
  const tablePosition = html.indexOf("./styles/table.css");
  const controlsPosition = html.indexOf("./styles/controls.css");

  assert.ok(tablePosition >= 0);
  assert.ok(controlsPosition > tablePosition);
  assert.match(tableStyles, /min-height:\s*100dvh\s*;/);
  assert.match(tableStyles, /\.game-table__stage\s*\{[\s\S]*overflow:\s*visible\s*;/);
  assert.match(tableStyles, /\.table-deck__proxy\s*\{/);
  assert.doesNotMatch(tableStyles, /\.card-back\s*\{/);
  assert.doesNotMatch(controlStyles, /\.card-back\s*\{/);
  assert.doesNotMatch(controlStyles, /toolbar|button-row|next|reshuffle/i);
});
