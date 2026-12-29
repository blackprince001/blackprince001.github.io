const C = { processor: "#7db0ff", engine: "#ffc53d", network: "#ff86bd", ledger: "#46b881", bad: "#ff8f57" };
const $ = (role, root) => root.querySelector(`[data-role=${role}]`);
let ids = 0;

const key = (items) => `<div class="pay-key">${items.map(([color, name]) => `<span><i style="background:${color}"></i>${name}</span>`).join("")}</div>`;
const tray = (label, items) => `<div class="control-tray" role="group" aria-label="${label}">${items.map(([v, name], i) => `<button type="button" data-mode="${v}" aria-pressed="${i === 0}">${name}</button>`).join("")}</div>`;

/* Rows of bars on a time axis. A bar's label goes inside it, or beside it where there's room. */
function drawTimeline(host, { rows, max, ticks = [], unit = "", rowHeight = 34, names = false, label }) {
  const width = host.clientWidth;
  if (!width) return;
  const id = `pay-wait-${ids++}`;
  const left = names === "side" ? 24 : 0;
  const x = (t) => left + (t / max) * (width - left);
  const above = names === "above" ? 22 : 0;
  const bar = rowHeight - above - (rowHeight > 26 ? 8 : 5);
  const height = rows.length * rowHeight;
  const text = (s) => s.length * 7.2;
  let out = `<defs><pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="4" height="8" fill="#1a1a1a" fill-opacity="0.78"/></pattern></defs>`;
  for (const t of ticks) out += `<line x1="${x(t)}" x2="${x(t)}" y1="0" y2="${height}" stroke="#fff" stroke-opacity="0.16"/><text class="pay-axis" x="${x(t)}" y="${height + 20}" text-anchor="${t === 0 ? "start" : t === max ? "end" : "middle"}">${t}${unit}</text>`;
  rows.forEach((row, i) => {
    const top = i * rowHeight + above;
    if (above) out += `<text x="0" y="${top - 8}">${row.name}</text>`;
    if (left) out += `<text x="0" y="${top + bar / 2}" dominant-baseline="central">${row.name}</text>`;
    for (const m of row.bars) {
      const a = x(m.from), w = Math.max(x(m.to) - a, 4);
      out += `<rect x="${a}" y="${top}" width="${w}" height="${bar}" rx="4" fill="${m.color}"/>`;
      if (m.waiting) out += `<rect x="${a}" y="${top}" width="${w}" height="${bar}" rx="4" fill="url(#${id})"/>`;
      if (!m.label) continue;
      const need = text(m.label), y = top + bar / 2;
      const inside = need + 6 <= w, pad = need + 16 <= w ? 8 : 3, right = a + w + 8 + need <= width;
      if (inside && m.waiting) out += `<rect x="${a + 6}" y="${top + 3}" width="${need + 8}" height="${bar - 6}" rx="${(bar - 6) / 2}" fill="#1a1a1a"/>`;
      out += `<text ${inside && !m.waiting ? 'class="pay-in"' : ""} x="${inside ? a + (m.waiting ? 12 : pad) : right ? a + w + 8 : a - 8}" y="${y}" text-anchor="${inside || right ? "start" : "end"}" dominant-baseline="central">${m.label}</text>`;
    }
  });
  const full = height + (ticks.length ? 28 : 0);
  host.innerHTML = `<svg viewBox="0 0 ${width} ${full}" height="${full}" role="img" aria-label="${label}">${out}</svg>`;
}

function mount(root, draw) {
  let mode = root.querySelector("[data-mode]")?.dataset.mode;
  const run = () => draw(mode);
  root.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.mode;
    root.querySelectorAll("[data-mode]").forEach((o) => o.setAttribute("aria-pressed", o === b));
    run();
  }));
  root.querySelector("input")?.addEventListener("input", run);
  const observer = new ResizeObserver(run);
  observer.observe($("chart", root));
  return () => observer.disconnect();
}

