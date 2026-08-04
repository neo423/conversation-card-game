import {
  canDiscard,
  canDraw,
  canEnterTable,
  canRestart,
  canReveal,
  canShuffle,
} from "../state/selectors.js";
import { shuffleIds } from "../state/shuffle.js";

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
}) {
  let operationPending = false;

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
    const questionIds = repository.questions.map(({ id }) => id);
    return shuffleIds(questionIds, rng);
  }

  function enterTable() {
    return runIfAllowed(canEnterTable, async () => {
      await session.dispatch({ type: "ENTER_TABLE_STARTED" });
      await playAnimation("enter", () => animations.enterDeck());
      await session.dispatch({ type: "ENTER_TABLE_COMPLETED" });
    });
  }

  function shuffle() {
    return runIfAllowed(canShuffle, async () => {
      await session.dispatch({ type: "SHUFFLE_STARTED" });
      const order = getShuffledOrder();
      await playAnimation("shuffle", () => animations.shuffleDeck());
      await session.dispatch({
        type: "SHUFFLE_COMPLETED",
        order,
      });
    });
  }

  function draw() {
    return runIfAllowed(canDraw, async (snapshot) => {
      const cardId = snapshot.remainingIds.at(-1);

      await session.dispatch({ type: "DRAW_STARTED" });
      await playAnimation("draw", () => animations.drawCard());
      await session.dispatch({
        type: "DRAW_COMPLETED",
        cardId,
      });
    });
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

  function restart() {
    return runIfAllowed(canRestart, async (snapshot) => {
      const hadCurrentCard = snapshot.currentCardId !== null;

      await session.dispatch({ type: "RESTART_STARTED" });
      const order = getShuffledOrder();

      if (hadCurrentCard) {
        await playAnimation("reset", () => animations.resetDeck());
      }

      await playAnimation("shuffle", () => animations.shuffleDeck());
      await session.dispatch({
        type: "RESTART_COMPLETED",
        order,
      });
    });
  }

  return Object.freeze({
    enterTable,
    shuffle,
    draw,
    reveal,
    discard,
    restart,
  });
}
