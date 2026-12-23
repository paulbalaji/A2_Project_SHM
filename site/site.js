import { copyLink } from "./share.js";
import { oscillator } from "./physics.mjs";
const $ = (id) => document.getElementById(id);
const parameters = {
  pendulum: [
    ["Length", 0.3, 2.5, 0.05, 1.5, "m"],
    ["Release angle", 2, 15, 1, 12, "°"],
    ["Gravity", 1, 25, 0.01, 9.81, "m/s²"],
  ],
  spring: [
    ["Mass", 0.2, 4, 0.05, 1, "kg"],
    ["Spring constant", 2, 40, 1, 12, "N/m"],
    ["Displacement", 5, 75, 1, 35, "cm"],
  ],
};
let mode = "pendulum",
  zeta = 0,
  speed = 1,
  stop = "",
  trace = "x",
  time = 0;
let chartStart = 0;
let system,
  values,
  amplitude,
  omega,
  playing = false,
  frame,
  last;
const cursor = $("cursor");
const graph = document.createElement("canvas");
let graphKey;
const output = (x, places = 2) => Number(x.toFixed(places)).toFixed(places).replace("-", "−");

function setGroup(key, value) {
  document
    .querySelectorAll("[data-" + key + "]")
    .forEach((button) =>
      button.setAttribute("aria-pressed", button.dataset[key] === String(value) ? "true" : "false"),
    );
}

function controls(restored = []) {
  $("controls").replaceChildren();
  values = [];
  parameters[mode].forEach(([name, min, max, step, start, unit], i) => {
    const label = document.createElement("label");
    label.className = "parameter";
    label.innerHTML =
      '<span class="setting">' + name + '<output></output></span><input type="range">';
    const slider = label.querySelector("input");
    Object.assign(slider, { min, max, step, value: restored[i] ?? start });
    slider.setAttribute("aria-label", name);
    const sync = () => {
      values[i] = Number(slider.value);
      const text = values[i].toFixed(step < 1 ? 2 : 0) + (unit === "°" ? "" : " ") + unit;
      slider.setAttribute("aria-valuetext", text);
      label.querySelector("output").textContent = text;
      slider.style.setProperty("--progress", (100 * (values[i] - min)) / (max - min) + "%");
    };
    slider.oninput = () => {
      sync();
      configure();
    };
    sync();
    $("controls").append(label);
  });
  configure();
}

function configure() {
  const pendulum = mode === "pendulum";
  const [one, two, three] = values;
  omega = pendulum ? Math.sqrt(three / one) : Math.sqrt(two / one);
  amplitude = pendulum ? (one * two * Math.PI) / 180 : three / 100;
  system = oscillator(amplitude, omega, zeta);
  $("period").textContent = output(system.naturalPeriod) + " s";
  $("freq").textContent = output(1 / system.naturalPeriod) + " Hz";
  $("fig").textContent = pendulum ? "01 / Pendulum" : "02 / Mass on spring";
  $("scale").textContent = pendulum ? "Angle shown ×3" : "Positive upwards";
  $("equation").textContent = pendulum
    ? "For small swings, ω₀ = √(g/L). The graph shows signed distance along the arc in metres. The diagram exaggerates the angle threefold. Positive is to the right."
    : "For a spring, ω₀ = √(k/m). Displacement is measured vertically from the equilibrium position, including the static extension due to gravity.";
  $("swing").setAttribute("display", pendulum ? "inline" : "none");
  $("coil").setAttribute("display", pendulum ? "none" : "inline");
  $("pendulum").setAttribute("aria-pressed", pendulum);
  $("spring").setAttribute("aria-pressed", !pendulum);
  setGroup("z", zeta);
  document
    .querySelectorAll("[data-stop]")
    .forEach((b) => (b.disabled = zeta >= 1 && b.dataset.stop !== ""));
  if (zeta >= 1) stop = "";
  setGroup("stop", stop);
  $("hint").textContent =
    zeta >= 1
      ? "The mass approaches equilibrium without crossing it."
      : "Drag the graph to inspect a moment.";
  time = 0;
  last = performance.now();
  draw();
}