/* One row per service or worker, with labelled steps along it. */
function drawLanes(host, { lanes, steps, handoffs = [], ticks = [], unit = "", max, side, label }) {
  const width = host.clientWidth;
  if (!width) return;
  const narrow = width < 600, left = narrow ? 0 : side, above = narrow ? 22 : 0;
  const bar = narrow ? 34 : 40, step = bar + above + (narrow ? 14 : 16), char = narrow ? 6.5 : 7.3;
  const x = (t) => left + (t / max) * (width - left), y = (lane) => lane * step + above;
  const height = lanes.length * step - (narrow ? 14 : 16), full = height + (ticks.length ? 32 : 0);
  let out = lanes.map((_, i) => `<rect x="${left}" y="${y(i)}" width="${width - left}" height="${bar}" rx="6" fill="#fff" fill-opacity="0.045"/>`).join("");
  for (const t of ticks) out += `<text class="pay-axis" x="${x(t)}" y="${height + 24}" text-anchor="${t === 0 ? "start" : t === max ? "end" : "middle"}">${t}${unit}</text>`;
  for (const [t, a, b] of handoffs) out += `<line x1="${x(t)}" x2="${x(t)}" y1="${y(Math.min(a, b)) + bar / 2}" y2="${y(Math.max(a, b)) + bar / 2}" stroke="#ecece7" stroke-opacity="0.45" stroke-width="1.5"/>`;
  out += lanes.map((name, i) => `<text class="pay-lane" x="0" y="${narrow ? y(i) - 8 : y(i) + bar / 2}" ${narrow ? "" : 'dominant-baseline="central"'}>${name}</text>`).join("");
  for (const s of steps) {
    const a = x(s.from) + 1, w = x(s.to) - x(s.from) - 2;
    const text = s.labels.find((l) => l.length * char + 6 <= w) ?? s.labels.at(-1);
    out += `<rect x="${a}" y="${y(s.lane)}" width="${w}" height="${bar}" rx="6" fill="${s.done ? C.ledger : s.waiting ? "#3b3b38" : "#ecece7"}"/>
      <text class="${s.waiting ? "" : "pay-in"}" x="${a + w / 2}" y="${y(s.lane) + bar / 2}" text-anchor="middle" dominant-baseline="central">${text}</text>`;
  }
  host.innerHTML = `<svg viewBox="0 0 ${width} ${full}" height="${full}" role="img" aria-label="${label}">${out}</svg>`;
}

/* Each service has a row, ordered so that every hand-off is to a neighbour. */
const LANES = ["Mobile network", "Processor", "Flow engine", "Ledger"];
const STEPS = [
  { lane: 1, from: 0, to: 14, labels: ["Accept"] },
  { lane: 2, from: 14, to: 31, labels: ["Check account", "Account"] },
  { lane: 2, from: 31, to: 73, labels: ["Waiting for the network", "Waiting"], waiting: true },
  { lane: 1, from: 31, to: 41, labels: ["Ask"] },
  { lane: 0, from: 41, to: 62, labels: ["Customer types PIN", "Types PIN"] },
  { lane: 1, from: 62, to: 73, labels: ["Pass it on", "Pass"] },
  { lane: 2, from: 73, to: 88, labels: ["Settle"] },
  { lane: 3, from: 75, to: 88, labels: ["Save entry", "Entry"] },
  { lane: 1, from: 88, to: 100, labels: ["Paid"], done: true },
];
const HANDOFFS = [[14, 1, 2], [31, 2, 1], [41, 1, 0], [62, 0, 1], [73, 1, 2], [75, 2, 3], [88, 3, 1]];

export function mountStages(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">One payment, from Pay to Paid</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>`;
  return mount(root, () => drawLanes($("chart", root), {
    lanes: LANES, steps: STEPS, handoffs: HANDOFFS, max: 100, side: 136,
    label: "The processor accepts the payment, the flow engine checks the account and waits while the processor asks the network and the customer types their PIN, the processor passes the answer on, the engine settles it in the ledger, and the processor marks it paid",
  }));
}

