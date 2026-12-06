// Gives every address of the site a file. The site is one page that shows a
// screen by its address, and a static host has a file only for the index, so
// it answers every other address with its «not found» page: the screen still
// shows, but with the status 404, which search engines and link previews take
// at its word. The host serves `name.html` for the address `name`, so a copy
// of the page under each address's name makes that address answer 200.
// Addresses the site does not have keep getting 404.html.
//
// Each copy carries its own head: a search engine or a messenger reads an
// address's title, description and preview from the file, before any script
// runs, so a course, a lesson and a program each say there what they are. The
// words are the ones the screens put in the tab (src/content/head.ts). With
// the site's public address the copies also name themselves (canonical) and
// the preview picture, the site's own or a course's (scripts/share-pictures),
// and the build lists them in sitemap.xml.

import fs from "node:fs";
import path from "node:path";
import { SHARE_PICTURE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, descriptions, lessonName, pageNames, pageTitle, programName } from "../src/content/head.ts";
import { coursePicture, SITE_PICTURE, SIZE } from "./share-pictures/cards.mjs";

/** The screens with a fixed address (src/main.tsx). */
const FIXED = ["courses", "programs", "profile", "homestead", "events", "about"];
/** Screens that hold only the visitor's own data: nothing there for a search engine. */
const PERSONAL = new Set(["profile"]);
/** The picture of a shared link when an address has none of its own: the site's (public/share.png). */
const SITE_SHARE = { file: SITE_PICTURE, alt: SHARE_PICTURE.alt };
/** A slug that is a plain file name: anything else is left to 404.html, which shows it just the same. */
const plain = (slug) => typeof slug === "string" && /^[a-z0-9][a-z0-9-]*$/i.test(slug);

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/**
 * The pages of a built site besides the index: the fixed screens, every
 * program, every course and every lesson. Each has its address without the
 * leading slash, its name and its description; `noindex` marks a personal one.
 * A course and its lessons also name the course's picture for a shared link.
 */
export function pagesOf(contentDir, leaderboard = false) {
  const fixed = leaderboard ? [...FIXED, "leaderboard"] : FIXED;
  const pages = fixed.map((route) => ({ route, name: pageNames[route], description: descriptions[route], ...(PERSONAL.has(route) && { noindex: true }) }));
  const indexFile = path.join(contentDir, "index.json");
  if (!fs.existsSync(indexFile)) return pages;
  const index = readJson(indexFile);
  for (const { slug, title } of index.programs ?? []) {
    if (!plain(slug)) continue;
    const program = readJson(path.join(contentDir, "programs", `${slug}.json`));
    pages.push({ route: `program/${slug}`, name: programName(title), description: descriptions.program({ description: program.description, topics: program.topics.map((topic) => topic.title) }) });
  }
  for (const summary of index.courses) {
    const { slug, title } = summary;
    if (!plain(slug)) continue;
    const picture = { file: coursePicture(slug), alt: SHARE_PICTURE.courseAlt(title) };
    pages.push({ route: `course/${slug}`, name: title, description: descriptions.course({ description: summary.description, grades: summary.grades, lessons: summary.lessons, questions: summary.questions.length }), picture });
    const course = readJson(path.join(contentDir, "courses", `${slug}.json`));
    for (const lesson of course.modules.flatMap((module) => module.lessons)) {
      if (!plain(lesson.slug)) continue;
      pages.push({
        route: `course/${slug}/lesson/${lesson.slug}`,
        name: lessonName(lesson.title, title),
        description: descriptions.lesson(title, lesson.title, { theoryCount: lesson.theoryCount, questions: lesson.questions.length, speakingCount: lesson.speakingCount, drill: !!lesson.drill, untimed: lesson.untimed }),
        picture,
      });
    }
  }
  return pages;
}

