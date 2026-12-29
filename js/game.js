class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;

    this.width = canvas.width;
    this.height = canvas.height;
    this.input = new InputHandler();
    this.player = new Player(
      this.width / 2 - 18,
      this.height / 2 - 18
    );

    this.state = "menu"; // "menu" | "playing" | "paused" | "gameover"
    this.score = 0;
    this.highScore = Number(localStorage.getItem("hydra_high_score") || 0);
    this.lastTime = 0;
    this.rafId = null;

    this.collectible = null;
    this.hazards = [];
    this.hazardTimer = 0;

    this.bindEvents();
    this.updateHUD();
    this.render();
    this.startLoop();
  }

  bindEvents() {
    this.ui.startBtn.addEventListener("click", () => {
      if (this.state === "paused") {
        this.togglePause();
      } else {
        this.start();
      }
    });

    this.ui.pauseBtn.addEventListener("click", () => {
      this.togglePause();
    });

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === "p" || key === "escape") {
        this.togglePause();
      } else if (key === "r" && (this.state === "playing" || this.state === "gameover")) {
        this.start();
      }
    });
  }

  start() {
    this.state = "playing";
    this.score = 0;
    this.hazards = [];
    this.hazardTimer = 0;
    this.player.reset(this.width / 2 - this.player.width / 2, this.height / 2 - this.player.height / 2);
    this.spawnCollectible();
    this.spawnHazard();
    this.hideOverlay();
    this.updateHUD();
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.showOverlay("Paused", "Take a breath. Resume when you're ready.", "Resume");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.lastTime = performance.now();
      this.hideOverlay();
    }
    this.updateHUD();
  }

  gameOver() {
    this.state = "gameover";
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem("hydra_high_score", String(this.highScore));
    }
    this.updateHUD();
    this.showOverlay(
      "Game Over",
      `Final score: ${this.score}. Press Play or R to try again.`,
      "Play Again"
    );
  }

  spawnCollectible() {
    const size = 20;
    const margin = 30;
    this.collectible = {
      x: margin + Math.random() * (this.width - size - margin * 2),
      y: margin + Math.random() * (this.height - size - margin * 2),
      width: size,
      height: size,
      color: "#facc15",
    };
  }

  spawnHazard() {
    const size = 28;
    const fromLeft = Math.random() < 0.5;
    const speed = 130 + Math.min(this.score * 6, 220);

    this.hazards.push({
      x: fromLeft ? -size : this.width + size,
      y: Math.random() * (this.height - size),
      width: size,
      height: size,
      vx: fromLeft ? speed : -speed,
      color: "#f43f5e",
    });
  }

  intersects(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  update(dt) {
    if (this.state !== "playing") return;

    this.player.update(dt, this.input, {
      width: this.width,
      height: this.height,
    });

    // Collectible collision
    if (this.collectible && this.intersects(this.player, this.collectible)) {
      this.score += 1;
      if (this.score > this.highScore) {
        this.highScore = this.score;
      }
      this.spawnCollectible();
      this.updateHUD();
    }

    // Spawn hazards periodically
    this.hazardTimer += dt;
    const spawnInterval = Math.max(0.6, 1.8 - this.score * 0.04);
    if (this.hazardTimer >= spawnInterval) {
      this.hazardTimer = 0;
      this.spawnHazard();
    }

    // Update hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.x += h.vx * dt;

      if (this.intersects(this.player, h)) {
        this.gameOver();
        return;
      }

      if (h.x < -h.width * 2 || h.x > this.width + h.width * 2) {
        this.hazards.splice(i, 1);
      }
    }
  }

  drawGrid() {
    this.ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    this.ctx.lineWidth = 1;
    const step = 40;

    for (let x = 0; x <= this.width; x += step) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
      this.ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += step) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.width, y);
      this.ctx.stroke();
    }
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.drawGrid();

    if (this.collectible) {
      const c = this.collectible;
      this.ctx.fillStyle = c.color;
      this.ctx.beginPath();
      this.ctx.arc(c.x + c.width / 2, c.y + c.height / 2, c.width / 2, 0, Math.PI * 2);
      this.ctx.fill();
    }

    for (const h of this.hazards) {
      this.ctx.fillStyle = h.color;
      this.ctx.beginPath();
      this.ctx.roundRect(h.x, h.y, h.width, h.height, 6);
      this.ctx.fill();
    }

    this.player.draw(this.ctx);
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      // Clamp dt to avoid huge jumps when switching browser tabs
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  updateHUD() {
    this.ui.score.textContent = this.score;
    this.ui.highScore.textContent = this.highScore;
    this.ui.pauseBtn.textContent = this.state === "paused" ? "Resume" : "Pause";
    this.ui.pauseBtn.disabled = this.state === "menu" || this.state === "gameover";
  }

  showOverlay(title, message, buttonLabel) {
    this.ui.overlayTitle.textContent = title;
    this.ui.overlayMessage.textContent = message;
    this.ui.startBtn.textContent = buttonLabel;
    this.ui.overlay.classList.add("visible");
  }

  hideOverlay() {
    this.ui.overlay.classList.remove("visible");
  }
}
