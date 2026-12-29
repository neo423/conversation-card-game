import {
  canDiscard,
  canDraw,
  canRestart,
  canReveal,
  canShuffle,
  canSkip,
  isInteractionLocked,
} from "../state/selectors.js";
import { DECKS, ROUND_SIZE } from "../data/questionSchema.js";
import { assertGameState } from "../state/gameState.js";

const DECK_PROXY_COUNT = 8;
/*
 * Statuses where the deck exists but has not been dealt yet. `remainingIds`
 * is still empty here because SHUFFLE_COMPLETED fills it, so the depth must
 * be forced to full or the entrance and shuffle choreography would animate an
 * already-emptied deck. A restart re-enters `shuffling`, which is why the
 * deck springs straight back to full when a new cycle begins.
 */
const PRE_DEAL_STATUSES = new Set([
  "home",
  "deckEntering",
  "deckReady",
  "shuffling",
]);
const ERROR_TEXT = "題目暫時無法載入，請重新整理頁面。";
const COMPLETE_TEXT = "這一輪，我們聊完了。";
const COMPLETE_HINT = "再聊一輪，會先抽還沒聊過的題目。";
const QUESTION_STATUSES = new Set([
  "drawing",
  "cardBack",
  "flipping",
  "cardFront",
  "discarding",
]);
const FRONT_STATUSES = new Set(["cardFront", "discarding"]);

const COPY_BY_STATUS = Object.freeze({
  home: Object.freeze({ statusText: "", interactionHint: "" }),
  deckEntering: Object.freeze({
    statusText: "正在準備牌堆…",
    interactionHint: "",
  }),
  deckReady: Object.freeze({
    statusText: "",
    interactionHint: "點一下洗牌",
  }),
  shuffling: Object.freeze({
    statusText: "正在洗牌…點一下可略過",
    interactionHint: "",
  }),
  readyToDraw: Object.freeze({
    statusText: "",
    interactionHint: "再點一下，抽一張",
  }),
  drawing: Object.freeze({
    statusText: "正在抽牌…",
    interactionHint: "",
  }),
  cardBack: Object.freeze({
    statusText: "",
    interactionHint: "點一下卡牌翻面",
  }),
  flipping: Object.freeze({
    statusText: "正在翻牌…",
    interactionHint: "",
  }),
  cardFront: Object.freeze({
    statusText: "",
    interactionHint: "向左或向右滑動卡牌，繼續下一張",
  }),
  discarding: Object.freeze({
    statusText: "正在準備下一張…",
    interactionHint: "",
  }),
  complete: Object.freeze({ statusText: "", interactionHint: "" }),
  error: Object.freeze({ statusText: "", interactionHint: "" }),
});

const HOME_STABLE_PRESENCE = Object.freeze({
  accessible: "home",
  home: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "stable",
  }),
  table: Object.freeze({
    hidden: true,
    ariaHidden: true,
    inert: true,
    phase: "absent",
  }),
});
const DECK_ENTERING_PRESENCE = Object.freeze({
  accessible: "home",
  home: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "exiting",
  }),
  table: Object.freeze({
    hidden: false,
    ariaHidden: true,
    inert: true,
    phase: "entering",
  }),
});
const TABLE_STABLE_PRESENCE = Object.freeze({
  accessible: "table",
  home: Object.freeze({
    hidden: true,
    ariaHidden: true,
    inert: true,
    phase: "absent",
  }),
  table: Object.freeze({
    hidden: false,
    ariaHidden: false,
    inert: false,
    phase: "stable",
  }),
});

function deriveScreenPresence(status) {
  if (status === "home") {
    return HOME_STABLE_PRESENCE;
  }

  if (status === "deckEntering") {
    return DECK_ENTERING_PRESENCE;
  }

  return TABLE_STABLE_PRESENCE;
}

function freezeViewModel(viewModel) {
  Object.freeze(viewModel.deck);
  Object.freeze(viewModel.activeCard);
  return Object.freeze(viewModel);
}

function createErrorViewModel(state) {
  const errorState = {
    ...state,
    status: "error",
    errorMessage: ERROR_TEXT,
  };

  return buildViewModel(errorState, null);
}

