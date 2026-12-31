import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

/*
 * The production deployment allowlist.
 *
 * The site is published by Cloudflare Pages, which runs `npm run build:release`
 * and serves dist/ only. tools/build-release.mjs owns the allowlist and
 * assembles that directory; these tests import the same definition so the
 * contract and the builder cannot drift apart.
 *
 * Directory entries are recursive.
 */
import {
  ARTIFACT_ALLOWLIST,
  ARTIFACT_DENYLIST,
  isAllowlisted,
  withoutCanonical,
  withoutFeedbackLink,
} from "../tools/build-release.mjs";

/*
 * A sub-path base, used as a robustness probe rather than a deployment target.
 *
 * Cloudflare Pages serves this project at the root of its own hostname, so a
 * sub-path is not the shipping shape. Resolving every production reference
 * against one anyway proves the app carries no root-absolute paths and makes
 * no origin-root assumptions, which is the property that actually matters and
 * is the strictest way to test for it.
 */
const SUBPATH_PROBE_BASE = "https://example.invalid/conversation-card-game/";

/* Outstanding release work lives here, never in shipped markup. */
const RELEASE_DOC = "docs/release-gap-analysis-2026-08-04.md";

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

async function readProjectFile(relativePath) {
  return readFile(projectUrl(relativePath), "utf8");
}

async function exists(relativePath) {
  try {
    await access(projectUrl(relativePath));
    return true;
  } catch {
    return false;
  }
}


/* Every href/src the production document loads. */
function collectDocumentReferences(html) {
  return [
    ...withoutFeedbackLink(withoutCanonical(html)).matchAll(/(?:href|src)="([^"]+)"/g),
  ].map((match) => match[1]);
}

/* Walks the production ES module graph from the entry point. */
async function collectModuleGraph(entry) {
  const seen = new Set();
  const queue = [entry];
  const edges = [];

  while (queue.length > 0) {
    const current = queue.pop();

    if (seen.has(current)) {
      continue;
    }

    seen.add(current);

    const source = await readProjectFile(current);
    const specifiers = [
      ...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g),
    ].map((match) => match[1]);

    for (const specifier of specifiers) {
      if (!specifier.startsWith(".")) {
        continue;
      }

      const resolved = path
        .posix
        .normalize(path.posix.join(path.posix.dirname(current), specifier));

      edges.push({ from: current, to: resolved });
      queue.push(resolved);
    }
  }

  return { modules: [...seen], edges };
}

test("every allowlisted artifact path exists in the repository", async () => {
  for (const file of ARTIFACT_ALLOWLIST.files) {
    assert.ok(await exists(file), `Missing allowlisted file: ${file}`);
  }

  for (const directory of ARTIFACT_ALLOWLIST.directories) {
    assert.ok(
      await exists(directory),
      `Missing allowlisted directory: ${directory}`,
    );
  }

  // The GSAP licence notice must ship beside the runtime it describes.
  assert.ok(await exists("assets/vendor/gsap/gsap.min.js"));
  assert.ok(await exists("assets/vendor/gsap/LICENSE.txt"));
  assert.ok(await exists("assets/vendor/gsap/SOURCE.txt"));
});

test("the denylist and the allowlist never overlap", () => {
  for (const denied of ARTIFACT_DENYLIST) {
    assert.equal(
      isAllowlisted(denied),
      false,
      `${denied} must never be deployable`,
    );
    assert.equal(isAllowlisted(`${denied}/anything.txt`), false);
  }

  // Spot-check the specific internal material that must never ship.
  for (const internal of [
    "tests/manual/v1-browser-qa.md",
    "tests/manual/screenshots/2026-08-03-home-hero-product-390x844.png",
    "docs/references/home-editorial-reference.png",
    "docs/release-gap-analysis-2026-08-04.md",
    "tools/dev-server.mjs",
  ]) {
    assert.equal(
      isAllowlisted(internal),
      false,
      `${internal} must never be deployable`,
    );
  }
});

