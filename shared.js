/* ==========================================================================
   Dynamo Micrometer — Shared Configuration, Audio, Feedback & Progress API
   ========================================================================== */
(function (global) {
  "use strict";

  const STORAGE_KEY = "dynamo_micrometer_progress_v1";
  const SOUND_KEY = "dynamo_micrometer_sound_v1";

  const DYNAMO_CONFIG = {
    storageKey: STORAGE_KEY,
    soundKey: SOUND_KEY,
    totalPhases: 20,
    levels: [
      {
        id: 1,
        title: "Hydro Workshop",
        shortTitle: "Level 1",
        subtitle: "Precision Workshop",
        description: "Master platform movement, calibrate the 2D micrometer, build a magnetic bridge, and power the hydro turbine.",
        icon: "🔬",
        url: "index.html",
        phases: ["Move & Jump", "Micrometer", "Magnet Bridge", "Hydro Turbine"]
      },
      {
        id: 2,
        title: "Mechanical Adventure",
        shortTitle: "Level 2",
        subtitle: "Mechanical Adventure",
        description: "Escape the gear factory, assemble gear ratios, measure moving shafts, and stabilize the dynamo core.",
        icon: "⚙️",
        url: "level2.html",
        phases: ["Escape", "Gears", "Measure", "Dynamo"]
      },
      {
        id: 3,
        title: "Dynamo Power Station",
        shortTitle: "Level 3",
        subtitle: "Dynamo Power Station",
        description: "Collect energy cells, restore electrical circuits, regulate station voltage, and rescue the power grid.",
        icon: "⚡",
        url: "level3.html",
        phases: ["Explorer", "Circuits", "Voltage", "Rescue"]
      },
      {
        id: 4,
        title: "Quality Inspection Laboratory",
        shortTitle: "Level 4",
        subtitle: "Quality Inspection Laboratory",
        description: "Inspect conveyor parts, operate the precision scanner, diagnose defects, and pass the master quality test.",
        icon: "🛠️",
        url: "level4.html",
        phases: ["Conveyor", "Scanner", "Detective", "Master Test"]
      },
      {
        id: 5,
        title: "Final Dynamo Adventure",
        shortTitle: "Level 5",
        subtitle: "Ultimate Engineering Factory",
        description: "Collect all factory gears, match mechanical pairs, hit the measurement dash target, and power the dynamo.",
        icon: "🏆",
        url: "level5.html",
        phases: ["Gear Collector", "Gear Matching", "Measurement Dash", "Dynamo Celebration"]
      }
    ]
  };

  function defaultProgress() {
    return {
      version: 1,
      unlockedLevel: 1,
      levels: {
        1: { completed: false, bestScore: 0, phasesCompleted: 0, lastPlayedAt: null },
        2: { completed: false, bestScore: 0, phasesCompleted: 0, lastPlayedAt: null },
        3: { completed: false, bestScore: 0, phasesCompleted: 0, lastPlayedAt: null },
        4: { completed: false, bestScore: 0, phasesCompleted: 0, lastPlayedAt: null },
        5: { completed: false, bestScore: 0, phasesCompleted: 0, lastPlayedAt: null }
      }
    };
  }

  function safeReadStorage(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {
      // Ignore storage quota or private mode restrictions
    }
    return false;
  }

  const DynamoProgress = {
    getProgress() {
      const base = defaultProgress();
      const raw = safeReadStorage(STORAGE_KEY);
      if (!raw) return base;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return base;
        const merged = defaultProgress();
        if (typeof parsed.unlockedLevel === "number") {
          merged.unlockedLevel = Math.max(1, Math.min(5, parsed.unlockedLevel));
        }
        if (parsed.levels && typeof parsed.levels === "object") {
          for (let i = 1; i <= 5; i++) {
            const src = parsed.levels[i] || parsed.levels[String(i)];
            if (src && typeof src === "object") {
              merged.levels[i] = {
                completed: Boolean(src.completed),
                bestScore: Number.isFinite(Number(src.bestScore)) ? Math.max(0, Number(src.bestScore)) : 0,
                phasesCompleted: Number.isFinite(Number(src.phasesCompleted))
                  ? Math.max(0, Math.min(4, Number(src.phasesCompleted)))
                  : 0,
                lastPlayedAt: src.lastPlayedAt || null
              };
            }
          }
        }
        return merged;
      } catch (_) {
        return base;
      }
    },

    saveLevelResult(levelNum, score, phasesCompleted = 4, completed = true) {
      const lvl = Math.max(1, Math.min(5, Number(levelNum) || 1));
      const progress = this.getProgress();
      const entry = progress.levels[lvl];
      const numericScore = Math.max(0, Math.round(Number(score) || 0));
      const numericPhases = Math.max(0, Math.min(4, Number(phasesCompleted) || 0));

      entry.bestScore = Math.max(entry.bestScore, numericScore);
      entry.phasesCompleted = Math.max(entry.phasesCompleted, numericPhases);
      if (completed) {
        entry.completed = true;
        entry.phasesCompleted = 4;
        if (lvl < 5 && progress.unlockedLevel <= lvl) {
          progress.unlockedLevel = lvl + 1;
        }
      }
      entry.lastPlayedAt = new Date().toISOString();
      safeWriteStorage(STORAGE_KEY, JSON.stringify(progress));
      return progress;
    },

    isLevelUnlocked(levelNum) {
      const lvl = Number(levelNum) || 1;
      if (lvl <= 1) return true;
      const progress = this.getProgress();
      return lvl <= progress.unlockedLevel || progress.levels[lvl].completed;
    },

    getStats() {
      const progress = this.getProgress();
      let completedLevels = 0;
      let completedPhases = 0;
      let totalScore = 0;
      for (let i = 1; i <= 5; i++) {
        const entry = progress.levels[i];
        if (entry.completed) completedLevels++;
        completedPhases += entry.completed ? 4 : entry.phasesCompleted;
        totalScore += entry.bestScore;
      }
      return {
        completedLevels,
        totalLevels: 5,
        completedPhases,
        totalPhases: DYNAMO_CONFIG.totalPhases,
        totalScore,
        unlockedLevel: progress.unlockedLevel,
        completionPercent: Math.round((completedLevels / 5) * 100)
      };
    },

    resetProgress() {
      const fresh = defaultProgress();
      safeWriteStorage(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
  };

  const DynamoFeedback = {
    set(el, message, tone = "info") {
      if (!el) return;
      el.textContent = message;
      el.dataset.tone = tone;
      const colors = {
        good: "#65f0c1",
        warn: "#fde047",
        bad: "#fda4af",
        info: "#7dd3fc"
      };
      el.style.color = colors[tone] || colors.info;
    }
  };

  global.DYNAMO_CONFIG = DYNAMO_CONFIG;
  global.DynamoProgress = DynamoProgress;
  global.DynamoFeedback = DynamoFeedback;
})(typeof window !== "undefined" ? window : globalThis);
