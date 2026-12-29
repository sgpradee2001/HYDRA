window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    irrigated: document.getElementById("irrigated"),
    gates: document.getElementById("gates"),
    targets: document.getElementById("targets"),
    buoys: document.getElementById("buoys"),
    regenBtn: document.getElementById("regen-btn"),
    pauseBtn: document.getElementById("pause-btn"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlay-title"),
    overlayMessage: document.getElementById("overlay-message"),
    startBtn: document.getElementById("start-btn"),
  };

  new Game(canvas, ui);
});
