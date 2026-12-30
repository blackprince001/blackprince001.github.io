import { lanes, mountFigure } from "./lanes.js";

const step = (lane, from, to, says, kind, beside) => ({ lane, from, to, says: [says].flat(), kind: kind && `is-${kind}`, beside });

const SAVED = 40;
export function mountTwice(root) {
  return mountFigure(root, {
    title: "The same payment, sent twice", sub: "What the second request finds, depending on when it arrives.",
    group: "How the processor handles the key", modes: [["look", "Look, then save"], ["lock", "Lock the key first"]],
    slider: { says: "Second request after", min: 2, max: 60, step: 2, value: 20 },
    show(mode, at) {
      const early = at < SAVED, lock = mode === "lock", second = lock ? 2 : 1;
      const rows = [{ name: "First request", short: "First", says: "the original" }, { name: "The lock", says: "one at a time" }, { name: "Second request", short: "Second", says: "the retry" }];
      return {
        shown: `${at} ms`, label: "Two requests for the same payment on one timeline",
        make: lanes({
          lanes: lock ? rows : [rows[0], rows[2]], ticks: [0, 25, 50, 75, 100], unit: " ms",
          steps: [
            step(0, 0, 12, "Look"), step(0, 12, SAVED, "Save", "done"),
            ...(lock ? [step(1, 0, SAVED, "Held", "waiting")] : []),
            ...(!early ? [step(second, at, at + 12, "Finds the payment", "", true)]
              : lock ? [step(second, at, at + 4, "Told “in progress”", "", true)]
                : [step(second, at, at + 12, "Look"), step(second, at + 12, at + SAVED, "Save again", "wrong")]),
          ],
        }),
        says: !early ? "The first request has finished by now, so the second one finds the payment and returns it."
          : lock ? "The second request can’t get the lock. It’s told the payment is in progress, and <b>one payment</b> is saved."
            : "The first request hasn’t saved yet, so the second one finds nothing and carries on. <b>Two payments</b> are saved.",
      };
    },
  });
}

/* Twelve payments to one shop, all sent at once. When each one finished, in ms, from the median of
   seven runs of the processor's accept; "inside" holds the row for a 300 ms call. */
const QUEUE = {
  outside: [2.1, 2.8, 3.3, 3.8, 4.3, 4.9, 5.4, 6.0, 6.5, 7.0, 7.6, 8.1],
  inside: [327.8, 634.1, 942.8, 1251.5, 1561.5, 1866.9, 2174.3, 2485.1, 2791.7, 3099.0, 3407.9, 3716.4],
};
function drawQueue(width, done, inside) {
  const left = 30, right = 58, row = 22, bar = 12, x = (ms) => left + (ms / 4000) * (width - left - right), bottom = done.length * row;
  let out = done.map((to, i) => {
    const from = i ? done[i - 1] : 0, y = i * row;
    return `<text class="fig-note" x="0" y="${y + 10}">${i + 1}</text><rect class="fig-track" x="${left}" y="${y}" width="${width - left - right}" height="${bar}" rx="6"/>
      ${from ? `<rect class="fig-step is-theirs" x="${left}" y="${y}" width="${Math.max(x(from) - left, 0)}" height="${bar}" rx="6"/>` : ""}
      <rect class="fig-step is-done" x="${x(from)}" y="${y}" width="${Math.max(x(to) - x(from), 4)}" height="${bar}" rx="${inside ? 6 : 2}"/>
      <text class="fig-value" x="${width}" y="${y + 10}">${inside ? `${(to / 1000).toFixed(1)} s` : `${Math.round(to)} ms`}</text>`;
  }).join("");
  for (const s of [0, 1, 2, 3, 4]) out += `<text class="fig-note" x="${x(s * 1000)}" y="${bottom + 16}" text-anchor="${s ? "middle" : "start"}">${s} s</text>`;
  return [out, bottom + 20];
}
export function mountQueue(root) {
  return mountFigure(root, {
    title: "Twelve payments to one shop", sub: "All sent at once, and when each one is done.",
    group: "Where the network call happens", modes: [["inside", "Network call inside the lock"], ["outside", "Outside"]],
    legend: [["is-theirs", "Waiting for the row"], ["is-done", "Holding it"]],
    show: (mode) => ({
      make: (width) => drawQueue(width, QUEUE[mode], mode === "inside"),
      label: "Each row is one payment, first waiting for the shop's row and then holding it, with the time it finished at the end",
      says: mode === "inside" ? "Every payment waits for the network calls ahead of it. The last one is done after <b>3.7 seconds</b>."
        : "The payments still go one at a time, but each is so quick that they barely show up here. The last one is done after <b>8 ms</b>.",
    }),
  });
}