test("every document reference resolves inside the artifact", async () => {
  const html = await readProjectFile("index.html");
  const references = collectDocumentReferences(html);

  assert.ok(references.length > 0);

  for (const reference of references) {
    assert.ok(
      reference.startsWith("./"),
      `${reference} must be a document-relative path`,
    );

    const target = reference.replace(/^\.\//, "");

    assert.ok(
      isAllowlisted(target),
      `${reference} points outside the deployment allowlist`,
    );
    assert.ok(await exists(target), `${reference} does not exist`);
  }
});

test("the production module graph stays inside the artifact", async () => {
  const { modules, edges } = await collectModuleGraph("src/main.js");

  assert.ok(modules.length > 10, "expected the full production module graph");

  for (const module of modules) {
    assert.ok(
      isAllowlisted(module),
      `${module} is reachable from main.js but is not deployable`,
    );
    assert.ok(await exists(module), `${module} does not exist`);
  }

  for (const edge of edges) {
    assert.ok(
      !edge.to.includes("tests/") && !edge.to.includes("tools/"),
      `${edge.from} imports non-deployable ${edge.to}`,
    );
  }
});

test("the runtime data request stays inside the artifact", async () => {
  const [main, repository] = await Promise.all([
    readProjectFile("src/main.js"),
    readProjectFile("src/data/questionRepository.js"),
  ]);

  for (const source of [main, repository]) {
    // Data requests only; `./data/questionRepository.js` is a module import
    // and is covered by the module-graph test instead.
    for (const [, url] of source.matchAll(/["'](\.\/data\/[^"']+\.json)["']/g)) {
      const target = url.replace(/^\.\//, "");

      assert.ok(isAllowlisted(target), `${url} is not deployable`);
      assert.ok(await exists(target), `${url} does not exist`);
    }
  }

  assert.match(main, /\.\/data\/questions\.json/);
});

test("no production reference assumes it is served from an origin root", async () => {
  const html = await readProjectFile("index.html");
  const references = collectDocumentReferences(html);
  const { modules } = await collectModuleGraph("src/main.js");
  const base = new URL(SUBPATH_PROBE_BASE);
  const candidates = [
    ...references,
    "./data/questions.json",
    ...modules.map((module) => `./${module}`),
  ];

  for (const candidate of candidates) {
    const resolved = new URL(candidate, base);

    assert.equal(resolved.origin, base.origin);
    assert.ok(
      resolved.pathname.startsWith(base.pathname),
      `${candidate} escapes the project sub-path (${resolved.pathname})`,
    );
  }

  // A root-absolute path would break the moment the site is not at the origin
  // root, so production must never contain one.
  assert.doesNotMatch(html, /(?:href|src)="\/[^/]/);
});

test("production loads nothing from a remote origin", async () => {
  const html = await readProjectFile("index.html");
  const { modules } = await collectModuleGraph("src/main.js");
  const styles = [
    "tokens", "base", "tabletop", "environment",
    "card", "home", "table", "controls", "motion",
  ];

  assert.doesNotMatch(withoutFeedbackLink(withoutCanonical(html)), /(?:href|src)="https?:/);

  for (const name of styles) {
    const css = await readProjectFile(`styles/${name}.css`);

    assert.doesNotMatch(css, /https?:|@import/, `styles/${name}.css`);
  }

  for (const module of modules) {
    const source = await readProjectFile(module);

    // The SVG namespace constant is the only permitted http string.
    assert.doesNotMatch(
      source,
      /https?:\/\/(?!www\.w3\.org)/,
      `${module} reaches a remote origin`,
    );
  }
});

test("theme-color matches the rendered page background token", async () => {
  const [html, tokens] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("styles/tokens.css"),
  ]);
  const themeColor = html.match(
    /<meta\s+name="theme-color"\s+content="(#[0-9A-Fa-f]{6})"/,
  );

  assert.ok(themeColor, "Expected a theme-color meta");

  const pageToken = tokens.match(
    /--color-page:\s*var\(([^)]+)\)/,
  );

  assert.ok(pageToken, "Expected --color-page to alias a palette token");

  const resolved = tokens.match(
    new RegExp(`${pageToken[1].trim()}:\\s*(#[0-9A-Fa-f]{6})`),
  );

  assert.ok(resolved, "Expected the aliased token to resolve to a hex value");
  assert.equal(
    themeColor[1].toUpperCase(),
    resolved[1].toUpperCase(),
    "theme-color must track the rendered page background",
  );
});

test("the document carries release and Kuanyu Studio authorship metadata", async () => {
  const html = await readProjectFile("index.html");

  assert.match(html, /<html\s+lang="zh-Hant">/);
  assert.match(html, /<meta\s+charset="UTF-8"/);
  assert.match(
    html,
    /<meta\s+name="viewport"\s+content="width=device-width, initial-scale=1, viewport-fit=cover"/,
  );
  assert.match(html, /<meta\s+name="color-scheme"\s+content="light"/);
  assert.match(
    html,
    /<meta\s+name="author"\s+content="Kuanyu Studio"/,
    "the production document must identify its studio",
  );
  assert.match(
    html,
    /<meta\s+name="copyright"\s+content="© 2026 Kuanyu Studio\. All rights reserved\."/,
    "the production document must carry the approved copyright notice",
  );

  const description = html.match(
    /<meta\s+name="description"\s+content="([^"]+)"/,
  );

  assert.ok(description, "Expected a description meta");

  const text = description[1];

  assert.ok(
    text.length >= 40 && text.length <= 160,
    `description is ${text.length} characters, expected 40-160`,
  );
  assert.doesNotMatch(
    text,
    /TODO|PENDING|TBD|XXX|placeholder|Lorem/i,
    "description must be real copy, not a placeholder",
  );

  // The approved title stays untouched.
  assert.match(
    html,
    /<title>我們還沒聊過 \| Stories We Never Asked<\/title>/,
  );
});

