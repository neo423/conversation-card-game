import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const GSAP_PATH = new URL(
  "../assets/vendor/gsap/gsap.min.js",
  import.meta.url,
);
const LICENSE_PATH = new URL(
  "../assets/vendor/gsap/LICENSE.txt",
  import.meta.url,
);
const SOURCE_PATH = new URL(
  "../assets/vendor/gsap/SOURCE.txt",
  import.meta.url,
);

test("ships the pinned GSAP 3.12.5 browser runtime", async () => {
  const runtime = await readFile(GSAP_PATH, "utf8");

  assert.match(runtime, /3\.12\.5/);
  assert.match(runtime, /GreenSock/i);
});

test("retains the GSAP license text", async () => {
  const license = await readFile(LICENSE_PATH, "utf8");

  assert.ok(license.trim().length > 200);
});

test("records the official package source and integrity", async () => {
  const source = await readFile(SOURCE_PATH, "utf8");

  assert.match(
    source,
    /https:\/\/www\.npmjs\.com\/package\/gsap\/v\/3\.12\.5/,
  );
  assert.match(source, /^Package: gsap@3\.12\.5$/m);
  assert.match(source, /^Integrity: sha512-[A-Za-z0-9+/=]+$/m);
});

test("marks the shell ready with the verified GSAP version", async () => {
  const source = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );

  assert.match(source, /EXPECTED_GSAP_VERSION\s*=\s*"3\.12\.5"/);
  assert.match(source, /gsap\.version\s*!==\s*EXPECTED_GSAP_VERSION/);
  assert.match(source, /app\.dataset\.runtimeStatus\s*=\s*"ready"/);
  assert.match(source, /app\.dataset\.gsapVersion\s*=\s*gsap\.version/);
});
