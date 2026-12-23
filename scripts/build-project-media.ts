// Makes the stills used in the project galleries. The cover-* files are made by hand.
// Run `bun run build:project-media` after changing a gallery in featured-projects.json.
// Needs ffmpeg. Files that already exist are kept; delete one to make it again.
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";
import { projectMedia } from "../src/lib/project-media.ts";

const run = promisify(execFile);
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public");
const projects = JSON.parse(await fs.readFile(path.join(PUBLIC, "../src/data/featured-projects.json"), "utf8"));
const sources = new Set<string>(projects.flatMap((project: { images?: string[] }) => project.images ?? []));
const names = [...sources].map((source) => projectMedia(source).preview);
const clash = names.find((name, index) => names.indexOf(name) !== index);
if (clash) throw new Error(`Two files share the preview name ${clash}. Rename one of them.`);
const exists = (file: string) => fs.access(file).then(() => true, () => false);

await fs.mkdir(path.join(PUBLIC, "project-media"), { recursive: true });

let made = 0;
for (const source of sources) {
  const media = projectMedia(source);
  const output = path.join(PUBLIC, media.preview);
  const original = path.join(PUBLIC, media.src);

  if (await exists(`${output}-640.webp`)) continue;
  let still: string | Buffer = original;
  if (media.kind === "video") {
    // Take the still a quarter of the way in, where something is usually happening.
    const { stdout: length } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", original]);
    const { stdout } = await run("ffmpeg", ["-v", "error", "-ss", String(Number(length) / 4), "-i", original, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"],
      { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
    still = stdout;
  } else if (media.kind === "youtube") {
    const response = await fetch(`https://i.ytimg.com/vi/${media.id}/maxresdefault.jpg`);
    if (!response.ok) throw new Error(`${response.status} while fetching the thumbnail for ${source}`);
    still = Buffer.from(await response.arrayBuffer());
  }
  for (const width of [640, 1200, 2000]) {
    await sharp(still).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${output}-${width}.webp`);
  }
  made += 1;
}

console.log(`Project media ready: ${sources.size} items, ${made} files or sets made`);