function resolveQuestion(state, repository) {
  if (!QUESTION_STATUSES.has(state.status)) {
    return null;
  }

  const questionId = state.status === "drawing"
    ? state.remainingIds.at(-1)
    : state.currentCardId;

  if (
    !Number.isInteger(questionId)
    || typeof repository?.getById !== "function"
  ) {
    throw new RangeError(`Unknown question id: ${questionId}`);
  }

  return repository.getById(questionId);
}

function getInteractionDescription(status) {
  if (status === "cardBack" || status === "flipping") {
    return "點一下卡牌，或按 Enter／Space 翻開問題。";
  }

  if (status === "cardFront" || status === "discarding") {
    return "向左或向右滑動卡牌；桌面可拖曳，鍵盤可按 Left／Right 前往下一張。";
  }

  return "牌堆可按 Enter 或空白鍵操作。";
}

function getDeckLabel(status) {
  if (status === "deckReady") {
    return "牌堆，點一下洗牌";
  }

  if (status === "shuffling") {
    return "正在洗牌，點一下略過動畫";
  }

  if (status === "readyToDraw") {
    return "牌堆，再點一下抽一張";
  }

  return "牌堆目前無法操作";
}

/*
 * How many of the eight decorative proxies stay visible behind the card in
 * play. `remainingIds` already excludes the in-hand card, so it is used
 * directly with no further adjustment: the last card in hand leaves zero
 * layers behind it.
 */
function deriveDeckDepth(state) {
  if (PRE_DEAL_STATUSES.has(state.status)) {
    return DECK_PROXY_COUNT;
  }

  const scaled = Math.ceil(
    (state.remainingIds.length * DECK_PROXY_COUNT) / ROUND_SIZE,
  );

  return Math.min(DECK_PROXY_COUNT, Math.max(0, scaled));
}

function getActiveCardKeyshortcuts(status) {
  if (status === "cardBack") {
    return "Enter Space";
  }

  if (status === "cardFront") {
    return "ArrowLeft ArrowRight";
  }

  return null;
}

/*
 * Focus follows stable states only. Transient statuses keep the focus where
 * the user left it so an animation never moves it mid-flight.
 */
function getFocusTarget(status) {
  if (status === "home") {
    return "startButton";
  }

  if (status === "deckReady" || status === "readyToDraw") {
    return "deckButton";
  }

  if (status === "cardBack") {
    return "activeCard";
  }

  if (status === "complete") {
    return "playAgainButton";
  }

  if (status === "error") {
    return "reloadButton";
  }

  return null;
}

function getActiveCardLabel(status, question) {
  if (status === "cardBack") {
    return "翻開對話卡牌";
  }

  if (status === "flipping") {
    return "正在翻開對話卡牌";
  }

  if (status === "cardFront") {
    return `問題：${question.question}。使用左右方向鍵前往下一張。`;
  }

  if (status === "discarding") {
    return "正在準備下一張卡牌";
  }

  return "對話卡牌";
}

/*
 * Progress names the card on the table, so the first question reads as 1.
 * Before the deal and after the last card there is no current card to name.
 */
function deriveProgress(state, deck) {
  if (PRE_DEAL_STATUSES.has(state.status) || state.status === "error") {
    return {
      text: `${deck.label} · 共 ${ROUND_SIZE} 張`,
      label: `${deck.label}牌組，這一輪共 ${ROUND_SIZE} 張`,
    };
  }

  if (state.status === "complete") {
    return {
      text: `${ROUND_SIZE} 張全部聊完`,
      label: `${ROUND_SIZE} 張全部聊完`,
    };
  }

  const cardNumber = state.drawnIds.length + 1;

  return {
    text: `第 ${cardNumber} / ${ROUND_SIZE} 張`,
    label: `第 ${cardNumber} 張，共 ${ROUND_SIZE} 張`,
  };
}

