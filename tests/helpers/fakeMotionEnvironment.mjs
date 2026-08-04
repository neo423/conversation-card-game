export function createFakeEventTarget(initialProperties = {}) {
  const listeners = new Map();

  return Object.assign(
    {
      addEventListener(type, listener) {
        if (!listeners.has(type)) {
          listeners.set(type, new Set());
        }

        listeners.get(type).add(listener);
      },

      removeEventListener(type, listener) {
        listeners.get(type)?.delete(listener);
      },

      dispatchEvent(event) {
        const eventObject =
          typeof event === "string" ? { type: event } : event;

        for (const listener of [...(listeners.get(eventObject.type) ?? [])]) {
          listener.call(this, eventObject);
        }

        return true;
      },

      listenerCount(type) {
        return listeners.get(type)?.size ?? 0;
      },

      totalListenerCount() {
        return [...listeners.values()].reduce(
          (total, group) => total + group.size,
          0,
        );
      },
    },
    initialProperties,
  );
}

export function createFakeMediaQueryList(initialMatches = false) {
  const mediaQuery = createFakeEventTarget({
    matches: initialMatches === true,
  });

  mediaQuery.setMatches = (nextMatches) => {
    const matches = nextMatches === true;

    if (mediaQuery.matches === matches) {
      return;
    }

    mediaQuery.matches = matches;
    mediaQuery.dispatchEvent({
      type: "change",
      matches,
    });
  };

  return mediaQuery;
}

export function createFakeTimers() {
  let now = 0;
  let nextId = 1;
  const scheduled = new Map();

  const timers = {
    setTimeout(callback, delayMs) {
      const id = nextId;
      nextId += 1;
      scheduled.set(id, {
        callback,
        dueAt: now + Math.max(0, Number(delayMs) || 0),
      });
      return id;
    },

    clearTimeout(id) {
      scheduled.delete(id);
    },
  };

  function advanceBy(deltaMs) {
    const targetTime = now + deltaMs;

    while (true) {
      const nextTimer = [...scheduled.entries()]
        .filter(([, entry]) => entry.dueAt <= targetTime)
        .sort(
          ([leftId, left], [rightId, right]) =>
            left.dueAt - right.dueAt || leftId - rightId,
        )[0];

      if (!nextTimer) {
        break;
      }

      const [id, entry] = nextTimer;
      scheduled.delete(id);
      now = entry.dueAt;
      entry.callback();
    }

    now = targetTime;
  }

  return {
    timers,
    advanceBy,
    get now() {
      return now;
    },
    get pendingCount() {
      return scheduled.size;
    },
  };
}

export function createFakeScheduler({
  initialNow = 0,
} = {}) {
  let currentNow = initialNow;
  let addCount = 0;
  let removeCount = 0;
  const callbacks = new Set();

  const scheduler = {
    add(callback) {
      addCount += 1;
      callbacks.add(callback);
    },

    remove(callback) {
      removeCount += 1;
      callbacks.delete(callback);
    },

    now() {
      return currentNow;
    },
  };

  function advanceBy(deltaMs) {
    currentNow += deltaMs;

    for (const callback of [...callbacks]) {
      callback();
    }
  }

  return {
    scheduler,
    advanceBy,
    get callbackCount() {
      return callbacks.size;
    },
    get addCount() {
      return addCount;
    },
    get removeCount() {
      return removeCount;
    },
    get now() {
      return currentNow;
    },
  };
}

export function createFakeOrientationSource() {
  const subscribers = new Set();
  const startCalls = [];
  const recalibrateCalls = [];
  let stopCount = 0;
  let destroyCount = 0;

  return {
    source: {
      start(accessResult) {
        startCalls.push(accessResult);
      },

      stop() {
        stopCount += 1;
      },

      subscribe(listener) {
        subscribers.add(listener);
        let active = true;

        return () => {
          if (!active) {
            return;
          }

          active = false;
          subscribers.delete(listener);
        };
      },

      recalibrate(reason) {
        recalibrateCalls.push(reason);
      },

      destroy() {
        destroyCount += 1;
        subscribers.clear();
      },
    },

    emit(event) {
      for (const subscriber of [...subscribers]) {
        subscriber(Object.freeze(event));
      }
    },

    startCalls,
    recalibrateCalls,
    get subscriberCount() {
      return subscribers.size;
    },
    get stopCount() {
      return stopCount;
    },
    get destroyCount() {
      return destroyCount;
    },
  };
}

export function createFakeMotionEnvironment({
  secure = true,
  reducedMotion = false,
  orientationCapability = "constructor",
  permissionHandler,
  hasScreenOrientation = true,
  screenAngle = 0,
  visibilityState = "visible",
} = {}) {
  const fakeClock = createFakeTimers();
  const permissionCalls = [];
  const windowRef = createFakeEventTarget({
    isSecureContext: secure,
  });
  const documentRef = createFakeEventTarget({
    visibilityState,
  });
  const motionQuery = createFakeMediaQueryList(reducedMotion);

  if (orientationCapability === "constructor") {
    function FakeDeviceOrientationEvent() {}

    if (permissionHandler) {
      FakeDeviceOrientationEvent.requestPermission = function (...args) {
        permissionCalls.push({
          args,
          receiver: this,
        });
        return permissionHandler(...args);
      };
    }

    windowRef.DeviceOrientationEvent = FakeDeviceOrientationEvent;
  } else if (orientationCapability === "property") {
    windowRef.ondeviceorientation = null;
  }

  let screenOrientation = null;

  if (hasScreenOrientation) {
    screenOrientation = createFakeEventTarget({
      angle: screenAngle,
    });
    windowRef.screen = {
      orientation: screenOrientation,
    };
  } else {
    windowRef.orientation = screenAngle;
  }

  function emitOrientation(sample = {}) {
    const event = {
      type: "deviceorientation",
      timeStamp: fakeClock.now,
      ...sample,
    };
    windowRef.dispatchEvent(event);
    return event;
  }

  function setScreenAngle(angle) {
    if (screenOrientation) {
      screenOrientation.angle = angle;
      screenOrientation.dispatchEvent({ type: "change" });
      return;
    }

    windowRef.orientation = angle;
    windowRef.dispatchEvent({ type: "orientationchange" });
  }

  function setVisibility(nextVisibilityState) {
    documentRef.visibilityState = nextVisibilityState;
    documentRef.dispatchEvent({ type: "visibilitychange" });
  }

  return {
    windowRef,
    documentRef,
    motionQuery,
    timers: fakeClock.timers,
    permissionCalls,
    emitOrientation,
    setScreenAngle,
    setVisibility,
    setReducedMotion(nextMatches) {
      motionQuery.setMatches(nextMatches);
    },
    advanceBy: fakeClock.advanceBy,
    get pendingTimerCount() {
      return fakeClock.pendingCount;
    },
  };
}
