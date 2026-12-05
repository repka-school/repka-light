// Which pictures of shared links the site has, and whether each still shows
// its course. A picture is a drawing saved as a file (draw.mjs), so it goes
// stale when what it shows changes: the course's title, its grades or its
// cover, or the card's own layout. Each saved picture is noted in drawn.json
// with a print of all that; the print is compared again by a test.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const project = path.resolve(here, "..", "..");

/** The size of every picture. */
export const SIZE = { width: 1200, height: 630 };
/** The site's own picture and the folder of the courses' pictures, inside public/ and so inside the built site. */
export const SITE_PICTURE = "share.png";
export const COURSE_PICTURES = "share";
/** A course's picture, as an address inside the site. */
export const coursePicture = (slug) => `${COURSE_PICTURES}/${slug}.png`;
/** The note of what was drawn: a course's slug, or "" for the site, to its print. */
export const DRAWN = path.join(here, "drawn.json");

const sha = (...parts) => {
  const hash = crypto.createHash("sha256");
  for (const part of parts) hash.update(part).update("\0");
  return hash.digest("hex").slice(0, 16);
};

/** The card's own files: a change of the layout redraws every picture. */
const layout = () => sha(...["card.html", "card.tsx", "card.css"].map((name) => fs.readFileSync(path.join(here, name))));

/** A cover's file among the packs, from its address in the built content (…/content/media/<pack>/<file>). */
function coverFile(cover) {
  const [, pack, file] = /\/content\/media\/([^/]+)\/(.+)$/.exec(cover) ?? [];
  if (!pack) throw new Error(`share pictures: «${cover}» is not a cover of a pack`);
  return path.join(project, "courses", "packs", decodeURIComponent(pack), ...file.split("/").map(decodeURIComponent));
}

/** The print of everything a course's picture shows. */
export const coursePrint = (course) =>
  sha(layout(), course.title, JSON.stringify(course.grades), course.cover ? fs.readFileSync(coverFile(course.cover)) : `drawing:${course.coverPicture ?? ""}`);

/** The print of the site's own picture. */
export const sitePrint = () => sha(layout(), fs.readFileSync(path.join(project, "src", "ui", "assets", "homestead-preview.webp")));

/** What should be drawn for the courses of a built index: "" for the site and each course's slug, to its print. */
export const printsOf = (index) => Object.fromEntries([["", sitePrint()], ...index.courses.map((course) => [course.slug, coursePrint(course)])]);

export const readDrawn = () => (fs.existsSync(DRAWN) ? JSON.parse(fs.readFileSync(DRAWN, "utf8")) : {});
