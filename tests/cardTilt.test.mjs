import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  calculateTilt,
  createCardTilt,
} from "../src/animations/cardTilt.js";

function projectUrl(relativePath) {
  return new URL(`../${relativePath}`, import.meta.url);
}

function createPointerTarget(rect = {
  left: 100,
  top: 200,
  width: 240,
  height: 320,
}) {
  const listeners = new Map();

  return {
    addEventListener(type, listener) {
      const typeListeners = listeners.get(type) ?? new Set();

      typeListeners.add(listener);
      listeners.set(type, typeListeners);
    },

    dispatch(type, event = {}) {
      for (const listener of [...(listeners.get(type) ?? [])]) {
        listener({ pointerType: "mouse", ...event });
      }
    },

    getBoundingClientRect() {
      return { ...rect };
    },

    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },

    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };
}

function createTiltGsap() {
  const state = new Map();
  const killCalls = [];
  const setCalls = [];
  const toCalls = [];

  function apply(target, vars) {
    const next = { ...(state.get(target) ?? {}) };

    for (const [key, value] of Object.entries(vars)) {
      if (
        ![
          "duration",
          "ease",
          "onComplete",
          "onInterrupt",
          "overwrite",
        ].includes(key)
      ) {
        next[key] = value;
      }
    }

    state.set(target, next);
  }

  return {
    gsap: {
      killTweensOf(target) {
        killCalls.push(target);
      },

      set(target, vars) {
        setCalls.push({ target, vars: { ...vars } });
        apply(target, vars);
      },

      to(target, vars) {
        toCalls.push({ target, vars: { ...vars } });
        apply(target, vars);
        vars.onComplete?.();
        return {};
      },
    },

    killCalls,
    read(target) {
      return Object.freeze({ ...(state.get(target) ?? {}) });
    },
    setCalls,
    toCalls,
  };
}

test("maps center, corners, and outside points to the locked tilt bounds", () => {
  const rect = {
    left: 100,
    top: 200,
    width: 240,
    height: 320,
  };

  assert.deepEqual(
    calculateTilt({ clientX: 220, clientY: 360, rect }),
    { rotateX: 0, rotateY: 0 },
  );
  assert.deepEqual(
    calculateTilt({ clientX: 100, clientY: 200, rect }),
    { rotateX: 2, rotateY: -3 },
  );
  assert.deepEqual(
    calculateTilt({ clientX: 340, clientY: 200, rect }),
    { rotateX: 2, rotateY: 3 },
  );
  assert.deepEqual(
    calculateTilt({ clientX: 100, clientY: 520, rect }),
    { rotateX: -2, rotateY: -3 },
  );
  assert.deepEqual(
    calculateTilt({ clientX: 340, clientY: 520, rect }),
    { rotateX: -2, rotateY: 3 },
  );
  assert.deepEqual(
    calculateTilt({ clientX: -1000, clientY: 2000, rect }),
    { rotateX: -2, rotateY: -3 },
  );
});

test("rejects card bounds that cannot define a center", () => {
  for (const rect of [
    { left: 0, top: 0, width: 0, height: 320 },
    { left: 0, top: 0, width: 240, height: 0 },
    { left: 0, top: 0, width: -1, height: 320 },
    { left: 0, top: 0, width: 240, height: -1 },
  ]) {
    assert.throws(
      () => calculateTilt({ clientX: 0, clientY: 0, rect }),
      {
        name: "RangeError",
        message: "Card bounds must be positive.",
      },
    );
  }
});

test("pointer movement updates only the tilt layer with bounded overwriting tweens", () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const unrelatedInner = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: false },
  });

  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });
  element.dispatch("pointermove", {
    clientX: 1000,
    clientY: 1000,
  });

  assert.equal(element.listenerCount("pointermove"), 1);
  assert.equal(element.listenerCount("pointerleave"), 1);
  assert.equal(fake.toCalls.length, 2);
  assert.ok(fake.toCalls.every((call) => call.target === tiltLayer));
  assert.ok(
    fake.toCalls.every((call) => call.vars.overwrite === true),
  );
  assert.deepEqual(
    {
      rotationX: fake.toCalls[0].vars.rotationX,
      rotationY: fake.toCalls[0].vars.rotationY,
    },
    { rotationX: 2, rotationY: 3 },
  );
  assert.deepEqual(fake.read(unrelatedInner), {});

  tilt.destroy();
});

test("pointer leave returns to neutral in 250ms without oscillation", async () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: false },
  });

  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });
  element.dispatch("pointerleave");
  await tilt.reset();

  const resetTweens = fake.toCalls.filter((call) =>
    call.vars.rotationX === 0
    && call.vars.rotationY === 0
  );
  assert.ok(resetTweens.length >= 1);
  assert.deepEqual(
    {
      duration: resetTweens.at(-1).vars.duration,
      ease: resetTweens.at(-1).vars.ease,
      rotationX: resetTweens.at(-1).vars.rotationX,
      rotationY: resetTweens.at(-1).vars.rotationY,
    },
    {
      duration: 0.25,
      ease: "power2.out",
      rotationX: 0,
      rotationY: 0,
    },
  );

  tilt.destroy();
});