function position(x) {
  if (mode === "pendulum") {
    const r = 125 + values[0] * 48,
      theta = (3 * x) / values[0];
    const mx = r * Math.sin(theta),
      my = 32 + r * Math.cos(theta);
    const span = (3 * values[1] * Math.PI) / 180;
    const dx = r * Math.sin(span),
      y = 32 + r * Math.cos(span);
    $("guide").setAttribute(
      "d",
      `M${300 - dx} ${y}L300 32L${300 + dx} ${y}M300 32V${32 + r}M${300 - dx} ${y}A${r} ${r} 0 0 0 ${300 + dx} ${y}`,
    );
    $("arc").setAttribute("d", `M300 ${32 + r}A${r} ${r} 0 0 ${x > 0 ? 0 : 1} ${300 + mx} ${my}`);
    $("rod").setAttribute("d", `M300 32L${300 + mx} ${my}`);
    $("bob").setAttribute("cx", 300 + mx);
    $("bob").setAttribute("cy", my);
  } else {
    const cy = 182 - 130 * x;
    const amp = 130 * amplitude;
    $("marks").setAttribute(
      "d",
      [182 - amp, 182, 182 + amp].map((y) => "M196 " + y + "H404").join(" "),
    );
    let wire = "M300 32V46";
    for (let i = 0; i < 22; i++)
      wire += "L" + (i % 2 ? 319 : 281) + " " + (46 + ((cy - 77) * (i + 0.5)) / 22);
    $("wire").setAttribute("d", wire + "L300 " + (cy - 31) + "V" + (cy - 21));
    $("weight").setAttribute("y", cy - 21);
  }
}

function draw() {
  const state = system.state(time);
  $("clock").textContent = output(time) + " s";
  position(state.x);
  // Divide by the energy at release so the mass cancels for both models.
  const kinetic = Math.round(100 * (state.v / (amplitude * omega)) ** 2) + "%";
  const potential = Math.round(100 * (state.x / amplitude) ** 2) + "%";
  $("kValue").textContent = kinetic;
  $("uValue").textContent = potential;
  $("kinetic").style.setProperty("--level", kinetic);
  $("potential").style.setProperty("--level", potential);
  for (const [key, unit] of [
    ["x", "m"],
    ["v", "m/s"],
    ["a", "m/s²"],
  ])
    $(key).textContent = output(state[key]) + " " + unit;
  const plot = $("plot");
  const { width: w, height: h } = plot.getBoundingClientRect();
  const scale = Math.min(2, devicePixelRatio);
  if (plot.width !== Math.round(w * scale) || plot.height !== Math.round(h * scale)) {
    plot.width = Math.round(w * scale);
    plot.height = Math.round(h * scale);
  }
  const ctx = plot.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const period = system.naturalPeriod;
  if (playing || time < chartStart || time > chartStart + 3 * period)
    chartStart = Math.max(0, Math.floor(time / period - 2) * period);
  const start = chartStart;
  const span = 3 * period;
  const max = amplitude * (trace === "x" ? 1 : trace === "v" ? omega : omega * omega);
  const mid = (h - 25) / 2;
  const y = (t) => mid - ((mid - 8) * system.state(t)[trace]) / max;
  cursor.min = start;
  cursor.max = start + span;
  cursor.value = time;
  cursor.setAttribute("aria-valuetext", output(time, 3) + " seconds");
  const key = [w, h, scale, start, trace, amplitude, omega, zeta].join("/");
  if (key !== graphKey) {
    graphKey = key;
    graph.width = plot.width;
    graph.height = plot.height;
    const ctx = graph.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.font = "11px ui-monospace, Menlo, monospace";
    ctx.strokeStyle = "#c3cbc1";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const x = (w * i) / 12;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h - 25);
      if (i % 4 === 0) {
        ctx.fillStyle = "#53645e";
        ctx.textAlign = i === 0 ? "left" : i === 12 ? "right" : "center";
        ctx.fillText(output(start + (span * i) / 12) + " s", x, h - 4);
      }
    }
    for (let i = 0; i < 3; i++) {
      const level = 8 + i * (mid - 8);
      ctx.moveTo(0, level);
      ctx.lineTo(w, level);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= w; i++) ctx.lineTo(i, y(start + (span * i) / w));
    ctx.strokeStyle = "#d03b12";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.drawImage(graph, 0, 0, w, h);
  const x = ((time - start) * w) / span;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, h - 25);
  ctx.strokeStyle = "#173831";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y(time), 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#173831";
  ctx.fill();
}

