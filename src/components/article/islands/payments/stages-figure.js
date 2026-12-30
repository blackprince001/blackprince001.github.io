import { arrow, draw, lanes, NARROW } from "./lanes.js";

/* The four services, then one payment moving through them. Blue is what we built, gray is
   everyone else, and only the finished payment is solid blue. */
const OURS = [
  ["Processor", "Checks it, asks the network"],
  ["Flow engine", "Runs the stages in order"],
  ["Ledger", "Records the money"],
];

const box = (x, y, w, h, name, says, kind = "") => `<rect class="fig-box ${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>
  <text class="fig-name" x="${x + 13}" y="${y + h / 2 - 5}">${name}</text><text class="fig-says" x="${x + 13}" y="${y + h / 2 + 13}">${says}</text>`;

function drawServices(width) {
  const narrow = width < NARROW, h = 50, gap = 24, pad = 14, head = 40;
  const side = narrow ? (width - 12) / 2 : 168;
  const left = narrow ? 0 : side + 34, wide = width - left * 2;
  const top = narrow ? h + 30 : 0, tall = head + h * 3 + gap * 2 + pad;
  const y = (i) => top + head + i * (h + gap), inner = left + pad, mid = width / 2;
  let out = `<rect class="fig-ours" x="${left}" y="${top}" width="${wide}" height="${tall}" rx="14"/>
    <text class="fig-label" x="${inner}" y="${top + 25}">What we built</text>`;
  OURS.forEach(([name, says], i) => { out += box(inner, y(i), wide - pad * 2, h, name, says, "is-ours"); });
  out += arrow(mid, y(0) + h, mid, y(1) - 2, "is-ours") + arrow(mid, y(1) + h, mid, y(2) - 2, "is-ours");
  const row = y(0) + h / 2;
  if (narrow) {
    out += box(0, 0, side, h, "Shop’s app", "Asks for GHS 200") + box(side + 12, 0, side, h, "Mobile network", "Takes the money");
    out += arrow(side - 24, h, side - 24, y(0) - 2) + arrow(side + 36, y(0), side + 36, h + 2);
  } else {
    out += box(0, y(0), side, h, "Shop’s app", "Asks for GHS 200") + arrow(side, row, inner - 2, row);
    out += box(width - side, y(0), side, h, "Mobile network", "Takes the money") + arrow(width - inner, row, width - side - 2, row);
    out += box(width - side, y(1), side, h, "Customer’s phone", "Asks for the PIN") + arrow(width - side / 2, y(0) + h, width - side / 2, y(1) - 2);
  }
  return [out, top + tall];
}

const drawPayment = lanes({
  lanes: [{ name: "Mobile network", short: "Network", says: "and the customer", theirs: true }, { name: "Processor", says: "takes the request" }, { name: "Flow engine", says: "keeps its place" }, { name: "Ledger", says: "keeps the books" }],
  steps: [
    { lane: 1, from: 0, to: 13, says: ["Accept"] },
    { lane: 2, from: 13, to: 26, says: ["Account"] },
    { lane: 2, from: 26, to: 70, says: ["Waiting for the answer", "Waiting"], kind: "is-waiting" },
    { lane: 1, from: 26, to: 36, says: ["Ask"] },
    { lane: 0, from: 36, to: 59, says: ["Types their PIN", "Types PIN"] },
    { lane: 1, from: 59, to: 70, says: ["Yes"] },
    { lane: 2, from: 70, to: 85, says: ["Settle"] },
    { lane: 3, from: 72, to: 85, says: ["Entry"] },
    { lane: 1, from: 85, to: 100, says: ["Paid"], kind: "is-done" },
  ],
  handoffs: [[13, 1, 2], [26, 2, 1], [36, 1, 0], [59, 0, 1], [70, 1, 2], [72, 2, 3], [85, 2, 1]],
  note: { at: 47.5, says: "most of the real time" },
});

export function mountStages(root) {
  root.innerHTML = `<div class="fig"><p class="fig-title">One payment, from Pay to Paid</p><p class="fig-sub">Who does what, and in what order.</p>
    <div class="fig-panel">
      <section><p class="fig-label">The services</p><div data-role="services"></div></section>
      <section><p class="fig-label">The payment</p><div data-role="payment"></div></section>
      <p class="fig-foot">Steps are in order, not to scale.</p>
    </div></div>`;
  const services = root.querySelector("[data-role=services]"), payment = root.querySelector("[data-role=payment]");
  const observer = new ResizeObserver(() => {
    draw(services, drawServices, "The shop’s app asks the processor for a payment. The processor asks the mobile network, which asks the customer for their PIN. The processor also starts the flow engine, and the flow engine writes to the ledger. We built the processor, the flow engine and the ledger");
    draw(payment, drawPayment, "The processor accepts the payment, the flow engine checks the account and waits while the processor asks the network and the customer types their PIN, the processor passes the answer on, the engine settles it in the ledger, and the processor marks it paid");
  });
  observer.observe(root.querySelector(".fig-panel"));
  return () => observer.disconnect();
}
