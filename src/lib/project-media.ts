// A project shows one large image, its cover if it has one, and up to three small
// ones beside it. They open the gallery: original files and YouTube links, with stills made by scripts/build-project-media.ts.
const VIDEO = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i;
const YOUTUBE = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/;

export type ProjectMedia = {
  kind: "image" | "video" | "youtube";
  src: string;
  /** Path of the generated files, without the size and extension. */
  preview: string;
  id?: string;
};

export function projectMedia(src: string): ProjectMedia {
  const id = src.match(YOUTUBE)?.[1];
  if (id) return { kind: "youtube", src, id, preview: `/project-media/youtube-${id}` };
  const preview = `/project-media/${src.replace(/^\//, "").replace(/\.[^.]+$/, "").replaceAll("/", "-")}`;
  return { kind: VIDEO.test(src) ? "video" : "image", src, preview };
}

/** Covers are stored ready to use, so their preview is the file itself. */
export function projectCover(src: string): ProjectMedia {
  return { kind: VIDEO.test(src) ? "video" : "image", src, preview: src.replace(/\.[^.]+$/, "") };
}
