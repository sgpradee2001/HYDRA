class Player {
  constructor(x, y) {
    this.width = 36;
    this.height = 36;
    this.x = x;
    this.y = y;
    this.speed = 300;
    this.color = "#38bdf8";
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
  }

  update(dt, input, bounds) {
    const move = input.getAxis();
    this.x += move.x * this.speed * dt;
    this.y += move.y * this.speed * dt;

    // Keep player inside canvas bounds
    this.x = Math.max(0, Math.min(bounds.width - this.width, this.x));
    this.y = Math.max(0, Math.min(bounds.height - this.height, this.y));
  }

  draw(ctx) {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.width, this.height, 8);
    ctx.fill();

    // Simple eye detail for direction/character
    ctx.fillStyle = "#082f49";
    ctx.beginPath();
    ctx.arc(this.x + 12, this.y + 14, 3, 0, Math.PI * 2);
    ctx.arc(this.x + 24, this.y + 14, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
