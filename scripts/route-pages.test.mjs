import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { buildContent } from "./build-content.mjs";
import { pageNames, pageTitle, SITE_TITLE } from "../src/content/head.ts";
import { routesOf, withHead, writeRoutePages } from "./route-pages.mjs";

const courses = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "courses");
const temps = [];
const temp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "routes-"));
  temps.push(dir);
  return dir;
};
afterEach(() => temps.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

/** The page as the site's build leaves it, before any address has a head of its own. */
const built = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta name="theme-color" content="#f6f5ef" />
    <meta name="description" content="the template's own" />
    <title>template</title>
    <script type="module" src="/assets/index.js"></script>
  </head>
  <body><div id="root"></div></body>
</html>
`;

/** A built site in a temporary directory: the page, the share picture and the bundled courses. */
function site() {
  const out = temp();
  fs.writeFileSync(path.join(out, "index.html"), built);
  fs.writeFileSync(path.join(out, "share.png"), "");
  const index = buildContent({ root: courses, out: path.join(out, "content") });
  return { out, index };
}

const read = (out, name) => fs.readFileSync(path.join(out, name), "utf8");
const titleOf = (html) => /<title>([^<]*)<\/title>/.exec(html)?.[1];
const tagsOf = (html, pattern) => html.match(pattern) ?? [];

describe("the pages of the addresses", () => {
  it("are one for each fixed screen, course, lesson and program, each with its own title", () => {
    const { out, index } = site();
    const routes = writeRoutePages(out);
    const lessons = index.courses.reduce((n, course) => n + course.lessons, 0);
    expect(routes).toHaveLength(6 + index.courses.length + lessons + index.programs.length);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes).toEqual(expect.arrayContaining(["courses", "programs", "profile", "homestead", "events", "about", ...index.courses.map((course) => `course/${course.slug}`), ...index.programs.map((program) => `program/${program.slug}`)]));

    const titles = ["index", ...routes].map((route) => titleOf(read(out, `${route}.html`)));
    expect(titles[0]).toBe(SITE_TITLE);
    // No two addresses share a title: a search result or a tab tells them apart by it.
    expect(new Set(titles).size).toBe(titles.length);
    for (const course of index.courses) {
      const page = read(out, `course/${course.slug}.html`);
      expect(titleOf(page)).toBe(pageTitle(course.title));
      expect(page).toContain(`<meta property="og:title" content="${course.title}" />`);
    }
    // Apart from its head, every copy is the page itself.
    const body = (html) => html.slice(html.indexOf("<script"));
    for (const route of routes) expect(body(read(out, `${route}.html`)), route).toBe(body(built));
  });

  it("publishes the leaderboard's direct address when its API is enabled", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "index.html"), built);
    expect(writeRoutePages(out)).not.toContain("leaderboard");
    expect(writeRoutePages(out, { leaderboard: true })).toContain("leaderboard");
    expect(titleOf(read(out, "leaderboard.html"))).toBe(pageTitle(pageNames.leaderboard));
  });

  it("carry one title and one description each, however often they are written", () => {
    const { out } = site();
    const routes = writeRoutePages(out, { site: "https://example.org" });
    const first = Object.fromEntries(["index", "404", ...routes].map((route) => [route, read(out, `${route}.html`)]));
    writeRoutePages(out, { site: "https://example.org" });
    for (const [route, html] of Object.entries(first)) {
      expect(read(out, `${route}.html`), route).toBe(html);
      expect(tagsOf(html, /<title>/g), route).toHaveLength(1);
      expect(tagsOf(html, /<meta name="description"/g), route).toHaveLength(1);
      expect(html, route).not.toContain("the template's own");
    }
  });

  it("name themselves and the share picture when the build knows the site's address", () => {
    const { out } = site();
    const routes = writeRoutePages(out, { site: "https://example.org" });
    expect(read(out, "index.html")).toContain('<link rel="canonical" href="https://example.org/" />');
    const course = routes.find((route) => route.startsWith("course/"));
    const page = read(out, `${course}.html`);
    expect(page).toContain(`<link rel="canonical" href="https://example.org/${course}" />`);
    expect(page).toContain(`<meta property="og:url" content="https://example.org/${course}" />`);
    // The site's own picture until the course has one in the build, then the course's.
    expect(page).toContain('<meta property="og:image" content="https://example.org/share.png" />');
    const slug = course.split("/")[1];
    fs.mkdirSync(path.join(out, "share"));
    fs.writeFileSync(path.join(out, "share", `${slug}.png`), "");
    writeRoutePages(out, { site: "https://example.org" });
    const lesson = routes.find((route) => route.startsWith(`${course}/lesson/`));
    for (const route of [course, lesson]) {
      const own = read(out, `${route}.html`);
      expect(own, route).toContain(`<meta property="og:image" content="https://example.org/share/${slug}.png" />`);
      expect(tagsOf(own, /<meta property="og:image:alt" content="Курс «[^"]+" \/>/g), route).toHaveLength(1);
    }
    expect(read(out, "index.html")).toContain('<meta property="og:image" content="https://example.org/share.png" />');
    expect(read(out, "courses.html")).toContain('<meta property="og:image" content="https://example.org/share.png" />');

    // The sitemap lists the index and every address a search engine may keep.
    const listed = tagsOf(read(out, "sitemap.xml"), /<loc>[^<]+<\/loc>/g).map((loc) => loc.slice(5, -6));
    expect(listed).toEqual(["https://example.org/", ...routes.filter((route) => route !== "profile").map((route) => `https://example.org/${route}`)]);
    expect(read(out, "robots.txt")).toContain("Sitemap: https://example.org/sitemap.xml");
  });

  it("keep the visitor's own screen and the «not found» page out of search", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "index.html"), built);
    fs.writeFileSync(path.join(out, "share.png"), "");
    writeRoutePages(out, { site: "https://example.org" });
    for (const name of ["profile.html", "404.html"]) {
      const page = read(out, name);
      expect(page, name).toContain('<meta name="robots" content="noindex" />');
      expect(page, name).not.toContain("canonical");
      expect(page, name).not.toContain("og:");
    }
    expect(titleOf(read(out, "404.html"))).toBe(pageTitle(pageNames.notFound));
    expect(read(out, "courses.html")).not.toContain("noindex");
    expect(read(out, "sitemap.xml")).not.toContain("profile");
  });

  it("stay inside a sub-path, where a robots.txt would not be read", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "index.html"), built);
    fs.writeFileSync(path.join(out, "share.png"), "");
    writeRoutePages(out, { site: "https://example.org/school" });
    expect(read(out, "courses.html")).toContain('<link rel="canonical" href="https://example.org/school/courses" />');
    expect(read(out, "courses.html")).toContain('<meta property="og:image" content="https://example.org/school/share.png" />');
    expect(read(out, "sitemap.xml")).toContain("<loc>https://example.org/school/</loc>");
    expect(fs.existsSync(path.join(out, "robots.txt"))).toBe(false);
  });

  it("are only the fixed screens when no content is built, with no address of their own when the site's is not known", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "index.html"), built);
    expect(writeRoutePages(out)).toEqual(["courses", "programs", "profile", "homestead", "events", "about"]);
    expect(fs.readdirSync(out).sort()).toEqual(["404.html", "about.html", "courses.html", "events.html", "homestead.html", "index.html", "profile.html", "programs.html"]);
    const page = read(out, "courses.html");
    expect(titleOf(page)).toBe(pageTitle(pageNames.courses));
    expect(page).toContain('<meta property="og:title" content="Все курсы" />');
    expect(page).not.toContain("canonical");
    expect(page).not.toContain("og:image");
  });

  it("stop the build when the share picture or the page's title is missing", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "index.html"), built);
    expect(() => writeRoutePages(out, { site: "https://example.org" })).toThrow(/share\.png/);
    expect(() => writeRoutePages(out, { site: "ftp://example.org" })).toThrow(/http/);
    fs.writeFileSync(path.join(out, "index.html"), "<!doctype html><div id=root></div>");
    expect(() => writeRoutePages(out)).toThrow(/<title>/);
  });

  it("write a title or a description with markup in it as text", () => {
    const page = withHead(built, { route: "course/a", name: 'A <b> & "c"', description: "1 < 2 & «3»" });
    expect(titleOf(page)).toBe(`A &lt;b&gt; &amp; &quot;c&quot;\u00A0— Репка`);
    expect(page).toContain('<meta name="description" content="1 &lt; 2 &amp; «3»" />');
  });

  it("leave out a slug that is not a plain file name", () => {
    const content = temp();
    const lesson = (slug) => ({ slug, title: "L", questions: [], theoryCount: 0 });
    const course = (slug) => ({ slug, title: slug, description: "", grades: [], lessons: 3, questions: [] });
    const program = (slug) => ({ slug, title: slug, description: "", grades: [], topics: 0 });
    fs.writeFileSync(path.join(content, "index.json"), JSON.stringify({ courses: [course("maths"), course("../up")], programs: [program("year-8"), program("a/b")] }));
    fs.mkdirSync(path.join(content, "courses"));
    fs.mkdirSync(path.join(content, "programs"));
    fs.writeFileSync(path.join(content, "courses", "maths.json"), JSON.stringify({ modules: [{ lessons: [lesson("one"), lesson("a/b"), lesson("два")] }] }));
    fs.writeFileSync(path.join(content, "programs", "year-8.json"), JSON.stringify({ ...program("year-8"), topics: [] }));
    expect(routesOf(content)).toEqual(["courses", "programs", "profile", "homestead", "events", "about", "program/year-8", "course/maths", "course/maths/lesson/one"]);
  });
});
