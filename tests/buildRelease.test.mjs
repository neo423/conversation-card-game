import assert from "node:assert/strict";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ARTIFACT_ALLOWLIST,
  ARTIFACT_DENYLIST,
  BuildError,
  OUTPUT_DIR,
  buildRelease,
  isAllowlisted,
} from "../tools/build-release.mjs";

/*
 * Cloudflare Pages runs `npm run build:release` and publishes dist/ only.
 * tools/build-release.mjs is therefore the sole thing standing between the
 * repository's internal material and the public site, so these tests exercise
 * it end to end — including the failure paths, because a builder that cannot
 * fail is not a gate.
 */

const PROJECT_ROOT = fileURLToPath(new URL("..", import.meta.url));

function tempDir(label) {
  return mkdtempSync(path.join(tmpdir(), `ccg-${label}-`));
}

function readFileSyncText(target) {
  return readFileSync(target, "utf8");
}

/* A throwaway copy of the project's allowlisted material. */
function stageFixture(label) {
  const root = tempDir(label);

  for (const file of ARTIFACT_ALLOWLIST.files) {
    cpSync(path.join(PROJECT_ROOT, file), path.join(root, file));
  }

  for (const directory of ARTIFACT_ALLOWLIST.directories) {
    cpSync(
      path.join(PROJECT_ROOT, directory),
      path.join(root, directory),
      { recursive: true },
    );
  }

  return root;
}

function buildIn(root) {
  return buildRelease({ root, out: path.join(root, OUTPUT_DIR) });
}

function expectFailure(root, matcher) {
  let error;

  try {
    buildIn(root);
  } catch (caught) {
    error = caught;
  }

  assert.ok(error, "expected the build to fail");
  assert.ok(error instanceof BuildError, `expected a BuildError, got ${error}`);
  assert.ok(
    error.problems.some((problem) => matcher.test(problem)),
    `expected a problem matching ${matcher}, got:\n  ${error.problems.join("\n  ")}`,
  );

  /* A failed build must never leave a half-written artifact behind. */
  assert.equal(
    existsSync(path.join(root, OUTPUT_DIR)),
    false,
    "a failed build must not leave an output directory",
  );

  return error;
}

