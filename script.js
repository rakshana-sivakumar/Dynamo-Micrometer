/* ==========================================================================
   Dynamo Micrometer — Level 1: Hydro Workshop (4 Playable Phases)
   ========================================================================== */
(() => {
  "use strict";

  // --------------------------------------------------------------------------
  // DOM References
  // --------------------------------------------------------------------------
  const dom = {
    canvas: document.getElementById("gameCanvas"),
    phaseTabs: document.querySelectorAll(".phase-tab"),
    btnBeginner: document.getElementById("btnBeginner"),
    btnPause: document.getElementById("btnPause"),
    btnRestartPhase: document.getElementById("btnRestartPhase"),
    btnRestartLevel: document.getElementById("btnRestartLevel"),
    btnSound: document.getElementById("btnSound"),
    btnGuide: document.getElementById("btnGuide"),

    energyBadge: document.getElementById("energyBadge"),
    energyFill: document.getElementById("energyFill"),
    energyText: document.getElementById("energyText"),
    phaseBadge: document.getElementById("phaseBadge"),
    objectiveText: document.getElementById("objectiveText"),
    starsBadge: document.getElementById("starsBadge"),
    orbsText: document.getElementById("orbsText"),
    scoreText: document.getElementById("scoreText"),

    feedbackBanner: document.getElementById("feedbackBanner"),
    pauseOverlay: document.getElementById("pauseOverlay"),
    btnResume: document.getElementById("btnResume"),
    btnOverlayRestartPhase: document.getElementById("btnOverlayRestartPhase"),
    btnOverlayRestartLevel: document.getElementById("btnOverlayRestartLevel"),

    phaseClearOverlay: document.getElementById("phaseClearOverlay"),
    phaseClearTitle: document.getElementById("phaseClearTitle"),
    phaseClearDesc: document.getElementById("phaseClearDesc"),
    btnNextPhase: document.getElementById("btnNextPhase"),
    btnReplayPhase: document.getElementById("btnReplayPhase"),

    levelCompleteOverlay: document.getElementById("levelCompleteOverlay"),
    finalPhasesText: document.getElementById("finalPhasesText"),
    finalScoreText: document.getElementById("finalScoreText"),
    finalOrbsText: document.getElementById("finalOrbsText"),
    btnReplayLevel1: document.getElementById("btnReplayLevel1"),

    controlsPhase1: document.getElementById("controlsPhase1"),
    controlsPhase2: document.getElementById("controlsPhase2"),
    controlsPhase3: document.getElementById("controlsPhase3"),
    controlsPhase4: document.getElementById("controlsPhase4"),

    btnMoveLeft: document.getElementById("btnMoveLeft"),
    btnMoveRight: document.getElementById("btnMoveRight"),
    btnJump: document.getElementById("btnJump"),

    stepBtns: document.querySelectorAll(".step-btn"),
    p2CurrentText: document.getElementById("p2CurrentText"),
    p2TargetText: document.getElementById("p2TargetText"),
    btnP2Ratchet: document.getElementById("btnP2Ratchet"),
    btnP2Lock: document.getElementById("btnP2Lock"),
    btnP2Check: document.getElementById("btnP2Check"),

    btnP3Flip: document.getElementById("btnP3Flip"),
    btnP3AutoHint: document.getElementById("btnP3AutoHint"),
    btnP3MoveLeft: document.getElementById("btnP3MoveLeft"),
    btnP3MoveRight: document.getElementById("btnP3MoveRight"),
    p3TipText: document.getElementById("p3TipText"),

    btnP4Valve: document.getElementById("btnP4Valve"),
    btnP4Coil: document.getElementById("btnP4Coil"),
    btnP4Boost: document.getElementById("btnP4Boost"),
    p4TipText: document.getElementById("p4TipText"),

    btnToggleHelp: document.getElementById("btnToggleHelp"),
    helpGrid: document.getElementById("helpGrid"),
    guideModal: document.getElementById("guideModal"),
    btnCloseGuide: document.getElementById("btnCloseGuide")
  };

  const W = 1080;
  const H = 440;

  // --------------------------------------------------------------------------
  // Synthesized Web Audio Feedback (Zero External Files)
  // --------------------------------------------------------------------------
  const sfx = {
    ctx: null,
    enabled: true,
    lastTick: 0,

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    tone(freq, dur = 0.08, type = "sine", vol = 0.08, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },

    jump() {
      this.tone(280, 0.14, "sine", 0.09, 580);
    },

    orb() {
      this.tone(587.33, 0.1, "triangle", 0.09, 880);
    },

    tick() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      if (now - this.lastTick < 0.02) return;
      this.lastTick = now;
      this.tone(1100, 0.025, "triangle", 0.05, 420);
    },

    snap(good = true) {
      if (good) {
        this.tone(440, 0.09, "triangle", 0.09, 660);
      } else {
        this.tone(200, 0.14, "sawtooth", 0.07, 130);
      }
    },

    win() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    },

    error() {
      this.tone(185, 0.22, "sawtooth", 0.08, 110);
    }
  };

  // --------------------------------------------------------------------------
  // Game State (Level 1 — 4 Playable Phases)
  // --------------------------------------------------------------------------
  const state = {
    phase: 1,              // 1 | 2 | 3 | 4
    completedPhases: new Set(),
    beginnerMode: true,    // Unlimited energy & helpful guides ON by default
    energy: 100,           // 0..100 (never drains when idle!)
    score: 0,
    orbsCollected: 0,
    paused: false,
    phaseCleared: false,
    levelWon: false,
    helpVisible: true,

    // Shared input flags
    keys: { left: false, right: false, jump: false, valve: false },
    pointerInput: { left: false, right: false, valve: false },

    // Particle burst array
    particles: [],
    clouds: [
      { x: 120, y: 66, s: 1.0 },
      { x: 470, y: 48, s: 0.8 },
      { x: 830, y: 76, s: 1.15 }
    ],
    bannerTimer: null,
    lastTime: performance.now(),

    // Phase 1: Movement & Jumping
    p1: {
      player: {
        x: 70, y: 311, w: 34, h: 44,
        vx: 0, vy: 0, facing: 1,
        onGround: false, coyote: 0, jumpBuf: 0, walkTime: 0,
        safeX: 70, safeY: 311
      },
      platforms: [
        { x: 18, y: 355, w: 225, h: 85, style: "grass" },
        { x: 285, y: 310, w: 150, h: 24, style: "steel" },
        { x: 480, y: 262, w: 155, h: 24, style: "steel" },
        { x: 680, y: 222, w: 145, h: 24, style: "steel" },
        { x: 862, y: 275, w: 200, h: 165, style: "workshop" }
      ],
      orbs: [
        { x: 360, y: 274, taken: false },
        { x: 558, y: 226, taken: false },
        { x: 752, y: 186, taken: false }
      ],
      door: { x: 956, y: 201, w: 62, h: 74 }
    },

    // Phase 2: Adjust Micrometer & Match Target
    p2: {
      reading: 1000,   // hundredths of mm (10.00 mm)
      target: 1245,    // 12.45 mm
      locked: false,
      dragActive: false,
      dragLastX: 0,
      dragLastY: 0,
      dragAccum: 0
    },

    // Phase 3: Connect Magnetic Blocks to Build Bridge
    p3: {
      selectedBlockId: null,
      draggingBlockId: null,
      dragX: 0,
      dragY: 0,
      hintSlot: -1,
      bridgeComplete: false,
      blocks: [],
      slots: [null, null, null, null],
      player: { x: 85, y: 266, w: 34, h: 44, vx: 0, vy: 0, facing: 1, onGround: true, walkTime: 0 }
    },

    // Phase 4: Activate Hydroelectric Turbine
    p4: {
      valveOpen: 0,        // 0..100
      turbineAngle: 0,
      turbineSpeed: 0,
      coilsEngaged: false,
      gridPower: 0,        // 0..100
      waterDrops: []
    }
  };

  // --------------------------------------------------------------------------
  // Utility & UI Helpers
  // --------------------------------------------------------------------------
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function formatMm(hundredths) {
    return (hundredths / 100).toFixed(2);
  }

  function showBanner(msg, tone = "good", ms = 2400) {
    clearTimeout(state.bannerTimer);
    dom.feedbackBanner.textContent = msg;
    dom.feedbackBanner.className = `feedback-banner ${tone}`;
    state.bannerTimer = setTimeout(() => {
      dom.feedbackBanner.classList.add("hidden");
    }, ms);
  }

  function spawnParticles(x, y, colors, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.4;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        life: 1,
        r: 3 + Math.random() * 3.5,
        color: colors[i % colors.length]
      });
    }
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function clearInputs() {
    state.keys.left = false;
    state.keys.right = false;
    state.keys.jump = false;
    state.keys.valve = false;
    state.pointerInput.left = false;
    state.pointerInput.right = false;
    state.pointerInput.valve = false;
    [dom.btnMoveLeft, dom.btnMoveRight, dom.btnP3MoveLeft, dom.btnP3MoveRight, dom.btnP4Valve].forEach((b) => {
      if (b) b.classList.remove("held");
    });
  }

  // --------------------------------------------------------------------------
  // Phase Initialization & Reset
  // --------------------------------------------------------------------------
  function initPhase(phaseNum, resetLevelStats = false) {
    state.phase = phaseNum;
    state.paused = false;
    state.phaseCleared = false;
    state.levelWon = false;
    state.particles = [];
    clearInputs();

    dom.pauseOverlay.classList.add("hidden");
    dom.phaseClearOverlay.classList.add("hidden");
    dom.levelCompleteOverlay.classList.add("hidden");
    dom.btnPause.classList.remove("paused");
    dom.btnPause.textContent = "⏸ Pause";

    if (resetLevelStats) {
      state.completedPhases.clear();
      state.score = 0;
      state.orbsCollected = 0;
      state.energy = 100;
    }

    // Reset Phase 1
    if (phaseNum === 1) {
      state.p1.player = {
        x: 70, y: 311, w: 34, h: 44,
        vx: 0, vy: 0, facing: 1,
        onGround: false, coyote: 0, jumpBuf: 0, walkTime: 0,
        safeX: 70, safeY: 311
      };
      state.p1.orbs.forEach((o) => { o.taken = false; });
      state.orbsCollected = 0;
    }

    // Reset Phase 2
    if (phaseNum === 2) {
      const targets = [1245, 865, 1435, 1180, 1525];
      state.p2.target = targets[Math.floor(Math.random() * targets.length)];
      state.p2.reading = 1000;
      state.p2.locked = false;
      state.p2.dragActive = false;
    }

    // Reset Phase 3
    if (phaseNum === 3) {
      state.p3.selectedBlockId = 0;
      state.p3.draggingBlockId = null;
      state.p3.hintSlot = -1;
      state.p3.bridgeComplete = false;
      state.p3.slots = [null, null, null, null];
      state.p3.blocks = [
        { id: 0, label: "B1", left: "S", right: "N", color: "#0284c7", slot: -1, trayX: 190, trayY: 64 },
        { id: 1, label: "B2", left: "N", right: "S", color: "#7c3aed", slot: -1, trayX: 370, trayY: 64 },
        { id: 2, label: "B3", left: "S", right: "N", color: "#0d9488", slot: -1, trayX: 550, trayY: 64 },
        { id: 3, label: "B4", left: "N", right: "S", color: "#db2777", slot: -1, trayX: 730, trayY: 64 }
      ];
      state.p3.player = { x: 85, y: 266, w: 34, h: 44, vx: 0, vy: 0, facing: 1, onGround: true, walkTime: 0 };
      dom.btnP3MoveLeft.classList.add("hidden");
      dom.btnP3MoveRight.classList.add("hidden");
      dom.p3TipText.innerHTML =
        '<strong>How to Build:</strong> Click or drag a magnetic block from the top tray into an empty bridge slot below. Opposite poles attract (<strong>N ↔ S</strong> turns green). Click a placed block (or press <strong>F</strong>) to flip its poles!';
    }

    // Reset Phase 4
    if (phaseNum === 4) {
      state.p4.valveOpen = 0;
      state.p4.turbineAngle = 0;
      state.p4.turbineSpeed = 0;
      state.p4.coilsEngaged = false;
      state.p4.gridPower = 0;
      state.p4.waterDrops = [];
      dom.btnP4Coil.disabled = true;
      dom.btnP4Boost.disabled = true;
    }

    updatePhaseUI();
  }

  function completeCurrentPhase(title, desc) {
    if (state.phaseCleared || state.levelWon) return;
    clearInputs();
    state.completedPhases.add(state.phase);
    state.score += 300;
    if (!state.beginnerMode) {
      state.energy = Math.min(100, state.energy + 20);
    }
    sfx.win();
    spawnParticles(W * 0.5, H * 0.42, ["#22c55e", "#fbbf24", "#38bdf8", "#fb7185"], 36);

    if (state.phase < 4) {
      state.phaseCleared = true;
      if (window.DynamoProgress) {
        window.DynamoProgress.saveLevelResult(1, state.score, state.completedPhases.size, false);
      }
      dom.phaseClearTitle.textContent = title;
      dom.phaseClearDesc.textContent = desc;
      dom.phaseClearOverlay.classList.remove("hidden");
    } else {
      state.levelWon = true;
      if (window.DynamoProgress) {
        window.DynamoProgress.saveLevelResult(1, state.score, state.completedPhases.size, true);
      }
      dom.finalPhasesText.textContent = `${state.completedPhases.size} / 4`;
      dom.finalScoreText.textContent = String(state.score);
      dom.finalOrbsText.textContent = `${state.orbsCollected} / 3`;
      dom.levelCompleteOverlay.classList.remove("hidden");
    }
    updatePhaseUI();
  }

  // --------------------------------------------------------------------------
  // UI & Objective Sync
  // --------------------------------------------------------------------------
  function updatePhaseUI() {
    // Phase tabs
    dom.phaseTabs.forEach((tab) => {
      const p = Number(tab.dataset.phase);
      tab.classList.toggle("active", p === state.phase);
      tab.classList.toggle("done", state.completedPhases.has(p));
    });

    // Context-sensitive control dock
    dom.controlsPhase1.classList.toggle("hidden", state.phase !== 1);
    dom.controlsPhase2.classList.toggle("hidden", state.phase !== 2);
    dom.controlsPhase3.classList.toggle("hidden", state.phase !== 3);
    dom.controlsPhase4.classList.toggle("hidden", state.phase !== 4);

    // Energy (never drains passively!)
    const pct = state.beginnerMode ? 100 : Math.round(state.energy);
    dom.energyFill.style.width = `${pct}%`;
    dom.energyText.textContent = state.beginnerMode ? "∞ 100%" : `${pct}%`;
    dom.energyBadge.textContent = state.beginnerMode ? "UNLIMITED • NO DRAIN" : "NO IDLE DRAIN";

    // Stats
    dom.phaseBadge.textContent = `PHASE ${state.phase} OF 4`;
    dom.starsBadge.textContent = `★ ${state.completedPhases.size} / 4 PHASES`;
    dom.orbsText.textContent = `${state.orbsCollected} / 3`;
    dom.scoreText.textContent = String(state.score);

    // Phase-specific live UI & Next Objective
    if (state.levelWon) {
      dom.objectiveText.textContent = "Level 1 Complete! Hydroelectric turbine and workshop grid are at 100% power!";
      return;
    }

    if (state.paused) {
      dom.objectiveText.textContent = "Game paused. Click Resume (or press P) to continue.";
      return;
    }

    if (state.phase === 1) {
      dom.objectiveText.textContent =
        "Move with ← / → (or A / D) and jump with Space / ↑ across the platforms to reach the Micrometer Bench door!";
    } else if (state.phase === 2) {
      const diff = state.p2.target - state.p2.reading;
      const tol = state.beginnerMode ? 2 : 1;
      dom.p2CurrentText.textContent = `${formatMm(state.p2.reading)} mm`;
      dom.p2TargetText.textContent = `${formatMm(state.p2.target)} mm`;
      dom.btnP2Lock.textContent = state.p2.locked ? "🔓 Unlock Spindle (L)" : "🔒 Lock Spindle (L)";
      dom.btnP2Lock.classList.toggle("locked", state.p2.locked);

      if (Math.abs(diff) <= tol) {
        dom.objectiveText.textContent =
          `Target ${formatMm(state.p2.target)} mm aligned! Lock spindle (optional) and click "✅ Match & Unlock" (Enter).`;
      } else {
        const dirHint = state.beginnerMode
          ? ` (Hint: adjust ${diff > 0 ? "+" : ""}${formatMm(diff)} mm)`
          : "";
        dom.objectiveText.textContent =
          `Adjust the micrometer to ${formatMm(state.p2.target)} mm using the thimble, wheel, or ±buttons.${dirHint}`;
      }
    } else if (state.phase === 3) {
      if (!state.p3.bridgeComplete) {
        const placedCount = state.p3.slots.filter((s) => s !== null).length;
        dom.objectiveText.textContent =
          placedCount < 4
            ? `Place all 4 magnetic blocks into the river bridge slots (${placedCount}/4 placed). Make Red N face Blue S!`
            : "All 4 blocks placed! Click any repelling block (Red-Red or Blue-Blue) or press F to flip its poles.";
      } else {
        dom.btnP3MoveLeft.classList.remove("hidden");
        dom.btnP3MoveRight.classList.remove("hidden");
        dom.p3TipText.innerHTML = "<strong>Bridge Locked!</strong> Walk Volt right across the magnetic bridge (<kbd>→</kbd> or <em>Walk Across Bridge ▶</em>) to enter the Hydro Turbine room!";
        dom.objectiveText.textContent =
          "Bridge locked with N ↔ S attraction! Walk Volt right across the bridge to enter Phase 4!";
      }
    } else if (state.phase === 4) {
      const p4 = state.p4;
      dom.btnP4Coil.disabled = p4.valveOpen < 100 || p4.coilsEngaged;
      dom.btnP4Boost.disabled = !p4.coilsEngaged || p4.gridPower >= 100;

      if (p4.valveOpen < 100) {
        dom.objectiveText.textContent =
          `Step 1/3: Hold "Open Water Valve" (or → / Space) to open the sluice gate (${Math.round(p4.valveOpen)}%).`;
        dom.p4TipText.innerHTML =
          `<strong>Step 1 of 3:</strong> Hold <em>Open Water Valve</em> (or <kbd>→</kbd>) until water flow reaches 100%.`;
      } else if (!p4.coilsEngaged) {
        dom.objectiveText.textContent =
          `Step 2/3: Turbine spinning! Click "Engage Dynamo Coils" (or press Space) to connect the copper generator.`;
        dom.p4TipText.innerHTML =
          `<strong>Step 2 of 3:</strong> Click <em>Engage Dynamo Coils</em> (or press <kbd>Space</kbd>) to energize the stator coils!`;
      } else {
        dom.objectiveText.textContent =
          `Step 3/3: Click "Charge Power Grid (+20%)" (or press Space/Enter) until grid power reaches 100% (${p4.gridPower}%).`;
        dom.p4TipText.innerHTML =
          `<strong>Step 3 of 3:</strong> Tap <em>Charge Power Grid</em> until the workshop lights reach 100%!`;
      }
    }
  }

  // --------------------------------------------------------------------------
  // Phase 1 Logic: Platformer Movement & Jumping
  // --------------------------------------------------------------------------
  function updatePhase1(dt) {
    const p1 = state.p1;
    const pl = p1.player;

    const moveL = state.keys.left || state.pointerInput.left;
    const moveR = state.keys.right || state.pointerInput.right;
    const moveDir = (moveR ? 1 : 0) - (moveL ? 1 : 0);

    const speed = 285;
    if (moveDir !== 0) {
      pl.vx = moveDir * speed;
      pl.facing = moveDir;
      pl.walkTime += dt * 11;
    } else {
      pl.vx *= Math.pow(0.001, dt);
      if (Math.abs(pl.vx) < 8) pl.vx = 0;
    }

    pl.coyote = pl.onGround ? 0.13 : Math.max(0, pl.coyote - dt);
    pl.jumpBuf = Math.max(0, pl.jumpBuf - dt);

    if (pl.jumpBuf > 0 && pl.coyote > 0) {
      pl.vy = -590;
      pl.onGround = false;
      pl.coyote = 0;
      pl.jumpBuf = 0;
      sfx.jump();
      spawnParticles(pl.x + pl.w / 2, pl.y + pl.h, ["#fff", "#fde047"], 7);
    }

    // Gravity
    pl.vy = Math.min(900, pl.vy + 1450 * dt);

    // Horizontal move & clamp
    pl.x = clamp(pl.x + pl.vx * dt, 10, W - pl.w - 10);

    // Vertical move & one-way/solid platform collisions
    const prevBottom = pl.y + pl.h;
    pl.y += pl.vy * dt;
    pl.onGround = false;

    for (const plat of p1.platforms) {
      const overlapX = pl.x + pl.w > plat.x + 4 && pl.x < plat.x + plat.w - 4;
      const nowBottom = pl.y + pl.h;
      if (overlapX && pl.vy >= 0 && prevBottom <= plat.y + 18 && nowBottom >= plat.y) {
        pl.y = plat.y - pl.h;
        pl.vy = 0;
        pl.onGround = true;
        pl.safeX = clamp(pl.x, plat.x + 14, plat.x + plat.w - pl.w - 14);
        pl.safeY = plat.y - pl.h;
      }
    }

    // Safe water bounce-back (beginner-friendly!)
    if (pl.y > H - 22) {
      spawnParticles(pl.x + pl.w / 2, H - 24, ["#38bdf8", "#bae6fd", "#ffffff"], 12);
      pl.x = pl.safeX;
      pl.y = pl.safeY - 10;
      pl.vx = 0;
      pl.vy = 0;
      pl.jumpBuf = 0;
      sfx.snap(false);
      showBanner("💦 Safe bounce back to platform! Take your time.", "warn", 1700);
    }

    // Collect Energy Orbs
    for (const orb of p1.orbs) {
      if (orb.taken) continue;
      const cx = pl.x + pl.w / 2;
      const cy = pl.y + pl.h / 2;
      if (Math.hypot(cx - orb.x, cy - orb.y) < 34) {
        orb.taken = true;
        state.orbsCollected += 1;
        state.score += 100;
        sfx.orb();
        spawnParticles(orb.x, orb.y, ["#fbbf24", "#22d3ee", "#fff"], 14);
        showBanner(`⚡ Collected Energy Orb (${state.orbsCollected}/3)! +100 pts`, "good", 1600);
        updatePhaseUI();
      }
    }

    // Reach Workshop Door
    const d = p1.door;
    if (
      pl.x + pl.w > d.x + 8 &&
      pl.x < d.x + d.w - 8 &&
      pl.y + pl.h > d.y + 10 &&
      pl.y < d.y + d.h
    ) {
      completeCurrentPhase(
        "🎉 PHASE 1 COMPLETE!",
        "Great movement & jumping! Next up: calibrate the 2D Micrometer to unlock the bridge valve."
      );
    }
  }

  // --------------------------------------------------------------------------
  // Phase 2 Logic: Micrometer Adjustment & Target Match
  // --------------------------------------------------------------------------
  function adjustMicrometer(delta) {
    if (state.phase !== 2 || state.paused || state.phaseCleared) return;
    if (state.p2.locked) {
      showBanner("Spindle is locked! Press L or click Unlock Spindle first.", "warn", 1700);
      return;
    }
    const next = clamp(state.p2.reading + delta, 0, 2500);
    if (next !== state.p2.reading) {
      state.p2.reading = next;
      sfx.tick();
      updatePhaseUI();
    }
  }

  function autoStepTowardTarget() {
    if (state.phase !== 2 || state.paused || state.phaseCleared) return;
    if (state.p2.locked) {
      showBanner("Unlock spindle first to step toward target!", "warn", 1500);
      return;
    }
    const diff = state.p2.target - state.p2.reading;
    if (diff === 0) {
      showBanner("🎯 Already at exact target! Click Match & Unlock.", "good", 1600);
      return;
    }
    const step = Math.abs(diff) > 25 ? Math.sign(diff) * 25 : Math.abs(diff) > 5 ? Math.sign(diff) * 5 : Math.sign(diff);
    adjustMicrometer(step);
  }

  function checkMicrometerMatch() {
    if (state.phase !== 2 || state.paused || state.phaseCleared) return;
    const err = Math.abs(state.p2.reading - state.p2.target);
    const tol = state.beginnerMode ? 2 : 1;

    if (err <= tol) {
      if (err === 0) state.score += 100;
      completeCurrentPhase(
        "🔧 PHASE 2 COMPLETE!",
        `Matched ${formatMm(state.p2.target)} mm (${err === 0 ? "Exact 0.00 mm!" : `within ±${formatMm(err)} mm`}). Now let's build the magnetic bridge!`
      );
    } else {
      sfx.error();
      if (!state.beginnerMode) {
        state.energy = Math.max(10, state.energy - 10);
      }
      const diff = state.p2.target - state.p2.reading;
      const direction = diff > 0 ? "Too low" : "Too high";
      const action = diff > 0 ? "increase" : "decrease";
      showBanner(
        `${direction} by ${formatMm(Math.abs(diff))} mm! Please ${action} to ${formatMm(state.p2.target)} mm.`,
        "bad",
        2600
      );
      updatePhaseUI();
    }
  }

  // --------------------------------------------------------------------------
  // Phase 3 Logic: Magnetic Bridge Puzzle & Crossing
  // --------------------------------------------------------------------------
  const P3_SLOTS_X = [245, 393, 541, 689];
  const P3_SLOT_W = 144;
  const P3_SLOT_H = 38;
  const P3_SLOT_Y = 274;

  function evaluateMagneticBridge() {
    const p3 = state.p3;
    const slots = p3.slots;
    const junctions = []; // 5 junctions: leftCliff->0, 0->1, 1->2, 2->3, 3->rightCliff

    const getBlk = (idx) => (slots[idx] !== null ? p3.blocks[slots[idx]] : null);

    // Junction 0: Left cliff right pole is "S"
    const b0 = getBlk(0);
    junctions.push(b0 ? b0.left !== "S" : null);

    // Junctions 1..3
    for (let i = 0; i < 3; i++) {
      const ba = getBlk(i);
      const bb = getBlk(i + 1);
      if (ba && bb) junctions.push(ba.right !== bb.left);
      else junctions.push(null);
    }

    // Junction 4: Right cliff left pole is "N"
    const b3 = getBlk(3);
    junctions.push(b3 ? b3.right !== "N" : null);

    const allAttract = junctions.length === 5 && junctions.every((j) => j === true);
    if (allAttract && !p3.bridgeComplete) {
      p3.bridgeComplete = true;
      state.score += 150;
      sfx.win();
      spawnParticles(540, 285, ["#22c55e", "#38bdf8", "#fbbf24"], 28);
      showBanner("🧲 Bridge Magnetically Locked! Walk Volt right across to the Hydro Dam!", "good", 3000);
    } else if (!allAttract) {
      p3.bridgeComplete = false;
    }
    return junctions;
  }

  function placeBlockInSlot(blockId, slotIdx) {
    const p3 = state.p3;
    const blk = p3.blocks[blockId];
    if (!blk || p3.bridgeComplete) return;

    // If block was already in another slot, vacate it
    if (blk.slot !== -1) {
      p3.slots[blk.slot] = null;
    }
    // If target slot had another block, send that block back to tray
    if (p3.slots[slotIdx] !== null) {
      const prevId = p3.slots[slotIdx];
      p3.blocks[prevId].slot = -1;
    }

    p3.slots[slotIdx] = blockId;
    blk.slot = slotIdx;
    p3.selectedBlockId = blockId;
    p3.hintSlot = -1;

    const junctions = evaluateMagneticBridge();
    const okLeft = junctions[slotIdx] !== false;
    const okRight = junctions[slotIdx + 1] !== false;
    sfx.snap(okLeft && okRight);

    if (!okLeft || !okRight) {
      showBanner("⚡ Same poles repel! Click that block (or press F) to flip N ↔ S.", "warn", 2200);
    }
    updatePhaseUI();
  }

  function flipSelectedOrBlock(blockId = state.p3.selectedBlockId) {
    if (state.phase !== 3 || state.paused || state.p3.bridgeComplete) return;
    if (blockId === null || blockId === undefined) {
      showBanner("Click a magnetic block first to select it!", "warn", 1700);
      return;
    }
    const blk = state.p3.blocks[blockId];
    const tmp = blk.left;
    blk.left = blk.right;
    blk.right = tmp;
    const junctions = evaluateMagneticBridge();
    if (blk.slot !== -1) {
      const ok = junctions[blk.slot] !== false && junctions[blk.slot + 1] !== false;
      sfx.snap(ok);
    } else {
      sfx.tick();
    }
    updatePhaseUI();
  }

  function updatePhase3(dt) {
    const p3 = state.p3;
    if (!p3.bridgeComplete) return;

    const pl = p3.player;
    const moveL = state.keys.left || state.pointerInput.left;
    const moveR = state.keys.right || state.pointerInput.right;
    const dir = (moveR ? 1 : 0) - (moveL ? 1 : 0);

    if (dir !== 0) {
      pl.vx = dir * 270;
      pl.facing = dir;
      pl.walkTime += dt * 11;
    } else {
      pl.vx = 0;
    }

    pl.x = clamp(pl.x + pl.vx * dt, 24, 1020);
    pl.y = 266;

    // Reached Hydro Dam entrance on right cliff
    if (pl.x >= 948) {
      completeCurrentPhase(
        "🧲 PHASE 3 COMPLETE!",
        "Magnetic bridge crossed safely! Time for the finale: power up the Hydroelectric Turbine!"
      );
    }
  }

  // --------------------------------------------------------------------------
  // Phase 4 Logic: Hydroelectric Turbine Activation
  // --------------------------------------------------------------------------
  function updatePhase4(dt) {
    const p4 = state.p4;
    const opening = state.pointerInput.valve || state.keys.valve || state.keys.right;

    if (opening && p4.valveOpen < 100) {
      p4.valveOpen = clamp(p4.valveOpen + 48 * dt, 0, 100);
      if (Math.random() < 0.3) sfx.tick();
      if (p4.valveOpen >= 100) {
        sfx.orb();
        showBanner("🌊 Sluice Gate 100% Open! Now click 'Engage Dynamo Coils' (Space)!", "good", 2600);
      }
      updatePhaseUI();
    }

    // Turbine spins proportionally to water flow (never decays valve!)
    const targetSpeed = (p4.valveOpen / 100) * 6.5 + (p4.gridPower / 100) * 3.0;
    p4.turbineSpeed += (targetSpeed - p4.turbineSpeed) * Math.min(1, dt * 4);
    p4.turbineAngle = (p4.turbineAngle + p4.turbineSpeed * dt) % (Math.PI * 2);

    // Spawn cyan water droplets when valve > 5%
    if (p4.valveOpen > 5 && p4.waterDrops.length < 48) {
      const count = Math.ceil((p4.valveOpen / 100) * 2);
      for (let i = 0; i < count; i++) {
        p4.waterDrops.push({
          x: 245 + Math.random() * 25,
          y: 196 + Math.random() * 20,
          vx: 145 + (p4.valveOpen / 100) * 140 + Math.random() * 40,
          vy: 45 + Math.random() * 55,
          life: 1
        });
      }
    }

    for (let i = p4.waterDrops.length - 1; i >= 0; i--) {
      const d = p4.waterDrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 320 * dt;
      if (d.y > 382 || d.x > 540) p4.waterDrops.splice(i, 1);
    }
  }

  function engageCoils() {
    if (state.phase !== 4 || state.paused || state.levelWon) return;
    if (state.p4.valveOpen < 100) {
      showBanner("Open the Water Valve to 100% first so the turbine spins!", "warn", 2000);
      return;
    }
    if (!state.p4.coilsEngaged) {
      state.p4.coilsEngaged = true;
      state.score += 100;
      sfx.snap(true);
      spawnParticles(685, 255, ["#fbbf24", "#38bdf8"], 18);
      showBanner("⚡ Dynamo Coils Engaged! Click 'Charge Power Grid (+20%)' to power the workshop!", "good", 2600);
      updatePhaseUI();
    }
  }

  function boostGridPower() {
    if (state.phase !== 4 || state.paused || state.levelWon) return;
    if (state.p4.valveOpen < 100) {
      showBanner("Step 1 first: Hold 'Open Water Valve' to 100%!", "warn", 1800);
      return;
    }
    if (!state.p4.coilsEngaged) {
      showBanner("Step 2 first: Click 'Engage Dynamo Coils'!", "warn", 1800);
      return;
    }
    state.p4.gridPower = clamp(state.p4.gridPower + 20, 0, 100);
    state.score += 50;
    sfx.orb();
    spawnParticles(935, 220, ["#22c55e", "#fbbf24", "#38bdf8"], 16);
    updatePhaseUI();

    if (state.p4.gridPower >= 100) {
      completeCurrentPhase("⚡ LEVEL 1 COMPLETE!", "Hydroelectric Grid at 100%!");
    }
  }

  // --------------------------------------------------------------------------
  // Canvas Rendering (Colourful 2D Artwork for All 4 Phases)
  // --------------------------------------------------------------------------
  function syncDpr(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(W * dpr);
    const th = Math.round(H * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function drawSkyBackdrop(ctx, isIndoor = false) {
    if (!isIndoor) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#38bdf8");
      sky.addColorStop(0.58, "#bae6fd");
      sky.addColorStop(1, "#e0f2fe");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Sun
      ctx.save();
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 32;
      ctx.beginPath();
      ctx.arc(960, 68, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Clouds
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (const c of state.clouds) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.s, c.s);
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.arc(22, -6, 24, 0, Math.PI * 2);
        ctx.arc(46, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rolling emerald mountains
      ctx.fillStyle = "#86efac";
      ctx.beginPath();
      ctx.moveTo(0, 360);
      ctx.quadraticCurveTo(180, 220, 380, 340);
      ctx.quadraticCurveTo(620, 210, 860, 330);
      ctx.quadraticCurveTo(980, 260, W, 335);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
    } else {
      // Bright Workshop / Powerhouse Interior
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1e3a5f");
      bg.addColorStop(1, "#0f2542");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(125, 211, 252, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(ctx, pl) {
    const cx = pl.x + pl.w / 2;
    const cy = pl.y + pl.h / 2;
    const swing = pl.onGround && Math.abs(pl.vx) > 10 ? Math.sin(pl.walkTime) * 6 : 0;

    ctx.save();
    ctx.translate(cx, cy);

    // Legs
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(-6 + swing, 21);
    ctx.moveTo(6, 10);
    ctx.lineTo(6 - swing, 21);
    ctx.stroke();

    // Cyan dynamo suit torso
    ctx.fillStyle = "#0ea5e9";
    roundRect(ctx, -13, -8, 26, 22, 6, true, false);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-5, -3, 10, 10);

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -13, 11, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(pl.facing * 4 - 2, -13, 2, 0, Math.PI * 2);
    ctx.arc(pl.facing * 4 + 4, -13, 2, 0, Math.PI * 2);
    ctx.fill();

    // Yellow Hard Hat
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(0, -17, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-14, -18, 28, 4);

    // Headlamp
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(pl.facing * 9, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPhase1(ctx) {
    drawSkyBackdrop(ctx, false);

    // Sparkling safe water floor
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 405, W, 35);
    ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
    for (let x = 0; x < W; x += 48) {
      const waveY = 408 + Math.sin(performance.now() * 0.004 + x * 0.05) * 3;
      ctx.fillRect(x + 6, waveY, 26, 4);
    }

    // Platforms
    for (const plat of state.p1.platforms) {
      if (plat.style === "grass") {
        ctx.fillStyle = "#78350f";
        roundRect(ctx, plat.x, plat.y + 12, plat.w, plat.h - 12, 8, true, false);
        ctx.fillStyle = "#22c55e";
        roundRect(ctx, plat.x, plat.y, plat.w, 18, 7, true, false);
      } else if (plat.style === "workshop") {
        ctx.fillStyle = "#334155";
        roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 8, true, false);
        ctx.fillStyle = "#f59e0b";
        roundRect(ctx, plat.x, plat.y, plat.w, 12, 6, true, false);
      } else {
        ctx.fillStyle = "#0369a1";
        roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 7, true, false);
        ctx.fillStyle = "#38bdf8";
        roundRect(ctx, plat.x, plat.y, plat.w, 8, 5, true, false);
      }
    }

    // Micrometer Workshop Bench Door
    const d = state.p1.door;
    ctx.save();
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    roundRect(ctx, d.x, d.y, d.w, d.h, 10, true, true);
    ctx.fillStyle = "#22d3ee";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BENCH", d.x + d.w / 2, d.y + 30);
    ctx.fillText("PHASE 2", d.x + d.w / 2, d.y + 48);
    ctx.restore();

    // Glowing Energy Orbs
    for (const orb of state.p1.orbs) {
      if (orb.taken) continue;
      const bob = Math.sin(performance.now() * 0.005 + orb.x) * 4;
      ctx.save();
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(orb.x, orb.y + bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(orb.x - 3, orb.y + bob - 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player
    drawPlayer(ctx, state.p1.player);

    // Friendly directional sign
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    roundRect(ctx, 28, 250, 180, 44, 8, true, false);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Jump right to the Bench! ➜", 118, 276);
  }

  function drawPhase2(ctx) {
    drawSkyBackdrop(ctx, true);

    // Bench Banner & Visual Target Helper
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 30, 22, 620, 64, 12, true, true);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 14px Segoe UI, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("HYDRO VALVE MICROMETER BENCH", 48, 48);

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 16px Consolas, monospace";
    const diff = state.p2.target - state.p2.reading;
    const tol = state.beginnerMode ? 2 : 1;
    const statusMsg =
      Math.abs(diff) <= tol
        ? "🎯 TARGET MATCHED! Click Match & Unlock!"
        : `Target: ${formatMm(state.p2.target)} mm  •  Current: ${formatMm(state.p2.reading)} mm`;
    ctx.fillText(statusMsg, 48, 72);

    // Draw Colourful 2D Micrometer
    const cy = 225;
    const anvilX = 115;
    const pxPerMm = 7.0;
    const mm = state.p2.reading / 100;
    const spindleX = anvilX + mm * pxPerMm;
    const sleeveZeroX = 390;
    const thimbleEdgeX = sleeveZeroX + mm * pxPerMm;
    const thimbleLen = 132;

    // C-Frame (Bright Teal Industrial)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(76, cy - 32);
    ctx.lineTo(108, cy - 32);
    ctx.lineTo(108, cy + 40);
    ctx.bezierCurveTo(108, cy + 150, 210, cy + 178, 270, cy + 168);
    ctx.bezierCurveTo(335, cy + 158, 360, cy + 102, 360, cy + 34);
    ctx.lineTo(360, cy - 28);
    ctx.lineTo(324, cy - 28);
    ctx.lineTo(324, cy + 32);
    ctx.bezierCurveTo(324, cy + 92, 298, cy + 130, 244, cy + 136);
    ctx.bezierCurveTo(186, cy + 140, 144, cy + 102, 144, cy + 38);
    ctx.lineTo(76, cy + 38);
    ctx.closePath();
    ctx.fillStyle = "#0284c7";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#7dd3fc";
    ctx.stroke();
    ctx.restore();

    // Anvil & Spindle
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(84, cy - 14, anvilX - 84, 28);
    ctx.fillRect(spindleX, cy - 12, 355 - spindleX, 24);

    // Caliper glowing dimension bar between anvil and spindle
    ctx.save();
    ctx.strokeStyle = Math.abs(diff) <= tol ? "#22c55e" : "#fde047";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(anvilX, cy);
    ctx.lineTo(Math.max(anvilX, spindleX), cy);
    ctx.stroke();
    ctx.restore();

    // Lock lever on frame collar
    ctx.fillStyle = state.p2.locked ? "#fb7185" : "#22c55e";
    roundRect(ctx, 332, cy - 42, 24, 14, 4, true, false);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 8px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(state.p2.locked ? "LCK" : "UNL", 344, cy - 32);

    // Sleeve & Scales
    drawMicrometerSleeve(ctx, 356, sleeveZeroX, thimbleEdgeX, cy, 24, pxPerMm, 1);

    // Amber Rotating Thimble
    drawMicrometerThimble(ctx, thimbleEdgeX, cy, 36, thimbleLen, 1, state.p2.reading);

    // Ratchet end
    ctx.fillStyle = "#f59e0b";
    roundRect(ctx, thimbleEdgeX + thimbleLen + 10, cy - 18, 42, 36, 6, true, false);

    // 3x Magnifier Loupe on the right
    const lx = 892;
    const ly = 225;
    const lr = 140;
    const zoom = 2.8;

    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(thimbleEdgeX, cy);
    ctx.lineTo(lx - lr, ly);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, lr - 4, 0, Math.PI * 2);
    ctx.clip();
    const zPx = pxPerMm * zoom;
    const localEdge = lx + 16;
    const localZero = localEdge - mm * zPx;
    drawMicrometerSleeve(ctx, localZero - 80, localZero, localEdge, ly, 24 * zoom, zPx, zoom);
    drawMicrometerThimble(ctx, localEdge, ly, 36 * zoom, thimbleLen * zoom, zoom, state.p2.reading);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.strokeStyle = Math.abs(diff) <= tol ? "#22c55e" : "#38bdf8";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    roundRect(ctx, lx - 56, ly + lr - 16, 112, 24, 12, true, true);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("3x MAGNIFIER", lx, ly + lr);
    ctx.restore();

    // Hint label under thimble
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Drag Amber Thimble or Use Buttons Below", thimbleEdgeX + thimbleLen / 2, cy + 56);
  }

  function drawMicrometerSleeve(ctx, startX, zeroX, edgeX, cy, halfH, pxPerMm, sf) {
    const endX = Math.max(zeroX + 25 * pxPerMm + 14 * sf, edgeX);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(startX, cy - halfH, endX - startX, halfH * 2);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.4 * sf;
    ctx.strokeRect(startX, cy - halfH, endX - startX, halfH * 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(startX, cy - halfH, Math.max(0, edgeX - startX + 1), halfH * 2);
    ctx.clip();

    // Datum line
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6 * sf;
    ctx.beginPath();
    ctx.moveTo(zeroX - 10 * sf, cy);
    ctx.lineTo(edgeX + 2, cy);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.font = `bold ${Math.round(9.5 * sf)}px Consolas, monospace`;

    for (let m = 0; m <= 25; m++) {
      const x = zeroX + m * pxPerMm;
      const major = m % 5 === 0;
      const len = (major ? 12 : 8) * sf;
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.lineTo(x, cy - len);
      ctx.stroke();
      if (major) ctx.fillText(String(m), x, cy - len - 3 * sf);
    }

    for (let m = 0; m < 25; m++) {
      const x = zeroX + (m + 0.5) * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.lineTo(x, cy + 8.5 * sf);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMicrometerThimble(ctx, edgeX, cy, halfH, len, sf, readingH) {
    const bevelW = 22 * sf;
    const drumX = edgeX + bevelW;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(edgeX, cy - halfH * 0.72);
    ctx.lineTo(drumX, cy - halfH);
    ctx.lineTo(drumX, cy + halfH);
    ctx.lineTo(edgeX, cy + halfH * 0.72);
    ctx.closePath();
    ctx.fillStyle = "#fef3c7";
    ctx.fill();
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 1.4 * sf;
    ctx.stroke();

    // Thimble divisions 0..49
    const phase = ((readingH % 50) + 50) % 50;
    const r = halfH * 0.94;
    ctx.save();
    ctx.clip();
    for (let d = 0; d < 50; d++) {
      const delta = ((d - phase + 75) % 50) - 25;
      if (Math.abs(delta) > 10) continue;
      const angle = -(delta / 50) * Math.PI * 2;
      const y = cy + Math.sin(angle) * r;
      const five = d % 5 === 0;
      const tw = (five ? 14 : 8) * sf;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = (five ? 1.5 : 1) * sf;
      ctx.beginPath();
      ctx.moveTo(edgeX + 1, y);
      ctx.lineTo(edgeX + 1 + tw, y);
      ctx.stroke();
      if (five && Math.abs(delta) <= 8) {
        ctx.fillStyle = delta === 0 ? "#dc2626" : "#0f172a";
        ctx.font = `bold ${Math.round(9.5 * sf)}px Consolas, monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(String(d), edgeX + tw + 3 * sf, y);
      }
    }
    ctx.restore();

    // Amber Grip
    ctx.fillStyle = "#f59e0b";
    roundRect(ctx, drumX, cy - halfH, len - bevelW, halfH * 2, 5 * sf, true, false);
    ctx.strokeStyle = "#78350f";
    ctx.strokeRect(drumX, cy - halfH, len - bevelW, halfH * 2);
    ctx.restore();
  }

  function drawMagnetBlock(ctx, x, y, w, h, blk, selected, highlight) {
    ctx.save();
    if (selected) {
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 16;
    }

    // Left Pole (Red = N, Blue = S)
    ctx.fillStyle = blk.left === "N" ? "#ef4444" : "#2563eb";
    roundRect(ctx, x, y, w / 2, h, 7, true, false);

    // Right Pole
    ctx.fillStyle = blk.right === "N" ? "#ef4444" : "#2563eb";
    roundRect(ctx, x + w / 2, y, w / 2, h, 7, true, false);

    // Center divider & label
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x + w / 2 - 14, y + 4, 28, h - 8);
    ctx.strokeStyle = selected ? "#fde047" : highlight ? "#22c55e" : "#fff";
    ctx.lineWidth = selected ? 3 : 1.8;
    roundRect(ctx, x, y, w, h, 7, false, true);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(blk.left, x + 22, y + h / 2);
    ctx.fillText(blk.right, x + w - 22, y + h / 2);
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillStyle = "#fde047";
    ctx.fillText(blk.label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  function drawPhase3(ctx) {
    drawSkyBackdrop(ctx, false);

    // River water across gap
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(220, 350, 640, 90);
    ctx.fillStyle = "rgba(186, 230, 253, 0.5)";
    for (let x = 235; x < 840; x += 55) {
      const wy = 362 + Math.sin(performance.now() * 0.004 + x * 0.04) * 4;
      ctx.fillRect(x, wy, 30, 4);
    }

    // Left & Right Cliffs
    ctx.fillStyle = "#78350f";
    roundRect(ctx, 0, 322, 242, 120, 10, true, false);
    roundRect(ctx, 838, 322, 242, 120, 10, true, false);
    ctx.fillStyle = "#22c55e";
    roundRect(ctx, 0, 310, 242, 20, 8, true, false);
    roundRect(ctx, 838, 310, 242, 20, 8, true, false);

    // Fixed Cliff Magnetic Anchors: Left ends in [S], Right starts with [N]
    ctx.fillStyle = "#2563eb";
    roundRect(ctx, 198, P3_SLOT_Y, 44, P3_SLOT_H, 6, true, false);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", 220, P3_SLOT_Y + P3_SLOT_H / 2);

    ctx.fillStyle = "#ef4444";
    roundRect(ctx, 838, P3_SLOT_Y, 44, P3_SLOT_H, 6, true, false);
    ctx.fillStyle = "#fff";
    ctx.fillText("N", 860, P3_SLOT_Y + P3_SLOT_H / 2);

    // Hydro Dam Entrance Door on Right Cliff
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = state.p3.bridgeComplete ? "#22c55e" : "#94a3b8";
    ctx.lineWidth = 3;
    roundRect(ctx, 965, 236, 66, 74, 10, true, true);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText("TURBINE", 998, 266);
    ctx.fillText("PHASE 4", 998, 284);

    // Tray Backdrop
    if (!state.p3.bridgeComplete) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, 150, 22, 780, 96, 14, true, true);
      ctx.fillStyle = "#e0f2fe";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MAGNETIC BLOCK TRAY — Click or Drag a Block into a Bridge Slot Below (Red N ↔ Blue S Attracts)", 540, 42);
    }

    // Bridge Slots
    const junctions = evaluateMagneticBridge();
    for (let i = 0; i < 4; i++) {
      const sx = P3_SLOTS_X[i];
      const blkId = state.p3.slots[i];
      if (blkId === null) {
        const isHint = state.p3.hintSlot === i;
        ctx.fillStyle = isHint ? "rgba(251, 191, 36, 0.25)" : "rgba(15, 23, 42, 0.5)";
        ctx.strokeStyle = isHint ? "#fde047" : "#38bdf8";
        ctx.lineWidth = isHint ? 3 : 2;
        ctx.setLineDash([6, 4]);
        roundRect(ctx, sx, P3_SLOT_Y, P3_SLOT_W, P3_SLOT_H, 8, true, true);
        ctx.setLineDash([]);
        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 12px Segoe UI, sans-serif";
        ctx.fillText(`Slot ${i + 1}`, sx + P3_SLOT_W / 2, P3_SLOT_Y + P3_SLOT_H / 2);
      } else {
        const blk = state.p3.blocks[blkId];
        if (state.p3.draggingBlockId !== blk.id) {
          drawMagnetBlock(ctx, sx, P3_SLOT_Y, P3_SLOT_W, P3_SLOT_H, blk, state.p3.selectedBlockId === blk.id, state.p3.bridgeComplete);
        }
      }
    }

    // Draw Junction Magnetic Field Indicators (Attract = Green, Repel = Red)
    const junctionXs = [243, 392, 540, 688, 836];
    for (let j = 0; j < 5; j++) {
      if (junctions[j] === null) continue;
      const jx = junctionXs[j];
      ctx.save();
      ctx.fillStyle = junctions[j] ? "#22c55e" : "#ef4444";
      ctx.beginPath();
      ctx.arc(jx, P3_SLOT_Y + P3_SLOT_H / 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(junctions[j] ? "✓" : "✖", jx, P3_SLOT_Y + P3_SLOT_H / 2 + 1);
      ctx.restore();
    }

    // Tray Blocks (not placed in slots & not dragging)
    for (const blk of state.p3.blocks) {
      if (blk.slot === -1 && state.p3.draggingBlockId !== blk.id) {
        drawMagnetBlock(ctx, blk.trayX, blk.trayY, P3_SLOT_W, P3_SLOT_H, blk, state.p3.selectedBlockId === blk.id, false);
      }
    }

    // Dragging block on top
    if (state.p3.draggingBlockId !== null) {
      const blk = state.p3.blocks[state.p3.draggingBlockId];
      drawMagnetBlock(ctx, state.p3.dragX - P3_SLOT_W / 2, state.p3.dragY - P3_SLOT_H / 2, P3_SLOT_W, P3_SLOT_H, blk, true, false);
    }

    // Player Volt
    drawPlayer(ctx, state.p3.player);
  }

  function drawPhase4(ctx) {
    drawSkyBackdrop(ctx, true);
    const p4 = state.p4;

    // Floor
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 380, W, 60);

    // 1. Reservoir Water Tank (Left)
    ctx.fillStyle = "#334155";
    roundRect(ctx, 38, 84, 210, 296, 12, true, false);
    ctx.fillStyle = "#0ea5e9";
    roundRect(ctx, 48, 108, 190, 262, 8, true, false);
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HYDRO RESERVOIR", 143, 134);

    // Sluice Gate & Red Valve Wheel
    const gateSlide = (p4.valveOpen / 100) * 58;
    ctx.fillStyle = "#475569";
    ctx.fillRect(236, 188, 20, 68);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(234, 188 - gateSlide, 24, 64);

    // Valve wheel
    ctx.save();
    ctx.translate(246, 108);
    ctx.rotate((p4.valveOpen / 100) * Math.PI * 3);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(22, 0);
    ctx.moveTo(0, -22);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(`VALVE: ${Math.round(p4.valveOpen)}%`, 246, 72);

    // Water Droplets hitting turbine
    ctx.fillStyle = "#38bdf8";
    for (const d of p4.waterDrops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Drive Belt connecting Turbine (430,275) to Dynamo Generator (685,255)
    ctx.strokeStyle = p4.coilsEngaged ? "#fbbf24" : "#64748b";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(430, 240);
    ctx.lineTo(685, 225);
    ctx.moveTo(430, 310);
    ctx.lineTo(685, 285);
    ctx.stroke();

    // Water Turbine Wheel
    ctx.save();
    ctx.translate(430, 275);
    ctx.rotate(p4.turbineAngle);
    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#bae6fd";
      roundRect(ctx, -7, -62, 14, 26, 4, true, false);
    }
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText("HYDRO TURBINE", 430, 362);

    // 3. Copper Dynamo Generator
    ctx.save();
    ctx.translate(685, 255);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = p4.coilsEngaged ? "#22c55e" : "#94a3b8";
    ctx.lineWidth = 4;
    roundRect(ctx, -56, -56, 112, 112, 18, true, true);

    // Copper Coils
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (p4.coilsEngaged ? p4.turbineAngle : 0);
      ctx.fillStyle = p4.coilsEngaged ? "#fbbf24" : "#b45309";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 32, Math.sin(a) * 32, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = p4.coilsEngaged ? "#22d3ee" : "#64748b";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = p4.coilsEngaged ? "#86efac" : "#cbd5e1";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(p4.coilsEngaged ? "COILS: ACTIVE" : "COILS: OFF", 685, 336);

    // Power Cable from Generator to Grid Tower
    ctx.strokeStyle = p4.gridPower > 0 ? "#22c55e" : "#475569";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(741, 255);
    ctx.lineTo(845, 255);
    ctx.stroke();

    // 4. Workshop Power Grid Tower (Right)
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = p4.gridPower >= 100 ? "#fde047" : "#38bdf8";
    ctx.lineWidth = 3;
    roundRect(ctx, 845, 110, 190, 270, 14, true, true);

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 13px Segoe UI, sans-serif";
    ctx.fillText("WORKSHOP GRID", 940, 138);

    // 4 Indicator Lamps (25%, 50%, 75%, 100%)
    for (let i = 0; i < 4; i++) {
      const lit = p4.gridPower >= (i + 1) * 25;
      const lx = 875 + i * 42;
      ctx.save();
      if (lit) {
        ctx.shadowColor = "#fde047";
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = lit ? "#fde047" : "#334155";
      ctx.beginPath();
      ctx.arc(lx, 178, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Power Meter Bar inside tower
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, 872, 214, 136, 26, 8, true, false);
    ctx.fillStyle = p4.gridPower >= 100 ? "#22c55e" : "#38bdf8";
    roundRect(ctx, 875, 217, (130 * p4.gridPower) / 100, 20, 6, true, false);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.fillText(`${p4.gridPower}% POWER`, 940, 268);

    // Volt cheering next to tower
    drawPlayer(ctx, { x: 800, y: 336, w: 34, h: 44, vx: 0, facing: 1, onGround: true, walkTime: 0 });
  }

  function renderGame() {
    const ctx = syncDpr(dom.canvas);
    ctx.clearRect(0, 0, W, H);

    if (state.phase === 1) drawPhase1(ctx);
    else if (state.phase === 2) drawPhase2(ctx);
    else if (state.phase === 3) drawPhase3(ctx);
    else if (state.phase === 4) drawPhase4(ctx);

    // Render Celebration Particles
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // Canvas Pointer & Wheel Interactions (Phases 2, 3, 4)
  // --------------------------------------------------------------------------
  function canvasPt(e) {
    const r = dom.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H
    };
  }

  dom.canvas.addEventListener("pointerdown", (e) => {
    if (state.paused || state.phaseCleared || state.levelWon) return;
    const pt = canvasPt(e);

    if (state.phase === 2) {
      // Lock lever click
      if (pt.x >= 325 && pt.x <= 364 && pt.y >= 176 && pt.y <= 204) {
        state.p2.locked = !state.p2.locked;
        sfx.tick();
        updatePhaseUI();
        return;
      }
      state.p2.dragActive = true;
      state.p2.dragLastX = pt.x;
      state.p2.dragLastY = pt.y;
      state.p2.dragAccum = 0;
      dom.canvas.setPointerCapture(e.pointerId);
    } else if (state.phase === 3 && !state.p3.bridgeComplete) {
      // Check tray blocks
      for (const blk of state.p3.blocks) {
        const bx = blk.slot === -1 ? blk.trayX : P3_SLOTS_X[blk.slot];
        const by = blk.slot === -1 ? blk.trayY : P3_SLOT_Y;
        if (pt.x >= bx && pt.x <= bx + P3_SLOT_W && pt.y >= by && pt.y <= by + P3_SLOT_H) {
          state.p3.selectedBlockId = blk.id;
          state.p3.draggingBlockId = blk.id;
          state.p3.dragX = pt.x;
          state.p3.dragY = pt.y;
          state.p3.downTime = performance.now();
          state.p3.downX = pt.x;
          state.p3.downY = pt.y;
          dom.canvas.setPointerCapture(e.pointerId);
          return;
        }
      }

      // Check empty slot click when a block is already selected
      for (let i = 0; i < 4; i++) {
        const sx = P3_SLOTS_X[i];
        if (pt.x >= sx && pt.x <= sx + P3_SLOT_W && pt.y >= P3_SLOT_Y && pt.y <= P3_SLOT_Y + P3_SLOT_H) {
          if (state.p3.selectedBlockId !== null) {
            placeBlockInSlot(state.p3.selectedBlockId, i);
          } else {
            showBanner("Select a magnetic block from the top tray first!", "warn", 1600);
          }
          return;
        }
      }
    } else if (state.phase === 4) {
      // Clickable valve, coils, or generator tower directly on canvas
      if (pt.x >= 200 && pt.x <= 290 && pt.y >= 70 && pt.y <= 160) {
        state.pointerInput.valve = true;
        dom.btnP4Valve.classList.add("held");
      } else if (pt.x >= 625 && pt.x <= 745 && pt.y >= 195 && pt.y <= 315) {
        engageCoils();
      } else if (pt.x >= 845 && pt.x <= 1035 && pt.y >= 110 && pt.y <= 380) {
        boostGridPower();
      }
    }
  });

  dom.canvas.addEventListener("pointermove", (e) => {
    const pt = canvasPt(e);
    if (state.phase === 2 && state.p2.dragActive) {
      const dx = pt.x - state.p2.dragLastX;
      const dy = pt.y - state.p2.dragLastY;
      state.p2.dragLastX = pt.x;
      state.p2.dragLastY = pt.y;
      state.p2.dragAccum += dx * 0.9 + dy * 0.6;
      const steps = Math.trunc(state.p2.dragAccum / 3);
      if (steps !== 0) {
        state.p2.dragAccum -= steps * 3;
        adjustMicrometer(steps);
      }
    } else if (state.phase === 3 && state.p3.draggingBlockId !== null) {
      state.p3.dragX = pt.x;
      state.p3.dragY = pt.y;
    }
  });

  function stopCanvasDrag(e) {
    if (state.phase === 2) {
      state.p2.dragActive = false;
    }
    if (state.phase === 3 && state.p3.draggingBlockId !== null) {
      const pt = canvasPt(e);
      const id = state.p3.draggingBlockId;
      state.p3.draggingBlockId = null;

      // Short click without drag -> flip if placed in a slot, or select if in tray
      const moved = Math.hypot(pt.x - state.p3.downX, pt.y - state.p3.downY);
      if (moved < 8) {
        const blk = state.p3.blocks[id];
        if (blk.slot !== -1) {
          flipSelectedOrBlock(id);
        } else {
          showBanner(`Selected ${blk.label}! Now click any Slot 1–4 to place it.`, "good", 1600);
        }
        return;
      }

      // Drop into matching bridge slot
      for (let i = 0; i < 4; i++) {
        const sx = P3_SLOTS_X[i];
        if (pt.x >= sx - 16 && pt.x <= sx + P3_SLOT_W + 16 && Math.abs(pt.y - (P3_SLOT_Y + P3_SLOT_H / 2)) <= 50) {
          placeBlockInSlot(id, i);
          return;
        }
      }
    }
    state.pointerInput.valve = false;
    dom.btnP4Valve.classList.remove("held");
  }

  dom.canvas.addEventListener("pointerup", stopCanvasDrag);
  dom.canvas.addEventListener("pointercancel", stopCanvasDrag);

  dom.canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.phase !== 2) return;
      e.preventDefault();
      adjustMicrometer((e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1));
    },
    { passive: false }
  );

  // --------------------------------------------------------------------------
  // Working UI Buttons & Keyboard Controls
  // --------------------------------------------------------------------------
  dom.phaseTabs.forEach((tab) => {
    tab.addEventListener("click", () => initPhase(Number(tab.dataset.phase), false));
  });

  dom.btnBeginner.addEventListener("click", () => {
    state.beginnerMode = !state.beginnerMode;
    dom.btnBeginner.classList.toggle("beginner-on", state.beginnerMode);
    dom.btnBeginner.setAttribute("aria-pressed", String(state.beginnerMode));
    dom.btnBeginner.textContent = state.beginnerMode ? "🛡 Beginner: ON (∞)" : "🛡 Beginner: OFF";
    if (state.beginnerMode) state.energy = 100;
    showBanner(
      state.beginnerMode
        ? "🛡 Beginner Mode ON: Unlimited Energy & helpful target hints!"
        : "Beginner Mode OFF (Energy still never drains while idle).",
      "good",
      2200
    );
    updatePhaseUI();
  });

  function togglePause(force = !state.paused) {
    if (state.phaseCleared || state.levelWon) return;
    state.paused = force;
    if (state.paused) clearInputs();
    dom.pauseOverlay.classList.toggle("hidden", !state.paused);
    dom.btnPause.classList.toggle("paused", state.paused);
    dom.btnPause.setAttribute("aria-pressed", String(state.paused));
    dom.btnPause.textContent = state.paused ? "▶ Resume" : "⏸ Pause";
    updatePhaseUI();
  }

  dom.btnPause.addEventListener("click", () => togglePause());
  dom.btnResume.addEventListener("click", () => togglePause(false));
  dom.btnRestartPhase.addEventListener("click", () => initPhase(state.phase, false));
  dom.btnOverlayRestartPhase.addEventListener("click", () => initPhase(state.phase, false));
  dom.btnRestartLevel.addEventListener("click", () => initPhase(1, true));
  dom.btnOverlayRestartLevel.addEventListener("click", () => initPhase(1, true));

  dom.btnNextPhase.addEventListener("click", () => {
    if (state.phase < 4) initPhase(state.phase + 1, false);
  });
  dom.btnReplayPhase.addEventListener("click", () => initPhase(state.phase, false));
  dom.btnReplayLevel1.addEventListener("click", () => initPhase(1, true));

  function toggleSound() {
    sfx.enabled = !sfx.enabled;
    dom.btnSound.classList.toggle("active", sfx.enabled);
    dom.btnSound.setAttribute("aria-pressed", String(sfx.enabled));
    dom.btnSound.textContent = sfx.enabled ? "🔊 Sound" : "🔇 Muted";
  }

  dom.btnSound.addEventListener("click", toggleSound);

  dom.btnGuide.addEventListener("click", () => dom.guideModal.classList.remove("hidden"));
  dom.btnCloseGuide.addEventListener("click", () => dom.guideModal.classList.add("hidden"));

  dom.btnToggleHelp.addEventListener("click", () => {
    state.helpVisible = !state.helpVisible;
    dom.helpGrid.classList.toggle("hidden", !state.helpVisible);
    dom.btnToggleHelp.textContent = state.helpVisible ? "Hide Guide" : "Show Guide";
  });

  // Phase 1 & Phase 3 Hold Buttons
  function bindHold(btn, keyName) {
    const down = (e) => {
      e.preventDefault();
      state.pointerInput[keyName] = true;
      btn.classList.add("held");
    };
    const up = () => {
      state.pointerInput[keyName] = false;
      btn.classList.remove("held");
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerleave", up);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  bindHold(dom.btnMoveLeft, "left");
  bindHold(dom.btnMoveRight, "right");
  bindHold(dom.btnP3MoveLeft, "left");
  bindHold(dom.btnP3MoveRight, "right");
  bindHold(dom.btnP4Valve, "valve");

  dom.btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (state.phase === 1 && !state.paused) state.p1.player.jumpBuf = 0.14;
  });

  // Phase 2 Buttons
  dom.stepBtns.forEach((btn) => {
    btn.addEventListener("click", () => adjustMicrometer(Number(btn.dataset.delta)));
  });
  dom.btnP2Ratchet.addEventListener("click", autoStepTowardTarget);
  dom.btnP2Lock.addEventListener("click", () => {
    if (state.phase !== 2 || state.paused) return;
    state.p2.locked = !state.p2.locked;
    sfx.tick();
    updatePhaseUI();
  });
  dom.btnP2Check.addEventListener("click", checkMicrometerMatch);

  // Phase 3 Buttons
  dom.btnP3Flip.addEventListener("click", () => flipSelectedOrBlock());
  dom.btnP3AutoHint.addEventListener("click", () => {
    if (state.p3.bridgeComplete) return;
    const juncs = evaluateMagneticBridge();
    const emptyIdx = state.p3.slots.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      state.p3.hintSlot = emptyIdx;
      showBanner(`💡 Place any block in highlighted Slot ${emptyIdx + 1}, then flip if poles repel!`, "good", 2400);
    } else {
      const badJunc = juncs.findIndex((j) => j === false);
      const slotHint = clamp(badJunc, 0, 3);
      state.p3.hintSlot = slotHint;
      showBanner(`💡 Poles repel near Slot ${slotHint + 1}! Click that block (or press F) to flip it.`, "warn", 2400);
    }
  });

  // Phase 4 Buttons
  dom.btnP4Coil.addEventListener("click", engageCoils);
  dom.btnP4Boost.addEventListener("click", boostGridPower);

  // Keyboard Controls (capture phase prevents Space from scrolling or re-triggering focused buttons)
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (document.activeElement && document.activeElement.tagName === "BUTTON") {
        document.activeElement.blur();
      }
    }

    if (!dom.guideModal.classList.contains("hidden")) {
      if (e.key === "Escape") dom.guideModal.classList.add("hidden");
      return;
    }

    if (e.key === "p" || e.key === "P") {
      e.preventDefault();
      togglePause();
      return;
    }

    if (e.key === "Escape" && state.paused) {
      e.preventDefault();
      togglePause(false);
      return;
    }

    if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      toggleSound();
      return;
    }

    if ((e.key === "r" || e.key === "R") && !state.paused && !state.phaseCleared && !state.levelWon) {
      e.preventDefault();
      initPhase(state.phase, false);
      showBanner(`↺ Phase ${state.phase} restarted.`, "good", 1500);
      return;
    }

    if (state.phaseCleared && (e.key === "Enter" || e.code === "Space" || e.key === " ")) {
      e.preventDefault();
      if (state.phase < 4) initPhase(state.phase + 1, false);
      return;
    }

    if (state.paused || state.phaseCleared || state.levelWon) return;

    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = true;
      if (state.phase === 2) {
        e.preventDefault();
        adjustMicrometer(e.shiftKey ? -10 : -1);
      }
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = true;
      if (state.phase === 2) {
        e.preventDefault();
        adjustMicrometer(e.shiftKey ? 10 : 1);
      }
    } else if (e.code === "Space" || e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      if (state.phase === 1) {
        state.p1.player.jumpBuf = 0.14;
      } else if (state.phase === 4) {
        if (state.p4.valveOpen < 100) state.keys.valve = true;
        else if (!state.p4.coilsEngaged) engageCoils();
        else boostGridPower();
      }
    } else if ((e.key === "l" || e.key === "L") && state.phase === 2) {
      state.p2.locked = !state.p2.locked;
      sfx.tick();
      updatePhaseUI();
    } else if ((e.key === "f" || e.key === "F") && state.phase === 3) {
      flipSelectedOrBlock();
    } else if (e.key === "Enter") {
      if (state.phase === 2) checkMicrometerMatch();
      else if (state.phase === 4 && state.p4.coilsEngaged) boostGridPower();
    }
  }, { capture: true });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = false;
    if (e.code === "Space" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") state.keys.valve = false;
  });
  window.addEventListener("blur", clearInputs);

  // --------------------------------------------------------------------------
  // Main 60 FPS Game Loop (Zero Idle Energy Drain!)
  // --------------------------------------------------------------------------
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;

    if (!state.paused && !state.phaseCleared && !state.levelWon) {
      // Drifting sky clouds
      for (const c of state.clouds) {
        c.x += 12 * dt;
        if (c.x > W + 80) c.x = -80;
      }

      if (state.phase === 1) updatePhase1(dt);
      else if (state.phase === 3) updatePhase3(dt);
      else if (state.phase === 4) updatePhase4(dt);
    }

    // Update particles even on phase clear
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.life -= dt * 1.6;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    renderGame();
    requestAnimationFrame(gameLoop);
  }

  // Expose tiny read-only debug hook for automated browser testing if needed
  window.__DYNAMO_L1__ = { state, initPhase, adjustMicrometer, checkMicrometerMatch, placeBlockInSlot, flipSelectedOrBlock, engageCoils, boostGridPower };

  // Start at Level 1, Phase 1
  initPhase(1, true);
  requestAnimationFrame(gameLoop);
})();
