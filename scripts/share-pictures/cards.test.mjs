import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { buildContent } from "../build-content.mjs";
import { COURSE_PICTURES, coursePicture, printsOf, project, readDrawn, SITE_PICTURE, SIZE } from "./cards.mjs";

const redraw = "run `make share-pictures` and commit what it writes";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "share-"));
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

/** The size a PNG file says it has. */
function sizeOf(file) {
  const head = fs.readFileSync(file).subarray(0, 24);
  expect(head.subarray(1, 4).toString("latin1"), file).toBe("PNG");
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

describe("the pictures of shared links", () => {
  const index = buildContent({ root: path.join(project, "courses"), out: path.join(temp, "content") });
  const publicDir = path.join(project, "public");

  it("show every course as it is now, and the site", () => {
    const stale = Object.entries(printsOf(index)).filter(([slug, print]) => readDrawn()[slug] !== print).map(([slug]) => slug || "the site");
    expect(stale, `pictures that no longer show their course: ${redraw}`).toEqual([]);
  });

  it("are a file of the right size for the site and for each course, and for nothing else", () => {
    expect(sizeOf(path.join(publicDir, SITE_PICTURE))).toEqual(SIZE);
    for (const course of index.courses) {
      const file = path.join(publicDir, coursePicture(course.slug));
      expect(fs.existsSync(file), `${course.slug} has no picture: ${redraw}`).toBe(true);
      expect(sizeOf(file), course.slug).toEqual(SIZE);
    }
    expect(fs.readdirSync(path.join(publicDir, COURSE_PICTURES)).sort(), `a picture of a course the site does not have: ${redraw}`).toEqual(index.courses.map((course) => `${course.slug}.png`).sort());
    expect(Object.keys(readDrawn()).sort()).toEqual(["", ...index.courses.map((course) => course.slug)].sort());
  });
});