/* A figure with one picture and no controls. */
const still = (root, { title, sub, foot, label, ...options }) => mountFigure(root, { title, sub, foot, show: () => ({ make: lanes(options), label }) });

/* A figure with two versions to switch between, each with a line under it. */
const pair = (root, { title, sub, foot, group, rows, modes }) => mountFigure(root, {
  title, sub, foot, group, modes: Object.entries(modes).map(([id, m]) => [id, m.name]),
  show: (mode) => ({ ...modes[mode], make: lanes({ lanes: rows, ...modes[mode] }) }),
});

export const mountLease = (root) => still(root, {
  title: "One job, two workers", sub: "A claim lasts two seconds here, and the first worker freezes for three.",
  lanes: [{ name: "Worker 1", says: "has it first" }, { name: "Worker 2", says: "looks for work" }],
  steps: [
    step(0, 0, 3, ["Claims the job, then freezes", "Frozen"], "waiting"), step(0, 3, 4, ["Wakes up, refused", "Refused"], "wrong"),
    step(1, 0, 2, ["Finds nothing"], "waiting"), step(1, 2, 3.4, "Has the job"), step(1, 3.4, 4, "Done", "done"),
  ],
  handoffs: [[2, 0, 1]], max: 4, ticks: [0, 1, 2, 3, 4], unit: " s",
  label: "Worker 1 claims the job and freezes for three seconds. Its claim runs out at two seconds and worker 2 takes the job. Worker 1 wakes up and is refused, and worker 2 finishes the job",
});

/* 600 payments, sixteen at a time, with Postgres stopped at 1.6 s. */
export const mountPlug = (root) => still(root, {
  title: "600 payments and a stopped database", sub: "What the callers were told, and what was saved.",
  lanes: [{ name: "Callers", says: "what they heard", theirs: true }, { name: "Database", says: "what it holds" }], max: 8, ticks: [0, 2, 4, 6, 8], unit: " s",
  steps: [
    step(0, 0, 1.6, ["182 told", "182"]), step(0, 1.6, 3.9, ["Errors, try again", "Errors"], "wrong"), step(0, 3.9, 7.3, ["Told about the other 418", "The other 418"]),
    step(1, 0, 1.6, ["183 saved", "183"]), step(1, 1.6, 3.9, "Stopped", "waiting"), step(1, 3.9, 7.3, ["Saves the other 417", "The other 417"], "done"),
  ],
  label: "By 1.6 seconds the database has saved 183 payments and callers have been told about 182. It is stopped until 3.9 seconds while callers get errors and try again. By 7.3 seconds all 600 are saved and every caller has been told",
});

export const mountRace = (root) => pair(root, {
  title: "Two payouts of GHS 150 from GHS 198", sub: "There is only enough for one of them.", group: "Where the balance is kept",
  rows: [{ name: "Payout 1", says: "GHS 150" }, { name: "Payout 2", says: "GHS 150" }],
  modes: {
    column: {
      name: "Balance column", label: "Both payouts read a balance of 198 and both write 48",
      steps: [step(0, 0, 34, "Reads 198"), step(0, 34, 68, "Writes 48", "done"), step(1, 14, 48, "Reads 198"), step(1, 48, 82, "Writes 48", "wrong")],
      says: "Both payouts go through. <b>GHS 300</b> has left, and the column says GHS 48.",
    },
    ledger: {
      name: "Ledger", label: "Payout 1 reads 198 and saves its entry while payout 2 waits. Payout 2 then reads 48 and is refused", handoffs: [[48, 0, 1]],
      steps: [step(0, 0, 24, "Reads 198"), step(0, 24, 48, ["Saves entry", "Saves"], "done"), step(1, 14, 48, ["Waits for the total", "Waits"], "waiting"), step(1, 48, 72, "Reads 48"), step(1, 72, 100, "Refused")],
      says: "One payout is accepted. <b>GHS 150</b> is set aside for it, and the shop has GHS 48.",
    },
  },
});