const SAVED = 40;
export function mountTwice(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">The same payment, sent twice</div>${tray("How the processor handles the key", [["look", "Look, then save"], ["lock", "Lock the key first"]])}</div>
    <div class="pay-panel"><div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div>
    <label class="pay-slider">Second request after <input type="range" min="2" max="60" step="2" value="20"><output></output></label></div>`;
  return mount(root, (mode) => {
    const at = +root.querySelector("input").value, early = at < SAVED, lock = mode === "lock";
    root.querySelector("output").textContent = `${at} ms`;
    const found = [{ from: at, to: at + 12, color: C.ledger, label: "Finds the payment" }];
    const second = !early ? found : lock
      ? [{ from: at, to: at + 4, color: C.network, label: "“In progress”" }]
      : [{ from: at, to: at + 12, color: C.processor, label: "Look" }, { from: at + 12, to: at + SAVED, color: C.bad, label: "Save again" }];
    const rows = [
      { name: "First request", bars: [{ from: 0, to: 12, color: C.processor, label: "Look" }, { from: 12, to: SAVED, color: C.ledger, label: "Save" }] },
      ...(lock ? [{ name: "Lock on the key", bars: [{ from: 0, to: SAVED, color: C.engine, waiting: true, label: "Held" }] }] : []),
      { name: "Second request", bars: second },
    ];
    drawTimeline($("chart", root), { rows, max: 100, ticks: [0, 25, 50, 75, 100], unit: " ms", rowHeight: 58, names: "above", label: "Two requests for the same payment on one timeline" });
    $("readout", root).innerHTML = !early
      ? "The first request has finished by now, so the second one finds the payment and returns it."
      : lock ? "The second request can’t get the lock. It’s told the payment is in progress, and <b>one payment</b> is saved."
        : "The first request hasn’t saved yet, so the second one finds nothing and carries on. <b>Two payments</b> are saved.";
  });
}

/* Twelve payments to one shop, all sent at once. When each one finished, in ms, from the median of
   seven runs of the processor's accept on a laptop; "inside" holds the row for a 300 ms call. */
const QUEUE = {
  outside: [2.1, 2.8, 3.3, 3.8, 4.3, 4.9, 5.4, 6.0, 6.5, 7.0, 7.6, 8.1],
  inside: [327.8, 634.1, 942.8, 1251.5, 1561.5, 1866.9, 2174.3, 2485.1, 2791.7, 3099.0, 3407.9, 3716.4],
};
export function mountQueue(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">Twelve payments to one shop</div>${tray("Where the network call happens", [["inside", "Network call inside the lock"], ["outside", "Outside"]])}</div>
    <div class="pay-panel">${key([["repeating-linear-gradient(90deg, #4a4a47 0 3px, #d8d8d4 3px 6px)", "Waiting for the row"], ["#ecece7", "Holding it"]])}<div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div></div>`;
  return mount(root, (mode) => {
    const done = QUEUE[mode].map((ms) => ms / 1000), inside = mode === "inside";
    const rows = done.map((to, i) => {
      const from = i ? done[i - 1] : 0;
      return { name: String(i + 1), bars: [...(inside && i ? [{ from: 0, to: from, color: "#d8d8d4", waiting: true }] : []), { from, to, color: "#ecece7", label: !inside && i === 11 ? "Done after 8 ms" : "" }] };
    });
    drawTimeline($("chart", root), { rows, max: 4, ticks: [0, 1, 2, 3, 4], unit: " s", rowHeight: 22, names: "side", label: "Each row is one payment, first waiting for the shop's row and then holding it" });
    $("readout", root).innerHTML = inside
      ? "Every payment waits for the network calls ahead of it. The last one is done after <b>3.7 seconds</b>."
      : "The payments still go one at a time, but each is so quick that they barely show up here. The last one is done after <b>8 ms</b>.";
  });
}

