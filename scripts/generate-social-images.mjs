import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "@shuding/opentype.js";
import satori from "satori";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1200;
const HEIGHT = 630;
const OUTPUT_ROOT = path.join(ROOT, "public/images/og");
const FONT_ROOT = path.join(ROOT, "src/assets/og/fonts");
const FONTS = [
  { name: "Mallos Serif", file: "MallosSerif-Regular.ttf", weight: 400 },
  { name: "Mallos Serif", file: "MallosSerif-SemiBold.ttf", weight: 600 },
  { name: "Mallos Serif", file: "MallosSerif-Bold.ttf", weight: 700 },
  { name: "IBM Plex Sans", file: "IBMPlexSans-Regular.ttf", weight: 400 },
];

// The site's dark theme.
const COLORS = {
  page: "#0a0a09",
  ink: "#f1f1eb",
  muted: "#aaa9a0",
  soft: "#797970",
};
const NAME = "Prince Kwabena Appiah Boadu";
const TEXT_WIDTH = WIDTH - 2 * 64;
const EXCERPT_LENGTH = 460;
const BLUR_STEPS = {
  post: [
    { top: 495, sigma: 1.5 },
    { top: 530, sigma: 3 },
    { top: 565, sigma: 6 },
  ],
  // Lower and stronger, so the big word stays easy to read.
  cover: [
    { top: 500, sigma: 3 },
    { top: 530, sigma: 7 },
    { top: 560, sigma: 14 },
  ],
};

const homeCard = {
  layout: "cover",
  title: "blackprince",
  size: 189,
  description: "Systems engineer and AI/robotics researcher.",
};

const sectionCards = [
  { ...homeCard, file: "home.png" },
  { ...homeCard, file: "default.png" },
  { layout: "cover", file: "writing.png", title: "Writing", description: "Research notes, engineering essays, and works in progress." },
  { layout: "cover", file: "shorts.png", title: "Shorts", description: "Short notes, ideas, and works in progress." },
  { layout: "cover", file: "projects.png", title: "Projects", description: "Apps and software, and research in reinforcement learning, robotics and computer vision." },
  { layout: "cover", file: "manuscripts.png", title: "Manuscripts", description: "Research manuscripts and technical publications." },
  { layout: "cover", file: "reading.png", title: "Reading", description: "Books shaping my work across engineering, science, fiction, and philosophy." },
  { layout: "cover", file: "playground.png", title: "Playground", description: "Build a small neural network, teach it the multiplication table, and ask it sums it has never seen." },
  {
    layout: "summary",
    file: "about.png",
    // The first lines of the home page. Words between asterisks stand out.
    summary: "I’m a *systems engineer* and *AI/robotics researcher*. I build *autonomous systems* and study the places where *machine learning*, *software engineering*, and *design* meet.",
  },
];

const svgUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

