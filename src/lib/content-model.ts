import { z } from "astro/zod";

export const projectSchema = z.object({
  name: z.string(),
  section: z.enum(["products", "agents", "robotics", "vision", "systems"]),
  /** When it started: "July 2026", or only the year. The projects page is ordered by this. */
  date: z.string().regex(/^((January|February|March|April|May|June|July|August|September|October|November|December) )?\d{4}$/),
  tags: z.array(z.string()).default([]),
  description: z.union([z.string(), z.array(z.string())]),
  /** Poster for the large image on the projects page. Without it, the first gallery item is used. */
  cover: z.string().optional(),
  images: z.array(z.string()).optional(),
  /** GitHub usernames of the people who made it, for projects made with someone else. */
  makers: z.array(z.string()).optional(),
  links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
});

export const publicationSchema = z.object({
  id: z.number(),
  title: z.string(),
  authors: z.array(z.string()),
  year: z.number(),
  link: z.string(),
  pdf: z.string().optional(),
  preview: z.string().optional(),
  abstract: z.string().optional(),
  domain: z.string().optional(),
});

export const readingSchema = z.object({
  categories: z.array(z.object({
    id: z.string(),
    label: z.string(),
    description: z.string(),
  })),
  books: z.array(z.object({
    title: z.string(),
    author: z.string(),
    category: z.string(),
    cover: z.url(),
    status: z.enum(["reading", "finished", "want-to-read"]),
  })),
});

/** A file in public/images/organisations, without the extension. */
const logo = z.enum(["ismart", "arm", "knust", "rail", "3farmate", "google-developers", "omdena"]);
const cvJobs = z.array(z.object({ role: z.string(), organisation: z.string(), place: z.string(), dates: z.string(), points: z.array(z.string()), logo }));

export const cvSchema = z.object({
  name: z.string(),
  headline: z.string(),
  location: z.string(),
  /** Shown on the About page. Leave empty to keep it off. */
  email: z.string(),
  links: z.array(z.object({ label: z.string(), url: z.url() })),
  summary: z.string(),
  /** No dates here on purpose. */
  education: z.array(z.object({ award: z.string(), school: z.string(), place: z.string(), detail: z.string(), logo })),
  research: cvJobs,
  work: cvJobs,
  /** The full record of projects, to draw on for the site. No page shows these two lists yet. */
  projects: z.array(z.object({ name: z.string(), points: z.array(z.string()) })),
  /** Not on the projects page. */
  otherProjects: z.array(z.object({ name: z.string(), points: z.array(z.string()) })),
  skills: z.array(z.object({ label: z.string(), items: z.string() })),
  certifications: z.array(z.string()),
  conferences: z.array(z.string()),
});

/** Posts are file names from src/content, in reading order. An unfinished series can list posts that aren't out yet. */
export const seriesSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  posts: z.array(z.string()).min(2),
  unfinished: z.boolean().default(false),
});

export type Project = z.infer<typeof projectSchema>;
export type Publication = z.infer<typeof publicationSchema>;
