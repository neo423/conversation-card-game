import { createCardPresentation } from "./cardView.js";

const STACK_POSITIONS = Object.freeze(["left", "right", "front"]);
const activeMounts = new WeakMap();

/**
 * Mount the decorative homepage stack with the shared Card presentation.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {Document} [options.documentRef]
 * @param {typeof createCardPresentation} [options.createCard]
 * @returns {{
 *   cards: readonly import("./cardView.js").CardPresentationElements[],
 *   primaryCard: import("./cardView.js").CardPresentationElements,
 *   destroy: () => void
 * }}
 */
export function mountHomeHero({
  container,
  documentRef = globalThis.document,
  createCard = createCardPresentation,
} = {}) {
  if (!container || typeof container.replaceChildren !== "function") {
    throw new TypeError("Home hero container is required.");
  }

  activeMounts.get(container)?.destroy();

  const cards = Object.freeze(
    STACK_POSITIONS.map((position) => {
      const card = createCard({
        documentRef,
        ariaHidden: true,
      });

      card.root.dataset.stackPosition = position;
      return card;
    }),
  );
  const primaryCard = cards[2];

  primaryCard.root.dataset.cardHandoff = "primary";
  container.replaceChildren(...cards.map((card) => card.root));

  let mounted = true;
  const mount = Object.freeze({
    cards,
    primaryCard,
    destroy() {
      if (!mounted) {
        return;
      }

      mounted = false;

      if (activeMounts.get(container) !== mount) {
        return;
      }

      activeMounts.delete(container);
      container.replaceChildren();
    },
  });

  activeMounts.set(container, mount);
  return mount;
}