const GHANA_FLAG = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><clipPath id="r"><rect width="30" height="20" rx="1.5"/></clipPath><g clip-path="url(#r)"><path fill="#ce1126" d="M0 0h30v6.67H0z"/><path fill="#fcd116" d="M0 6.67h30v6.66H0z"/><path fill="#006b3f" d="M0 13.33h30V20H0z"/></g><path fill="#0a0a09" d="m15 6.67 2.06 6.33-5.39-3.91h6.66L12.94 13z"/></svg>`);

async function readStamp() {
  const component = await fs.readFile(path.join(ROOT, "src/components/astro/ProudlyGhanaian.astro"), "utf8");
  const svg = component.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  if (!svg) throw new Error("ProudlyGhanaian.astro has no stamp to put on the social images");
  return svgUri(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"').replaceAll("currentColor", COLORS.ink));
}

function element(type, style, children, props = {}) {
  return { type, props: { ...props, style, children } };
}

function header(right) {
  return element("div", { display: "flex", alignItems: "center", height: 60, fontFamily: "IBM Plex Sans", fontSize: 27 }, [
    element("div", {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: 60,
      height: 60,
      marginRight: 18,
      borderRadius: 30,
      backgroundColor: COLORS.ink,
      color: COLORS.page,
      fontSize: 18,
      letterSpacing: "0.06em",
    }, "PK"),
    element("div", { display: "flex" }, NAME),
    element("div", { display: "flex", marginLeft: "auto", color: COLORS.muted }, right),
  ]);
}

function stampMark(stamp) {
  return [element("div", { display: "flex", position: "relative", alignItems: "center", justifyContent: "center", width: 92, height: 92 }, [
    element("img", { position: "absolute", left: 0, top: 0, width: 92, height: 92 }, undefined, { src: stamp, width: 92, height: 92 }),
    element("img", { width: 30, height: 20 }, undefined, { src: GHANA_FLAG, width: 30, height: 20 }),
  ])];
}

function postTitleSize(title) {
  if (title.length <= 26) return 112;
  if (title.length <= 44) return 92;
  if (title.length <= 60) return 74;
  return 66;
}

// Satori measures letters one by one but draws them kerned, which leaves wide gaps after some
// words. So the lines are broken here with the real widths, and each word's gap is corrected.
function textBlock(text, { font, size, width, lineHeight, letterSpacing = 0, balance = false, maxLines = Infinity, ...style }) {
  const spacing = letterSpacing * size;
  const words = text.split(" ").map((word) => ({
    word,
    drawn: font.getAdvanceWidth(word, size) + word.length * spacing,
    measured: [...word].reduce((sum, letter) => sum + font.getAdvanceWidth(letter, size) + spacing, 0),
  }));
  const space = font.getAdvanceWidth(" ", size) + spacing;
  const wrap = (limit) => words.reduce((lines, word) => {
    const line = lines.at(-1);
    const used = line.reduce((sum, { drawn }) => sum + drawn + space, 0);
    if (line.length && used + word.drawn > limit) lines.push([word]);
    else line.push(word);
    return lines;
  }, [[]]);

  let lines = wrap(width);
  if (balance) {
    for (let limit = width; limit > width / 2; limit -= 8) {
      const narrower = wrap(limit);
      const widest = Math.max(...narrower.map((line) => line.reduce((sum, { drawn }) => sum + drawn + space, -space)));
      if (narrower.length > lines.length || widest > limit) break;
      lines = narrower;
    }
  }

  return element("div", { display: "flex", flexDirection: "column", flexShrink: 0, fontSize: size, lineHeight, letterSpacing: spacing, ...style },
    lines.slice(0, maxLines).map((line) => element("div", { display: "flex", flexShrink: 0, height: size * lineHeight, whiteSpace: "nowrap" },
      line.map(({ word, drawn, measured }) => element("div", { flexShrink: 0, marginRight: space + drawn - measured }, word)))));
}

// A post's title and first lines, running off the bottom like a page.
function postBody({ title, excerpt }, type) {
  return [
    textBlock(title, { font: type.bold, size: postTitleSize(title), width: TEXT_WIDTH, lineHeight: 1.05, letterSpacing: -0.014, balance: true, marginTop: 52, fontWeight: 700 }),
    textBlock(excerpt, { font: type.regular, size: 36, width: TEXT_WIDTH, lineHeight: 1.45, maxLines: 8, marginTop: 30, color: COLORS.muted }),
  ];
}

// One big word along the bottom, for the home page and the sections.
function coverBody({ title, description, size = 170 }, type) {
  return [
    textBlock(description, { font: type.regular, size: 36, width: TEXT_WIDTH - 60, lineHeight: 1.35, balance: true, marginTop: 26, color: COLORS.muted }),
    element("div", { display: "flex", position: "absolute", left: 60, bottom: 34, fontSize: size, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.035em" }, title),
  ];
}

function summaryBody({ summary }) {
  let strong = false;
  const words = summary.split(" ").map((word) => word.split(/(\*)/).flatMap((part) => {
    if (part === "*") {
      strong = !strong;
      return [];
    }
    return part ? [element("span", { color: strong ? COLORS.ink : COLORS.soft, fontWeight: strong ? 600 : 400 }, part)] : [];
  }));
  return [element("div", { display: "flex", flexWrap: "wrap", marginTop: 58, marginRight: -20, fontSize: 57, lineHeight: 1.36, letterSpacing: "-0.012em" },
    words.map((parts) => element("div", { display: "flex", marginRight: 14 }, parts)))];
}

function cardMarkup(card, stamp, type) {
  const body = { post: postBody, cover: coverBody, summary: summaryBody }[card.layout];
  return element("div", {
    display: "flex",
    flexDirection: "column",
    position: "relative",
    width: WIDTH,
    height: HEIGHT,
    padding: "54px 64px 0",
    overflow: "hidden",
    backgroundColor: COLORS.page,
    color: COLORS.ink,
    fontFamily: "Mallos Serif",
  }, [header(card.layout === "post" ? card.label : stampMark(stamp)), ...body(card, type)]);
}

// The first lines of a post as plain text.
function getExcerpt(source) {
  const paragraphs = source
    .replace(/^---[\s\S]*?\n---\n/, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, "")
    .replace(/\$\$[\s\S]*?\$\$/g, "")
    .replace(/<(AutoNumberedSidenote|Sidenote|AutoNumberedMarginNote|MarginNoteMarker)\b[^>]*>[\s\S]*?<\/\1>/g, " ")
    .replace(/<(center|figure|Figure|Example|table)\b[\s\S]*?(?:<\/\1>|\/>)/g, "")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block && !/^(import\b|export\b|#|\||>|!\[|[-*+] |\d+\. |<[A-Z])/.test(block));
  const text = paragraphs
    .map((block) => /[.?!:;,"”)]$/.test(block) || /[>*_`]$/.test(block) ? block : `${block}.`)
    .join(" ")
    .replace(/<PreviewLink\b[^>]*?\btitle="([^"]*)"[^>]*\/>/g, "$1")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[\^[^\]]+\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\$([^$\\]{1,12})\$/g, "$1")
    .replace(/\*\*|`|(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)/g, "")
    .replace(/\s+/g, " ")
    .replace(/ (?=[.,;:?!])/g, "")
    .trim();
  // Formulas can't be drawn as plain text, so leave out the sentences that hold one.
  const readable = text.split(/(?<=[.?!])\s+/).filter((sentence) => !sentence.includes("$")).join(" ");
  return readable.length <= EXCERPT_LENGTH ? readable : readable.slice(0, readable.lastIndexOf(" ", EXCERPT_LENGTH));
}

// The card blurs more the closer it gets to the bottom edge, like articles on the site.
async function blurBottom(svg, steps) {
  const base = await sharp(Buffer.from(svg)).png().toBuffer();
  const layers = await Promise.all(steps.map(async ({ top, sigma }) => {
    const height = HEIGHT - top;
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}"><linearGradient id="m" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff"/></linearGradient><rect width="100%" height="100%" fill="url(#m)"/></svg>`);
    const blurred = await sharp(base).removeAlpha().blur(sigma).toBuffer();
    const input = await sharp(blurred).extract({ left: 0, top, width: WIDTH, height }).ensureAlpha()
      .composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    return { input, left: 0, top };
  }));
  return sharp(base).composite(layers);
}

