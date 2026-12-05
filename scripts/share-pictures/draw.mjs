// Draws the pictures of shared links: the site's own (public/share.png) and
// one for each course (public/share/<course>.png). A messenger or a social
// network shows the picture beside a link's title, so a course's link shows
// the course. Each picture is the card page (card.html) in a 1200×630
// window, served by the site's own dev server so that it draws with the
// site's colours and drawings.
//
//   node scripts/share-pictures/draw.mjs            draws what is missing or stale
//   node scripts/share-pictures/draw.mjs --all      draws everything again
//
// The pictures are committed: their type depends on the fonts of the machine
// that draws them.

import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { buildContent } from "../build-content.mjs";
import { COURSE_PICTURES, coursePicture, DRAWN, printsOf, project, readDrawn, SITE_PICTURE, SIZE } from "./cards.mjs";

const all = process.argv.includes("--all");
const publicDir = path.join(project, "public");
const fileOf = (slug) => path.join(publicDir, slug ? coursePicture(slug) : SITE_PICTURE);

// The card page reads the courses as the site does, from the root of its host.
delete process.env.BASE_PATH;
delete process.env.ANALYTICS;
const index = buildContent({ root: path.join(project, "courses"), out: path.join(publicDir, "content"), base: "/" });
const prints = printsOf(index);
const drawn = readDrawn();
const due = Object.keys(prints).filter((slug) => all || drawn[slug] !== prints[slug] || !fs.existsSync(fileOf(slug)));

// Pictures of courses the site no longer has.
fs.mkdirSync(path.join(publicDir, COURSE_PICTURES), { recursive: true });
const kept = new Set(index.courses.map((course) => `${course.slug}.png`));
const gone = fs.readdirSync(path.join(publicDir, COURSE_PICTURES)).filter((name) => !kept.has(name));
for (const name of gone) fs.rmSync(path.join(publicDir, COURSE_PICTURES, name));

if (due.length) {
  const server = await createServer({ root: project, logLevel: "warn", server: { host: "127.0.0.1", port: 4176 } });
  await server.listen();
  const browser = await chromium.launch();
  try {
    const { port } = server.httpServer.address();
    const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
    for (const slug of due) {
      await page.goto(`http://127.0.0.1:${port}/scripts/share-pictures/card.html${slug ? `?course=${encodeURIComponent(slug)}` : ""}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === "true" || document.documentElement.dataset.problem, null, { timeout: 30_000 });
      const problem = await page.evaluate(() => document.documentElement.dataset.problem);
      if (problem) throw new Error(`share pictures: ${slug || "the site"}: ${problem}`);
      fs.writeFileSync(fileOf(slug), await page.screenshot());
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

// Sorted, so the note reads the same whatever the order of the courses.
fs.writeFileSync(DRAWN, `${JSON.stringify(Object.fromEntries(Object.entries(prints).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
console.log(`share pictures: ${due.length} drawn${gone.length ? `, ${gone.length} removed` : ""}, ${Object.keys(prints).length} in all`);