/* Balances read back from our ledger at the moment after each entry. */
const BOOKS = [
  [{ name: "World", says: "outside our books" }, [-200, -300, -350, -300, -300, -150]],
  [{ name: "Shop", says: "what it can use" }, [198, 297, 347, 297, 147, 147]],
  [{ name: "On hold", says: "set aside" }, [0, 0, 0, 0, 150, 0]],
  [{ name: "Fees", says: "what we earned" }, [2, 3, 3, 3, 3, 3]],
];
const ENTRIES = [
  "A customer pays GHS 200.", "Another customer pays GHS 100.", "The shop is credited GHS 50 by mistake.",
  "The mistake is reversed.", "The shop asks for a payout of GHS 150, and the money is put on hold.", "The network confirms, and the money leaves.",
];
export function mountBooks(root) {
  const cedis = (n) => String(n).replace("-", "–");
  return mountFigure(root, {
    title: "The books after each entry", sub: "Six entries, in GHS. They always add up to zero.",
    slider: { says: "After entry", min: 1, max: 6, value: 3 },
    show(_, entry) {
      const now = entry - 1;
      return {
        shown: entry, label: `Balances after entry ${entry}: ${BOOKS.map(([{ name }, all]) => `${name} ${all[now]}`).join(", ")}`,
        make: lanes({ lanes: BOOKS.map(([lane]) => lane), max: 6, tall: 270, steps: BOOKS.flatMap(([, all], lane) => all.map((n, i) => step(lane, i, i + 1, cedis(n), i === now ? "done" : "quiet"))) }),
        says: `${ENTRIES[now]} The shop has <b>GHS ${BOOKS[1][1][now]}</b>, and all four add up to ${BOOKS.reduce((sum, [, all]) => sum + all[now], 0)}.`,
      };
    },
  });
}

export const mountDone = (root) => still(root, {
  title: "One payout, finished three times", sub: "Each solid bar is somebody’s idea of finished.", foot: "Steps are in order, not to scale.",
  lanes: [{ name: "Mobile network", short: "Network", says: "pays the person", theirs: true }, { name: "Processor", says: "sends the payout" }, { name: "Ledger", says: "keeps the books" }, { name: "Shop", says: "asked for it", theirs: true }],
  steps: [
    step(3, 0, 12, "Asks"), step(2, 12, 26, "Hold"), step(2, 26, 70, ["GHS 150 on hold", "On hold"], "waiting"), step(1, 26, 38, "Send"),
    step(0, 38, 56, "Pays", "done"), step(1, 56, 70, "Yes"), step(2, 70, 85, "Settles", "done"), step(3, 12, 85, ["In progress"], "waiting"), step(3, 85, 100, "Told", "done"),
  ],
  handoffs: [[12, 3, 2], [26, 2, 1], [38, 1, 0], [56, 0, 1], [70, 1, 2], [85, 2, 3]],
  label: "The shop asks for a payout, the ledger holds the money and the processor sends it. The network pays, then the ledger settles, and the shop is told last",
});

const LOST = [step(1, 0, 13, "Send"), step(0, 13, 33, ["Pays GHS 150", "Pays"]), step(1, 13, 46, "No answer", "waiting"), step(1, 46, 59, "Send")];
export const mountNetworks = (root) => pair(root, {
  title: "A payout with a lost reply", sub: "Network A paid. We never heard about it.", group: "What to do after no answer",
  rows: [{ name: "Network A", says: "has the number", theirs: true }, { name: "Processor", says: "sends the payout" }, { name: "Network B", says: "can’t pay this one", theirs: true }],
  modes: {
    other: {
      name: "Try another network", label: "Network A pays but its reply is lost. The processor tries network B, which refuses, and the processor gives the money back",
      steps: [...LOST, step(2, 59, 78, "Refuses"), step(1, 78, 100, ["Gives it back", "Refund"], "wrong")], handoffs: [[13, 1, 0], [59, 1, 2], [78, 2, 1]],
      says: "The person has GHS 150 and so does the shop. The missing <b>GHS 150</b> is ours.",
    },
    same: {
      name: "Ask the same one again", label: "Network A pays but its reply is lost. The processor sends the same payout to network A again, is told it was already paid, and marks it paid",
      steps: [...LOST, step(0, 59, 78, "Already paid"), step(1, 78, 100, "Paid", "done")], handoffs: [[13, 1, 0], [59, 1, 0], [78, 0, 1]],
      says: "Network A recognises the reference and doesn’t pay again. The person has <b>GHS 150</b>, once.",
    },
  },
});

export const mountBreaker = (root) => still(root, {
  title: "An outage, seen from the breaker", sub: "It stops the calls, tries a few, and waits longer each time.", foot: "Steps are in order, not to scale.",
  lanes: [{ name: "Network", says: "goes down", theirs: true }, { name: "Our calls", says: "what gets through" }],
  steps: [
    step(0, 0, 16, ["Working"]), step(0, 16, 66, "Down", "waiting"), step(0, 66, 100, "Working"),
    step(1, 0, 16, "Allowed"), step(1, 16, 28, ["Failing", "Fail"], "wrong"), step(1, 28, 40, ["Stopped", "Stop"], "waiting"), step(1, 40, 50, ["Try a few", "Try"]),
    step(1, 50, 76, ["Stopped for longer", "Stopped"], "waiting"), step(1, 76, 86, ["Try a few", "Try"]), step(1, 86, 100, "Allowed", "done"),
  ],
  label: "The network goes down and calls start failing, so the breaker stops them. It tries a few, they fail, and it stops for longer. By the next try the network is back, and calls are allowed again",
});