function getFrontmatterValue(source, key) {
  const match = source.match(new RegExp(`^${key}:[^\\S\\n]*(\\S.*?)\\s*$`, "m"));
  if (!match) return undefined;
  return match[1].trim().replace(/^(['"])(.*)\1$/, "$2");
}

async function contentCards(directory, section, outputDirectory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const cards = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".mdx")) continue;
    const source = await fs.readFile(path.join(directory, entry.name), "utf8");
    const title = getFrontmatterValue(source, "title");
    if (!title) continue;

    cards.push({
      layout: "post",
      file: path.join(outputDirectory, `${path.parse(entry.name).name}.png`),
      label: getFrontmatterValue(source, "tag") ?? section,
      title,
      excerpt: getExcerpt(source),
    });
  }

  return cards;
}

async function generate() {
  const [stamp, ...fonts] = await Promise.all([
    readStamp(),
    ...FONTS.map(async ({ name, file, weight }) => ({ name, weight, style: "normal", data: await fs.readFile(path.join(FONT_ROOT, file)) })),
  ]);
  const parse = (weight) => {
    const { buffer, byteOffset, byteLength } = fonts.find((font) => font.name === "Mallos Serif" && font.weight === weight).data;
    return opentype.parse(buffer.slice(byteOffset, byteOffset + byteLength));
  };
  const type = { regular: parse(400), bold: parse(700) };

  const cards = [
    ...sectionCards,
    ...(await contentCards(path.join(ROOT, "src/content"), "Writing", "writing")),
    ...(await contentCards(path.join(ROOT, "src/content/shorts"), "Shorts", "shorts")),
  ];

  await fs.mkdir(OUTPUT_ROOT, { recursive: true });

  for (const card of cards) {
    const svg = await satori(cardMarkup(card, stamp, type), {
      width: WIDTH,
      height: HEIGHT,
      fonts,
      loadAdditionalAsset: async (_, text) => {
        console.warn(`${card.file}: the fonts have no "${text}"`);
        return [];
      },
    });
    const destination = path.join(OUTPUT_ROOT, card.file);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    const steps = BLUR_STEPS[card.layout];
    const image = steps ? await blurBottom(svg, steps) : sharp(Buffer.from(svg));
    await image
      .png({ compressionLevel: 9, palette: true, quality: 92 })
      .toFile(destination);
  }

  console.log(`Generated ${cards.length} social images in public/images/og`);
}

await generate();
