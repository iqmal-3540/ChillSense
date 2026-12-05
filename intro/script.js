const tempEl = document.getElementById("mockTempValue");
const voltEl = document.getElementById("mockVoltValue");
const currEl = document.getElementById("mockCurrValue");
const powerEl = document.getElementById("mockPowerValue");
const ringEl = document.getElementById("tempRing");
const fillEl = document.getElementById("thermometerFill");
const stateEl = document.getElementById("mockTempState");
const badgeEl = document.getElementById("mockStatusBadge");
const toggleBtn = document.getElementById("toggleMotionBtn");

let autoStream = true;
let baseTemp = 4.2;
let tick = 0;

function updateMockupDisplay(temp) {
  const clampedTemp = Math.max(-2, Math.min(14, temp));
  const volt = (237.8 + Math.sin(tick * 0.5) * 1.4).toFixed(1);
  const curr = (clampedTemp > 8.0 ? 3.45 + Math.cos(tick * 0.7) * 0.15 : 2.12 + Math.sin(tick * 0.6) * 0.14).toFixed(2);
  const power = (Number(volt) * Number(curr)).toFixed(1);

  tempEl.textContent = clampedTemp.toFixed(1);
  voltEl.textContent = `${volt} V`;
  currEl.textContent = `${curr} A`;
  powerEl.textContent = `${power} W`;

  // Map -2..14°C to thermometer height percentage (12%..95%)
  const pct = Math.max(12, Math.min(95, ((clampedTemp + 2) / 16) * 100));
  fillEl.style.height = `${pct}%`;

  if (clampedTemp > 8.0) {
    ringEl.classList.add("is-warm");
    fillEl.classList.add("is-warm");
    badgeEl.className = "status-pill pill-warm";
    badgeEl.textContent = "WARNING";
    stateEl.textContent = "Above Threshold";
  } else {
    ringEl.classList.remove("is-warm");
    fillEl.classList.remove("is-warm");
    badgeEl.className = "status-pill pill-normal";
    badgeEl.textContent = "NORMAL";
    stateEl.textContent = "Optimal Chilling";
  }
}

setInterval(() => {
  if (!autoStream) return;
  tick += 1;
  const wave = Math.sin(tick * 0.45) * 0.75;
  updateMockupDisplay(baseTemp + wave);
}, 1200);

toggleBtn.addEventListener("click", () => {
  autoStream = !autoStream;
  toggleBtn.textContent = autoStream ? "Auto Stream: ON" : "Auto Stream: OFF";
  toggleBtn.classList.toggle("active-chip", autoStream);
});

document.getElementById("presetNormalBtn").addEventListener("click", () => {
  baseTemp = 4.2;
  tick += 1;
  updateMockupDisplay(baseTemp);
});

document.getElementById("presetWarmBtn").addEventListener("click", () => {
  baseTemp = 10.6;
  tick += 1;
  updateMockupDisplay(baseTemp);
});

updateMockupDisplay(baseTemp);