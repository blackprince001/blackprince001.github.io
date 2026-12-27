import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Dices, StepForward } from "lucide-react";
import { ANSWERS, INPUTS, SCALE, patternOf, toAnswer } from "@/components/article/islands/times-table/lesson";
import type { Sum } from "@/components/article/islands/times-table/network";
import { shrink } from "@/components/article/islands/times-table/recorded";
import { ColourKey, SUMS, TimesGrid, describeMiss, isRight, whole } from "@/components/article/islands/times-table/TimesGrid";
import { Heatmap } from "@/components/graphics/network/Heatmap";
import { NetworkDiagram, type Place } from "@/components/graphics/network/NetworkDiagram";
import { NeuronCard, decimals } from "@/components/graphics/network/NeuronCard";
import { createNet, createTrainer, run, type Bend, type Net } from "@/components/graphics/network/mlp";
import { useSignal, useTraining } from "@/components/graphics/network/use-training";
import { useSize } from "@/components/graphics/use-width";
import { IconButton, PlayButton, Stepper, Tray } from "@/components/ui/controls";
import "@/components/article/islands/times-table/times-table.css";
import "./playground.css";

interface Setup {
  /** Neurons in each layer between the inputs and the guess. */
  hidden: number[];
  bend: Bend;
  seed: number;
}

/** Opens on the post's network, on a run that ends with every square right. */
const FIRST: Setup = { hidden: [4], bend: "tanh", seed: 27 };
const COUNTS = [1, 2, 3, 4, 6, 8, 12].map((value) => ({ value, name: String(value) }));
const LAYERS = [1, 2, 3].map((value) => ({ value, name: String(value) }));
const SPEEDS = [{ value: 0.4, name: "Slow" }, { value: 1, name: "Medium" }, { value: 3, name: "Fast" }];
const FAR: Sum = [20, 20];

const BIGGEST_NODE = 104;
/** What NetworkDiagram leaves between circles. */
const SPACE = 8;
/** A wire needs this much clear length before there's room for a number on it. */
const LABEL_ROOM = 84;

/** A deep network moves further with every step, so it takes smaller ones, and needs fewer rounds. */
const roundsFor = ({ hidden }: Setup) => (hidden.length === 1 ? 12000 : 5000);
const rateFor = ({ hidden, bend }: Setup) => (hidden.length === 1 && bend === "tanh" ? 0.05 : 0.02);

const create = (setup: Setup) => ({
  setup,
  ...createTrainer(createNet([2, ...setup.hidden, 1], setup.bend, setup.seed), { inputs: INPUTS, answers: ANSWERS, rate: rateFor(setup), rounds: roundsFor(setup) }),
});

const ask = (net: Net, sum: Sum) => toAnswer(run(net, sum.map(shrink)).output[0]);
const sizeOf = ({ layers }: Net) => layers.reduce((sum, { weights, shifts }) => sum + shifts.length * (weights[0].length + 1), 0);
const neurons = (count: number) => `${count} neuron${count === 1 ? "" : "s"}`;

interface Attempt {
  setup: Setup;
  size: number;
  right: number;
  far: number;
}