function walk(root, current = "", collected = []) {
  for (const entry of readdirSync(path.join(root, current), { withFileTypes: true })) {
    const relative = current ? `${current}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      walk(root, relative, collected);
    } else {
      collected.push(relative);
    }
  }

  return collected;
}

/* ------------------------------------------------------------------ *
 * The happy path
 * ------------------------------------------------------------------ */

test("the release build produces a clean artifact from the real project", () => {
  /* The real output path, because that is what Cloudflare publishes. */
  const out = path.join(PROJECT_ROOT, OUTPUT_DIR);
  const result = buildRelease({ root: PROJECT_ROOT, out });

  assert.ok(result.fileCount > 40, `only ${result.fileCount} files staged`);
  assert.ok(result.bytes > 0);
  assert.ok(
    result.references > 40,
    `only ${result.references} references verified`,
  );

  /* The builder's own report must match what is on disk. */
  assert.deepEqual(walk(out).sort(), [...result.files].sort());

  /* The entry point and its data must both be there. */
  assert.ok(result.files.includes("index.html"));
  assert.ok(result.files.includes("data/questions.json"));
});

test("every staged file is allowlisted and nothing else is", () => {
  const root = stageFixture("allowlist");

  try {
    const result = buildIn(root);

    for (const file of result.files) {
      assert.ok(isAllowlisted(file), `${file} is not allowlisted`);
    }

    /* Each allowlisted top-level entry is actually represented. */
    for (const file of ARTIFACT_ALLOWLIST.files) {
      assert.ok(result.files.includes(file), `${file} missing from artifact`);
    }

    for (const directory of ARTIFACT_ALLOWLIST.directories) {
      assert.ok(
        result.files.some((file) => file.startsWith(`${directory}/`)),
        `${directory} contributed no files`,
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("internal material never reaches the artifact", () => {
  const root = stageFixture("internal");

  /* Plant the exact material that must never ship, then build. */
  mkdirSync(path.join(root, "tests/manual/screenshots"), { recursive: true });
  mkdirSync(path.join(root, "docs/references"), { recursive: true });
  mkdirSync(path.join(root, "tools"), { recursive: true });
  mkdirSync(path.join(root, ".github/workflows"), { recursive: true });

  writeFileSync(path.join(root, "tests/secret.test.mjs"), "// internal\n");
  writeFileSync(path.join(root, "tests/manual/screenshots/shot.png"), "x");
  writeFileSync(path.join(root, "docs/plan.md"), "# internal\n");
  writeFileSync(path.join(root, "docs/references/reference.png"), "x");
  writeFileSync(path.join(root, "tools/dev-server.mjs"), "// internal\n");
  writeFileSync(path.join(root, "README.md"), "# readme\n");
  writeFileSync(path.join(root, "package.json"), "{}\n");
  writeFileSync(path.join(root, ".gitignore"), "dist\n");
  writeFileSync(path.join(root, ".github/workflows/x.yml"), "on: push\n");

  try {
    const result = buildIn(root);
    const staged = new Set(result.files);

    for (const forbidden of [
      "tests/secret.test.mjs",
      "tests/manual/screenshots/shot.png",
      "docs/plan.md",
      "docs/references/reference.png",
      "tools/dev-server.mjs",
      "README.md",
      "package.json",
      ".gitignore",
      ".github/workflows/x.yml",
    ]) {
      assert.equal(staged.has(forbidden), false, `${forbidden} reached the artifact`);
    }

    /* Nothing from any denylisted root at all. */
    for (const file of result.files) {
      for (const denied of ARTIFACT_DENYLIST) {
        assert.ok(
          file !== denied && !file.startsWith(`${denied}/`),
          `${file} comes from denylisted ${denied}`,
        );
      }
    }

    /* And no dotfiles. */
    for (const file of result.files) {
      assert.ok(
        !path.posix.basename(file).startsWith("."),
        `${file} is a dotfile`,
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the GSAP licence and provenance ship with the runtime", () => {
  const root = stageFixture("gsap");

  try {
    const staged = new Set(buildIn(root).files);

    assert.ok(staged.has("assets/vendor/gsap/gsap.min.js"));
    assert.ok(
      staged.has("assets/vendor/gsap/LICENSE.txt"),
      "the GSAP licence notice must ship beside the runtime",
    );
    assert.ok(
      staged.has("assets/vendor/gsap/SOURCE.txt"),
      "the GSAP provenance record must ship beside the runtime",
    );

    /* The first-party licensing documents ship too. */
    assert.ok(staged.has("LICENSE.md"));
    assert.ok(staged.has("NOTICE.md"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the icon set and manifest ship complete", () => {
  const root = stageFixture("icons");

  try {
    const staged = new Set(buildIn(root).files);

    for (const icon of [
      "app-icon.svg", "favicon.ico", "apple-touch-icon.png",
      "icon-192.png", "icon-512.png", "icon-maskable-512.png",
      "conversation-mark.svg",
    ]) {
      assert.ok(staged.has(`assets/icons/${icon}`), `${icon} missing`);
    }

    assert.ok(staged.has("manifest.webmanifest"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/* ------------------------------------------------------------------ *
 * Failure paths — a builder that cannot fail is not a gate
 * ------------------------------------------------------------------ */

test("a missing required file fails the build", () => {
  const root = stageFixture("missing-file");

  rmSync(path.join(root, "NOTICE.md"));

  try {
    expectFailure(root, /missing required file: NOTICE\.md/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a missing required directory fails the build", () => {
  const root = stageFixture("missing-dir");

  rmSync(path.join(root, "styles"), { recursive: true });

  try {
    expectFailure(root, /missing required directory: styles/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a reference to a missing asset fails the build", () => {
  const root = stageFixture("dangling");

  rmSync(path.join(root, "assets/icons/apple-touch-icon.png"));

  try {
    expectFailure(root, /points at a missing file.*apple-touch-icon\.png/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a missing stylesheet dependency fails the build", () => {
  const root = stageFixture("dangling-css");

  /* card.css masks this SVG; removing it must be caught even though no
   * markup references it directly. */
  rmSync(path.join(root, "assets/icons/conversation-mark.svg"));

  try {
    expectFailure(root, /conversation-mark\.svg/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a missing module in the graph fails the build", () => {
  const root = stageFixture("dangling-module");

  rmSync(path.join(root, "src/ui/keyboard.js"));

  try {
    expectFailure(root, /keyboard\.js/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a missing data file fails the build", () => {
  const root = stageFixture("dangling-data");

  rmSync(path.join(root, "data/questions.json"));

  try {
    expectFailure(root, /questions\.json/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a root-absolute path fails the build", () => {
  const root = stageFixture("absolute");
  const indexPath = path.join(root, "index.html");

  writeFileSync(
    indexPath,
    readFileSyncText(indexPath).replace(
      'href="./styles/tokens.css"',
      'href="/styles/tokens.css"',
    ),
  );

  try {
    expectFailure(root, /root-absolute path/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a reference escaping the artifact root fails the build", () => {
  const root = stageFixture("escape");
  const indexPath = path.join(root, "index.html");

  writeFileSync(
    indexPath,
    readFileSyncText(indexPath).replace(
      'href="./styles/tokens.css"',
      'href="../outside/tokens.css"',
    ),
  );

  try {
    expectFailure(root, /escapes the artifact root/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a remote reference fails the build", () => {
  const root = stageFixture("remote");
  const indexPath = path.join(root, "index.html");

  writeFileSync(
    indexPath,
    readFileSyncText(indexPath).replace(
      'href="./styles/tokens.css"',
      'href="https://cdn.example.com/tokens.css"',
    ),
  );

  try {
    expectFailure(root, /remote or non-file target/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a canonical link to another origin fails the build", () => {
  const root = stageFixture("canonical");
  const indexPath = path.join(root, "index.html");

  writeFileSync(
    indexPath,
    readFileSyncText(indexPath).replace(
      "</head>",
      '<link rel="canonical" href="https://cards.kuanyu.app.example.com/" /></head>',
    ),
  );

  try {
    expectFailure(root, /remote or non-file target/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the feedback address is allowed as a link only", () => {
  const root = stageFixture("feedback");
  const indexPath = path.join(root, "index.html");

  writeFileSync(
    indexPath,
    readFileSyncText(indexPath).replace(
      "</head>",
      '<script src="https://kuanyu.app/feedback?work=cards"></script></head>',
    ),
  );

  try {
    expectFailure(root, /remote or non-file target/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a manifest icon pointing at nothing fails the build", () => {
  const root = stageFixture("manifest-icon");
  const manifestPath = path.join(root, "manifest.webmanifest");
  const manifest = JSON.parse(readFileSyncText(manifestPath));

  manifest.icons.push({
    src: "./assets/icons/icon-1024.png",
    sizes: "1024x1024",
    type: "image/png",
    purpose: "any",
  });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  try {
    expectFailure(root, /manifest icon points at a missing file/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/* ------------------------------------------------------------------ *
 * Safety
 * ------------------------------------------------------------------ */

test("the builder refuses to clear anything outside the project root", () => {
  const root = stageFixture("guard");
  const outside = tempDir("outside");

  writeFileSync(path.join(outside, "precious.txt"), "do not delete\n");

  try {
    assert.throws(
      () => buildRelease({ root, out: outside }),
      /not inside the project root/,
    );
    assert.ok(
      existsSync(path.join(outside, "precious.txt")),
      "the builder deleted a directory outside the project",
    );

    assert.throws(
      () => buildRelease({ root, out: root }),
      /not inside the project root/,
      "clearing the project root itself must be refused",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("the builder refuses to clear a directory containing a repository", () => {
  const root = stageFixture("guard-git");
  const out = path.join(root, OUTPUT_DIR);

  mkdirSync(path.join(out, ".git"), { recursive: true });
  writeFileSync(path.join(out, ".git", "HEAD"), "ref: refs/heads/main\n");

  try {
    assert.throws(
      () => buildRelease({ root, out }),
      /contains a git repository/,
    );
    assert.ok(existsSync(path.join(out, ".git", "HEAD")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("rebuilding replaces the artifact rather than accumulating", () => {
  const root = stageFixture("rebuild");
  const out = path.join(root, OUTPUT_DIR);

  try {
    const first = buildIn(root);

    /* A stale file from a previous build must not survive. */
    writeFileSync(path.join(out, "stale.txt"), "left over\n");
    assert.ok(existsSync(path.join(out, "stale.txt")));

    const second = buildIn(root);

    assert.equal(
      existsSync(path.join(out, "stale.txt")),
      false,
      "the previous artifact was not cleared",
    );
    assert.deepEqual(second.files, first.files);
    assert.equal(second.bytes, first.bytes);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/* ------------------------------------------------------------------ *
 * Wiring
 * ------------------------------------------------------------------ */

test("package.json exposes build:release and stays dependency-free", async () => {
  const manifest = JSON.parse(
    readFileSyncText(path.join(PROJECT_ROOT, "package.json")),
  );

  assert.equal(
    manifest.scripts["build:release"],
    "npm test && node tools/build-release.mjs",
  );

  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies, undefined);
});

test("no GitHub Pages deployment machinery exists", async () => {
  /* Deployment is Cloudflare Pages, driven by build:release. */
  assert.equal(existsSync(path.join(PROJECT_ROOT, ".github")), false);

  const builder = readFileSyncText(
    path.join(PROJECT_ROOT, "tools/build-release.mjs"),
  );

  for (const forbidden of [
    "upload-pages-artifact", "deploy-pages", "actions/",
  ]) {
    assert.ok(
      !builder.includes(forbidden),
      `the builder must not reference ${forbidden}`,
    );
  }
});

test("release documentation gives Cloudflare Pages the executable build contract", () => {
  const readme = readFileSyncText(path.join(PROJECT_ROOT, "README.md"));
  const deploymentGuide = readFileSyncText(
    path.join(PROJECT_ROOT, "docs/deployment-allowlist-2026-08-04.md"),
  );
  const gitignore = readFileSyncText(path.join(PROJECT_ROOT, ".gitignore"));

  for (const [name, source] of [
    ["README.md", readme],
    ["deployment allowlist guide", deploymentGuide],
  ]) {
    assert.match(source, /Cloudflare Pages/, `${name} must name the host`);
    assert.match(
      source,
      /npm run build:release/,
      `${name} must state the exact build command`,
    );
    assert.match(source, /dist\//, `${name} must state the output directory`);
    assert.doesNotMatch(source, /GitHub (?:Pages|Actions)/, `${name} is stale`);
  }

  assert.doesNotMatch(
    deploymentGuide,
    /upload-pages-artifact|deploy-pages|\.github\/workflows/,
    "the Cloudflare guide must not direct maintainers to GitHub Pages machinery",
  );
  assert.doesNotMatch(gitignore, /GitHub Pages/, ".gitignore has stale guidance");
});
