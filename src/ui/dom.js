import { DECKS } from "../data/questionSchema.js";

const REQUIRED_SELECTORS = Object.freeze({
  homeScreen: '[data-screen="home"]',
  tableScreen: '[data-screen="table"]',
  startButton: '[data-action="start"]',
  startLabel: "[data-start-label]",
  deckPicker: "[data-deck-picker]",
  startNewButton: '[data-action="start-new"]',
  deckButton: '[data-action="deck"]',
  deckMount: "[data-deck-mount]",
  activeCardMount: "[data-active-card-mount]",
  discardRegion: "[data-discard-region]",
  progressText: "[data-progress-text]",
  statusText: "[data-status-text]",
  interactionHint: "[data-interaction-hint]",
  interactionDescription: "[data-interaction-description]",
  secondaryMenuMount: "[data-secondary-menu-mount]",
  secondaryMenuTrigger: '[data-action="secondary-menu"]',
  secondaryMenu: "[data-secondary-menu]",
  reshuffleMenuItem: '[data-action="menu-reshuffle"]',
  orderMenuItem: '[data-action="menu-order"]',
  changeDeckMenuItem: '[data-action="menu-change-deck"]',
  skipButton: '[data-action="skip"]',
  reloadButton: '[data-action="reload"]',
  liveRegion: "[data-game-live-region]",
  completePanel: "[data-complete-panel]",
  completeText: "[data-complete-text]",
  completeHint: "[data-complete-hint]",
  playAgainButton: '[data-action="play-again"]',
  returnHomeButton: '[data-action="return-home"]',
  errorPanel: "[data-error-panel]",
  errorText: "[data-error-text]",
  homeBrand: "[data-home-brand-group]",
  homeCopy: ".home-screen__statement",
  homeHero: "[data-home-hero]",
  homeValues: "[data-home-values]",
  tableHeader: "[data-game-header]",
  hintRegion: "[data-hint-region]",
});

function requireElement(documentRef, selector) {
  const element = documentRef.querySelector(selector);

  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }

  return element;
}

/**
 * Resolve the stable production UI mounts without coupling callers to selectors.
 *
 * @param {Document} documentRef
 * @returns {Readonly<{
 *   homeScreen: HTMLElement,
 *   tableScreen: HTMLElement,
 *   startButton: HTMLButtonElement,
 *   deckPicker: HTMLElement,
 *   deckOptions: readonly HTMLInputElement[],
 *   deckButton: HTMLButtonElement,
 *   deckMount: HTMLElement,
 *   stackCards: readonly HTMLElement[],
 *   activeCardMount: HTMLElement,
 *   discardRegion: HTMLElement,
 *   progressText: HTMLElement,
 *   statusText: HTMLElement,
 *   interactionHint: HTMLElement,
 *   interactionDescription: HTMLElement,
 *   secondaryMenuMount: HTMLElement,
 *   secondaryMenuTrigger: HTMLButtonElement,
 *   secondaryMenu: HTMLElement,
 *   reshuffleMenuItem: HTMLButtonElement,
 *   reloadButton: HTMLButtonElement,
 *   liveRegion: HTMLElement,
 *   completePanel: HTMLElement,
 *   completeText: HTMLElement,
 *   completeHint: HTMLElement,
 *   playAgainButton: HTMLButtonElement,
 *   returnHomeButton: HTMLButtonElement,
 *   errorPanel: HTMLElement,
 *   errorText: HTMLElement,
 *   homeBrand: HTMLElement,
 *   homeCopy: HTMLElement,
 *   homeHero: HTMLElement,
 *   homeValues: HTMLElement,
 *   tableHeader: HTMLElement,
 *   hintRegion: HTMLElement
 * }>}
 */
export function getDom(documentRef = document) {
  const elements = Object.fromEntries(
    Object.entries(REQUIRED_SELECTORS).map(([name, selector]) => [
      name,
      requireElement(documentRef, selector),
    ]),
  );
  const stackCards = Array.from(
    documentRef.querySelectorAll("[data-deck-proxy]"),
  );

  if (stackCards.length !== 8) {
    throw new Error("Expected exactly 8 deck proxy cards.");
  }

  const deckOptions = Array.from(
    documentRef.querySelectorAll("[data-deck-option]"),
  );

  if (deckOptions.length !== DECKS.length) {
    throw new Error(`Expected exactly ${DECKS.length} deck options.`);
  }

  return Object.freeze({
    ...elements,
    deckOptions: Object.freeze(deckOptions),
    stackCards: Object.freeze(stackCards),
  });
}