function buildViewModel(state, question, savedRound = null, deck = DECKS[0]) {
  const copy = COPY_BY_STATUS[state.status];
  const isHome = state.status === "home";
  const isError = state.status === "error";
  const isComplete = state.status === "complete";
  const activeCardHidden = !QUESTION_STATUSES.has(state.status);
  const deckDisabled = !(
    canShuffle(state)
    || canDraw(state)
    || state.status === "shuffling"
  );
  const cardDisabled = !(canReveal(state) || canDiscard(state));
  const progress = deriveProgress(state, deck);

  return freezeViewModel({
    status: state.status,
    screen: isHome ? "home" : "table",
    screenPresence: deriveScreenPresence(state.status),
    progressText: progress.text,
    progressLabel: progress.label,
    deckId: deck.id,
    startLabel: savedRound === null
      ? "開始對話"
      : `繼續第 ${savedRound.drawnIds.length + 1} 張`,
    startNewVisible: savedRound !== null,
    skipVisible: canSkip(state),
    statusText: copy.statusText,
    interactionHint: copy.interactionHint,
    interactionDescription: getInteractionDescription(state.status),
    question,
    deck: {
      hidden: isHome || isComplete || isError,
      disabled: deckDisabled,
      label: getDeckLabel(state.status),
      depth: deriveDeckDepth(state),
    },
    activeCard: {
      hidden: activeCardHidden || isError,
      disabled: cardDisabled,
      face: FRONT_STATUSES.has(state.status) ? "front" : "back",
      label: getActiveCardLabel(state.status, question),
      keyshortcuts: getActiveCardKeyshortcuts(state.status),
    },
    focusTarget: getFocusTarget(state.status),
    secondaryMenuAvailable:
      canRestart(state) && !isInteractionLocked(state),
    completeVisible: isComplete,
    errorVisible: isError,
    completeText: isComplete ? COMPLETE_TEXT : "",
    completeHint: isComplete ? COMPLETE_HINT : "",
    errorText: isError ? ERROR_TEXT : "",
  });
}

/**
 * Convert a valid GameState snapshot into immutable UI presentation data.
 *
 * @param {import("../state/gameState.js").GameState} state
 * @param {{getById(id: number): object}|null} repository
 * @param {{drawnIds: number[]}|null} [savedRound] an unfinished earlier round
 * @param {{id: string, label: string}} [deck] the chosen deck
 * @returns {Readonly<object>}
 */
export function deriveViewModel(
  state,
  repository,
  savedRound = null,
  deck = DECKS[0],
) {
  assertGameState(state);

  try {
    return buildViewModel(
      state,
      resolveQuestion(state, repository),
      savedRound,
      deck,
    );
  } catch (error) {
    if (error instanceof RangeError) {
      return createErrorViewModel(state);
    }

    throw error;
  }
}

function setHidden(element, hidden) {
  element.hidden = hidden;
}

function applyScreenPresence(element, presence) {
  element.hidden = presence.hidden;
  element.inert = presence.inert;

  if (presence.ariaHidden) {
    element.setAttribute("aria-hidden", "true");
  } else {
    element.removeAttribute("aria-hidden");
  }

  element.dataset.screenPresence = presence.phase;
}

function setDisabled(element, disabled) {
  element.disabled = disabled;
  element.setAttribute("aria-disabled", String(disabled));
}

/**
 * Create the single passive production renderer.
 *
 * @param {object} options
 * @param {object} options.elements
 * @param {object} options.cardElements
 * @param {{getById(id: number): object}|null} options.repository
 * @param {(cardElements: object, question: object) => void} options.renderCard
 * @param {{announce(state: object, previousState?: object|null): void}} options.announcer
 * @param {() => object|null} [options.loadSavedRound]
 * @param {() => {id: string, label: string}} [options.getDeck]
 * @returns {Readonly<{render(state: object): void}>}
 */
