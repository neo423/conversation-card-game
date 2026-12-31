import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  bindErrorRecovery,
  bindSecondaryMenu,
} from "../src/ui/secondaryMenu.js";
import { createFakeEventTarget } from "./helpers/fakeMotionEnvironment.mjs";

function createElement(extra = {}) {
  const attributes = new Map();
  const element = createFakeEventTarget({
    hidden: false,
    disabled: false,
    focusCount: 0,
    getAttribute(name) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    focus() {
      element.focusCount += 1;
    },
    contains(node) {
      return node === element;
    },
    ...extra,
  });

  return element;
}

function createFixture({ status = "complete" } = {}) {
  const documentRef = createFakeEventTarget();
  const trigger = createElement();
  const menu = createElement({ hidden: true });
  const reshuffleMenuItem = createElement();
  const orderMenuItem = createElement();
  const changeDeckMenuItem = createElement();
  const reloadButton = createElement();
  const outside = createElement();
  const listeners = [];
  let state = { status, drawnIds: [] };
  let orderMode = "gradual";

  const controllerCalls = [];
  const controller = {};

  for (const method of [
    "enterTable",
    "shuffle",
    "draw",
    "reveal",
    "discard",
    "restart",
    "returnHome",
  ]) {
    controller[method] = (...args) => {
      controllerCalls.push({ method, args });
      return Promise.resolve();
    };
  }

  const session = {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.push(listener);
      return () => {
        const index = listeners.indexOf(listener);

        if (index >= 0) {
          listeners.splice(index, 1);
        }
      };
    },
    dispatch() {
      throw new Error("The secondary menu must not dispatch actions.");
    },
  };

  return {
    documentRef,
    elements: {
      trigger,
      menu,
      reshuffleMenuItem,
      orderMenuItem,
      changeDeckMenuItem,
      reloadButton,
    },
    orderPreference: {
      get: () => orderMode,
      set(mode) {
        orderMode = mode;
      },
    },
    outside,
    controller,
    controllerCalls,
    session,
    subscriberCount: () => listeners.length,
    setStatus(next, drawnIds = []) {
      state = { status: next, drawnIds };
      for (const listener of [...listeners]) {
        listener(state);
      }
    },
    count(method) {
      return controllerCalls.filter((call) => call.method === method).length;
    },
  };
}

function bind(fixture, overrides = {}) {
  return bindSecondaryMenu({
    elements: {
      secondaryMenuTrigger: fixture.elements.trigger,
      secondaryMenu: fixture.elements.menu,
      reshuffleMenuItem: fixture.elements.reshuffleMenuItem,
      orderMenuItem: fixture.elements.orderMenuItem,
      changeDeckMenuItem: fixture.elements.changeDeckMenuItem,
    },
    orderPreference: fixture.orderPreference,
    documentRef: fixture.documentRef,
    session: fixture.session,
    controller: fixture.controller,
    ...overrides,
  });
}

test("binding validates its production dependencies", () => {
  const fixture = createFixture();

  assert.throws(() => bindSecondaryMenu(), TypeError);
  assert.throws(
    () => bind(fixture, { elements: { secondaryMenuTrigger: null } }),
    TypeError,
  );
  assert.throws(() => bind(fixture, { controller: {} }), TypeError);
  assert.throws(() => bind(fixture, { session: {} }), TypeError);
  assert.throws(() => bind(fixture, { orderPreference: {} }), TypeError);
});

test("the trigger opens and closes the menu", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu } = fixture.elements;

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  trigger.dispatchEvent({ type: "click" });

  assert.equal(menu.hidden, false);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");

  trigger.dispatchEvent({ type: "click" });

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(fixture.controllerCalls.length, 0);

  cleanup();
});

test("selecting reshuffle closes the menu and calls only restart", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu, reshuffleMenuItem } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  reshuffleMenuItem.dispatchEvent({ type: "click" });

  assert.equal(fixture.count("restart"), 1);
  assert.equal(fixture.controllerCalls.length, 1);
  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  cleanup();
});

