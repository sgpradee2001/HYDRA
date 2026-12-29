class InputHandler {
  constructor() {
    this.keys = new Set();
    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
    this.onBlur = this.handleBlur.bind(this);

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    this.keys.add(key);
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  handleBlur() {
    this.keys.clear();
  }

  isDown(key) {
    return this.keys.has(key.toLowerCase());
  }

  getAxis() {
    let x = 0;
    let y = 0;

    if (this.isDown("arrowleft") || this.isDown("a")) x -= 1;
    if (this.isDown("arrowright") || this.isDown("d")) x += 1;
    if (this.isDown("arrowup") || this.isDown("w")) y -= 1;
    if (this.isDown("arrowdown") || this.isDown("s")) y += 1;

    // Normalize diagonal movement
    if (x !== 0 && y !== 0) {
      const length = Math.hypot(x, y);
      x /= length;
      y /= length;
    }

    return { x, y };
  }

  destroy() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }
}