export function createRenderer({
  elements,
  cardElements,
  repository,
  renderCard,
  announcer,
  loadSavedRound = () => null,
  getDeck = () => DECKS[0],
} = {}) {
  if (!elements || !cardElements) {
    throw new TypeError("Renderer elements are required.");
  }

  if (typeof renderCard !== "function") {
    throw new TypeError("renderCard is required.");
  }

  if (typeof announcer?.announce !== "function") {
    throw new TypeError("An announcer is required.");
  }

  let previousState = null;

  return Object.freeze({
    render(state) {
      const viewModel = deriveViewModel(
        state,
        repository,
        state.status === "home" ? loadSavedRound() : null,
        getDeck(),
      );
      const announcementState = viewModel.status === state.status
        ? state
        : {
          ...state,
          status: viewModel.status,
          errorMessage: viewModel.errorText,
        };

      applyScreenPresence(
        elements.homeScreen,
        viewModel.screenPresence.home,
      );
      applyScreenPresence(
        elements.tableScreen,
        viewModel.screenPresence.table,
      );
      setHidden(elements.deckMount, viewModel.deck.hidden);
      setHidden(elements.activeCardMount, viewModel.activeCard.hidden);
      // The Home copy stays as it was while the screen fades out.
      if (viewModel.status === "home") {
        elements.startLabel.textContent = viewModel.startLabel;
        setHidden(elements.startNewButton, !viewModel.startNewVisible);

        for (const option of elements.deckOptions) {
          option.checked = option.value === viewModel.deckId;
        }
      }
      setHidden(elements.skipButton, !viewModel.skipVisible);
      setHidden(elements.completePanel, !viewModel.completeVisible);
      setHidden(elements.errorPanel, !viewModel.errorVisible);
      // The reserved secondary slot stays mounted so the Header keeps its
      // geometry; availability is expressed on the trigger itself.
      setHidden(elements.secondaryMenuMount, false);
      setDisabled(
        elements.secondaryMenuTrigger,
        !viewModel.secondaryMenuAvailable,
      );

      elements.tableScreen.dataset.status = viewModel.status;
      elements.progressText.textContent = viewModel.progressText;
      elements.progressText.setAttribute(
        "aria-label",
        viewModel.progressLabel,
      );
      elements.statusText.textContent = viewModel.statusText;
      elements.statusText.hidden = viewModel.statusText === "";
      elements.interactionHint.textContent = viewModel.interactionHint;
      elements.interactionHint.hidden =
        viewModel.interactionHint === "";
      elements.interactionDescription.textContent =
        viewModel.interactionDescription;
      elements.completeText.textContent = viewModel.completeText;
      elements.completeHint.textContent = viewModel.completeHint;
      elements.errorText.textContent = viewModel.errorText;

      setDisabled(elements.deckButton, viewModel.deck.disabled);
      elements.deckButton.setAttribute(
        "aria-label",
        viewModel.deck.label,
      );

      /*
       * Deck depletion is attribute-led on purpose. The deck animations clear
       * inline transform/opacity on these same proxies after every operation,
       * so an inline style here would be wiped; a stylesheet rule keyed off
       * data-deck-layer survives. Retirement starts at the deepest proxy so
       * the decorated top card is the last one standing.
       */
      const proxies = elements.stackCards ?? [];
      const firstVisible = proxies.length - viewModel.deck.depth;

      elements.deckMount.dataset.deckDepth = String(viewModel.deck.depth);

      for (let index = 0; index < proxies.length; index += 1) {
        proxies[index].dataset.deckLayer =
          index >= firstVisible ? "active" : "retired";
      }

      cardElements.root.hidden = viewModel.activeCard.hidden;
      cardElements.root.dataset.status = viewModel.status;
      cardElements.root.dataset.cardFace = viewModel.activeCard.face;
      cardElements.root.setAttribute(
        "aria-disabled",
        String(viewModel.activeCard.disabled),
      );
      cardElements.root.setAttribute(
        "aria-label",
        viewModel.activeCard.label,
      );
      cardElements.root.setAttribute(
        "aria-describedby",
        "table-interaction-description",
      );
      cardElements.root.setAttribute("role", "button");
      cardElements.root.setAttribute("tabindex", "0");

      if (viewModel.activeCard.keyshortcuts === null) {
        cardElements.root.removeAttribute("aria-keyshortcuts");
      } else {
        cardElements.root.setAttribute(
          "aria-keyshortcuts",
          viewModel.activeCard.keyshortcuts,
        );
      }

      if (viewModel.question) {
        renderCard(cardElements, viewModel.question);
      }

      elements.liveRegion.dataset.questionLevel =
        viewModel.question?.level ?? "";
      announcer.announce(announcementState, previousState);

      // The first render is page load, which must never claim the focus.
      if (
        previousState !== null
        && previousState.status !== viewModel.status
        && viewModel.focusTarget !== null
      ) {
        const focusElement = viewModel.focusTarget === "activeCard"
          ? cardElements.root
          : elements[viewModel.focusTarget];

        focusElement?.focus?.({ preventScroll: true });
      }

      previousState = announcementState;
    },
  });
}
