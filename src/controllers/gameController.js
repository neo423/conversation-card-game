import {
  canDiscard,
  canDraw,
  canEnterTable,
  canRestart,
  canReturnHome,
  canReveal,
  canShuffle,
  canSkip,
} from "../state/selectors.js";
import {
  ORDER_GRADUAL,
  createQuestionOrder,
  isOrderMode,
} from "../state/questionOrder.js";

function getErrorMessage(error) {
  if (error instanceof Error && error.message.trim() !== "") {
    return error.message;
  }

  if (typeof error === "string" && error.trim() !== "") {
    return error;
  }

  return "Game session operation failed.";
}

export function createGameController({
  session,
  repository,
  animations,
  rng = Math.random,
  initialOrderMode = ORDER_GRADUAL,
  dealQuestions = () => repository.questions,
}) {
  let operationPending = false;
  let shufflePlaying = false;
  let orderMode = initialOrderMode;

  async function dispatchFailure(error) {
    try {
      await session.dispatch({
        type: "SESSION_FAILED",
        message: getErrorMessage(error),
      });
    } catch {
      throw error;
    }
  }

  async function playAnimation(stage, play) {
    try {
      await play();
    } catch {
      animations.finishImmediately(stage);
    }
  }

  async function runIfAllowed(selector, operation) {
    if (operationPending) {
      return;
    }

    let snapshot;

    try {
      snapshot = session.getState();
    } catch (error) {
      await dispatchFailure(error);
      return;
    }

    if (!selector(snapshot)) {
      return;
    }

    operationPending = true;

    try {
      await operation(snapshot);
    } catch (error) {
      await dispatchFailure(error);
    } finally {
      operationPending = false;
    }
  }

  function getShuffledOrder() {
    return createQuestionOrder(dealQuestions(), orderMode, rng);
  }

  async function playShuffle(options) {
    shufflePlaying = true;

    try {
      await playAnimation("shuffle", () => animations.shuffleDeck(options));
    } finally {
      shufflePlaying = false;
    }
  }

  async function dealTopCard() {
    const cardId = session.getState().remainingIds.at(-1);

    await session.dispatch({ type: "DRAW_STARTED" });
    await playAnimation("draw", () => animations.drawCard());
    await session.dispatch({ type: "DRAW_COMPLETED", cardId });
  }

  function enterTable() {
    return runIfAllowed(canEnterTable, async () => {
      await session.dispatch({ type: "ENTER_TABLE_STARTED" });
      await playAnimation("enter", () => animations.enterDeck());
      await session.dispatch({ type: "ENTER_TABLE_COMPLETED" });
    });
  }

  /** Reopen a saved round: same deck, straight to its next card. */
  function resume({ order, drawnIds }) {
    return runIfAllowed(canEnterTable, async () => {
      await session.dispatch({ type: "ENTER_TABLE_STARTED" });
      await playAnimation("enter", () => animations.enterDeck());
      await session.dispatch({ type: "ROUND_RESUMED", order, drawnIds });
      await dealTopCard();
    });
  }

  function shuffle() {
    return runIfAllowed(canShuffle, async () => {
      await session.dispatch({ type: "SHUFFLE_STARTED" });
      const order = getShuffledOrder();
      await playShuffle();
      await session.dispatch({
        type: "SHUFFLE_COMPLETED",
        order,
      });
      await dealTopCard();
    });
  }

  /** Jump to the end of a running shuffle; the deal follows as usual. */
  function skipShuffle() {
    if (shufflePlaying) {
      animations.finishImmediately("shuffle");
    }
  }

  function draw() {
    return runIfAllowed(canDraw, dealTopCard);
  }

  function reveal() {
    return runIfAllowed(canReveal, async () => {
      await session.dispatch({ type: "REVEAL_STARTED" });
      await playAnimation("flip", () => animations.flipCard());
      await session.dispatch({ type: "REVEAL_COMPLETED" });
    });
  }

  function discard(direction, source) {
    if (
      (direction !== "left" && direction !== "right")
      || (source !== "gesture" && source !== "button")
    ) {
      return Promise.resolve();
    }

    return runIfAllowed(canDiscard, async (snapshot) => {
      const hasReplacement = snapshot.remainingIds.length > 0;

      await session.dispatch({
        type: "DISCARD_STARTED",
        direction,
        source,
      });
      await playAnimation(
        "discard",
        () => animations.discardCard(direction),
      );

      if (hasReplacement) {
        await playAnimation(
          "draw",
          () => animations.drawCard({ replacement: true }),
        );
      }

      await session.dispatch({ type: "DISCARD_COMPLETED" });
    });
  }

  /** Put the open card at the bottom of the deck and deal the next one. */
  function skip() {
    return runIfAllowed(canSkip, async () => {
      await session.dispatch({
        type: "DISCARD_STARTED",
        direction: "left",
        source: "button",
      });
      await playAnimation("discard", () => animations.discardCard("left"));
      await playAnimation(
        "draw",
        () => animations.drawCard({ replacement: true }),
      );
      await session.dispatch({ type: "SKIP_COMPLETED" });
    });
  }

  /** Applies to the cards still in the deck at once, not just next round. */
  function setOrderMode(mode) {
    if (!isOrderMode(mode) || mode === orderMode) {
      return Promise.resolve();
    }

    orderMode = mode;

    return runIfAllowed(
      (state) => state.remainingIds.length > 1,
      async (snapshot) => {
        const remaining = repository.questions.filter(({ id }) =>
          snapshot.remainingIds.includes(id));

        await session.dispatch({
          type: "REMAINING_REORDERED",
          order: createQuestionOrder(remaining, orderMode, rng),
        });
      },
    );
  }

  function restart() {
    return runIfAllowed(canRestart, async (snapshot) => {
      const hadCurrentCard = snapshot.currentCardId !== null;

      await session.dispatch({ type: "RESTART_STARTED" });
      const order = getShuffledOrder();

      if (hadCurrentCard) {
        await playAnimation("reset", () => animations.resetDeck());
      }

      await playShuffle({ quick: true });
      await session.dispatch({
        type: "RESTART_COMPLETED",
        order,
      });
      await dealTopCard();
    });
  }

  function returnHome() {
    return runIfAllowed(canReturnHome, async (snapshot) => {
      if (snapshot.currentCardId !== null) {
        await playAnimation("reset", () => animations.resetDeck());
      }

      await session.dispatch({ type: "RETURN_HOME" });
    });
  }

  return Object.freeze({
    enterTable,
    resume,
    shuffle,
    skipShuffle,
    draw,
    reveal,
    discard,
    skip,
    setOrderMode,
    restart,
    returnHome,
  });
}