const OTHER_PAYOUT = [step(1, 6, 22, "Event 1"), step(1, 40, 56, "Event 2"), step(1, 68, 84, "Event 3", "done")];
const FIRST_SENDS = [step(0, 0, 16, "Event 1"), step(0, 16, 32, "2 fails", "wrong")];
export const mountRelay = (root) => pair(root, {
  title: "Two payouts and one failure", sub: "Event 2 of payout A has to be tried again.", group: "Which event the relay takes next",
  rows: [{ name: "Payout A", says: "has the failure" }, { name: "Payout B", says: "has no trouble" }],
  modes: {
    due: {
      name: "Oldest that’s due", label: "Payout A's event 2 fails, event 3 is sent while it waits, and event 2 is sent last. Payout B is sent in order",
      steps: [...FIRST_SENDS, step(0, 32, 48, "Event 3"), step(0, 48, 72, ["2 isn’t due yet", "Waits"], "waiting"), step(0, 72, 88, "Event 2", "wrong"), ...OTHER_PAYOUT],
      says: "Payout A’s events go out as <b>1, 3, 2</b>, so the last one heard is out of date.",
    },
    first: {
      name: "First of each payout", label: "Payout A's event 2 fails and event 3 waits until event 2 has been sent. Payout B is sent in order and isn't held up",
      steps: [...FIRST_SENDS, step(0, 32, 68, ["Waits to try 2 again", "Waits"], "waiting"), step(0, 68, 84, "Event 2"), step(0, 84, 100, "Event 3", "done"), ...OTHER_PAYOUT],
      says: "Payout A’s events go out as <b>1, 2, 3</b>, a little later. Payout B isn’t held up.",
    },
  },
});

const COMMITS = [step(0, 0, 58, ["Written, not committed", "Written"], "waiting"), step(0, 58, 100, "Visible"), step(1, 10, 24, ["Written"], "waiting"), step(1, 24, 100, "Visible"), step(2, 30, 48, "Reads 42")];
export const mountLate = (root) => pair(root, {
  title: "Two events and a reader", sub: "Event 41 is written first and shows up second.", group: "How the worker finds new events",
  rows: [{ name: "Event 41", says: "commits late" }, { name: "Event 42", says: "commits quickly" }, { name: "Worker", says: "looks for events" }],
  modes: {
    place: {
      name: "Remember the last one", handoffs: [[30, 1, 2]], label: "The worker reads event 42 and remembers it. Event 41 becomes visible later, and the worker finds nothing after 42",
      steps: [...COMMITS, step(2, 70, 100, ["Nothing after 42"], "wrong")], says: "Event 41 is never read, and the shop <b>never hears</b> about that payout.",
    },
    mark: {
      name: "Mark each event", handoffs: [[30, 1, 2]], label: "The worker reads event 42 and marks it. Event 41 becomes visible later without a mark, and the worker reads it",
      steps: [...COMMITS, step(2, 70, 100, "Reads 41", "done")], says: "Event 41 has no mark when it appears, so the worker picks it up on its next look.",
    },
  },
});

const ARRIVES = [step(0, 0, 20, "1 Accepted"), step(0, 20, 40, "2 Sending"), step(0, 48, 68, "4 Delivered"), step(0, 78, 100, "3 Refunded")];
const SHOWN = [step(1, 4, 24, "Accepted"), step(1, 24, 52, "Sending")];
export const mountShop = (root) => pair(root, {
  title: "Event 4 overtakes event 3", sub: "What the shop believes at each moment.", group: "What the shop does with an event",
  rows: [{ name: "Arrives", says: "from us" }, { name: "Shop shows", says: "what it saved", theirs: true }],
  modes: {
    copy: {
      name: "Save the latest to arrive", label: "Event 4 arrives and the shop shows delivered. Then event 3 arrives and the shop shows refunded",
      steps: [...ARRIVES, ...SHOWN, step(1, 52, 82, "Delivered"), step(1, 82, 100, "Refunded", "wrong")], says: "The shop believes it was refunded, and may <b>pay the person again</b>.",
    },
    check: {
      name: "Check the number", label: "Event 4 arrives and the shop shows delivered. Event 3 arrives later and is ignored because its number is lower",
      steps: [...ARRIVES, ...SHOWN, step(1, 52, 100, "Delivered", "done")], says: "Event 3 is older than what the shop has, so it’s ignored. The payout stays <b>delivered</b>.",
    },
  },
});
