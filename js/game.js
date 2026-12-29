class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;

    this.width = canvas.width;
    this.height = canvas.height;
    this.input = new InputHandler();
    this.world = new DeltaWorld(this.width, this.height);
    this.optics = new OpticsSystem(this.width, this.height);
    this.emp = new EMPSystem(this.width, this.height, this.optics);
    this.currentLevel = 1;
    this.activePuzzle = new Level1Puzzle(this.world, this.optics);
    this.activePuzzle.setup();
    this.player = new Player(160, 150);

    this.state = "menu"; // "menu" | "playing" | "paused" | "won" | "failed"
    this.buoys = 0;
    this.bonusScore = 0;
    this.score = 0;
    this.progress = this.loadProgress();
    this.collectible = null;
    this.draggingReflector = null;
    this.dragMode = null; // "aim" | "tilt"
    this.dragLastY = 0;
    this.lastLitCount = -1;
    this.elapsedTime = 0;
    this.lastTime = 0;
    this.rafId = null;
    this.toast = null;

    this.bindEvents();
    this.spawnCollectible();
    this.updateHUD();
    this.syncReflectorUI();
    this.syncSwitchUI();
    this.syncTargetUI();
    this.syncPuzzleUI();
    this.syncLevelButtons();
    this.render();
    this.startLoop();
  }

  getCanvasCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.width / rect.width),
      y: (event.clientY - rect.top) * (this.height / rect.height),
    };
  }

  bindEvents() {
    this.ui.startBtn.addEventListener("click", () => {
      if (this.state === "paused") {
        this.togglePause();
      } else if (this.state === "won") {
        if (this.currentLevel === 1) {
          this.startLevel2();
        } else {
          this.startLevel2();
        }
      } else if (this.state === "failed") {
        if (this.currentLevel === 2) {
          this.startLevel2();
        } else {
          this.startLevel1();
        }
      } else {
        this.start();
      }
    });

    if (this.ui.secondaryBtn) {
      this.ui.secondaryBtn.addEventListener("click", () => {
        this.state = "playing";
        this.hideOverlay();
        this.updateHUD();
      });
    }

    this.ui.pauseBtn.addEventListener("click", () => {
      this.togglePause();
    });

    this.ui.regenBtn.addEventListener("click", () => {
      this.regenerateDelta();
    });

    this.ui.restartBtn.addEventListener("click", () => {
      this.restartCurrentLevel();
    });

    this.ui.empBtn.addEventListener("click", () => {
      this.emp.triggerPulse(this.player.centerX, this.player.centerY);
      this.showToast("EMP Pulse discharged!");
    });

    this.ui.empAutoBtn.addEventListener("click", () => {
      this.emp.autoSurge = !this.emp.autoSurge;
      this.ui.empAutoBtn.textContent = this.emp.autoSurge ? "EMP Auto: On" : "EMP Auto: Off";
      this.ui.empAutoBtn.classList.toggle("active", this.emp.autoSurge);
      this.showToast(
        this.emp.autoSurge
          ? "Environmental EMP surges enabled"
          : "Environmental EMP surges paused"
      );
    });

    this.ui.level1Btn.addEventListener("click", () => {
      this.startLevel1();
    });

    this.ui.level2Btn.addEventListener("click", () => {
      this.startLevel2();
    });

    this.ui.puzzleResetBtn.addEventListener("click", () => {
      if (this.currentLevel === 2) {
        this.startLevel2();
      } else {
        this.startLevel1();
      }
    });

    // Reflector control bar actions
    this.ui.dishNextBtn.addEventListener("click", () => {
      const ref = this.optics.cycleSelectedReflector();
      if (ref) {
        this.syncReflectorUI();
        this.showToast(`Selected ${ref.name}`);
      }
    });

    this.ui.tiltSlider.addEventListener("input", (event) => {
      const ref = this.optics.getSelectedReflector();
      if (!ref) return;
      this.optics.setReflectorTilt(ref, Number(event.target.value));
      this.syncReflectorUI();
    });

    this.ui.tiltOptimalBtn.addEventListener("click", () => {
      const ref = this.optics.getSelectedReflector();
      if (!ref) return;
      this.optics.setReflectorTilt(ref, this.optics.optimalTilt);
      this.syncReflectorUI();
      this.showToast(`${ref.name} tilt reset to ${this.optics.optimalTilt}°`);
    });

    this.ui.aimCcwBtn.addEventListener("click", (event) => {
      const ref = this.optics.getSelectedReflector();
      const step = event.shiftKey ? (0.5 * Math.PI) / 180 : Math.PI / 18;
      this.optics.rotateReflector(ref, -step);
    });

    this.ui.aimCwBtn.addEventListener("click", (event) => {
      const ref = this.optics.getSelectedReflector();
      const step = event.shiftKey ? (0.5 * Math.PI) / 180 : Math.PI / 18;
      this.optics.rotateReflector(ref, step);
    });

    this.ui.snapBtn.addEventListener("click", () => {
      this.optics.snapAssist = !this.optics.snapAssist;
      this.ui.snapBtn.textContent = this.optics.snapAssist ? "Snap: On" : "Snap: Off";
      this.ui.snapBtn.classList.toggle("active", this.optics.snapAssist);
      this.showToast(
        this.optics.snapAssist
          ? "Precision snap-to-receiver enabled (±3.5°)"
          : "Free manual aiming enabled"
      );
    });

    this.ui.alignTargetBtn.addEventListener("click", () => {
      const ref = this.optics.getSelectedReflector();
      const targetId = this.optics.highlightedTargetId;
      if (!ref || !targetId) {
        this.showToast("Select a target pill first");
        return;
      }
      const obj = this.optics.alignReflectorToTarget(ref, targetId);
      if (obj) {
        this.showToast(`${ref.name} aligned to ${obj.label}`);
      }
    });

    // Master reflector switches
    this.ui.allOnBtn.addEventListener("click", () => {
      this.optics.setAllReflectorsEnabled(true);
      this.syncSwitchUI();
      this.showToast("All reflector shutters OPEN");
    });

    this.ui.allOffBtn.addEventListener("click", () => {
      this.optics.setAllReflectorsEnabled(false);
      this.syncSwitchUI();
      this.showToast("All reflector shutters CLOSED");
    });

    this.ui.chainBtn.addEventListener("click", () => {
      // Connect a full multi-reflector relay across the braided delta
      const chain = this.optics.connectRelayChain([
        "r1",
        "r2",
        "r4",
        "recv-east",
      ]);
      // Also align South Dish onto the Delta Receiver for parallel coverage
      const r3 = this.optics.reflectors.find((r) => r.id === "r3");
      if (r3) {
        r3.enabled = true;
        r3.autoTrack = false;
        this.optics.setReflectorTilt(r3, this.optics.sunElevation);
        this.optics.alignReflectorToTarget(r3, "recv-mid");
      }
      this.syncSwitchUI();
      this.syncReflectorUI();
      this.showToast(`Connected relay: ${chain.join(" → ")}`);
    });

    // Directional sun controls
    this.ui.sunAzSlider.addEventListener("input", (event) => {
      this.optics.setSun(Number(event.target.value), this.optics.sunElevation);
      this.syncReflectorUI();
    });

    this.ui.sunElSlider.addEventListener("input", (event) => {
      this.optics.setSun(this.optics.sunAzimuth, Number(event.target.value));
      this.syncReflectorUI();
    });

    this.ui.sunAutoBtn.addEventListener("click", () => {
      this.optics.sunAuto = !this.optics.sunAuto;
      this.syncReflectorUI();
      this.showToast(this.optics.sunAuto ? "Sun Auto Arc enabled" : "Sun Auto Arc paused");
    });

    // Suppress context menu so Right-Click / Drag can control reflector tilt
    this.canvas.addEventListener("contextmenu", (event) => {
      event.preventDefault();
    });

    this.canvas.addEventListener("pointerdown", (event) => {
      if (this.state !== "playing") return;
      const { x, y } = this.getCanvasCoords(event);

      const ref = this.optics.getReflectorAt(x, y);
      if (ref) {
        this.optics.selectedId = ref.id;
        this.syncReflectorUI();

        // Middle mouse button: reset tilt to optimal angle
        if (event.button === 1) {
          event.preventDefault();
          this.optics.setReflectorTilt(ref, this.optics.optimalTilt);
          this.syncReflectorUI();
          this.showToast(`${ref.name} tilt reset to ${this.optics.optimalTilt}°`);
          return;
        }

        // Right mouse button: drag vertically to adjust tilt
        if (event.button === 2) {
          this.draggingReflector = ref;
          this.dragMode = "tilt";
          this.dragLastY = y;
          this.canvas.setPointerCapture(event.pointerId);
          return;
        }

        // Shift + Left-Click toggles the reflector shutter switch ON/OFF
        if (event.button === 0 && event.shiftKey) {
          if (this.emp.isLocked(ref)) {
            this.showToast(`${ref.name} is EMP-locked (${ref.empLockTimer.toFixed(1)}s)`);
            return;
          }
          const on = this.optics.toggleReflectorEnabled(ref);
          this.syncSwitchUI();
          this.showToast(`${ref.name}: ${on ? "ON" : "OFF"}`);
          return;
        }

        // Left mouse button: drag to aim reflector azimuth
        if (event.button === 0) {
          if (this.emp.isLocked(ref)) {
            this.showToast(`${ref.name} is EMP-locked (${ref.empLockTimer.toFixed(1)}s)`);
            return;
          }
          this.draggingReflector = ref;
          this.dragMode = "aim";
          this.canvas.setPointerCapture(event.pointerId);
          this.syncSwitchUI();
          return;
        }
      }

      if (event.button === 0) {
        const gate = this.world.toggleGateAt(x, y);
        if (gate) {
          this.showToast(`${gate.name}: ${gate.open ? "OPEN" : "CLOSED"}`);
          this.updateHUD();
        }
      }
    });

    this.canvas.addEventListener("pointermove", (event) => {
      if (!this.draggingReflector || this.state !== "playing") return;
      const { x, y } = this.getCanvasCoords(event);
      if (this.dragMode === "aim") {
        // Hold Shift for ultra-fine free manual aiming without magnetic snap
        this.optics.aimReflectorToward(this.draggingReflector, x, y, !event.shiftKey);
      } else if (this.dragMode === "tilt") {
        const dy = this.dragLastY - y;
        this.dragLastY = y;
        const scale = event.shiftKey ? 0.15 : 0.45;
        this.optics.adjustReflectorTilt(this.draggingReflector, dy * scale);
        this.syncReflectorUI();
      }
    });

    const releaseDrag = () => {
      if (this.draggingReflector) {
        this.draggingReflector = null;
        this.dragMode = null;
      }
    };
    this.canvas.addEventListener("pointerup", releaseDrag);
    this.canvas.addEventListener("pointercancel", releaseDrag);

    // Mouse wheel adjusts tilt of hovered or selected reflector
    this.canvas.addEventListener(
      "wheel",
      (event) => {
        if (this.state !== "playing") return;
        event.preventDefault();
        const { x, y } = this.getCanvasCoords(event);
        const ref = this.optics.getReflectorAt(x, y) || this.optics.getSelectedReflector();
        if (!ref) return;
        this.optics.selectedId = ref.id;
        const step = event.deltaY < 0 ? 3 : -3;
        this.optics.adjustReflectorTilt(ref, step);
        this.syncReflectorUI();
      },
      { passive: false }
    );

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === "p" || key === "escape") {
        this.togglePause();
      } else if (key === "enter" && (this.state === "won" || this.state === "failed")) {
        this.ui.startBtn.click();
      } else if (key === "r") {
        if (event.shiftKey) {
          this.regenerateDelta();
        } else {
          this.restartCurrentLevel();
        }
      } else if (key === "tab") {
        event.preventDefault();
        const ref = this.optics.cycleSelectedReflector();
        if (ref) {
          this.syncReflectorUI();
          this.syncSwitchUI();
          this.showToast(`Selected ${ref.name}`);
        }
      } else if (key === " " && this.state === "playing") {
        const gate = this.world.toggleNearestGate(this.player.centerX, this.player.centerY);
        if (gate) {
          this.showToast(`${gate.name}: ${gate.open ? "OPEN" : "CLOSED"}`);
          this.updateHUD();
        }
      } else if (key === "q" && this.state === "playing") {
        const ref = this.optics.getSelectedReflector();
        const step = event.shiftKey ? (0.5 * Math.PI) / 180 : Math.PI / 18;
        this.optics.rotateReflector(ref, -step);
      } else if (key === "e" && this.state === "playing") {
        const ref = this.optics.getSelectedReflector();
        const step = event.shiftKey ? (0.5 * Math.PI) / 180 : Math.PI / 18;
        this.optics.rotateReflector(ref, step);
      } else if (key === "z" && this.state === "playing") {
        this.emp.triggerPulse(this.player.centerX, this.player.centerY);
        this.showToast("EMP Pulse discharged!");
      } else if (key === "x" && this.state === "playing") {
        const ref = this.optics.getSelectedReflector();
        if (ref) {
          if (this.emp.isLocked(ref)) {
            this.showToast(`${ref.name} is EMP-locked (${ref.empLockTimer.toFixed(1)}s)`);
            return;
          }
          const on = this.optics.toggleReflectorEnabled(ref);
          this.syncSwitchUI();
          this.showToast(`${ref.name}: ${on ? "ON" : "OFF"}`);
        }
      } else if ((key === "[" || key === "-") && this.state === "playing") {
        const ref = this.optics.getSelectedReflector();
        if (ref) {
          this.optics.adjustReflectorTilt(ref, -3);
          this.syncReflectorUI();
        }
      } else if ((key === "]" || key === "+" || key === "=") && this.state === "playing") {
        const ref = this.optics.getSelectedReflector();
        if (ref) {
          this.optics.adjustReflectorTilt(ref, 3);
          this.syncReflectorUI();
        }
      }
    });
  }

  start() {
    this.state = "playing";
    this.hideOverlay();
    this.updateHUD();
  }

  loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("hydra_progress") || "{}");
      return {
        completed: Array.isArray(saved.completed) ? saved.completed : [],
        bestScores: saved.bestScores || {},
      };
    } catch {
      return { completed: [], bestScores: {} };
    }
  }

  saveProgress() {
    try {
      localStorage.setItem("hydra_progress", JSON.stringify(this.progress));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }

  recordLevelWin(level, score) {
    if (!this.progress.completed.includes(level)) {
      this.progress.completed.push(level);
    }
    const prevBest = Number(this.progress.bestScores[level] || 0);
    if (score > prevBest) {
      this.progress.bestScores[level] = score;
    }
    this.saveProgress();
    this.syncLevelButtons();
  }

  syncLevelButtons() {
    if (!this.ui.level1Btn || !this.ui.level2Btn) return;
    const l1Done = this.progress.completed.includes(1);
    const l2Done = this.progress.completed.includes(2);
    this.ui.level1Btn.textContent = l1Done ? "Level 1 ✓" : "Level 1";
    this.ui.level2Btn.textContent = l2Done ? "Level 2 ✓" : "Level 2";
    this.ui.level1Btn.classList.toggle("completed", l1Done);
    this.ui.level2Btn.classList.toggle("completed", l2Done);
    this.ui.level1Btn.classList.toggle("current-level", this.currentLevel === 1);
    this.ui.level2Btn.classList.toggle("current-level", this.currentLevel === 2);
  }

  restartCurrentLevel() {
    if (this.currentLevel === 2) {
      this.startLevel2();
    } else {
      this.startLevel1();
    }
  }

  startLevel1() {
    this.state = "playing";
    this.currentLevel = 1;
    this.bonusScore = 0;
    this.buoys = 0;
    this.hideOverlay();
    this.emp.pulses = [];
    this.emp.autoSurge = false;
    this.ui.empAutoBtn.textContent = "EMP Auto: Off";
    this.ui.empAutoBtn.classList.remove("active");
    this.activePuzzle = new Level1Puzzle(this.world, this.optics);
    this.activePuzzle.setup();
    this.updateHUD();
    this.syncReflectorUI();
    this.syncSwitchUI();
    this.syncTargetUI();
    this.syncPuzzleUI();
    this.syncLevelButtons();
    this.showToast("Level 1 ready — First Light Across the Delta");
  }

  startLevel2() {
    this.state = "playing";
    this.currentLevel = 2;
    this.bonusScore = 0;
    this.buoys = 0;
    this.hideOverlay();
    this.activePuzzle = new Level2Puzzle(this.world, this.optics, this.emp);
    this.activePuzzle.setup();
    this.ui.empAutoBtn.textContent = "EMP Auto: On";
    this.ui.empAutoBtn.classList.add("active");
    this.updateHUD();
    this.syncReflectorUI();
    this.syncSwitchUI();
    this.syncTargetUI();
    this.syncPuzzleUI();
    this.syncLevelButtons();
    this.showToast("Level 2 ready — Dual Convergence (EMP Active)");
  }

  regenerateDelta() {
    this.world = new DeltaWorld(this.width, this.height, Date.now());
    this.optics = new OpticsSystem(this.width, this.height);
    this.emp = new EMPSystem(this.width, this.height, this.optics);
    if (this.currentLevel === 2) {
      this.activePuzzle = new Level2Puzzle(this.world, this.optics, this.emp);
    } else {
      this.activePuzzle = new Level1Puzzle(this.world, this.optics);
    }
    this.activePuzzle.setup();
    this.ui.empAutoBtn.textContent = this.emp.autoSurge ? "EMP Auto: On" : "EMP Auto: Off";
    this.ui.empAutoBtn.classList.toggle("active", this.emp.autoSurge);
    this.lastLitCount = -1;
    this.buoys = 0;
    this.bonusScore = 0;
    this.player.reset(160, 150);
    this.spawnCollectible();
    this.showToast("Generated new braided delta");
    this.updateHUD();
    this.syncReflectorUI();
    this.syncSwitchUI();
    this.syncPuzzleUI();
  }

  syncPuzzleUI() {
    if (!this.ui.puzzleDots) return;
    const p = this.activePuzzle;
    this.ui.puzzleDots.innerHTML = "";
    p.steps.forEach((_, idx) => {
      const dot = document.createElement("span");
      dot.className = "puzzle-dot";
      if (p.complete || idx < p.stepIndex) {
        dot.classList.add("done");
      } else if (idx === p.stepIndex) {
        dot.classList.add("active");
      }
      this.ui.puzzleDots.appendChild(dot);
    });

    this.ui.puzzleBanner.classList.toggle("complete", p.complete);
    this.ui.puzzleBanner.classList.toggle("warning", !p.complete && !p.failed && p.timeRemaining <= 15 && p.timeRemaining > 8);
    this.ui.puzzleBanner.classList.toggle("danger", !p.complete && (p.failed || p.timeRemaining <= 8));
    this.ui.puzzleTimer.classList.toggle("warning", !p.complete && !p.failed && p.timeRemaining <= 15 && p.timeRemaining > 8);
    this.ui.puzzleTimer.classList.toggle("danger", !p.complete && (p.failed || p.timeRemaining <= 8));
    this.ui.puzzleTimer.textContent = p.failed
      ? "0.0s"
      : `${p.timeRemaining.toFixed(1)}s`;

    if (p.failed) {
      this.ui.puzzleTitle.textContent = `Level ${this.currentLevel} Failed — Time Expired!`;
      this.ui.puzzleInstruction.textContent =
        "The solar window closed. Click Reset to try again faster!";
    } else if (p.complete) {
      this.ui.puzzleTitle.textContent = `Level ${this.currentLevel} Complete — Delta Powered!`;
      this.ui.puzzleInstruction.textContent =
        this.currentLevel === 1
          ? `Cleared with ${p.timeRemaining.toFixed(1)}s left! Click Level 2 for the Dual Target + EMP puzzle.`
          : `Dual Convergence cleared with ${p.timeRemaining.toFixed(1)}s left under EMP surge!`;
    } else {
      const step = p.getCurrentStep();
      if (step) {
        this.ui.puzzleTitle.textContent = `Level ${this.currentLevel} · Step ${p.stepIndex + 1}/${p.steps.length}: ${step.title}`;
        this.ui.puzzleInstruction.textContent = step.instruction;
      }
    }
  }

  syncReflectorUI() {
    const ref = this.optics.getSelectedReflector();
    if (ref) {
      this.ui.dishName.textContent = ref.name;
      this.ui.tiltSlider.value = String(ref.tilt);
      this.ui.tiltValue.textContent = `${ref.tilt}°`;
      this.ui.focusPower.textContent = `${Math.round((ref.power || 1) * 100)}%`;
    }
    this.ui.sunAzSlider.value = String(Math.round(this.optics.sunAzimuth));
    this.ui.sunAzValue.textContent = `${Math.round(this.optics.sunAzimuth)}°`;
    this.ui.sunElSlider.value = String(Math.round(this.optics.sunElevation));
    this.ui.sunElValue.textContent = `${Math.round(this.optics.sunElevation)}°`;
    this.ui.sunAutoBtn.textContent = this.optics.sunAuto ? "Auto Arc: On" : "Auto Arc: Off";
    this.ui.sunAutoBtn.classList.toggle("active", this.optics.sunAuto);
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.showOverlay("Paused", "Inspect the delta network or resume when ready.", "Resume");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.lastTime = performance.now();
      this.hideOverlay();
    }
    this.updateHUD();
  }

  showToast(message) {
    this.toast = { message, timer: 1.8 };
  }

  spawnCollectible() {
    const margin = 65;
    this.collectible = {
      x: margin + Math.random() * (this.width - margin * 2),
      y: margin + Math.random() * (this.height - margin * 2),
      r: 10,
    };
  }

  syncSwitchUI() {
    if (!this.ui.switchList) return;
    this.ui.switchList.innerHTML = "";

    for (const ref of this.optics.reflectors) {
      const card = document.createElement("div");
      card.className = "dish-switch-card";
      if (ref.id === this.optics.selectedId) card.classList.add("selected");
      if (!ref.enabled) card.classList.add("off");
      const locked = this.emp.isLocked(ref);
      if (locked) card.classList.add("emp-locked");

      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "dish-switch-name";
      nameBtn.textContent = ref.name.replace(" Dish", "");
      nameBtn.title = `Select ${ref.name}`;
      nameBtn.addEventListener("click", () => {
        this.optics.selectedId = ref.id;
        this.syncReflectorUI();
        this.syncSwitchUI();
      });

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = `toggle-switch${ref.enabled ? " on" : ""}`;
      toggleBtn.disabled = locked;
      toggleBtn.title = locked
        ? `${ref.name} switch locked by EMP`
        : `Toggle ${ref.name} shutter (X or Shift+Click)`;
      toggleBtn.setAttribute("aria-pressed", String(ref.enabled));
      toggleBtn.addEventListener("click", () => {
        if (this.emp.isLocked(ref)) return;
        const on = this.optics.toggleReflectorEnabled(ref);
        this.syncSwitchUI();
        this.showToast(`${ref.name}: ${on ? "ON" : "OFF"}`);
      });

      const modeBtn = document.createElement("button");
      modeBtn.type = "button";
      modeBtn.className = `mode-switch${ref.autoTrack ? " auto" : ""}`;
      modeBtn.disabled = locked;
      modeBtn.textContent = ref.autoTrack ? "AUTO" : "MAN";
      modeBtn.title = locked
        ? `${ref.name} mode locked by EMP`
        : `Toggle ${ref.name} Auto-Track mode`;
      modeBtn.addEventListener("click", () => {
        if (this.emp.isLocked(ref)) return;
        const auto = this.optics.toggleReflectorAutoTrack(ref);
        this.syncSwitchUI();
        this.showToast(`${ref.name}: ${auto ? "AUTO-TRACK" : "MANUAL"}`);
      });

      card.append(nameBtn, toggleBtn, modeBtn);
      if (locked) {
        const badge = document.createElement("span");
        badge.className = "emp-badge";
        badge.textContent = `EMP ${ref.empLockTimer.toFixed(1)}s`;
        card.appendChild(badge);
      }
      this.ui.switchList.appendChild(card);
    }
  }

  syncTargetUI() {
    if (!this.ui.targetList) return;
    const summary = this.optics.getTargetSummary();
    this.ui.targetList.innerHTML = "";

    for (const t of summary) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `target-pill ${t.lockState}`;
      if (this.optics.highlightedTargetId === t.id) {
        btn.classList.add("active");
      }
      const statusText =
        t.lockState === "locked"
          ? `${t.watts}W`
          : t.lockState === "acquiring"
            ? `${t.charge}%`
            : "IDLE";
      btn.innerHTML = `<span class="dot"></span>${t.label} <span>${statusText}</span>`;
      btn.addEventListener("click", () => {
        this.optics.highlightedTargetId =
          this.optics.highlightedTargetId === t.id ? null : t.id;
        this.syncTargetUI();
      });
      btn.addEventListener("dblclick", () => {
        const ref = this.optics.getSelectedReflector();
        if (!ref) return;
        this.optics.highlightedTargetId = t.id;
        const obj = this.optics.alignReflectorToTarget(ref, t.id);
        if (obj) {
          this.showToast(`${ref.name} aligned to ${obj.label}`);
        }
        this.syncTargetUI();
      });
      this.ui.targetList.appendChild(btn);
    }
  }

  update(dt) {
    this.elapsedTime += dt;
    this.world.update(dt);
    this.optics.update(dt);

    const empEvt = this.emp.update(dt);
    if (empEvt.lockedNew) {
      this.showToast(`EMP locked ${empEvt.lockedNew.name} switches (5.0s)`);
      this.syncSwitchUI();
    } else if (empEvt.unlockedAny) {
      this.showToast("EMP lock cleared — switches online");
      this.syncSwitchUI();
    } else if (this.emp.getLockedCount() > 0) {
      this.syncSwitchUI();
    }

    if (this.optics.sunAuto) {
      this.syncReflectorUI();
    }

    // Periodically refresh target detection status pills & active relay path
    this.targetUiTimer = (this.targetUiTimer || 0) + dt;
    if (this.targetUiTimer >= 0.16) {
      this.targetUiTimer = 0;
      this.syncTargetUI();
      if (this.ui.chainReadout) {
        this.ui.chainReadout.textContent = `Active Path: ${this.optics.getActiveChainSummary()}`;
      }
    }

    const optStats = this.optics.getStats();
    if (optStats.lit !== this.lastLitCount) {
      if (this.lastLitCount !== -1 && optStats.lit > this.lastLitCount) {
        this.showToast(`Solar target ignited (${optStats.lit}/${optStats.total})`);
      }
      this.lastLitCount = optStats.lit;
      this.updateHUD();
    }

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    if (this.state !== "playing") return;

    // Advance active guided puzzle (Level 1 or Level 2)
    const puzzleEvt = this.activePuzzle.update(dt);
    if (puzzleEvt) {
      if (puzzleEvt.event === "complete") {
        this.bonusScore += 250 + Math.round(this.activePuzzle.timeRemaining * 10);
        this.syncReflectorUI();
        this.syncSwitchUI();
        this.syncTargetUI();
        this.syncPuzzleUI();
        this.updateHUD();
        this.triggerSuccessState();
        return;
      } else if (puzzleEvt.event === "timeout") {
        this.syncPuzzleUI();
        this.updateHUD();
        this.triggerFailureState();
        return;
      } else {
        this.bonusScore += 250;
        this.showToast(`Done: ${puzzleEvt.title} (+${puzzleEvt.bonus}s, +250 pts)`);
      }
      this.syncReflectorUI();
      this.syncSwitchUI();
      this.syncTargetUI();
      this.syncPuzzleUI();
      this.updateHUD();
    } else if (!this.activePuzzle.complete && !this.activePuzzle.failed) {
      const rem = this.activePuzzle.timeRemaining;
      const isWarn = rem <= 15 && rem > 8;
      const isDanger = rem <= 8;
      if (this.ui.puzzleTimer) {
        this.ui.puzzleTimer.textContent = `${rem.toFixed(1)}s`;
        this.ui.puzzleTimer.classList.toggle("warning", isWarn);
        this.ui.puzzleTimer.classList.toggle("danger", isDanger);
      }
      if (this.ui.puzzleBanner) {
        this.ui.puzzleBanner.classList.toggle("warning", isWarn);
        this.ui.puzzleBanner.classList.toggle("danger", isDanger);
      }
      if (this.ui.hudTimer) {
        this.ui.hudTimer.textContent = `${rem.toFixed(1)}s`;
        this.ui.hudTimer.classList.toggle("warning", isWarn);
        this.ui.hudTimer.classList.toggle("danger", isDanger);
      }
    }

    this.player.update(dt, this.input, {
      width: this.width,
      height: this.height,
    });

    if (this.collectible) {
      const dist = Math.hypot(
        this.player.centerX - this.collectible.x,
        this.player.centerY - this.collectible.y
      );
      if (dist <= this.collectible.r + 16) {
        this.buoys += 1;
        this.spawnCollectible();
        this.updateHUD();
      }
    }
  }

  drawCollectible(ctx) {
    if (!this.collectible) return;
    const c = this.collectible;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 5);

    ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r + 4 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#854d0e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(c.x - 3, c.y - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawToast(ctx) {
    if (!this.toast) return;
    const alpha = Math.min(1, this.toast.timer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "600 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(this.toast.message).width;
    const boxW = textWidth + 28;
    const boxX = (this.width - boxW) / 2;
    const boxY = 16;

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.toast.message, this.width / 2, boxY + 15);
    ctx.restore();
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.world.render(this.ctx, this.elapsedTime);
    this.optics.render(this.ctx, this.elapsedTime);
    this.emp.render(this.ctx, this.elapsedTime);
    this.activePuzzle.drawHint(this.ctx, this.elapsedTime);
    this.drawCollectible(this.ctx);
    this.player.draw(this.ctx);
    this.drawToast(this.ctx);
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  computeScore() {
    const wStats = this.world.getStats();
    const oStats = this.optics.getStats();
    return (
      this.bonusScore +
      this.buoys * 100 +
      wStats.irrigatedFields * 25 +
      oStats.lit * 150
    );
  }

  updateHUD() {
    const stats = this.world.getStats();
    const optStats = this.optics.getStats();
    this.score = this.computeScore();

    this.ui.irrigated.textContent = `${stats.irrigatedFields}/${stats.totalFields}`;
    this.ui.gates.textContent = `${stats.openGates}/${stats.totalGates}`;
    this.ui.targets.textContent = `${optStats.lit}/${optStats.total}`;
    this.ui.buoys.textContent = this.buoys;

    if (this.ui.hudScore) {
      this.ui.hudScore.textContent = String(this.score);
    }

    if (this.ui.targetProgressFill) {
      const pct = optStats.total > 0 ? Math.round((optStats.lit / optStats.total) * 100) : 0;
      this.ui.targetProgressFill.style.width = `${pct}%`;
    }

    if (this.ui.hudTimer && this.activePuzzle) {
      const rem = this.activePuzzle.timeRemaining;
      this.ui.hudTimer.textContent = this.activePuzzle.failed ? "0.0s" : `${rem.toFixed(1)}s`;
      this.ui.hudTimer.classList.toggle("warning", !this.activePuzzle.complete && !this.activePuzzle.failed && rem <= 15 && rem > 8);
      this.ui.hudTimer.classList.toggle("danger", !this.activePuzzle.complete && (this.activePuzzle.failed || rem <= 8));
    }

    this.ui.pauseBtn.textContent = this.state === "paused" ? "Resume" : "Pause";
    this.ui.pauseBtn.disabled = this.state === "menu";
  }

  triggerSuccessState() {
    this.state = "won";
    this.recordLevelWin(this.currentLevel, this.score);
    const bestScore = Number(this.progress.bestScores[this.currentLevel] || this.score);
    const wStats = this.world.getStats();
    const oStats = this.optics.getStats();
    const rem = this.activePuzzle.timeRemaining.toFixed(1);
    const stats = [
      { label: "Score", value: this.score },
      { label: "Best", value: bestScore },
      { label: "Time Left", value: `${rem}s` },
      { label: "Targets", value: `${oStats.lit}/${oStats.total}` },
      { label: "Irrigated", value: `${wStats.irrigatedFields}/${wStats.totalFields}` },
    ];
    this.showOverlay(
      `Level ${this.currentLevel} Complete!`,
      this.currentLevel === 1
        ? "First light restored across the braided delta. Press Enter or click Next Level to advance!"
        : "Dual Convergence achieved under EMP surge! You mastered the braided delta.",
      this.currentLevel === 1 ? "Next Level →" : "Replay Level 2",
      { mode: "won", stats, secondaryLabel: "Free Explore" }
    );
  }

  triggerFailureState() {
    this.state = "failed";
    const oStats = this.optics.getStats();
    const stepNum = Math.min(
      this.activePuzzle.stepIndex + 1,
      this.activePuzzle.steps.length
    );
    const stats = [
      { label: "Reached", value: `Step ${stepNum}/${this.activePuzzle.steps.length}` },
      { label: "Score", value: this.score },
      { label: "Targets", value: `${oStats.lit}/${oStats.total}` },
    ];
    this.showOverlay(
      "Mission Failed — Time Expired",
      `The solar alignment window closed before Level ${this.currentLevel} could be completed.`,
      `Retry Level ${this.currentLevel}`,
      { mode: "failed", stats }
    );
  }

  showOverlay(title, message, buttonLabel, opts = {}) {
    this.ui.overlayTitle.textContent = title;
    this.ui.overlayMessage.textContent = message;
    this.ui.startBtn.textContent = buttonLabel;
    this.ui.overlay.classList.remove("won", "failed");
    if (opts.mode) {
      this.ui.overlay.classList.add(opts.mode);
    }

    if (this.ui.overlayStats) {
      if (opts.stats && opts.stats.length > 0) {
        this.ui.overlayStats.innerHTML = opts.stats
          .map((s) => `<div class="overlay-stat">${s.label}: <strong>${s.value}</strong></div>`)
          .join("");
        this.ui.overlayStats.classList.remove("hidden");
      } else {
        this.ui.overlayStats.classList.add("hidden");
      }
    }

    if (this.ui.secondaryBtn) {
      if (opts.secondaryLabel) {
        this.ui.secondaryBtn.textContent = opts.secondaryLabel;
        this.ui.secondaryBtn.classList.remove("hidden");
      } else {
        this.ui.secondaryBtn.classList.add("hidden");
      }
    }

    this.ui.overlay.classList.add("visible");
  }

  hideOverlay() {
    this.ui.overlay.classList.remove("visible", "won", "failed");
    if (this.ui.overlayStats) this.ui.overlayStats.classList.add("hidden");
    if (this.ui.secondaryBtn) this.ui.secondaryBtn.classList.add("hidden");
  }
}
