// Password strength meter for the register page (advisory only; register.js still enforces the 6-character minimum).
(function () {
  const input = document.getElementById("password");
  if (!input) return;

  const group = input.closest(".input-group");
  const meter = document.createElement("div");
  meter.className = "pw-meter";
  meter.innerHTML =
    '<div class="pw-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></div>' +
    '<div class="pw-label" aria-live="polite"></div>' +
    '<ul class="pw-rules">' +
    '<li data-rule="len">At least 8 characters</li>' +
    '<li data-rule="case">Upper and lower case letters</li>' +
    '<li data-rule="num">A number</li>' +
    '<li data-rule="sym">A symbol (e.g. ! @ # ?)</li>' +
    "</ul>";
  group.appendChild(meter);

  const bars = meter.querySelectorAll(".pw-bars span");
  const label = meter.querySelector(".pw-label");
  const LEVELS = ["", "Weak", "Fair", "Good", "Strong"];

  function evaluate(pw) {
    const rules = {
      len: pw.length >= 8,
      case: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
      num: /\d/.test(pw),
      sym: /[^A-Za-z0-9]/.test(pw)
    };
    let score = Object.values(rules).filter(Boolean).length;
    if (pw.length >= 12 && score >= 3) score = 4;      // long passphrases count as strong
    if (pw.length < 8) score = Math.min(score, 1);     // short passwords never rate above Weak
    if (pw && score < 1) score = 1;                   // any input shows at least Weak
    if (!pw) score = 0;
    return { rules, score };
  }

  function render() {
    const { rules, score } = evaluate(input.value);
    meter.dataset.level = String(score);
    bars.forEach((b, i) => b.classList.toggle("on", i < score));
    label.textContent = score ? "Password strength: " + LEVELS[score] : "";
    meter.querySelectorAll("[data-rule]").forEach((li) => li.classList.toggle("ok", rules[li.dataset.rule]));
  }

  input.addEventListener("input", render);
  render();
})();
