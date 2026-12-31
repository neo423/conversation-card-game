/*
 * Release artifact builder.
 *
 * Assembles dist/ from the production allowlist and verifies it. Cloudflare
 * Pages runs this as its build command and publishes dist/ only, so this file
 * — not a hosting configuration — is what keeps tests, docs, tooling and
 * internal QA material off the public site.
 *
 * Exits non-zero on any problem, which fails the Cloudflare build rather than
 * publishing something wrong.
 *
 * Usage:  node tools/build-release.mjs [--root <dir>] [--out <dir>]
 */

import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------------ *
 * The production allowlist. This is the single definition; the release
 * contract tests import it from here rather than restating it.
 * ------------------------------------------------------------------ */

export const ARTIFACT_ALLOWLIST = Object.freeze({
  files: Object.freeze([
    "index.html",
    "privacy.html",
    "manifest.webmanifest",
    "LICENSE.md",
    "NOTICE.md",
    /* Response headers for Cloudflare Pages: read at deploy time, never served. */
    "_headers",
  ]),
  directories: Object.freeze([
    "assets/deck",
    "assets/icons",
    "assets/vendor/gsap",
    "data",
    "src",
    "styles",
  ]),
});

/* Never deployable, for any reason. */
export const ARTIFACT_DENYLIST = Object.freeze([
  "tests",
  "docs",
  "tools",
  "package.json",
  "package-lock.json",
  "README.md",
  ".gitignore",
  ".gitattributes",
  ".github",
  ".claude",
  "node_modules",
]);

export const OUTPUT_DIR = "dist";

export function isAllowlisted(relativePath) {
  const normalised = relativePath.replaceAll("\\", "/").replace(/^\.\//, "");

  if (ARTIFACT_ALLOWLIST.files.includes(normalised)) {
    return true;
  }

  return ARTIFACT_ALLOWLIST.directories.some(
    (directory) => normalised === directory
      || normalised.startsWith(`${directory}/`),
  );
}

export class BuildError extends Error {
  constructor(problems) {
    super(`release build failed with ${problems.length} problem(s)`);
    this.name = "BuildError";
    this.problems = problems;
  }
}

/* ------------------------------------------------------------------ *
 * Reference extraction
 * ------------------------------------------------------------------ */

/*
 * A canonical link names the page's official address; the browser never loads
 * it. Only links to this origin are dropped, so a canonical pointing anywhere
 * else is still reported as a remote reference.
 */
export const OFFICIAL_ORIGIN = "https://cards.kuanyu.app";

export function withoutCanonical(html) {
  return html.replace(
    /<link rel="canonical" href="([^"]*)" \/>/g,
    (tag, href) => (href.startsWith(`${OFFICIAL_ORIGIN}/`) ? "" : tag),
  );
}

/*
 * The studio's feedback form is a page the player chooses to open, not
 * something this page loads. Only an <a> to this exact address is dropped, so
 * a script, stylesheet or image from anywhere else is still reported.
 */
export const FEEDBACK_URL = "https://kuanyu.app/feedback?work=cards";

export function withoutFeedbackLink(html) {
  return html.replace(/<a\s[^>]*>/g, (tag) => tag.replace(`href="${FEEDBACK_URL}"`, ""));
}

/* References we never resolve on disk. */
function isExternal(spec) {
  return spec === ""
    || spec.startsWith("#")
    || spec.startsWith("data:")
    || spec.startsWith("mailto:")
    || spec.startsWith("tel:")
    || /^[a-z][a-z0-9+.-]*:/i.test(spec);
}

/*
 * Where a reference resolves from.
 *
 * This distinction is not cosmetic. A module specifier resolves against the
 * importing module's URL, but a runtime asset URL inside that same module —
 * anything handed to fetch() — resolves against the *document* base URL. Using
 * one base for both would report false failures for the second kind.
 */
const FROM_FILE = "file";
const FROM_DOCUMENT = "document";

