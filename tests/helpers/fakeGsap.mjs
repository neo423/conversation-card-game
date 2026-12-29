const NON_STYLE_KEYS = new Set([
  "duration",
  "ease",
  "onComplete",
  "onInterrupt",
  "overwrite",
]);

function normalizeTargets(target) {
  return Array.isArray(target) ? target : [target];
}

function applyVars(state, target, vars) {
  const current = state.get(target) ?? {};
  const next = { ...current };

  for (const [key, value] of Object.entries(vars)) {
    if (!NON_STYLE_KEYS.has(key)) {
      next[key] = value;
    }
  }

  state.set(target, next);
}

export function createFakeGsap() {
  const state = new Map();
  const setCalls = [];
  const toCalls = [];
  const quickSetterCalls = [];
  const quickSetterFactories = [];
  const killTweensOfCalls = [];
  const timelines = [];

  const gsap = {
    set(target, vars) {
      const targets = normalizeTargets(target);

      setCalls.push({ targets, vars: { ...vars } });
      for (const item of targets) {
        applyVars(state, item, vars);
      }
    },

    to(target, vars) {
      const targets = normalizeTargets(target);

      toCalls.push({ targets, vars: { ...vars } });
      for (const item of targets) {
        applyVars(state, item, vars);
      }
      vars.onComplete?.();

      return {
        kill() {
          vars.onInterrupt?.();
        },
      };
    },

    quickSetter(target, property, unit) {
      quickSetterFactories.push({ target, property, unit });

      return (value) => {
        quickSetterCalls.push({
          target,
          property,
          unit,
          value,
        });
        applyVars(state, target, { [property]: value });
      };
    },

    killTweensOf(target) {
      killTweensOfCalls.push(...normalizeTargets(target));
    },

    timeline(options = {}) {
      const labels = new Map();
      const entries = [];
      const appliedEntries = new Set();
      let totalDuration = 0;
      let settled = false;

      const getEntryEnd = (entry) =>
        entry.type === "to"
          ? entry.position + (entry.vars.duration ?? 0)
          : entry.position;

      const applyEntry = (entry) => {
        if (appliedEntries.has(entry)) {
          return;
        }

        appliedEntries.add(entry);

        if (entry.type === "set" || entry.type === "to") {
          for (const target of entry.targets) {
            applyVars(state, target, entry.vars);
          }
          return;
        }

        if (entry.type === "call") {
          entry.callback(...entry.params);
        }
      };

      const orderedEntries = () =>
        entries
          .map((entry, index) => ({ entry, index }))
          .sort((left, right) =>
            getEntryEnd(left.entry) - getEntryEnd(right.entry)
            || left.index - right.index
          )
          .map(({ entry }) => entry);

      const timeline = {
        addLabel(name, position) {
          labels.set(name, position);
          entries.push({ type: "label", name, position });
          return timeline;
        },

        set(target, vars, position = 0) {
          entries.push({
            type: "set",
            targets: normalizeTargets(target),
            vars: { ...vars },
            position,
          });
          totalDuration = Math.max(totalDuration, position);
          return timeline;
        },

        to(target, vars, position = 0) {
          const duration = vars.duration ?? 0;

          entries.push({
            type: "to",
            targets: normalizeTargets(target),
            vars: { ...vars },
            position,
          });
          totalDuration = Math.max(
            totalDuration,
            position + duration,
          );
          return timeline;
        },

        call(callback, params = [], position = 0) {
          const normalizedParams = Array.isArray(params) ? params : [];

          entries.push({
            type: "call",
            callback,
            params: normalizedParams,
            position,
          });
          totalDuration = Math.max(totalDuration, position);
          return timeline;
        },

        timeScale(rate) {
          timeline.rate = rate;
          return timeline;
        },

        advanceTo(position) {
          if (settled) {
            return timeline;
          }

          for (const entry of orderedEntries()) {
            if (getEntryEnd(entry) <= position) {
              applyEntry(entry);
            }
          }
          return timeline;
        },

        complete() {
          if (settled) {
            return;
          }

          settled = true;
          for (const entry of orderedEntries()) {
            applyEntry(entry);
          }
          options.onComplete?.();
        },

        interrupt() {
          if (settled) {
            return;
          }

          settled = true;
          options.onInterrupt?.();
        },

        duration() {
          return Number(totalDuration.toFixed(6));
        },

        entries,
        labels,
      };

      timelines.push(timeline);
      return timeline;
    },
  };

  return {
    gsap,
    read(target) {
      return Object.freeze({ ...(state.get(target) ?? {}) });
    },
    setCalls,
    toCalls,
    quickSetterCalls,
    quickSetterFactories,
    killTweensOfCalls,
    timelines,
  };
}
