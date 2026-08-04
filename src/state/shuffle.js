export function shuffleIds(ids, rng = Math.random) {
  const shuffledIds = [...ids];

  for (let index = shuffledIds.length - 1; index > 0; index -= 1) {
    const rngValue = rng();

    if (
      typeof rngValue !== "number"
      || !Number.isFinite(rngValue)
      || rngValue < 0
      || rngValue >= 1
    ) {
      throw new RangeError(
        "rng must return a finite number in the range [0, 1).",
      );
    }

    const swapIndex = Math.floor(rngValue * (index + 1));
    [shuffledIds[index], shuffledIds[swapIndex]] = [
      shuffledIds[swapIndex],
      shuffledIds[index],
    ];
  }

  return shuffledIds;
}
