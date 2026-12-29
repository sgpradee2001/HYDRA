window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    irrigated: document.getElementById("irrigated"),
    gates: document.getElementById("gates"),
    targets: document.getElementById("targets"),
    buoys: document.getElementById("buoys"),
    regenBtn: document.getElementById("regen-btn"),
    pauseBtn: document.getElementById("pause-btn"),
    dishName: document.getElementById("dish-name"),
    dishNextBtn: document.getElementById("dish-next-btn"),
    tiltSlider: document.getElementById("tilt-slider"),
    tiltValue: document.getElementById("tilt-value"),
    tiltOptimalBtn: document.getElementById("tilt-optimal-btn"),
    aimCcwBtn: document.getElementById("aim-ccw-btn"),
    aimCwBtn: document.getElementById("aim-cw-btn"),
    snapBtn: document.getElementById("snap-btn"),
    focusPower: document.getElementById("focus-power"),
    sunAzSlider: document.getElementById("sun-az-slider"),
    sunAzValue: document.getElementById("sun-az-value"),
    sunElSlider: document.getElementById("sun-el-slider"),
    sunElValue: document.getElementById("sun-el-value"),
    sunAutoBtn: document.getElementById("sun-auto-btn"),
    targetList: document.getElementById("target-list"),
    alignTargetBtn: document.getElementById("align-target-btn"),
    switchList: document.getElementById("switch-list"),
    allOnBtn: document.getElementById("all-on-btn"),
    allOffBtn: document.getElementById("all-off-btn"),
    chainBtn: document.getElementById("chain-btn"),
    chainReadout: document.getElementById("chain-readout"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlay-title"),
    overlayMessage: document.getElementById("overlay-message"),
    startBtn: document.getElementById("start-btn"),
  };

  new Game(canvas, ui);
});