/** A network of any small size, learning the multiplication table with everything inside it on show. */
export function NumbersLab() {
  const [speed, setSpeed] = useState(1);
  const [rounds, setRounds] = useState(roundsFor(FIRST));
  const { trainer, round, playing, done, play, pause, step, restart } = useTraining(create, { seed: FIRST, rounds, seconds: 12, speed });
  const { net, setup } = trainer;
  const { hidden, bend } = setup;
  const { signal, send, stop } = useSignal(hidden.length + 1, 1.2);
  const [sum, setSum] = useState<Sum>([7, 8]);
  const [last, setLast] = useState(10);
  const [open, setOpen] = useState<Place | null>(null);
  const [drawing, { width, height }] = useSize();
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  // `round` stands in for the network's numbers, which change in place.
  const { right, patterns } = useMemo(() => {
    const passes = INPUTS.map((input) => run(net, input));
    return {
      right: SUMS.filter((s, i) => isRight(toAnswer(passes[i].output[0]), s)).length,
      patterns: net.layers.slice(0, -1).map(({ shifts }, l) => shifts.map((_, i) => patternOf(passes.map(({ values }) => values[l + 1][i])))),
    };
  }, [net, round]);

  useEffect(() => {
    if (!done) return;
    const attempt = { setup, size: sizeOf(net), right, far: ask(net, FAR) };
    setAttempts((before) => [...before.filter((other) => other.setup !== setup), attempt].slice(-6));
  }, [done, net]);

  const start = (change: Partial<Setup>) => {
    const next = { ...setup, ...change };
    stop();
    setOpen(null);
    setRounds(roundsFor(next));
    restart(next);
  };
  const shuffle = () => start({ seed: Math.floor(Math.random() * 2 ** 31) });
  const setLayers = (count: number) => start({ hidden: Array.from({ length: count }, (_, l) => hidden[l] ?? hidden[hidden.length - 1]) });
  const setNeurons = (layer: number, count: number) => start({ hidden: hidden.map((old, l) => (l === layer ? count : old)) });
  const choose = (next: Sum) => { stop(); setSum(next); };
  const close = () => {
    // The button is about to go, so hand the keyboard back to the neuron it was about.
    document.querySelector<HTMLElement>(".lab .network-node[aria-pressed='true']")?.focus({ preventScroll: true });
    setOpen(null);
  };
  const showUpTo = (next: number) => {
    stop();
    setLast(next);
    setSum(next === 20 ? FAR : [7, 8]);
  };

  const [a, b] = sum;
  const { values, output } = run(net, sum.map(shrink));
  const guess = toAnswer(output[0]);
  const lastLayer = net.layers[hidden.length];
  const adds = values[hidden.length].map((value, i) => value * lastLayer.weights[0][i] * SCALE);
  const travelling = signal !== null;

  const ends = width < 560 ? { first: 48, last: 64 } : { first: 68, last: 96 };
  const between = (width - (ends.first + ends.last) / 2) / (hidden.length + 1);
  const nodeSize = Math.max(24, Math.floor(Math.min(BIGGEST_NODE, height / Math.max(...hidden) - SPACE, between * 0.55)));
  const roomForLabels = adds.length <= 6 && between - (nodeSize + ends.last) / 2 > LABEL_ROOM;

  const message = travelling
    ? signal < 1 ? <>{a} and {b} go to every neuron in the first layer, each on its own wire.</>
      : signal < hidden.length ? <>Every neuron sends one number to every neuron in the next layer.</>
      : <>Each neuron sends on one number. Blue dots add to the guess, and grey ones take away.</>
    : playing ? <>Watch the orange fade as its guesses get closer.</>
    : round === 0 ? <>All {sizeOf(net)} numbers inside it are random, so its guesses are too. Press play to teach it.</>
    : done ? <>It was never taught 20 × 20. It says <b>{whole(ask(net, FAR))}</b>. The answer is <b>400</b>.{attempts.length < 2 && " Would a bigger network get closer?"}</>
    : <>Click a neuron to see its sum.</>;

  return (
    <div className="lab tt-full">
      <div className="lab-stage" style={{ "--first": `${ends.first}px`, "--last": `${ends.last}px` } as CSSProperties}>
        <div className="lab-bar">
          <Stepper label="Layers" options={LAYERS} value={hidden.length} onChange={setLayers} />
          <Tray
            label="The bend in each neuron"
            options={[{ value: "tanh", name: <><BendIcon path="M2 14C9 14 9 4 16 4" />tanh</> }, { value: "relu", name: <><BendIcon path="M2 14H9L16 4" />ReLU</> }]}
            value={bend}
            onChange={(next: Bend) => start({ bend: next })}
          />
          <span className="lab-count"><b>{sizeOf(net)}</b> numbers inside</span>
        </div>
        <div className="lab-heads">
          {hidden.map((count, l) => (
            <div key={l} className="lab-head" style={{ "--at": (l + 1) / (hidden.length + 1) } as CSSProperties}>
              <span className="lab-head__name" aria-hidden="true">Neurons in layer {l + 1}</span>
              <Stepper label={`Neurons in layer ${l + 1}`} showLabel={false} options={COUNTS} value={count} onChange={(n) => setNeurons(l, n)} />
            </div>
          ))}
        </div>
        <div className="lab-drawing" ref={drawing}>
          <NetworkDiagram
            label={`The network: two numbers in, ${hidden.map(neurons).join(", then ")}, one guess out`}
            columns={[
              { size: ends.first, nodes: [{ name: "First number", face: a }, { name: "Second number", face: b }] },
              ...patterns.map((layer, l) => ({
                size: nodeSize,
                pickable: true,
                nodes: layer.map((rows, i) => ({ name: `Layer ${l + 1}, neuron ${i + 1}`, face: <Heatmap rows={rows} /> })),
              })),
              { size: ends.last, answer: true, nodes: [{ name: "Its guess", face: whole(guess), note: playing || !roomForLabels ? undefined : `starts at ${decimals(toAnswer(lastLayer.shifts[0]), 1)}` }] },
            ]}
            weights={net.layers.map(({ weights }) => weights)}
            picked={open}
            onPick={(place) => { stop(); setOpen(open?.column === place.column && open.node === place.node ? null : place); }}
            signal={signal}
            carries={(gap, to, from) => (gap === 0 ? sum[from] : values[gap][from]) * net.layers[gap].weights[to][from]}
            wireLabel={(gap, _, from) => {
              if (gap < hidden.length || !roomForLabels || playing || (travelling && signal < hidden.length)) return;
              return `${adds[from] >= 0 ? "+" : ""}${decimals(adds[from], 1)}`;
            }}
          />
        </div>
        <div className="lab-bar">
          <PlayButton
            shows={playing ? "pause" : done ? "replay" : "play"}
            label={playing ? "Pause" : done ? "Teach a new random start" : round ? "Carry on" : "Teach it"}
            onClick={playing ? pause : () => { stop(); if (done) shuffle(); play(); }}
          />
          <IconButton label="One round" off={playing || done} onClick={() => { stop(); step(); }}><StepForward aria-hidden="true" /></IconButton>
          <IconButton label="New random start" off={playing} onClick={shuffle}><Dices aria-hidden="true" /></IconButton>
          <Stepper label="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
          <span className="lab-count"><b>{round.toLocaleString("en")}</b> times through the table</span>
        </div>
      </div>

      <div className="lab-side">
        {open ? (
          <>
            <OpenNeuron net={net} place={open} sum={sum} values={values} adds={adds} />
            <button type="button" className="component-button component-button--quiet lab-back" onClick={close}>Back to the table</button>
          </>
        ) : (
          <>
            <p className="lab-message" role="status">{message}</p>
            <div className="lab-table">
              <div className="lab-table__top">
                <p className="lab-score"><b>{right}</b> of 100 right</p>
                <Tray label="How far the table goes" options={[{ value: 10, name: "1 to 10" }, { value: 20, name: "1 to 20" }]} value={last} onChange={showUpTo} />
              </div>
              <TimesGrid
                label="What the network guesses"
                last={last}
                square={(s) => {
                  const value = ask(net, s), miss = value - s[0] * s[1];
                  return { text: last === 10 ? whole(value) : "", description: `guess ${whole(value)}, ${describeMiss(miss)}`, miss };
                }}
                selected={sum}
                onSelect={choose}
                followPointer={false}
              />
              <ColourKey taught={last > 10} />
            </div>
            <div className="lab-sum">
              <p>For <b>{a} × {b}</b> it says <b className="tt-word--guess">{whole(guess)}</b>. {isRight(guess, sum) ? "That’s right." : <>The answer is <b>{a * b}</b>.</>}</p>
              <button type="button" className="component-button component-button--quiet" onClick={() => { pause(); send(); }}>Follow it through</button>
            </div>
          </>
        )}
      </div>

      {attempts.length > 0 && <Attempts attempts={attempts} />}
    </div>
  );
}