test("reshuffle asks once more when the round has progress", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu, reshuffleMenuItem } = fixture.elements;
  const click = (element, detail = 1) =>
    element.dispatchEvent({ type: "click", detail });

  fixture.setStatus("cardBack", [1, 2]);
  click(trigger);
  assert.equal(reshuffleMenuItem.textContent, "重新洗牌");

  click(reshuffleMenuItem);
  assert.equal(fixture.count("restart"), 0);
  assert.equal(menu.hidden, false);
  assert.match(reshuffleMenuItem.textContent, /確定/);

  click(reshuffleMenuItem, 2);
  assert.equal(fixture.count("restart"), 0, "a double click must not confirm");

  // Closing withdraws the question.
  click(trigger);
  click(trigger);
  assert.equal(reshuffleMenuItem.textContent, "重新洗牌");

  click(reshuffleMenuItem);
  click(reshuffleMenuItem);
  assert.equal(fixture.count("restart"), 1);
  assert.equal(menu.hidden, true);

  cleanup();
});

test("the order item toggles the preference and stays open to show it", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu, orderMenuItem } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  assert.equal(orderMenuItem.getAttribute("aria-checked"), "false");

  orderMenuItem.dispatchEvent({ type: "click" });
  assert.equal(fixture.orderPreference.get(), "random");
  assert.equal(orderMenuItem.getAttribute("aria-checked"), "true");
  assert.equal(menu.hidden, false);

  orderMenuItem.dispatchEvent({ type: "click" });
  assert.equal(fixture.orderPreference.get(), "gradual");

  cleanup();
  assert.equal(orderMenuItem.totalListenerCount(), 0);
});

test("changing the deck closes the menu and goes Home", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu, changeDeckMenuItem } = fixture.elements;

  changeDeckMenuItem.dispatchEvent({ type: "click" });
  assert.equal(fixture.count("returnHome"), 0, "a closed menu does nothing");

  fixture.setStatus("cardFront", [1, 2]);
  trigger.dispatchEvent({ type: "click" });
  changeDeckMenuItem.dispatchEvent({ type: "click" });
  assert.equal(menu.hidden, true);
  assert.deepEqual(
    fixture.controllerCalls.map(({ method }) => method),
    ["returnHome"],
  );

  cleanup();
  assert.equal(changeDeckMenuItem.totalListenerCount(), 0);
});

test("the menu stays closed while an animation lock is active", () => {
  const fixture = createFixture({ status: "shuffling" });
  const cleanup = bind(fixture);
  const { trigger, menu, reshuffleMenuItem } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  reshuffleMenuItem.dispatchEvent({ type: "click" });

  assert.equal(fixture.count("restart"), 0);

  cleanup();
});

test("a locked or unavailable state closes an open menu without stealing focus", () => {
  const fixture = createFixture({ status: "cardFront" });
  const cleanup = bind(fixture);
  const { trigger, menu } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  assert.equal(menu.hidden, false);

  const focusBefore = trigger.focusCount;
  fixture.setStatus("discarding");

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(trigger.focusCount, focusBefore);

  cleanup();
});

test("Escape closes the menu and returns focus to the trigger", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  assert.equal(menu.hidden, false);

  const focusBefore = trigger.focusCount;
  let defaultPrevented = false;

  fixture.documentRef.dispatchEvent({
    type: "keydown",
    key: "Escape",
    preventDefault() {
      defaultPrevented = true;
    },
  });

  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(trigger.focusCount, focusBefore + 1);
  assert.equal(defaultPrevented, true);

  cleanup();
});

test("an outside pointer press closes the menu without returning focus", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  const focusBefore = trigger.focusCount;

  fixture.documentRef.dispatchEvent({
    type: "pointerdown",
    target: fixture.outside,
  });

  assert.equal(menu.hidden, true);
  assert.equal(trigger.focusCount, focusBefore);

  cleanup();
});

