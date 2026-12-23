import { getCollection, type CollectionEntry } from "astro:content";
import { series } from "./site-data";

/** Each series with its posts in reading order. A post that is missing or a draft fails the build. */
export async function getSeries() {
  const writing: CollectionEntry<"writing">[] = await getCollection("writing", ({ data }: CollectionEntry<"writing">) => !data.draft);
  return series.map((item) => ({
    ...item,
    posts: item.posts.map((id) => {
      const post = writing.find((entry) => entry.id === id);
      if (!post) throw new Error(`series.json lists "${id}" in ${item.title}, but there is no published post with that name`);
      return { href: `/blog/${id}`, title: post.data.title };
    }),
  }));
}

export async function getSeriesPlace(href: string) {
  for (const { id, title, posts } of await getSeries()) {
    const index = posts.findIndex((post) => post.href === href);
    if (index >= 0) return { id, title, part: index + 1, total: posts.length, previous: posts[index - 1], next: posts[index + 1] };
  }
}

export type SeriesPlace = NonNullable<Awaited<ReturnType<typeof getSeriesPlace>>>;