const LEASE = [
  { lane: 0, from: 0, to: 3, labels: ["Claims the job, then freezes", "Frozen"], waiting: true },
  { lane: 0, from: 3, to: 4, labels: ["Wakes up, refused", "Refused"] },
  { lane: 1, from: 0, to: 2, labels: ["Looks, finds nothing", "Nothing yet"], waiting: true },
  { lane: 1, from: 2, to: 3.6, labels: ["Has the job"] },
  { lane: 1, from: 3.6, to: 4, labels: ["Done", "✓"], done: true },
];
export function mountLease(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">One job, two workers</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>`;
  return mount(root, () => drawLanes($("chart", root), {
    lanes: ["Worker 1", "Worker 2"], steps: LEASE, handoffs: [[2, 0, 1]], max: 4, side: 92, ticks: [0, 1, 2, 3, 4], unit: " s",
    label: "Worker 1 claims the job and freezes for three seconds. Its claim runs out at two seconds and worker 2 takes the job. Worker 1 wakes up and is refused, and worker 2 finishes the job",
  }));
}

/* Our ledger on a laptop: 600 payments, sixteen at a time, with Postgres stopped at 1.6 s. */
export function mountPlug(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">600 payments and a stopped database</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>`;
  return mount(root, () => drawLanes($("chart", root), {
    lanes: ["Callers", "Database"], max: 8, side: 92, ticks: [0, 2, 4, 6, 8], unit: " s",
    steps: [
      { lane: 0, from: 0, to: 1.6, labels: ["182 told", "182"] },
      { lane: 0, from: 1.6, to: 3.9, labels: ["Errors, try again", "Errors"], waiting: true },
      { lane: 0, from: 3.9, to: 7.3, labels: ["Told about the other 418", "The other 418"], done: true },
      { lane: 1, from: 0, to: 1.6, labels: ["183 saved", "183"] },
      { lane: 1, from: 1.6, to: 3.9, labels: ["Stopped"], waiting: true },
      { lane: 1, from: 3.9, to: 7.3, labels: ["Saves the other 417", "The other 417"], done: true },
    ],
    label: "By 1.6 seconds the database has saved 183 payments and callers have been told about 182. It is stopped until 3.9 seconds while callers get errors and try again. By 7.3 seconds all 600 are saved and every caller has been told",
  }));
}

export function mountRace(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">Two payouts of GHS 150 from GHS 198</div>${tray("Where the balance is kept", [["column", "Balance column"], ["ledger", "Ledger"]])}</div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div></div>`;
  return mount(root, (mode) => {
    const column = mode === "column";
    drawLanes($("chart", root), {
      lanes: ["Payout 1", "Payout 2"], max: 100, side: 92,
      steps: column ? [
        { lane: 0, from: 0, to: 34, labels: ["Reads 198"] }, { lane: 0, from: 34, to: 68, labels: ["Writes 48"] },
        { lane: 1, from: 14, to: 48, labels: ["Reads 198"] }, { lane: 1, from: 48, to: 82, labels: ["Writes 48"] },
      ] : [
        { lane: 0, from: 0, to: 24, labels: ["Reads 198"] }, { lane: 0, from: 24, to: 48, labels: ["Saves entry", "Saves"], done: true },
        { lane: 1, from: 14, to: 48, labels: ["Waits for the total", "Waits"], waiting: true },
        { lane: 1, from: 48, to: 72, labels: ["Reads 48"] }, { lane: 1, from: 72, to: 100, labels: ["Refused"] },
      ],
      handoffs: column ? [] : [[48, 0, 1]],
      label: column ? "Both payouts read a balance of 198 and both write 48" : "Payout 1 reads 198 and saves its entry while payout 2 waits. Payout 2 then reads 48 and is refused",
    });
    $("readout", root).innerHTML = column
      ? "Both payouts go through. <b>GHS 300</b> has left, and the column says GHS 48."
      : "One payout is accepted. <b>GHS 150</b> is set aside for it, and the shop has GHS 48.";
  });
}

