class Level1Puzzle {
  constructor(world, optics) {
    this.world = world;
    this.optics = optics;
    this.active = false;
    this.complete = false;
    this.failed = false;
    this.stepIndex = 0;
    this.startTime = 0;
    this.elapsed = 0;
    this.timeLimit = 45.0; // Tight starter countdown (seconds)
    this.timeRemaining = this.timeLimit;
    this.stepBonus = 4.0;

    this.steps = [
      {
        id: "open-gate",
        title: "Open a Sluice Gate",
        instruction: "Click the pulsing orange gate on the East Feeder (or press Space near any closed gate) to irrigate dry fields.",
        check: () => this.world.gates.some((g) => g.id === "east-spur" && g.open),
        hint: () => {
          const g = this.world.gates.find((x) => x.id === "east-spur");
          return g ? { x: g.x, y: g.y, r: g.r + 12, color: "#fb923c" } : null;
        },
      },
      {
        id: "match-tilt",
        title: "Match North Dish Tilt to the Sun",
        instruction: "Select North Dish and set its tilt within ±4° of the current sun elevation (use Match Sun, Right-Drag, or Wheel).",
        check: () => {
          const r1 = this.optics.reflectors.find((r) => r.id === "r1");
          return r1 && Math.abs(r1.tilt - this.optics.sunElevation) <= 4;
        },
        hint: () => {
          const r1 = this.optics.reflectors.find((r) => r.id === "r1");
          return r1 ? { x: r1.x, y: r1.y, r: r1.radius + 10, color: "#fde047" } : null;
        },
      },
      {
        id: "lock-delta-receiver",
        title: "Lock Delta Receiver",
        instruction: "Aim North Dish into Delta Receiver (Left-Drag North Dish, or double-click Delta Receiver pill) until it locks.",
        check: () => {
          const recv = this.optics.objects.find((o) => o.id === "recv-mid");
          return Boolean(recv && recv.lit);
        },
        hint: () => {
          const recv = this.optics.objects.find((o) => o.id === "recv-mid");
          return recv ? { x: recv.x, y: recv.y, r: recv.r + 12, color: "#34d399" } : null;
        },
      },
      {
        id: "chain-relay",
        title: "Connect a Relay & Lock East Receiver",
        instruction: "Chain multiple reflectors together (or click Chain Relay) so a multi-hop beam locks East Receiver.",
        check: () => {
          const recv = this.optics.objects.find((o) => o.id === "recv-east");
          const hasRelay = this.optics.activeChains.some((c) => c.nodes.length >= 3);
          return Boolean(recv && recv.lit && hasRelay);
        },
        hint: () => {
          const recv = this.optics.objects.find((o) => o.id === "recv-east");
          return recv ? { x: recv.x, y: recv.y, r: recv.r + 12, color: "#38bdf8" } : null;
        },
      },
    ];
  }

  setup() {
    this.active = true;
    this.complete = false;
    this.failed = false;
    this.stepIndex = 0;
    this.startTime = performance.now();
    this.elapsed = 0;
    this.timeRemaining = this.timeLimit;

    // Configure clean, solvable starter state
    this.optics.sunAuto = false;
    this.optics.setSun(135, 42);

    const eastGate = this.world.gates.find((g) => g.id === "east-spur");
    if (eastGate) eastGate.open = false;

    const r1 = this.optics.reflectors.find((r) => r.id === "r1");
    if (r1) {
      r1.enabled = true;
      r1.autoTrack = false;
      r1.angle = -0.58; // Slightly off Delta Receiver
      this.optics.setReflectorTilt(r1, 24); // Clearly off sun elevation (42°)
    }

    // Keep other dishes ready to be chained in Step 4
    for (const id of ["r2", "r4"]) {
      const r = this.optics.reflectors.find((x) => x.id === id);
      if (r) {
        r.enabled = true;
        r.autoTrack = false;
        this.optics.setReflectorTilt(r, 42);
      }
    }

    this.optics.selectedId = "r1";
    this.optics.highlightedTargetId = "recv-mid";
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

      // Highlight the next objective's target automatically
      if (this.steps[this.stepIndex].id === "lock-delta-receiver") {
        this.optics.highlightedTargetId = "recv-mid";
        this.optics.selectedId = "r1";
      } else if (this.steps[this.stepIndex].id === "chain-relay") {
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

    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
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

    // Small "STEP X" floating tag above the hinted object
    const tag = `STEP ${this.stepIndex + 1}`;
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