function run(value) {
  playing = value;
  $("playLabel").textContent = playing ? "Pause" : "Play";
  $("icon").textContent = playing ? "Ⅱ" : "▶";
  cancelAnimationFrame(frame);
  last = performance.now();
  if (playing) frame = requestAnimationFrame(tick);
}

function tick(now) {
  const barrier = system.nextStop(time, stop);
  time += Math.max(0, Math.min(0.1, (now - last) / 1000)) * speed;
  last = now;
  if (time >= barrier) {
    time = barrier;
    run(false);
  }
  draw();
  if (playing) frame = requestAnimationFrame(tick);
}

function reset() {
  run(false);
  time = 0;
  draw();
}
$("run").onclick = () => run(!playing);
$("reset").onclick = reset;
$("step").onclick = () => {
  run(false);
  time = Math.min(time + 1 / 60, system.nextStop(time, stop));
  draw();
};
$("defaults").onclick = () => {
  run(false);
  zeta = 0;
  stop = "";
  speed = 1;
  trace = "x";
  setGroup("speed", 1);
  setGroup("trace", "x");
  controls();
};
for (const key of Object.keys(parameters))
  $(key).onclick = () => {
    mode = key;
    controls();
  };
for (const b of document.querySelectorAll("[data-trace]"))
  b.onclick = () => {
    trace = b.dataset.trace;
    setGroup("trace", trace);
    draw();
  };
for (const b of document.querySelectorAll("[data-z]"))
  b.onclick = () => {
    zeta = Number(b.dataset.z);
    configure();
  };
for (const b of document.querySelectorAll("[data-stop]"))
  b.onclick = () => {
    stop = b.dataset.stop;
    setGroup("stop", stop);
  };
for (const b of document.querySelectorAll("[data-speed]"))
  b.onclick = () => {
    speed = Number(b.dataset.speed);
    setGroup("speed", b.dataset.speed);
  };
cursor.onpointerdown = () => run(false);
cursor.oninput = () => {
  run(false);
  time = Number(cursor.value);
  draw();
};
window.addEventListener("resize", draw);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) run(false);
});
document.addEventListener("keydown", (event) => {
  if (event.target !== document.body || event.repeat) return;
  if (event.code === "Space") {
    event.preventDefault();
    run(!playing);
  }
  if (event.code === "KeyR") reset();
});
function loadExperiment() {
  run(false);
  const state = new URLSearchParams(location.hash.length <= 256 ? location.hash.slice(1) : "");
  const number = (key, min, max, fallback) => {
    const raw = state.get(key);
    if (!/^\d{1,6}(?:\.\d{1,8})?$/.test(raw)) return fallback;
    const n = Number(raw);
    return n >= min && n <= max ? n : fallback;
  };
  mode = state.get("mode") === "spring" ? "spring" : "pendulum";
  const damping = number("z", 0, 1.6, 0);
  zeta = [0, 0.12, 1, 1.6].includes(damping) ? damping : 0;
  const rate = number("speed", 0.25, 2, 1);
  speed = [0.25, 0.5, 1, 2].includes(rate) ? rate : 1;
  stop = ["extreme", "zero"].includes(state.get("stop")) ? state.get("stop") : "";
  trace = ["x", "v", "a"].includes(state.get("trace")) ? state.get("trace") : "x";
  setGroup("trace", trace);
  setGroup("speed", speed);
  controls(
    parameters[mode].map(([, min, max, , initial], i) => number("p" + i, min, max, initial)),
  );
  time = number("t", 0, 86400, 0);
  chartStart = number("start", 0, time, 0);
  draw();
}
$("share").onclick = () => {
  run(false);
  const state = new URLSearchParams({
    mode,
    z: zeta,
    speed,
    stop,
    trace,
    t: time.toFixed(8),
    start: chartStart.toFixed(8),
  });
  values.forEach((value, i) => state.set("p" + i, value));
  copyLink(state);
};
window.addEventListener("hashchange", loadExperiment);
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
  if (e.matches) run(false);
});
loadExperiment();
