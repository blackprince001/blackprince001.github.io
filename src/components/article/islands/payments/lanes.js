/* How the payment figures are drawn: a row for each service or worker, with labelled steps along it.
   Blue is what we run, gray is everyone else, solid blue is where it finishes, and orange is where
   it goes wrong. On a phone the rows become columns and time runs down the page. */
export const NARROW = 560;
const CHAR = 6.6;

export function arrow(x1, y1, x2, y2, kind = "") {
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return `<g class="fig-arrow ${kind}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><path transform="translate(${x2} ${y2}) rotate(${angle})" d="M1 0-6-3.5v7z"/></g>`;
}

function wrap(text, chars) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = `${lines.at(-1)} ${word}`.trim();
    if (line.length <= chars || !lines.at(-1)) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}

const kindOf = (step, lanes) => [step.kind, lanes[step.lane].theirs && (!step.kind || step.kind === "is-waiting") && "is-theirs"].filter(Boolean).join(" ");
const rect = (kind, x, y, w, h) => `<rect class="fig-step ${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`;

function across(width, { lanes, steps, handoffs = [], ticks = [], unit = "", max = 100, note }) {
  const left = 136, h = 34, gap = 16, top = note ? 26 : 0, bottom = top + lanes.length * (h + gap) - gap;
  const x = (t) => left + (t / max) * (width - left), y = (lane) => top + lane * (h + gap);
  let out = lanes.map(({ name, says }, i) => `<rect class="fig-track" x="${left}" y="${y(i)}" width="${width - left}" height="${h}" rx="7"/>
    <text class="fig-name" x="0" y="${y(i) + (says ? 14 : 22)}">${name}</text><text class="fig-says" x="0" y="${y(i) + 30}">${says ?? ""}</text>`).join("");
  for (const [t, a, b] of handoffs) out += b > a ? arrow(x(t), y(a) + h, x(t), y(b) - 2) : arrow(x(t), y(a), x(t), y(b) + h + 2);
  for (const s of steps) {
    const kind = kindOf(s, lanes), a = x(s.from) + 1, w = x(s.to) - x(s.from) - 2, mid = y(s.lane) + h / 2;
    const fits = s.says.find((l) => l.length * CHAR + 10 <= w);
    out += rect(kind, a, y(s.lane), w, h) + (fits || !s.beside ? `<text class="fig-in ${kind}" x="${a + w / 2}" y="${mid}">${fits ?? s.says.at(-1)}</text>` : `<text class="fig-in is-beside" x="${a + w + 8}" y="${mid}">${s.says[0]}</text>`);
  }
  for (const t of ticks) out += `<text class="fig-note" x="${x(t)}" y="${bottom + 22}" text-anchor="${t === 0 ? "start" : t === max ? "end" : "middle"}">${t}${unit}</text>`;
  if (note) out += `<line class="fig-tick" x1="${x(note.at)}" x2="${x(note.at)}" y1="6" y2="${top}"/><text class="fig-note" x="${x(note.at) + 8}" y="15">${note.says}</text>`;
  return [out, bottom + (ticks.length ? 28 : 0)];
}

function down(width, { lanes, steps, handoffs = [], ticks = [], unit = "", max = 100, tall = 420 }) {
  const gap = 13, left = ticks.length ? 20 + unit.length * 8 : 0, w = (width - left - gap * (lanes.length - 1)) / lanes.length, top = 24;
  const x = (lane) => left + lane * (w + gap), y = (t) => top + (t / max) * tall;
  let out = lanes.map(({ name, short }, i) => `<rect class="fig-track" x="${x(i)}" y="${top}" width="${w}" height="${tall}" rx="7"/>
    <text class="fig-name is-small" x="${x(i) + w / 2}" y="12">${short ?? name}</text>`).join("");
  for (const [t, a, b] of handoffs) out += b > a ? arrow(x(a) + w, y(t), x(b) - 1, y(t)) : arrow(x(a), y(t), x(b) + w + 1, y(t));
  for (const s of steps) {
    const kind = kindOf(s, lanes), a = y(s.from) + 1, h = Math.max(y(s.to) - y(s.from) - 2, 8), chars = Math.floor((w - 8) / CHAR);
    const tries = s.says.map((l) => wrap(l, chars)), fits = tries.find((l) => l.length * 16 + 4 <= h && l.every((line) => line.length <= chars));
    const lines = fits ?? (s.beside ? tries[0] : tries.at(-1)), first = fits || !s.beside ? a + h / 2 - (lines.length - 1) * 8 : a + h + 13;
    out += rect(kind, x(s.lane), a, w, h) + lines.map((line, i) => `<text class="fig-in ${fits || !s.beside ? kind : "is-beside is-under"}" x="${x(s.lane) + w / 2}" y="${first + i * 16}">${line}</text>`).join("");
  }
  for (const t of ticks) out += `<text class="fig-note" x="0" y="${y(t) + (t === 0 ? 10 : t === max ? 0 : 4)}">${t}${unit}</text>`;
  return [out, top + tall];
}

export const lanes = (options) => (width) => (width < NARROW ? down : across)(width, options);

export function draw(host, make, label) {
  const width = host.clientWidth;
  if (!width) return;
  const [out, height] = make(width);
  host.innerHTML = `<svg viewBox="0 0 ${width} ${height + 2}" height="${height + 2}" role="img" aria-label="${label}">${out}</svg>`;
}

const key = (items) => `<div class="fig-key">${items.map(([kind, name]) => `<span><i class="${kind}"></i>${name}</span>`).join("")}</div>`;
const tray = (label, modes) => `<div class="control-tray" role="group" aria-label="${label}">${modes.map(([id, name], i) => `<button type="button" data-mode="${id}" aria-pressed="${i === 0}">${name}</button>`).join("")}</div>`;

/* The frame around a figure. `show` gets the chosen mode and slider value, and returns what to draw. */
export function mountFigure(root, { title, sub, group, modes, slider, legend, foot, live = Boolean(modes || slider), show }) {
  root.innerHTML = `<div class="fig"><div class="fig-head"><div><p class="fig-title">${title}</p><p class="fig-sub">${sub}</p></div>${modes ? tray(group, modes) : ""}</div>
    <div class="fig-panel">${legend ? key(legend) : ""}<div data-role="chart"></div>
    ${live ? `<div class="fig-below"><p class="fig-readout" data-role="readout" role="status"></p>${slider ? `<label class="pay-slider">${slider.says} <input type="range" min="${slider.min}" max="${slider.max}" step="${slider.step ?? 1}" value="${slider.value}"><output></output></label>` : ""}</div>` : ""}
    ${foot ? `<p class="fig-foot">${foot}</p>` : ""}</div></div>`;
  const chart = root.querySelector("[data-role=chart]"), readout = root.querySelector("[data-role=readout]"), input = root.querySelector("input"), buttons = [...root.querySelectorAll("[data-mode]")];
  let mode = modes?.[0][0];
  const run = () => {
    const { make, label, says, shown } = show(mode, input && +input.value);
    draw(chart, make, label);
    if (readout && readout.innerHTML !== says) readout.innerHTML = says;
    if (input) root.querySelector("output").textContent = shown;
  };
  for (const button of buttons) button.addEventListener("click", () => {
    mode = button.dataset.mode;
    for (const other of buttons) other.setAttribute("aria-pressed", other === button);
    run();
  });
  input?.addEventListener("input", run);
  const observer = new ResizeObserver(run);
  observer.observe(chart.parentElement);
  return () => observer.disconnect();
}