/** The addresses of a built site, without the leading slash: the fixed screens, every course, every lesson and every program. */
export const routesOf = (contentDir) => pagesOf(contentDir).map((page) => page.route);

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The head of one page, a line per tag. `site` is the site's public address, when the build knows it. */
function headLines({ route, name, description, noindex, picture = SITE_SHARE }, site) {
  const lines = [`<title>${escape(pageTitle(name))}</title>`, `<meta name="description" content="${escape(description)}" />`];
  if (noindex) return [...lines, '<meta name="robots" content="noindex" />'];
  const meta = (property, content) => `<meta property="${property}" content="${escape(String(content))}" />`;
  const url = site && new URL(route, site).href;
  if (url) lines.push(`<link rel="canonical" href="${escape(url)}" />`);
  // The preview names the site on a line of its own, so the title there is the screen's name alone.
  lines.push(meta("og:type", "website"), meta("og:site_name", SITE_NAME), meta("og:locale", "ru_RU"), meta("og:title", name ?? SITE_TITLE), meta("og:description", description));
  if (!url) return lines;
  lines.push(
    meta("og:url", url),
    meta("og:image", new URL(picture.file, site).href),
    meta("og:image:width", SIZE.width),
    meta("og:image:height", SIZE.height),
    meta("og:image:alt", picture.alt),
    '<meta name="twitter:card" content="summary_large_image" />',
  );
  return lines;
}

const TITLE = /([ \t]*)<title>[\s\S]*?<\/title>\n?/;
/** The tags this script writes, as a page already given a head carries them. */
const WRITTEN = [/[ \t]*<meta\s+name="(?:description|robots|twitter:[^"]*)"[^>]*>\n?/g, /[ \t]*<meta\s+property="og:[^"]*"[^>]*>\n?/g, /[ \t]*<link\s+rel="canonical"[^>]*>\n?/g];

/** The built page with the head of one address in place of the head it had. Doing it twice changes nothing more. */
export function withHead(page, head, site) {
  const found = TITLE.exec(page);
  if (!found) throw new Error("route pages: the built page has no <title>, so an address's head has no place in it");
  const lines = headLines(head, site).map((line) => `${found[1]}${line}\n`).join("");
  const mark = "\u0000";
  let rest = page.replace(TITLE, mark);
  for (const pattern of WRITTEN) rest = rest.replace(pattern, "");
  return rest.replace(mark, () => lines);
}

/** The site's public address with a slash at its end, or nothing. */
function siteAddress(site) {
  if (!site) return undefined;
  const url = new URL(site);
  if (!/^https?:$/.test(url.protocol)) throw new Error(`route pages: the site's address has to start with http or https, not «${site}»`);
  return `${url.origin}${url.pathname.replace(/\/*$/, "/")}`;
}

/**
 * Writes the page of every address of the site in `outDir`, each with its own
 * head: the index, a copy for every other address, and 404.html. With `site`,
 * the address the site is published at, it also writes sitemap.xml and, for a
 * site at the root of its host, robots.txt. Returns the addresses besides the index.
 */
export function writeRoutePages(outDir, { site, leaderboard = false } = {}) {
  const address = siteAddress(site);
  if (address && !fs.existsSync(path.join(outDir, SITE_PICTURE))) throw new Error(`route pages: ${SITE_PICTURE}, the picture of a shared link, is not in the build`);
  const indexFile = path.join(outDir, "index.html");
  const page = fs.readFileSync(indexFile, "utf8");
  // A course whose picture is not in the build is shown by the site's.
  const pages = pagesOf(path.join(outDir, "content"), leaderboard).map(({ picture, ...head }) => (picture && fs.existsSync(path.join(outDir, picture.file)) ? { ...head, picture } : head));
  fs.writeFileSync(indexFile, withHead(page, { route: "", description: SITE_DESCRIPTION }, address));
  fs.writeFileSync(path.join(outDir, "404.html"), withHead(page, { route: "", name: pageNames.notFound, description: descriptions.notFound, noindex: true }, address));
  for (const head of pages) {
    const file = path.join(outDir, `${head.route}.html`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, withHead(page, head, address));
  }
  if (address) {
    const listed = ["", ...pages.filter((head) => !head.noindex).map((head) => head.route)];
    const urls = listed.map((route) => `  <url><loc>${escape(new URL(route, address).href)}</loc></url>\n`).join("");
    fs.writeFileSync(path.join(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`);
    // A crawler reads robots.txt only at the root of a host; under a sub-path the file would say nothing to anyone.
    if (new URL(address).pathname === "/") fs.writeFileSync(path.join(outDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${new URL("sitemap.xml", address).href}\n`);
  }
  return pages.map((head) => head.route);
}