test("a pointer press inside the menu keeps it open", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu } = fixture.elements;

  trigger.dispatchEvent({ type: "click" });
  fixture.documentRef.dispatchEvent({
    type: "pointerdown",
    target: menu,
  });

  assert.equal(menu.hidden, false);

  cleanup();
});

test("cleanup is idempotent and removes every listener", () => {
  const fixture = createFixture();
  const cleanup = bind(fixture);
  const { trigger, menu, reshuffleMenuItem } = fixture.elements;

  assert.equal(trigger.listenerCount("click"), 1);
  assert.equal(reshuffleMenuItem.listenerCount("click"), 1);
  assert.equal(fixture.subscriberCount(), 1);

  cleanup();
  cleanup();

  assert.equal(trigger.totalListenerCount(), 0);
  assert.equal(reshuffleMenuItem.totalListenerCount(), 0);
  assert.equal(fixture.documentRef.totalListenerCount(), 0);
  assert.equal(fixture.subscriberCount(), 0);

  trigger.dispatchEvent({ type: "click" });
  assert.equal(menu.hidden, true);
  assert.equal(fixture.controllerCalls.length, 0);
});

test("error recovery reloads through the injected window only", () => {
  const fixture = createFixture({ status: "error" });
  const reloads = [];
  const windowRef = { location: { reload: () => reloads.push("reload") } };
  const cleanup = bindErrorRecovery({
    elements: { reloadButton: fixture.elements.reloadButton },
    windowRef,
  });

  fixture.elements.reloadButton.dispatchEvent({ type: "click" });
  assert.deepEqual(reloads, ["reload"]);

  cleanup();
  cleanup();
  fixture.elements.reloadButton.dispatchEvent({ type: "click" });

  assert.deepEqual(reloads, ["reload"]);
  assert.equal(fixture.elements.reloadButton.totalListenerCount(), 0);
});

test("production markup exposes only the approved v1 secondary actions", async () => {
  const html = await readFile(
    new URL("../index.html", import.meta.url),
    "utf8",
  );
  const mountStart = html.indexOf("data-secondary-menu-mount");
  const mount = html.slice(mountStart, html.indexOf("</header>", mountStart));

  assert.ok(mountStart >= 0);
  assert.match(
    mount,
    /data-action="secondary-menu"[^>]*|[^>]*aria-label="更多選項"/s,
  );
  assert.match(mount, /aria-haspopup="menu"/);
  assert.match(mount, /aria-expanded="false"/);
  assert.match(mount, /role="menu"/);
  assert.equal((mount.match(/role="menuitem"/g) ?? []).length, 4);
  assert.match(mount, /href="https:\/\/kuanyu\.app\/feedback\?work=cards"/);
  assert.match(mount, /href="\.\/privacy\.html"/);
  assert.equal((mount.match(/role="menuitemcheckbox"/g) ?? []).length, 1);
  assert.match(mount, />\s*完全隨機出題\s*</);
  assert.equal((mount.match(/data-action="menu-reshuffle"/g) ?? []).length, 1);
  assert.match(mount, />\s*重新洗牌\s*</);
  assert.match(mount, />\s*換牌組\s*</);
  assert.doesNotMatch(mount, /disabled/);
  assert.doesNotMatch(mount, /重新開始|回首頁/);
  assert.doesNotMatch(html, /data-action="reshuffle"|reshuffleButton/);

  const errorStart = html.indexOf("data-error-panel");
  const errorPanel = html.slice(errorStart, html.indexOf("</section>", errorStart));

  assert.match(errorPanel, /data-action="reload"/);
  assert.match(errorPanel, />\s*重新整理\s*</);
});

test("the secondary menu module owns no state, animation or DOM query", async () => {
  const source = await readFile(
    new URL("../src/ui/secondaryMenu.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(source, /querySelector|gsap|timeline/i);
  assert.doesNotMatch(
    source,
    /gameReducer|localGameSession|questionRepository/,
  );
  assert.doesNotMatch(source, /session\.dispatch/);
  assert.doesNotMatch(source, /tests\/manual/);
});