/* Absence checks must look at real markup, not at the pending-work comment. */
function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

test("canonical names the official address while og:url and og:image stay pending", async () => {
  const html = await readProjectFile("index.html");
  const markup = stripComments(html);

  for (const property of ["og:url", "og:image"]) {
    assert.doesNotMatch(
      markup,
      new RegExp(`property="${property}"`),
      `${property} is still pending`,
    );
  }

  // The old pages.dev address still serves the game, so each page names its
  // official address for search engines.
  for (const [page, url] of [
    ["index.html", "https://cards.kuanyu.app/"],
    ["privacy.html", "https://cards.kuanyu.app/privacy"],
  ]) {
    const links = stripComments(await readProjectFile(page)).match(
      /<link[^>]+rel="canonical"[^>]*>/g,
    );
    assert.deepEqual(
      links,
      [`<link rel="canonical" href="${url}" />`],
      `${page} must declare exactly one canonical URL`,
    );
  }

  // The outstanding work is tracked in the release document, not in shipped
  // markup, so production HTML must stay free of pending-work commentary.
  assert.doesNotMatch(html, /RELEASE PENDING|TODO|FIXME/);

  const release = await readProjectFile(RELEASE_DOC);

  for (const outstanding of [
    "canonical", "og:url", "og:image", "sitemap.xml",
  ]) {
    assert.ok(
      release.includes(outstanding),
      `${RELEASE_DOC} must record the pending item ${outstanding}`,
    );
  }
});

test("social metadata does not replace the product name with the studio name", async () => {
  const markup = stripComments(await readProjectFile("index.html"));

  // The studio owns the work but is not the app's product name.
  assert.doesNotMatch(markup, /property="og:site_name"/);
  assert.match(markup, /<title>我們還沒聊過 \| Stories We Never Asked<\/title>/);
});

test("the public site allows search indexing", async () => {
  const html = await readProjectFile("index.html");
  const robots = stripComments(html).match(
    /<meta\s+name="robots"\s+content="([^"]+)"/,
  );

  assert.ok(robots, "Expected a robots meta");
  assert.equal(robots[1], "index, follow");

  assert.doesNotMatch(html, /noindex/);

  // One indexable page needs neither file, and a stray robots.txt could block it.
  assert.equal(await exists("sitemap.xml"), false);
  assert.equal(await exists("robots.txt"), false);
});

/* ------------------------------------------------------------------ *
 * R-2  Licensing
 * ------------------------------------------------------------------ */

const COPYRIGHT_HOLDER = "Kuanyu Studio";
const COPYRIGHT_NOTICE = "© 2026 Kuanyu Studio. All rights reserved.";
const LEGACY_COPYRIGHT_HOLDER = /Copyright © 2026 Gary|\bGary, the copyright holder\b/;

