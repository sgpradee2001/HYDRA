class Player {
  constructor(x, y) {
    this.width = 30;
    this.height = 30;
    this.x = x;
    this.y = y;
    this.speed = 230;
    this.angle = 0;
    this.wake = [];
    this.wakeTimer = 0;
  }

  get centerX() {
    return this.x + this.width / 2;
  }

  get centerY() {
    return this.y + this.height / 2;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.wake = [];
  }

  update(dt, input, bounds) {
    const move = input.getAxis();
    const moving = move.x !== 0 || move.y !== 0;

    if (moving) {
      this.x += move.x * this.speed * dt;
      this.y += move.y * this.speed * dt;
      this.angle = Math.atan2(move.y, move.x);

      this.wakeTimer += dt;
      if (this.wakeTimer >= 0.06) {
        this.wakeTimer = 0;
        this.wake.push({
          x: this.centerX - Math.cos(this.angle) * 12,
          y: this.centerY - Math.sin(this.angle) * 12,
          r: 4,
          alpha: 0.6,
        });
      }
    }

    // Update water wake ripples
    for (let i = this.wake.length - 1; i >= 0; i--) {
      const w = this.wake[i];
      w.r += 22 * dt;
      w.alpha -= 0.9 * dt;
      if (w.alpha <= 0) {
        this.wake.splice(i, 1);
      }
    }

    // Clamp inside map bounds
    this.x = Math.max(0, Math.min(bounds.width - this.width, this.x));
    this.y = Math.max(0, Math.min(bounds.height - this.height, this.y));
  }

  draw(ctx) {
    // Draw wake ripples first
    for (const w of this.wake) {
      ctx.strokeStyle = `rgba(224, 242, 254, ${w.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Top-down surveyor skiff
    ctx.save();
    ctx.translate(this.centerX, this.centerY);
    ctx.rotate(this.angle);

    // Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.moveTo(15, 3);
    ctx.quadraticCurveTo(0, 11, -13, 8);
    ctx.lineTo(-13, -4);
    ctx.quadraticCurveTo(0, -7, 15, 3);
    ctx.fill();

    // Wooden hull
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(2, 9, -12, 6);
    ctx.lineTo(-12, -6);
    ctx.quadraticCurveTo(2, -9, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner deck
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.ellipse(-1, 0, 8, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lantern / bow beacon
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(10, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
