import { ORDER_GRADUAL, ORDER_RANDOM } from "../state/questionOrder.js";
import {
  canRestart,
  hasRoundProgress,
  isInteractionLocked,
} from "../state/selectors.js";

const RESHUFFLE_LABEL = "重新洗牌";
const CONFIRM_LABEL = "確定重洗？進度會清空";

function canListen(element) {
  return (
    typeof element?.addEventListener === "function"
    && typeof element?.removeEventListener === "function"
  );
}

/**
 * Bind the low-interference `•••` secondary menu.
 *
 * 重新洗牌 maps to `controller.restart()` and asks once more when the round
 * already has progress. 完全隨機出題 switches the deck between the default
 * light-to-deep order and a fully random one. 換牌組 goes back to Home, where
 * the deck is chosen; the round stays saved. 重新開始 stays a reserved product
 * slot and must not appear as a placeholder or disabled item until it has an
 * approved Controller command.
 *
 * @param {object} options
 * @param {{
 *   secondaryMenuTrigger: EventTarget,
 *   secondaryMenu: {hidden: boolean},
 *   reshuffleMenuItem: EventTarget,
 *   orderMenuItem: EventTarget,
 *   changeDeckMenuItem: EventTarget
 * }} options.elements
 * @param {{addEventListener: Function, removeEventListener: Function}} [options.documentRef]
 * @param {{getState: Function, subscribe: Function}} options.session
 * @param {{restart(): Promise<void>, returnHome(): Promise<void>}} options.controller
 * @param {{get(): string, set(mode: string): void}} options.orderPreference
 * @returns {() => void}
 */
export function bindSecondaryMenu({
  elements,
  documentRef = globalThis.document,
  session,
  controller,
  orderPreference,
} = {}) {
  const trigger = elements?.secondaryMenuTrigger;
  const menu = elements?.secondaryMenu;
  const reshuffleMenuItem = elements?.reshuffleMenuItem;
  const orderMenuItem = elements?.orderMenuItem;
  const changeDeckMenuItem = elements?.changeDeckMenuItem;

  if (
    !canListen(trigger)
    || !canListen(reshuffleMenuItem)
    || !canListen(orderMenuItem)
    || !canListen(changeDeckMenuItem)
    || !menu
  ) {
    throw new TypeError("The secondary menu requires its trigger and items.");
  }

  if (
    typeof orderPreference?.get !== "function"
    || typeof orderPreference?.set !== "function"
  ) {
    throw new TypeError("The secondary menu requires an order preference.");
  }

  if (
    typeof controller?.restart !== "function"
    || typeof controller?.returnHome !== "function"
  ) {
    throw new TypeError("The secondary menu requires a Controller.");
  }

  if (
    typeof session?.getState !== "function"
    || typeof session?.subscribe !== "function"
  ) {
    throw new TypeError("The secondary menu requires a Session.");
  }

  let open = false;
  let confirming = false;

  const isAvailable = () => {
    const state = session.getState();

    return canRestart(state) && !isInteractionLocked(state);
  };

  const setConfirming = (nextConfirming) => {
    confirming = nextConfirming;
    reshuffleMenuItem.textContent = nextConfirming
      ? CONFIRM_LABEL
      : RESHUFFLE_LABEL;
  };

  const renderOrder = () => {
    orderMenuItem.setAttribute?.(
      "aria-checked",
      String(orderPreference.get() === ORDER_RANDOM),
    );
  };

  const setOpen = (nextOpen) => {
    open = nextOpen;
    setConfirming(false);
    renderOrder();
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

  function handleReshuffleClick(event) {
    // A double click must not answer its own question.
    if (!open || !isAvailable() || event?.detail > 1) {
      return;
    }

    if (!confirming && hasRoundProgress(session.getState())) {
      setConfirming(true);
      return;
    }

    close();
    void controller.restart();
  }

  function handleOrderClick() {
    if (!open || !isAvailable()) {
      return;
    }

    orderPreference.set(
      orderPreference.get() === ORDER_RANDOM ? ORDER_GRADUAL : ORDER_RANDOM,
    );
    renderOrder();
  }

  function handleChangeDeckClick() {
    if (!open || !isAvailable()) {
      return;
    }

    close();
    void controller.returnHome();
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
      || target === orderMenuItem
      || target === changeDeckMenuItem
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
  orderMenuItem.addEventListener("click", handleOrderClick);
  changeDeckMenuItem.addEventListener("click", handleChangeDeckClick);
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
    orderMenuItem.removeEventListener("click", handleOrderClick);
    changeDeckMenuItem.removeEventListener("click", handleChangeDeckClick);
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