test("disable resets immediately, ignores moves, and re-enable restores capability", () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: false },
  });

  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });
  tilt.setEnabled(false);

  const moveCountWhileDisabled = fake.toCalls.length;

  element.dispatch("pointermove", {
    clientX: 100,
    clientY: 520,
  });
  assert.equal(fake.toCalls.length, moveCountWhileDisabled);
  assert.deepEqual(
    {
      rotationX: fake.read(tiltLayer).rotationX,
      rotationY: fake.read(tiltLayer).rotationY,
    },
    { rotationX: 0, rotationY: 0 },
  );
  assert.equal(fake.setCalls.at(-1).target, tiltLayer);

  tilt.setEnabled(true);
  element.dispatch("pointermove", {
    clientX: 100,
    clientY: 520,
  });
  assert.equal(fake.toCalls.length, moveCountWhileDisabled + 1);

  tilt.destroy();
});

test("tilt and flip orientation coexist on independent targets", () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const flipLayer = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: false },
  });

  fake.gsap.set(flipLayer, { rotationY: 180 });
  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });

  assert.equal(fake.read(flipLayer).rotationY, 180);
  assert.deepEqual(
    {
      rotationX: fake.read(tiltLayer).rotationX,
      rotationY: fake.read(tiltLayer).rotationY,
    },
    { rotationX: 2, rotationY: 3 },
  );

  tilt.setEnabled(false);
  assert.equal(fake.read(flipLayer).rotationY, 180);

  tilt.destroy();
});

test("destroy removes listeners, kills active tilt, and leaves neutral state", () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: false },
  });

  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });
  tilt.destroy();

  const moveCountAfterDestroy = fake.toCalls.length;

  element.dispatch("pointermove", {
    clientX: 100,
    clientY: 520,
  });
  element.dispatch("pointerleave");

  assert.equal(element.listenerCount("pointermove"), 0);
  assert.equal(element.listenerCount("pointerleave"), 0);
  assert.equal(fake.toCalls.length, moveCountAfterDestroy);
  assert.ok(fake.killCalls.includes(tiltLayer));
  assert.deepEqual(
    {
      rotationX: fake.read(tiltLayer).rotationX,
      rotationY: fake.read(tiltLayer).rotationY,
    },
    { rotationX: 0, rotationY: 0 },
  );
});

test("reduced preference binds no pointer listeners and stays neutral", async () => {
  const element = createPointerTarget();
  const tiltLayer = {};
  const fake = createTiltGsap();
  const tilt = createCardTilt({
    gsap: fake.gsap,
    element,
    tiltLayer,
    motionQuery: { matches: true },
  });

  element.dispatch("pointermove", {
    clientX: 340,
    clientY: 200,
  });
  await tilt.reset();
  tilt.setEnabled(true);

  assert.equal(element.listenerCount("pointermove"), 0);
  assert.equal(element.listenerCount("pointerleave"), 0);
  assert.equal(fake.toCalls.length, 0);
  assert.deepEqual(fake.read(tiltLayer), {});

  tilt.destroy();
});

test("tilt module remains presentation-only and independent from flip", async () => {
  const source = await readFile(
    projectUrl("src/animations/cardTilt.js"),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /questionRepository|gameReducer|localGameSession|gameController|cardAnimations|currentCardId|remainingIds|drawnIds/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:document|window)\b|querySelector|requestAnimationFrame/,
  );
  assert.doesNotMatch(source, /inner|contactShadow|liftLayer/);
});

test("Card CSS keeps tilt, flip, lift, and contact shadow on separate layers", async () => {
  const css = await readFile(projectUrl("styles/card.css"), "utf8");
  const rootRule = css.match(/\.card-root\s*\{(?<body>[^}]*)\}/s);

  assert.match(
    css,
    /\.card-tilt\s*\{[^}]*rotateX\(0deg\)\s+rotateY\(0deg\)/s,
  );
  assert.match(
    css,
    /\.card-inner\s*\{[^}]*rotateY\(var\(--card-orientation\)\)/s,
  );
  assert.match(
    css,
    /\.card-lift\s*\{[^}]*translate3d\(0,\s*0,\s*0\)/s,
  );
  assert.match(
    css,
    /\.card-contact-shadow\s*\{[^}]*pointer-events:\s*none/s,
  );
  assert.ok(rootRule?.groups?.body, "base Card Root rule must exist");
  assert.doesNotMatch(rootRule.groups.body, /touch-action:\s*none/);
  assert.match(
    css,
    /\.game-table__active-card\s*>\s*\.card-root\s*\{[^}]*touch-action:\s*none/s,
  );
});

test("Home product presentation cannot become a Tilt or motion runtime target", async () => {
  const [homeSource, mainSource, homeCss] = await Promise.all([
    readFile(projectUrl("src/ui/homeHero.js"), "utf8"),
    readFile(projectUrl("src/main.js"), "utf8"),
    readFile(projectUrl("styles/home.css"), "utf8"),
  ]);

  assert.doesNotMatch(
    homeSource,
    /createCardTilt|createCardGyroFloat|bindCardGestures|requestAnimationFrame|ticker/i,
  );
  assert.doesNotMatch(
    mainSource,
    /querySelectorAll\(["']\.home-card-stack .*card-root/,
  );
  assert.doesNotMatch(
    homeCss,
    /\.home-card-stack[^,{]*\s+\.card-(?:lift|float|tilt|inner)\b/,
  );
  assert.match(
    mainSource,
    /createCardTilt\(\{[\s\S]*?element:\s*cardElements\.root,[\s\S]*?tiltLayer:\s*cardElements\.tiltLayer,/,
  );
});
