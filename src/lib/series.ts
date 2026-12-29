import { getCollection, type CollectionEntry } from "astro:content";
import { series } from "./site-data";

/** Each series with its posts in reading order. The dev server includes drafts. In a build, a post that is
    missing or a draft fails, unless the series is unfinished: then it's left out until it's published, and
    the series appears once two posts are. */
export async function getSeries() {
  const dev = import.meta.env.DEV;
  const writing: CollectionEntry<"writing">[] = await getCollection("writing", ({ data }: CollectionEntry<"writing">) => dev || !data.draft);
  return series.map((item) => ({
    ...item,
    posts: item.posts.flatMap((id) => {
      const post = writing.find((entry) => entry.id === id || entry.id === `drafts/${id}`);
      if (post) return [{ href: `/blog/${post.id}`, title: post.data.title }];
      if (item.unfinished && !dev) return [];
      throw new Error(`series.json lists "${id}" in ${item.title}, but there is no ${dev ? "" : "published "}post with that name`);
    }),
  })).filter(({ posts }) => posts.length > 1);
}

export async function getSeriesPlace(href: string) {
  for (const { id, title, posts } of await getSeries()) {
    const index = posts.findIndex((post) => post.href === href);
    if (index >= 0) return { id, title, part: index + 1, total: posts.length, previous: posts[index - 1], next: posts[index + 1] };
  }
}

export type SeriesPlace = NonNullable<Awaited<ReturnType<typeof getSeriesPlace>>>;
