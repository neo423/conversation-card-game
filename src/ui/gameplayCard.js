import { createCardPresentation } from "./cardView.js";

const mountedCards = new WeakMap();

/**
 * Mount the single shared Premium Card used by the production gameplay table.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {Document} [options.documentRef]
 * @param {typeof createCardPresentation} [options.createCard]
 * @returns {Readonly<import("./cardView.js").CardPresentationElements>}
 */
export function mountGameplayCard({
  container,
  documentRef = document,
  createCard = createCardPresentation,
} = {}) {
  if (!container || typeof container.replaceChildren !== "function") {
    throw new TypeError("Gameplay card container is required.");
  }

  const mounted = mountedCards.get(container);

  if (mounted?.root?.parentElement === container) {
    container.replaceChildren(mounted.root);
    return mounted;
  }

  const elements = createCard({
    documentRef,
    ariaHidden: false,
  });

  container.replaceChildren(elements.root);
  mountedCards.set(container, elements);

  return elements;
}