/* Balances read back from our ledger at the moment after each entry. */
const BOOKS = [
  ["World", [-200, -300, -350, -300, -300, -150]],
  ["Shop", [198, 297, 347, 297, 147, 147]],
  ["On hold", [0, 0, 0, 0, 150, 0]],
  ["Fees", [2, 3, 3, 3, 3, 3]],
];
const ENTRIES = [
  "A customer pays GHS 200.", "Another customer pays GHS 100.", "The shop is credited GHS 50 by mistake.",
  "The mistake is reversed.", "The shop asks for a payout of GHS 150, and the money is put on hold.", "The network confirms, and the money leaves.",
];
export function mountBooks(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">The books after each entry</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div>
    <label class="pay-slider">After entry <input type="range" min="1" max="6" value="3"><output></output></label></div>`;
  const cedis = (n) => String(n).replace("-", "−");
  return mount(root, () => {
    const now = +root.querySelector("input").value - 1;
    root.querySelector("output").textContent = now + 1;
    drawLanes($("chart", root), {
      lanes: BOOKS.map(([name]) => name), max: 6, side: 92,
      steps: BOOKS.flatMap(([, all], lane) => all.map((n, i) => ({ lane, from: i, to: i + 1, labels: [cedis(n)], waiting: i !== now }))),
      label: `Balances after entry ${now + 1}: ${BOOKS.map(([name, all]) => `${name} ${all[now]}`).join(", ")}`,
    });
    $("readout", root).innerHTML = `${ENTRIES[now]} The shop has <b>GHS ${BOOKS[1][1][now]}</b>, and the four rows add up to ${BOOKS.reduce((sum, [, all]) => sum + all[now], 0)}.`;
  });
}

export function mountDone(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">One payout, finished three times</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>`;
  return mount(root, () => drawLanes($("chart", root), {
    lanes: ["Mobile network", "Processor", "Ledger", "Shop"], max: 100, side: 136,
    steps: [
      { lane: 3, from: 0, to: 12, labels: ["Asks"] },
      { lane: 2, from: 12, to: 26, labels: ["Hold"] },
      { lane: 2, from: 26, to: 70, labels: ["GHS 150 on hold", "On hold"], waiting: true },
      { lane: 1, from: 26, to: 38, labels: ["Send"] },
      { lane: 0, from: 38, to: 56, labels: ["Pays"], done: true },
      { lane: 1, from: 56, to: 70, labels: ["Hears yes", "Yes"] },
      { lane: 2, from: 70, to: 85, labels: ["Settles"], done: true },
      { lane: 3, from: 12, to: 85, labels: ["In progress"], waiting: true },
      { lane: 3, from: 85, to: 100, labels: ["Delivered", "Told"], done: true },
    ],
    handoffs: [[12, 3, 2], [26, 2, 1], [38, 1, 0], [56, 0, 1], [70, 1, 2], [85, 2, 3]],
    label: "The shop asks for a payout, the ledger holds the money and the processor sends it. The network pays, then the ledger settles, and the shop is told last",
  }));
}

