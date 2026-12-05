import { describe, expect, it } from "vitest";
import { identifyWith, track, type LessonEvent } from "@/analytics";

const start: LessonEvent = { event: "lesson_start", course: "c", lesson: "l", lesson_kind: "cards", mode: "new" };

describe("track", () => {
  it("pushes the event to dataLayer, making the layer if the tag script has not", () => {
    const target: { dataLayer?: object[] } = {};
    track(start, target, true);
    expect(target.dataLayer).toEqual([start]);
  });

  it("pushes nothing in a build without analytics", () => {
    const target: { dataLayer?: object[] } = {};
    track(start, target, false);
    expect(target.dataLayer).toBeUndefined();
  });

  it("names the learner in each event once an id source is given", () => {
    const target: { dataLayer?: object[] } = {};
    identifyWith(() => "0190e1f2-0000-7000-8000-000000000000");
    track(start, target, true);
    identifyWith(() => undefined);
    expect(target.dataLayer).toEqual([{ ...start, learner_id: "0190e1f2-0000-7000-8000-000000000000" }]);
  });
});