function referencesIn(relativePath, source) {
  const found = [];
  const push = (spec, kind, base = FROM_FILE) => found.push({ spec, kind, base });
  const extension = path.posix.extname(relativePath);

  if (extension === ".html") {
    for (const [, spec] of withoutFeedbackLink(withoutCanonical(source)).matchAll(
      /(?:href|src)="([^"]+)"/g,
    )) {
      push(spec, "markup");
    }
  } else if (extension === ".css") {
    for (const [, spec] of source.matchAll(
      /url\(\s*["']?([^"')]+)["']?\s*\)/g,
    )) {
      push(spec, "stylesheet");
    }
    for (const [, spec] of source.matchAll(/@import\s+["']([^"']+)["']/g)) {
      push(spec, "stylesheet");
    }
  } else if (extension === ".js" || extension === ".mjs") {
    for (const [, spec] of source.matchAll(
      /(?:from|import)\s*\(?\s*["']([^"']+)["']/g,
    )) {
      push(spec, "module", FROM_FILE);
    }
    /*
     * Runtime asset paths are not always written at the call site —
     * `data/questions.json` is a module constant and a default parameter, not
     * a literal inside fetch(). So every document-relative string naming a
     * known asset type counts, resolved from the document.
     */
    for (const [, spec] of source.matchAll(
      /["'](\.\/[^"']*\.(?:json|svg|png|ico|webp|avif|txt|webmanifest))["']/g,
    )) {
      push(spec, "asset reference", FROM_DOCUMENT);
    }
  } else if (extension === ".webmanifest") {
    const manifest = JSON.parse(source);

    for (const icon of manifest.icons ?? []) {
      push(icon.src, "manifest icon");
    }

    /* start_url and scope address a directory, not a file. They are checked
     * for shape only. */
    for (const key of ["start_url", "scope"]) {
      if (typeof manifest[key] === "string") {
        found.push({ spec: manifest[key], kind: `manifest ${key}`, dirOnly: true });
      }
    }
  }

  return found;
}

/* ------------------------------------------------------------------ *
 * Build
 * ------------------------------------------------------------------ */

