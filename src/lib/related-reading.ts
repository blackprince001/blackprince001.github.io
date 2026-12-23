import { getCollection, type CollectionEntry } from "astro:content";
import type { ArticleDiscoveryLink } from "./content-presentation";
import { getSeriesPlace } from "./series";

interface Candidate {
  href: string;
  title: string;
  date: Date;
  tags: string[];
}

const LIMIT = 3;
const capitalize = (tag?: string) => tag && tag[0].toUpperCase() + tag.slice(1);
const section = (href: string) => href.split("/")[1];

async function getCandidates(): Promise<Candidate[]> {
  const writing: CollectionEntry<"writing">[] = await getCollection("writing", ({ data }: CollectionEntry<"writing">) => !data.draft);
  const shorts: CollectionEntry<"shorts">[] = await getCollection("shorts", ({ data }: CollectionEntry<"shorts">) => !data.draft);
  return [
    ...writing.map(({ id, data }) => ({
      href: `/blog/${id}`, title: data.title, date: data.publishDate, tags: [data.tag],
    })),
    ...shorts.map(({ id, data }) => ({
      href: `/shorts/${id}`, title: data.title, date: data.publishedAt, tags: data.tags,
    })),
  ];
}

/** Picks what to read next: shared topics first, then the same section, then the closest date.
    Leaves out the posts either side of it in a series, which are already linked. */
export async function getRelatedReading(href: string): Promise<ArticleDiscoveryLink[]> {
  const candidates = await getCandidates();
  const current = candidates.find((candidate) => candidate.href === href);
  if (!current) return [];

  const place = await getSeriesPlace(href);
  const linked = [place?.previous?.href, place?.next?.href];
  const topics = new Set(current.tags.map((tag) => tag.toLowerCase()));
  return candidates
    .filter((candidate) => candidate !== current && !linked.includes(candidate.href))
    .map((candidate) => {
      const shared = candidate.tags.filter((tag) => topics.has(tag.toLowerCase()));
      return {
        candidate,
        shared,
        sameSection: section(candidate.href) === section(href),
        distance: Math.abs(candidate.date.valueOf() - current.date.valueOf()),
      };
    })
    .sort((a, b) =>
      b.shared.length - a.shared.length
      || Number(b.sameSection) - Number(a.sameSection)
      || a.distance - b.distance)
    .slice(0, LIMIT)
    .map(({ candidate, shared }) => ({
      href: candidate.href,
      title: candidate.title,
      date: candidate.date,
      tag: capitalize(shared[0] ?? candidate.tags[0]),
    }));
}