test("LICENSE.md reserves first-party rights and nothing else", async () => {
  const license = await readProjectFile("LICENSE.md");

  assert.ok(license.includes(COPYRIGHT_NOTICE));

  // The licence must state what it covers and, critically, what it does not.
  assert.match(license, /first-party/i);
  assert.match(
    license,
    /NOTICE\.md/,
    "the licence must hand third-party material off to NOTICE.md",
  );
  assert.match(
    license,
    /third-party/i,
    "the licence must carve out third-party components",
  );

  // This is deliberately not an open-source licence.
  assert.doesNotMatch(
    license,
    /\bMIT\b|Apache License|GPL|BSD|Mozilla Public|permission is hereby granted, free of charge/i,
    "the project is All Rights Reserved, not open source",
  );

  assert.doesNotMatch(license, LEGACY_COPYRIGHT_HOLDER);
});

test("NOTICE.md attributes GSAP without claiming it", async () => {
  const notice = await readProjectFile("NOTICE.md");

  assert.match(notice, /GSAP/);
  assert.match(notice, /GreenSock/i, "GSAP's owner must be credited");
  assert.match(notice, /3\.12\.5/, "the vendored version must be pinned");

  // The preserved upstream files must be pointed at, not summarised away.
  assert.match(notice, /assets\/vendor\/gsap\/LICENSE\.txt/);
  assert.match(notice, /assets\/vendor\/gsap\/SOURCE\.txt/);

  // The holder must be explicitly disclaimed as GSAP's owner. Markdown line
  // wrapping is not meaningful here, so compare against flowed text.
  const prose = notice.replace(/\*\*/g, "").replace(/\s+/g, " ");

  assert.match(
    prose,
    new RegExp(`${COPYRIGHT_HOLDER}[^.]*(?:does not own|no ownership|not owned)`, "i"),
    "NOTICE.md must disclaim ownership of the third-party runtime",
  );

  assert.doesNotMatch(notice, LEGACY_COPYRIGHT_HOLDER);
});

test("the vendored GSAP licence and provenance survive verbatim", async () => {
  const [license, source] = await Promise.all([
    readProjectFile("assets/vendor/gsap/LICENSE.txt"),
    readProjectFile("assets/vendor/gsap/SOURCE.txt"),
  ]);

  assert.match(license, /GreenSock/i);
  assert.match(source, /3\.12\.5/);

  // Neither upstream file may be rewritten to name this project's holder.
  assert.doesNotMatch(license, /Kuanyu Studio/);
});

/* ------------------------------------------------------------------ *
 * R-3  Web App manifest
 * ------------------------------------------------------------------ */

const WORK_TITLE = "我們還沒聊過";
const WORK_SUBTITLE = "Stories We Never Asked";

async function readManifest() {
  return JSON.parse(await readProjectFile("manifest.webmanifest"));
}

test("the manifest keeps the work title separate from the studio name", async () => {
  const manifest = await readManifest();

  assert.equal(manifest.name, WORK_TITLE);
  assert.equal(manifest.short_name, WORK_TITLE);
  assert.equal(manifest.lang, "zh-Hant");

  assert.ok(
    manifest.description.includes(WORK_SUBTITLE),
    "the English subtitle belongs in the description, not the name",
  );

  assert.doesNotMatch(JSON.stringify(manifest), /Kuanyu Studio/);
});

test("the manifest resolves correctly even below an origin root", async () => {
  const manifest = await readManifest();
  const manifestUrl = new URL("manifest.webmanifest", SUBPATH_PROBE_BASE);

  for (const key of ["start_url", "scope"]) {
    assert.ok(
      manifest[key].startsWith("./"),
      `${key} must be manifest-relative, got ${manifest[key]}`,
    );

    const resolved = new URL(manifest[key], manifestUrl);

    assert.equal(resolved.href, SUBPATH_PROBE_BASE, `${key} must resolve to the site root`);
  }
});

test("the manifest colours track the shipped page", async () => {
  const [manifest, html] = await Promise.all([
    readManifest(),
    readProjectFile("index.html"),
  ]);
  const themeColor = html.match(
    /<meta\s+name="theme-color"\s+content="(#[0-9A-Fa-f]{6})"/,
  );

  assert.equal(manifest.theme_color.toUpperCase(), "#E6DACA");
  assert.equal(
    manifest.theme_color.toUpperCase(),
    themeColor[1].toUpperCase(),
    "manifest and document must not disagree about the theme colour",
  );

  // The splash colour must match the first paint, or install shows a flash.
  assert.equal(manifest.background_color.toUpperCase(), "#E6DACA");
});