export function mountNetworks(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">A payout with a lost reply</div>${tray("What to do after no answer", [["other", "Try another network"], ["same", "Ask the same one again"]])}</div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div></div>`;
  return mount(root, (mode) => {
    const other = mode === "other";
    const start = [
      { lane: 1, from: 0, to: 13, labels: ["Send"] },
      { lane: 0, from: 13, to: 33, labels: ["Pays GHS 150", "Pays"] },
      { lane: 1, from: 13, to: 46, labels: ["No answer"], waiting: true },
    ];
    drawLanes($("chart", root), {
      lanes: ["Network A", "Processor", "Network B"], max: 100, side: 92,
      steps: other ? [...start,
        { lane: 1, from: 46, to: 59, labels: ["Send"] },
        { lane: 2, from: 59, to: 78, labels: ["Not our number", "Refuses"] },
        { lane: 1, from: 78, to: 100, labels: ["Gives it back", "Refund"] },
      ] : [...start,
        { lane: 1, from: 46, to: 59, labels: ["Send"] },
        { lane: 0, from: 59, to: 78, labels: ["Already paid", "Seen it"] },
        { lane: 1, from: 78, to: 100, labels: ["Paid"], done: true },
      ],
      handoffs: [[13, 1, 0], [59, 1, other ? 2 : 0], [78, other ? 2 : 0, 1]],
      label: other ? "Network A pays but its reply is lost. The processor tries network B, which refuses, and the processor gives the money back"
        : "Network A pays but its reply is lost. The processor sends the same payout to network A again, is told it was already paid, and marks it paid",
    });
    $("readout", root).innerHTML = other
      ? "The person has GHS 150 and so does the shop. The missing <b>GHS 150</b> is ours."
      : "Network A recognises the reference and doesn’t pay again. The person has <b>GHS 150</b>, once.";
  });
}

export function mountBreaker(root) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">An outage, seen from the breaker</div></div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>`;
  return mount(root, () => drawLanes($("chart", root), {
    lanes: ["Network", "Our calls"], max: 100, side: 92,
    steps: [
      { lane: 0, from: 0, to: 16, labels: ["Working", "Up"] },
      { lane: 0, from: 16, to: 66, labels: ["Down"], waiting: true },
      { lane: 0, from: 66, to: 100, labels: ["Working"], done: true },
      { lane: 1, from: 0, to: 16, labels: ["Allowed", "Go"] },
      { lane: 1, from: 16, to: 28, labels: ["Failing", "Fail"] },
      { lane: 1, from: 28, to: 40, labels: ["Stopped", "Stop"], waiting: true },
      { lane: 1, from: 40, to: 50, labels: ["Try a few", "Try"] },
      { lane: 1, from: 50, to: 74, labels: ["Stopped for longer", "Stopped"], waiting: true },
      { lane: 1, from: 74, to: 84, labels: ["Try a few", "Try"] },
      { lane: 1, from: 84, to: 100, labels: ["Allowed", "Go"], done: true },
    ],
    label: "The network goes down and calls start failing, so the breaker stops them. It tries a few, they fail, and it stops for longer. By the next try the network is back, and calls are allowed again",
  }));
}

/* A figure with two versions to switch between, each with its own lanes and one line under it. */
function mountPair(root, { title, group, side, lanes, modes }) {
  root.innerHTML = `<div class="pay-head"><div class="pay-title">${title}</div>${tray(group, Object.entries(modes).map(([id, m]) => [id, m.name]))}</div>
    <div class="pay-panel pay-lanes"><div data-role="chart"></div></div>
    <div class="pay-foot"><div class="pay-readout" data-role="readout" role="status"></div></div>`;
  return mount(root, (mode) => {
    const { steps, handoffs, label, says } = modes[mode];
    drawLanes($("chart", root), { lanes, steps, handoffs, max: 100, side, label });
    $("readout", root).innerHTML = says;
  });
}

const bar = (lane, from, to, labels, kind) => ({ lane, from, to, labels, [kind]: true });

