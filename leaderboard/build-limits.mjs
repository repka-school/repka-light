import fs from "node:fs";
import path from "node:path";
import { buildContent } from "../scripts/build-content.mjs";
import { taskXp } from "../src/store/xp.ts";
import { DRILL_ROUNDS } from "../src/lesson/drill.ts";

// The most XP each card can give: a task once in all, a timed game in one of
// the learner's days.
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public/content");
const index = buildContent({ root: path.join(root, "courses"), out });
const tasks = {};
const drills = {};
for (const { slug } of index.courses) {
  const course = JSON.parse(fs.readFileSync(path.join(out, "courses", slug + ".json"), "utf8"));
  for (const { lessons } of course.modules) {
    for (const { questions, drill } of lessons) {
      for (const card of questions) tasks[card.id] = taskXp(card.points, "first", card.practice);
      if (drill) drills[drill] = DRILL_ROUNDS;
    }
  }
}
fs.writeFileSync(path.join(import.meta.dirname, "limits.json"), JSON.stringify({ tasks, drills }));
