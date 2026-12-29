class EMPSystem {
  constructor(width, height, optics) {
    this.width = width;
    this.height = height;
    this.optics = optics;

    this.pulses = [];
    this.autoSurge = false;
    this.autoTimer = 6.5;
    this.defaultLockDuration = 5.0;
    this.maxRadius = 290;
  }

  triggerPulse(x, y, lockDuration = this.defaultLockDuration, maxRadius = this.maxRadius) {
    this.pulses.push({
      x,
      y,
      radius: 10,
      maxRadius,
      speed: 250,
      lockDuration,
      hitIds: new Set(),
    });
  }

  triggerRandomSurge() {
    const ref =
      this.optics.reflectors[
        Math.floor(Math.random() * this.optics.reflectors.length)
      ];
    if (!ref) return null;
    const jitterX = (Math.random() - 0.5) * 90;
    const jitterY = (Math.random() - 0.5) * 90;
    this.triggerPulse(
      Math.max(80, Math.min(this.width - 80, ref.x + jitterX)),
      Math.max(80, Math.min(this.height - 80, ref.y + jitterY))
    );
    return ref;
  }

  isLocked(ref) {
    return Boolean(ref && ref.empLockTimer > 0);
  }

  getLockedCount() {
    return this.optics.reflectors.filter((r) => r.empLockTimer > 0).length;
  }

  update(dt) {
    // Periodic environmental EMP surge when Auto Surge is enabled
    if (this.autoSurge) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.autoTimer = 11 + Math.random() * 4;
        this.triggerRandomSurge();
      }
    }

    // Count down temporary switch locks on reflectors
    let unlockedAny = false;
    for (const ref of this.optics.reflectors) {
      if (ref.empLockTimer > 0) {
        ref.empLockTimer = Math.max(0, ref.empLockTimer - dt);
        if (ref.empLockTimer === 0) {
          unlockedAny = true;
        }
      }
    }

    // Expand active EMP shockwaves & temporarily lock reflectors they touch
    let lockedNew = null;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.radius += p.speed * dt;

      for (const ref of this.optics.reflectors) {
        if (p.hitIds.has(ref.id)) continue;
        const d = Math.hypot(ref.x - p.x, ref.y - p.y);
        if (d <= p.radius + ref.radius * 0.4) {
          p.hitIds.add(ref.id);
          ref.empLockTimer = Math.max(ref.empLockTimer || 0, p.lockDuration);
          lockedNew = ref;
        }
      }

      if (p.radius >= p.maxRadius) {
        this.pulses.splice(i, 1);
      }
    }

    return { lockedNew, unlockedAny };
  }

  render(ctx, time) {
    ctx.save();

    // Expanding electromagnetic shockwave rings
    for (const p of this.pulses) {
      const progress = p.radius / p.maxRadius;
      const alpha = Math.max(0, 1 - progress);

      // Soft inner violet wash
      const grad = ctx.createRadialGradient(
        p.x,
        p.y,
        Math.max(1, p.radius - 32),
        p.x,
        p.y,
        p.radius
      );
      grad.addColorStop(0, "rgba(139, 92, 246, 0)");
      grad.addColorStop(0.7, `rgba(139, 92, 246, ${alpha * 0.28})`);
      grad.addColorStop(1, `rgba(34, 211, 238, ${alpha * 0.55})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      // Leading electric ring
      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Trailing secondary harmonic ring
      if (p.radius > 22) {
        ctx.strokeStyle = `rgba(167, 139, 250, ${alpha * 0.65})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius - 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Crackling temporary switch-lock overlay on EMP-locked reflectors
    for (const ref of this.optics.reflectors) {
      if (!(ref.empLockTimer > 0)) continue;
      const frac = Math.min(1, ref.empLockTimer / this.defaultLockDuration);

      // Lock countdown arc
      ctx.strokeStyle = "#a78bfa";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        ref.x,
        ref.y,
        29,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * frac
      );
      ctx.stroke();

      // Electric jitter arcs around dish
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const baseA = time * 6 + k * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(
          ref.x + Math.cos(baseA) * 18,
          ref.y + Math.sin(baseA) * 18
        );
        ctx.lineTo(
          ref.x + Math.cos(baseA + 0.25) * 26,
          ref.y + Math.sin(baseA + 0.25) * 26
        );
        ctx.lineTo(
          ref.x + Math.cos(baseA + 0.45) * 20,
          ref.y + Math.sin(baseA + 0.45) * 20
        );
        ctx.stroke();
      }

      // Countdown badge above reflector
      const label = `EMP ${ref.empLockTimer.toFixed(1)}s`;
      ctx.font = "700 9px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const by = ref.y - 40;

      ctx.fillStyle = "rgba(30, 18, 56, 0.9)";
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(ref.x - tw / 2 - 5, by - 7, tw + 10, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#a5f3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, ref.x, by);
    }

    ctx.restore();
  }
}
