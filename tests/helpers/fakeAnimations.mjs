const PROMISE_METHODS = [
  "enterDeck",
  "shuffleDeck",
  "drawCard",
  "flipCard",
  "discardCard",
  "resetDeck",
  "springBack",
];

export function createFakeAnimations({
  behaviors = {},
  trace = [],
} = {}) {
  const calls = [];
  const animations = {};

  for (const method of PROMISE_METHODS) {
    animations[method] = (...args) => {
      calls.push({ method, args });
      trace.push(`animation:${method}`);

      if (behaviors[method]) {
        return Promise.resolve(behaviors[method](...args));
      }

      return Promise.resolve();
    };
  }

  animations.setDragTransform = (position) => {
    calls.push({
      method: "setDragTransform",
      args: [position],
    });
    trace.push("animation:setDragTransform");
  };

  animations.finishImmediately = (stage) => {
    calls.push({
      method: "finishImmediately",
      args: [stage],
    });
    trace.push(`animation:finishImmediately:${stage}`);

    if (behaviors.finishImmediately) {
      behaviors.finishImmediately(stage);
    }
  };

  return {
    animations: Object.freeze(animations),
    calls,
  };
}
