const ACCESS_STATUSES = new Set([
  "granted",
  "denied",
  "not-required",
  "unsupported",
  "insecure",
  "error",
  "reduced",
]);

const ERROR_ACCESS_RESULT = Object.freeze({
  status: "error",
  sensorAllowed: false,
});

function normalizeAccessResult(result) {
  if (
    result === null
    || typeof result !== "object"
    || !ACCESS_STATUSES.has(result.status)
  ) {
    return ERROR_ACCESS_RESULT;
  }

  return Object.freeze({
    status: result.status,
    sensorAllowed: result.sensorAllowed === true,
  });
}

/**
 * Resolve optional motion capability within a user-started flow.
 *
 * Permission failure is presentation-only and always becomes an error
 * capability result before the injected start callback runs.
 *
 * @param {{
 *   requestAccess: () => Promise<object>|object,
 *   onAccess: (result: Readonly<{
 *     status: string,
 *     sensorAllowed: boolean
 *   }>) => Promise<void>|void,
 *   start: () => Promise<unknown>|unknown
 * }} options
 * @returns {{run: () => Promise<unknown>}}
 */
export function createMotionAccessGate({
  requestAccess,
  onAccess,
  start,
}) {
  if (typeof requestAccess !== "function") {
    throw new TypeError("requestAccess must be a function.");
  }

  if (typeof onAccess !== "function") {
    throw new TypeError("onAccess must be a function.");
  }

  if (typeof start !== "function") {
    throw new TypeError("start must be a function.");
  }

  let runPromise = null;

  const run = () => {
    if (runPromise !== null) {
      return runPromise;
    }

    runPromise = (async () => {
      let accessResult;

      try {
        accessResult = normalizeAccessResult(await requestAccess());
      } catch {
        accessResult = ERROR_ACCESS_RESULT;
      }

      await onAccess(accessResult);
      return start();
    })();

    return runPromise;
  };

  return Object.freeze({
    run,
  });
}
