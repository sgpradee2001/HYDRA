class Level2Puzzle {
  constructor(world, optics, emp) {
    this.world = world;
    this.optics = optics;
    this.emp = emp;
    this.active = false;
    this.complete = false;
    this.failed = false;
    this.stepIndex = 0;
    this.elapsed = 0;
    this.timeLimit = 60.0; // Tight dual-target + EMP countdown (seconds)
    this.timeRemaining = this.timeLimit;
    this.stepBonus = 6.0;

    this.steps = [
      {
        id: "open-dual-canals",
        title: "Open Both Outer Sluice Gates",
        instruction: "Open both Lower West and East Feeder sluice gates to supply water to the West and East receivers.",
        check: () => {
          const w = this.world.gates.find((g) => g.id === "west-low");
          const e = this.world.gates.find((g) => g.id === "east-spur");
          return Boolean(w && w.open && e && e.open);
        },
        hint: () => {
          const w = this.world.gates.find((g) => g.id === "west-low");
          if (w && !w.open) return { x: w.x, y: w.y, r: w.r + 12, color: "#fb923c" };
          const e = this.world.gates.find((g) => g.id === "east-spur");
          return e ? { x: e.x, y: e.y, r: e.r + 12, color: "#fb923c" } : null;
        },
      },
      {
        id: "match-afternoon-sun",
        title: "Match 2 Reflectors to 58° Sun",
        instruction: "The afternoon sun sits at 58° elevation. Match at least 2 parabolic dishes within ±5° of 58°.",
        check: () => {
          const aligned = this.optics.reflectors.filter(
            (r) => r.enabled && Math.abs(r.tilt - this.optics.sunElevation) <= 5
          );
          return aligned.length >= 2;
        },
        hint: () => {
          const ref = this.optics.reflectors.find(
            (r) => Math.abs(r.tilt - this.optics.sunElevation) > 5
          );
          return ref ? { x: ref.x, y: ref.y, r: ref.radius + 10, color: "#fde047" } : null;
        },
      },
      {
        id: "engage-prism",
        title: "Ignite the Crystal Prism",
        instruction: "Aim a focused beam into the Crystal Prism to split light into dispersed sub-beams across the eastern delta.",
        check: () => {
          const prism = this.optics.objects.find((o) => o.id === "prism-1");
          return Boolean(prism && prism.lit);
        },
        hint: () => {
          const prism = this.optics.objects.find((o) => o.id === "prism-1");
          return prism ? { x: prism.x, y: prism.y, r: prism.r + 12, color: "#7dd3fc" } : null;
        },
      },
      {
        id: "dual-lock",
        title: "Dual Lock: West & East Receivers",
        instruction: "Lock BOTH West Receiver and East Receiver simultaneously while resisting periodic EMP pulses!",
        check: () => {
          const west = this.optics.objects.find((o) => o.id === "recv-west");
          const east = this.optics.objects.find((o) => o.id === "recv-east");
          return Boolean(west && west.lit && east && east.lit);
        },
        hint: () => {
          const west = this.optics.objects.find((o) => o.id === "recv-west");
          if (west && !west.lit) return { x: west.x, y: west.y, r: west.r + 12, color: "#34d399" };
          const east = this.optics.objects.find((o) => o.id === "recv-east");
          return east ? { x: east.x, y: east.y, r: east.r + 12, color: "#34d399" } : null;
        },
      },
    ];
  }

  setup() {
    this.active = true;
    this.complete = false;
    this.failed = false;
    this.stepIndex = 0;
    this.elapsed = 0;
    this.timeRemaining = this.timeLimit;

    // Shifted afternoon sun for a fresh optical geometry challenge
    this.optics.sunAuto = false;
    this.optics.setSun(215, 58);

    // Close both outer canals for Step 1
    for (const id of ["west-low", "east-spur"]) {
      const g = this.world.gates.find((x) => x.id === id);
      if (g) g.open = false;
    }

    // Offset all reflectors slightly so player actively solves tilt & aim
    const init = [
      { id: "r1", angle: 1.9, tilt: 28, enabled: true },
      { id: "r2", angle: -1.1, tilt: 32, enabled: true },
      { id: "r3", angle: -2.2, tilt: 34, enabled: true },
      { id: "r4", angle: 0.9, tilt: 26, enabled: true },
    ];
    for (const cfg of init) {
      const r = this.optics.reflectors.find((x) => x.id === cfg.id);
      if (r) {
        r.enabled = cfg.enabled;
        r.autoTrack = false;
        r.angle = cfg.angle;
        r.empLockTimer = 0;
        r.baseBeamLength = 420;
        this.optics.setReflectorTilt(r, cfg.tilt);
      }
    }

    // Enable environmental EMP surges during Level 2
    if (this.emp) {
      this.emp.pulses = [];
      this.emp.autoSurge = true;
      this.emp.autoTimer = 9.0;
    }

    this.optics.selectedId = "r1";
    this.optics.highlightedTargetId = "recv-west";
  }

  getCurrentStep() {
    if (this.complete) return null;
    return this.steps[this.stepIndex] || null;
  }

  update(dt) {
    if (!this.active || this.complete || this.failed) return null;
    this.elapsed += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    if (this.timeRemaining <= 0) {
      this.failed = true;
      return { event: "timeout", title: "Time expired" };
    }

    const step = this.steps[this.stepIndex];
    if (step && step.check()) {
      const finishedTitle = step.title;
      this.stepIndex += 1;

      if (this.stepIndex >= this.steps.length) {
        this.complete = true;
        return { event: "complete", title: finishedTitle };
      }

      // Small momentum bonus for clearing a step quickly
      this.timeRemaining += this.stepBonus;

      if (this.steps[this.stepIndex].id === "engage-prism") {
        this.optics.highlightedTargetId = "prism-1";
      } else if (this.steps[this.stepIndex].id === "dual-lock") {
        this.optics.highlightedTargetId = "recv-east";
      }

      return { event: "step", title: finishedTitle, bonus: this.stepBonus };
    }

    return null;
  }

  drawHint(ctx, time) {
    if (!this.active || this.complete) return;
    const step = this.getCurrentStep();
    if (!step) return;
    const hint = step.hint();
    if (!hint) return;

    const pulse = 0.5 + 0.5 * Math.sin(time * 5.6);
    const radius = hint.r + pulse * 8;

    ctx.save();
    ctx.strokeStyle = hint.color;
    ctx.globalAlpha = 0.5 + pulse * 0.45;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(hint.x, hint.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const tag = `L2 · STEP ${this.stepIndex + 1}`;
    ctx.font = "700 10px system-ui, sans-serif";
    const tw = ctx.measureText(tag).width;
    const tx = hint.x;
    const ty = hint.y - radius - 12;

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = hint.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tx - tw / 2 - 6, ty - 8, tw + 12, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hint.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, tx, ty);
    ctx.restore();
  }
}
