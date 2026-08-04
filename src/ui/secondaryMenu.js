import { canRestart, isInteractionLocked } from "../state/selectors.js";

function canListen(element) {
  return (
    typeof element?.addEventListener === "function"
    && typeof element?.removeEventListener === "function"
  );
}

/**
 * Bind the low-interference `•••` secondary menu.
 *
 * v1 exposes exactly one approved capability, 重新洗牌, which maps to
 * `controller.restart()`. 重新開始 and 回首頁 stay reserved product slots and
 * must not appear as placeholder or disabled items until they have an
 * approved Controller command.
 *
 * @param {object} options
 * @param {{
 *   secondaryMenuTrigger: EventTarget,
 *   secondaryMenu: {hidden: boolean},
 *   reshuffleMenuItem: EventTarget
 * }} options.elements
 * @param {{addEventListener: Function, removeEventListener: Function}} [options.documentRef]
 * @param {{getState: Function, subscribe: Function}} options.session
 * @param {{restart(): Promise<void>}} options.controller
 * @returns {() => void}
 */
export function bindSecondaryMenu({
  elements,
  documentRef = globalThis.document,
  session,
  controller,
} = {}) {
  const trigger = elements?.secondaryMenuTrigger;
  const menu = elements?.secondaryMenu;
  const reshuffleMenuItem = elements?.reshuffleMenuItem;

  if (!canListen(trigger) || !canListen(reshuffleMenuItem) || !menu) {
    throw new TypeError("The secondary menu requires its trigger and item.");
  }

  if (typeof controller?.restart !== "function") {
    throw new TypeError("The secondary menu requires a Controller.");
  }

  if (
    typeof session?.getState !== "function"
    || typeof session?.subscribe !== "function"
  ) {
    throw new TypeError("The secondary menu requires a Session.");
  }

  let open = false;

  const isAvailable = () => {
    const state = session.getState();

    return canRestart(state) && !isInteractionLocked(state);
  };

  const setOpen = (nextOpen) => {
    open = nextOpen;
    menu.hidden = !nextOpen;
    trigger.setAttribute?.("aria-expanded", String(nextOpen));
  };

  const close = ({ returnFocus = false } = {}) => {
    if (!open) {
      return;
    }

    setOpen(false);

    if (returnFocus) {
      trigger.focus?.({ preventScroll: true });
    }
  };

  function handleTriggerClick() {
    if (open) {
      close();
      return;
    }

    if (!isAvailable()) {
      return;
    }

    setOpen(true);
  }

  function handleReshuffleClick() {
    if (!open || !isAvailable()) {
      return;
    }

    close();
    void controller.restart();
  }

  function handleDocumentKeydown(event) {
    if (!open || event.key !== "Escape") {
      return;
    }

    event.preventDefault?.();
    close({ returnFocus: true });
  }

  function handleDocumentPointerdown(event) {
    if (!open) {
      return;
    }

    const target = event.target;
    const inside =
      target === trigger
      || target === menu
      || target === reshuffleMenuItem
      || menu.contains?.(target) === true
      || trigger.contains?.(target) === true;

    if (!inside) {
      close();
    }
  }

  function handleStateChange() {
    if (open && !isAvailable()) {
      close();
    }
  }

  setOpen(false);
  trigger.addEventListener("click", handleTriggerClick);
  reshuffleMenuItem.addEventListener("click", handleReshuffleClick);
  documentRef?.addEventListener?.("keydown", handleDocumentKeydown);
  documentRef?.addEventListener?.("pointerdown", handleDocumentPointerdown);

  const unsubscribe = session.subscribe(handleStateChange);
  let active = true;

  return function cleanup() {
    if (!active) {
      return;
    }

    active = false;
    close();
    trigger.removeEventListener("click", handleTriggerClick);
    reshuffleMenuItem.removeEventListener("click", handleReshuffleClick);
    documentRef?.removeEventListener?.("keydown", handleDocumentKeydown);
    documentRef?.removeEventListener?.("pointerdown", handleDocumentPointerdown);
    unsubscribe?.();
  };
}

/**
 * Bind the single recoverable-error action.
 *
 * The reload button is the only recovery path offered by the fixed error
 * view, so it is bound before the rest of the application composes and
 * stays available even when bootstrap itself failed.
 *
 * @param {object} options
 * @param {{reloadButton: EventTarget}} options.elements
 * @param {{location: {reload(): void}}} [options.windowRef]
 * @returns {() => void}
 */
export function bindErrorRecovery({
  elements,
  windowRef = globalThis.window,
} = {}) {
  const reloadButton = elements?.reloadButton;

  if (!canListen(reloadButton)) {
    throw new TypeError("Error recovery requires its reload button.");
  }

  function handleReload() {
    windowRef?.location?.reload?.();
  }

  reloadButton.addEventListener("click", handleReload);

  let active = true;

  return function cleanup() {
    if (!active) {
      return;
    }

    active = false;
    reloadButton.removeEventListener("click", handleReload);
  };
}
