import cvJson from "../data/cv.json";
import projectsJson from "../data/featured-projects.json";
import publicationsJson from "../data/publications.json";
import readingJson from "../data/reading.json";
import seriesJson from "../data/series.json";
import {
  cvSchema,
  projectSchema,
  publicationSchema,
  readingSchema,
  seriesSchema,
  type Project,
  type Publication,
} from "./content-model";

export const projects: Project[] = projectSchema.array().parse(projectsJson);
export const publications: Publication[] = publicationSchema.array().parse(publicationsJson);
export const reading = readingSchema.parse(readingJson);
export const cv = cvSchema.parse(cvJson);
export const series = seriesSchema.array().parse(seriesJson);