function BendIcon({ path }: { path: string }) {
  return <svg className="lab-bend" viewBox="0 0 18 18" aria-hidden="true"><path d={path} /></svg>;
}

/** Wires worth a line each. The rest are added up together. */
const LINES = 4;

function OpenNeuron({ net, place: { column, node }, sum, values, adds }: { net: Net; place: Place; sum: Sum; values: number[][]; adds: number[] }) {
  const { weights, shifts } = net.layers[column - 1];
  const row = weights[node];
  const isLast = column === net.layers.length - 1;
  const next = net.layers[column];

  let terms, shift = shifts[node];
  if (column === 1) {
    // The network sees 1 to 10 shrunk to about −1 to 1. Undo that here, so the lines use the real numbers.
    terms = sum.map((n, i) => ({ label: `${n} × ${decimals(row[i] / 5, 3)}`, value: (n * row[i]) / 5 }));
    shift -= 1.1 * (row[0] + row[1]);
  } else {
    terms = row
      .map((weight, i) => ({ label: `layer ${column - 1}, neuron ${i + 1}: ${decimals(values[column - 1][i])} × ${decimals(weight)}`, value: values[column - 1][i] * weight }))
      .sort((x, y) => Math.abs(y.value) - Math.abs(x.value));
    if (terms.length > LINES + 1) {
      const others = terms.splice(LINES);
      terms.push({ label: `the other ${others.length}`, value: others.reduce((total, { value }) => total + value, 0) });
    }
  }

  return (
    <NeuronCard title={`${net.layers.length > 2 ? `Layer ${column}, neuron` : "Neuron"} ${node + 1}, given ${sum[0]} and ${sum[1]}`} bend={net.bend} terms={terms} shift={shift}>
      {isLast
        ? <>Its wire to the guess multiplies that by {decimals(net.layers[column].weights[0][node] * SCALE, 1)}, so it {adds[node] < 0 ? "takes away" : "adds"} <b>{decimals(Math.abs(adds[node]), 1)}</b>.</>
        : <>That goes on to {next.shifts.length === 1 ? "the neuron" : `all ${neurons(next.shifts.length)}`} in layer {column + 1}.</>}
    </NeuronCard>
  );
}

function Attempts({ attempts }: { attempts: Attempt[] }) {
  const real = FAR[0] * FAR[1];
  return (
    <section className="lab-attempts" aria-labelledby="lab-attempts">
      <h2 id="lab-attempts">What each network says 20 × 20 is</h2>
      <ul>
        {attempts.map(({ setup, size, right, far }) => (
          <li key={`${setup.hidden}-${setup.bend}-${setup.seed}`}>
            <span className="lab-attempt__name"><b>{setup.hidden.join(" + ")} neurons</b>{setup.bend === "relu" ? "ReLU" : "tanh"}, {size} numbers, {right} of 100 right</span>
            <span className="lab-attempt__bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, (far / real) * 100))}%` }} /></span>
            <b className="lab-attempt__far">{whole(far)}</b>
          </li>
        ))}
        <li>
          <span className="lab-attempt__name"><b>The real answer</b></span>
          <span className="lab-attempt__bar" data-real="true" aria-hidden="true"><span /></span>
          <b className="lab-attempt__far">{real}</b>
        </li>
      </ul>
    </section>
  );
}