function walk(root, current = "", collected = []) {
  for (const entry of readdirSync(path.join(root, current), {
    withFileTypes: true,
  })) {
    const relative = current ? `${current}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      walk(root, relative, collected);
    } else {
      collected.push(relative);
    }
  }

  return collected;
}

/* Refuses to delete anything that is not plainly a build output directory. */
function clearOutput(root, out) {
  const resolvedRoot = path.resolve(root);
  const resolvedOut = path.resolve(out);
  const relative = path.relative(resolvedRoot, resolvedOut);

  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(
      `refusing to clear ${resolvedOut}: it is not inside the project root`,
    );
  }

  if (existsSync(path.join(resolvedOut, ".git"))) {
    throw new Error(`refusing to clear ${resolvedOut}: it contains a git repository`);
  }

  if (existsSync(resolvedOut)) {
    if (!statSync(resolvedOut).isDirectory()) {
      throw new Error(`refusing to clear ${resolvedOut}: not a directory`);
    }

    rmSync(resolvedOut, { recursive: true, force: true });
  }
}

export function buildRelease({ root, out, log = () => {} } = {}) {
  const projectRoot = path.resolve(root ?? process.cwd());
  const outputDir = path.resolve(out ?? path.join(projectRoot, OUTPUT_DIR));
  const problems = [];

  /* 1. Every allowlist entry must exist before anything is deleted. */
  for (const file of ARTIFACT_ALLOWLIST.files) {
    const source = path.join(projectRoot, file);

    if (!existsSync(source) || !statSync(source).isFile()) {
      problems.push(`missing required file: ${file}`);
    }
  }

  for (const directory of ARTIFACT_ALLOWLIST.directories) {
    const source = path.join(projectRoot, directory);

    if (!existsSync(source) || !statSync(source).isDirectory()) {
      problems.push(`missing required directory: ${directory}`);
    }
  }

  if (problems.length > 0) {
    throw new BuildError(problems);
  }

  /* 2. Fresh output. */
  clearOutput(projectRoot, outputDir);
  mkdirSync(outputDir, { recursive: true });

  for (const file of ARTIFACT_ALLOWLIST.files) {
    cpSync(path.join(projectRoot, file), path.join(outputDir, file));
  }

  for (const directory of ARTIFACT_ALLOWLIST.directories) {
    cpSync(path.join(projectRoot, directory), path.join(outputDir, directory), {
      recursive: true,
    });
  }

  const staged = walk(outputDir).sort();

  log(`staged ${staged.length} files`);

  /* 3. Nothing outside the allowlist may have been staged. */
  for (const file of staged) {
    if (!isAllowlisted(file)) {
      problems.push(`staged file is not allowlisted: ${file}`);
    }

    for (const denied of ARTIFACT_DENYLIST) {
      if (file === denied || file.startsWith(`${denied}/`)) {
        problems.push(`denylisted material reached the artifact: ${file}`);
      }
    }

    if (path.posix.basename(file).startsWith(".")) {
      problems.push(`dotfile reached the artifact: ${file}`);
    }
  }

  /* 4. Every reference resolves inside the artifact. */
  const TEXT = new Set([".html", ".css", ".js", ".mjs", ".webmanifest"]);
  let checked = 0;

  for (const file of staged) {
    if (!TEXT.has(path.posix.extname(file))) {
      continue;
    }

    const source = readFileSync(path.join(outputDir, file), "utf8");
    let references;

    try {
      references = referencesIn(file, source);
    } catch (error) {
      problems.push(`${file}: could not be parsed (${error.message})`);
      continue;
    }

    for (const { spec, kind, base, dirOnly } of references) {
      if (isExternal(spec)) {
        problems.push(`${file}: ${kind} reaches a remote or non-file target: ${spec}`);
        continue;
      }

      if (spec.startsWith("/")) {
        problems.push(
          `${file}: ${kind} uses a root-absolute path: ${spec}`,
        );
        continue;
      }

      const from = base === FROM_DOCUMENT ? "." : path.posix.dirname(file);
      const resolved = path.posix.normalize(path.posix.join(from, spec));

      if (resolved.startsWith("..")) {
        problems.push(`${file}: ${kind} escapes the artifact root: ${spec}`);
        continue;
      }

      checked += 1;

      if (dirOnly) {
        continue;
      }

      if (!existsSync(path.join(outputDir, resolved))) {
        problems.push(`${file}: ${kind} points at a missing file: ${spec}`);
      }
    }
  }

  log(`verified ${checked} references`);

  if (problems.length > 0) {
    rmSync(outputDir, { recursive: true, force: true });
    throw new BuildError(problems);
  }

  const bytes = staged.reduce(
    (total, file) => total + statSync(path.join(outputDir, file)).size,
    0,
  );

  return { outputDir, files: staged, fileCount: staged.length, bytes, references: checked };
}

/* ------------------------------------------------------------------ *
 * CLI
 * ------------------------------------------------------------------ */

function readFlag(argv, name) {
  const index = argv.indexOf(`--${name}`);

  return index >= 0 ? argv[index + 1] : undefined;
}

const invokedDirectly = process.argv[1]
  && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = readFlag(process.argv, "root") ?? path.join(here, "..");
  const out = readFlag(process.argv, "out") ?? path.join(root, OUTPUT_DIR);

  try {
    const result = buildRelease({
      root,
      out,
      log: (message) => process.stdout.write(`  ${message}\n`),
    });

    process.stdout.write(
      `\nrelease artifact ready: ${result.fileCount} files, `
        + `${result.bytes} bytes (${(result.bytes / 1024).toFixed(1)} KB)\n`
        + `output: ${path.relative(path.resolve(root), result.outputDir) || "."}\n`,
    );
  } catch (error) {
    process.stderr.write(`\n${error.message}\n`);

    for (const problem of error.problems ?? []) {
      process.stderr.write(`  - ${problem}\n`);
    }

    process.exit(1);
  }
}
