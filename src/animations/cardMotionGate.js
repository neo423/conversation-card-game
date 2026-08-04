/**
 * Run one presentation operation only after Card motion reaches neutral.
 *
 * The resume ramp starts after the operation settles, but remains owned by the
 * motion runtime and does not extend the operation's public completion time.
 *
 * @param {{
 *   motion: {
 *     suspend: (reason: string) => Promise<void>,
 *     resume: (reason: string) => Promise<void>
 *   },
 *   reason: string,
 *   operation: () => unknown|Promise<unknown>
 * }} options
 * @returns {Promise<unknown>}
 */
export async function withSuspendedCardMotion({
  motion,
  reason,
  operation,
}) {
  if (
    typeof motion?.suspend !== "function"
    || typeof motion?.resume !== "function"
  ) {
    throw new TypeError("motion must provide suspend and resume.");
  }

  if (typeof reason !== "string" || reason.length === 0) {
    throw new TypeError("reason must be a non-empty string.");
  }

  if (typeof operation !== "function") {
    throw new TypeError("operation must be a function.");
  }

  await motion.suspend(reason);

  try {
    return await operation();
  } finally {
    try {
      const resumeRamp = motion.resume(reason);

      void Promise.resolve(resumeRamp).catch(() => {});
    } catch {
      // Motion recovery must not replace the operation's result or error.
    }
  }
}