export function mountRelay(root) {
  const other = [bar(1, 6, 22, ["Event 1", "1"]), bar(1, 40, 56, ["Event 2", "2"]), bar(1, 68, 84, ["Event 3", "3"], "done")];
  const start = [bar(0, 0, 16, ["Event 1", "1"]), bar(0, 16, 32, ["2 fails"])];
  return mountPair(root, {
    title: "Two payouts and one failure", group: "Which event the relay takes next", side: 92, lanes: ["Payout A", "Payout B"],
    modes: {
      due: { name: "Oldest that’s due", steps: [...start, bar(0, 32, 48, ["Event 3", "3"]), bar(0, 48, 72, ["2 not due yet", "Waits"], "waiting"), bar(0, 72, 88, ["Event 2", "2"]), ...other],
        label: "Payout A's event 2 fails, event 3 is sent while it waits, and event 2 is sent last. Payout B is sent in order",
        says: "Payout A’s events go out as <b>1, 3, 2</b>. The last thing anyone hears about it is out of date." },
      first: { name: "First of each payout", steps: [...start, bar(0, 32, 68, ["Waits to try 2 again", "Waits"], "waiting"), bar(0, 68, 84, ["Event 2", "2"]), bar(0, 84, 100, ["Event 3", "3"], "done"), ...other],
        label: "Payout A's event 2 fails and event 3 waits until event 2 has been sent. Payout B is sent in order and isn't held up",
        says: "Payout A’s events go out as <b>1, 2, 3</b>, a little later. Payout B isn’t held up." },
    },
  });
}

export function mountLate(root) {
  const events = [bar(0, 0, 58, ["Written, not committed", "Written"], "waiting"), bar(0, 58, 100, ["Visible"]),
    bar(1, 10, 24, ["Written", "New"], "waiting"), bar(1, 24, 100, ["Visible"])];
  return mountPair(root, {
    title: "Two events and a reader", group: "How the worker finds new events", side: 92, lanes: ["Event 41", "Event 42", "Worker"],
    modes: {
      place: { name: "Remember the last one", steps: [...events, bar(2, 30, 48, ["Reads 42", "42"]), bar(2, 70, 100, ["After 42: nothing", "Nothing"])],
        handoffs: [[30, 1, 2]], label: "The worker reads event 42 and remembers it. Event 41 becomes visible later, and the worker finds nothing after 42",
        says: "Event 41 is never read, and the shop <b>never hears</b> about that payout." },
      mark: { name: "Mark each event", steps: [...events, bar(2, 30, 48, ["Reads 42", "42"]), bar(2, 70, 100, ["Reads 41", "41"], "done")],
        handoffs: [[30, 1, 2], [70, 0, 2]], label: "The worker reads event 42 and marks it. Event 41 becomes visible later without a mark, and the worker reads it",
        says: "Event 41 has no mark when it appears, so the worker picks it up on its next look." },
    },
  });
}

export function mountShop(root) {
  const arrives = [bar(0, 0, 20, ["1 Accepted", "1"]), bar(0, 20, 40, ["2 Sending", "2"]), bar(0, 48, 68, ["4 Delivered", "4"]), bar(0, 78, 100, ["3 Refunded", "3"])];
  const shows = [bar(1, 4, 24, ["Accepted", "Acc."], "waiting"), bar(1, 24, 52, ["Sending"], "waiting")];
  return mountPair(root, {
    title: "Event 4 overtakes event 3", group: "What the shop does with an event", side: 92, lanes: ["Arrives", "Shop shows"],
    modes: {
      copy: { name: "Save the latest to arrive", steps: [...arrives, ...shows, bar(1, 52, 82, ["Delivered"]), bar(1, 82, 100, ["Refunded", "Back"])],
        label: "Event 4 arrives and the shop shows delivered. Then event 3 arrives and the shop shows refunded",
        says: "The shop believes it was refunded, and may <b>pay the person again</b>." },
      check: { name: "Check the number", steps: [...arrives, ...shows, bar(1, 52, 100, ["Delivered"], "done")],
        label: "Event 4 arrives and the shop shows delivered. Event 3 arrives later and is ignored because its number is lower",
        says: "Event 3 is older than what the shop has, so it’s ignored. The payout stays <b>delivered</b>." },
    },
  });
}