test("the manifest declares a display mode that suits a single-screen game", async () => {
  const manifest = await readManifest();

  assert.ok(
    ["standalone", "minimal-ui"].includes(manifest.display),
    `display must be an app-like mode, got ${manifest.display}`,
  );

  // `fullscreen` would hide the OS status bar and swallow the safe-area insets
  // the layout depends on.
  assert.notEqual(manifest.display, "fullscreen");
});

test("the manifest never points at an icon that does not exist", async () => {
  const manifest = await readManifest();
  const icons = manifest.icons ?? [];

  for (const icon of icons) {
    const target = icon.src.replace(/^\.\//, "");

    assert.ok(isAllowlisted(target), `${icon.src} is not deployable`);
    assert.ok(await exists(target), `${icon.src} does not exist`);
  }

  // Every remaining URL-valued field must resolve to a real file too.
  for (const [key, value] of Object.entries(manifest)) {
    if (typeof value !== "string" || !value.startsWith("./") || value === "./") {
      continue;
    }

    assert.ok(await exists(value.replace(/^\.\//, "")), `${key} -> ${value}`);
  }
});

test("the document links the manifest and no service worker is registered", async () => {
  const html = await readProjectFile("index.html");
  const { modules } = await collectModuleGraph("src/main.js");

  assert.match(
    stripComments(html),
    /<link\s+rel="manifest"\s+href="\.\/manifest\.webmanifest"/,
  );

  assert.doesNotMatch(html, /serviceWorker|sw\.js/i);
  assert.equal(await exists("sw.js"), false);
  assert.equal(await exists("service-worker.js"), false);

  for (const module of modules) {
    assert.doesNotMatch(
      await readProjectFile(module),
      /serviceWorker/,
      `${module} must not register a service worker`,
    );
  }
});

/* ------------------------------------------------------------------ *
 * R-5  README
 * ------------------------------------------------------------------ */

test("the README covers every public section without leaking internals", async () => {
  const readme = await readProjectFile("README.md");

  for (const heading of [
    WORK_TITLE,
    WORK_SUBTITLE,
    "功能特色",
    "技術架構",
    "本機啟動",
    "測試",
    "部署",
    "PENDING",
    "授權",
  ]) {
    assert.ok(readme.includes(heading), `README is missing: ${heading}`);
  }

  // The deck-depletion behaviour is a shipped feature and must be documented.
  assert.match(readme, /牌堆/);
  assert.match(readme, /8/, "the proxy count is part of the described feature");

  // Licence and third-party notice must be discoverable from the README.
  assert.match(readme, /LICENSE\.md/);
  assert.match(readme, /NOTICE\.md/);
  assert.ok(readme.includes(COPYRIGHT_NOTICE));
  assert.doesNotMatch(readme, LEGACY_COPYRIGHT_HOLDER);
});

test("package metadata names Kuanyu Studio without renaming the app", async () => {
  const packageManifest = JSON.parse(await readProjectFile("package.json"));

  assert.equal(packageManifest.name, "conversation-card-game");
  assert.equal(packageManifest.author, COPYRIGHT_HOLDER);
});

test("the README leaks no local paths or internal QA material", async () => {
  const readme = await readProjectFile("README.md");

  // No Windows drive letters, no home directories, no UNC paths.
  assert.doesNotMatch(readme, /[A-Za-z]:\\/);
  assert.doesNotMatch(readme, /\/Users\/|\/home\/|C:\/|\\\\/);
  assert.doesNotMatch(readme, /E:\s*\\?Codex/i);

  // Internal-only material stays internal.
  for (const internal of [
    "v1-browser-qa",
    "docs/references",
    "release-gap-analysis",
    "visual-redesign-protected-hashes",
    "tests/manual",
  ]) {
    assert.ok(
      !readme.includes(internal),
      `README must not expose internal material: ${internal}`,
    );
  }

  // And no invented deployment URL.
  assert.doesNotMatch(readme, /https:\/\/[a-z0-9-]+\.github\.io/i);
});

test("the licensing and manifest files reach the artifact", async () => {
  for (const shipped of [
    "LICENSE.md",
    "NOTICE.md",
    "manifest.webmanifest",
    "assets/vendor/gsap/LICENSE.txt",
    "assets/vendor/gsap/SOURCE.txt",
  ]) {
    assert.ok(isAllowlisted(shipped), `${shipped} must ship with the site`);
    assert.ok(await exists(shipped));
  }

  // The README is repository documentation, not site content.
  assert.equal(isAllowlisted("README.md"), false);
});
