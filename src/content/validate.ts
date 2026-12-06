import type { Card, Choice, Course, CourseIndex, CourseSource, CourseSummary, DrillFact, Lesson, LessonStep, LessonSummary, Module, Program, ProgramSection, ProgramSummary, ProgramTopic, Pronunciation, TheoryBlock, TheoryItem } from "./types";

// Validate static JSON before caching it. A stale or incomplete deployment can return
// a different resource at a valid URL. The build sanitizes rich bodies before publication.
type Check = (value: unknown) => boolean;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const string: Check = (value) => typeof value === "string";
const number: Check = (value) => typeof value === "number" && Number.isFinite(value);
const boolean: Check = (value) => typeof value === "boolean";
const list = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const optional = (check: Check): Check => (value) => value === undefined || check(value);
const nullable = (check: Check): Check => (value) => value === null || check(value);
function fields<T extends object>(checks: Record<keyof T, Check>) {
  const entries = Object.entries<Check>(checks);
  return (value: unknown): value is T => record(value) && entries.every(([key, check]) => check(value[key]));
}
const stringList = list(string);
const link = fields({ title: string, url: string });
const practice = optional((value) => value === "recognition" || value === "applied" || value === "reasoning");
const scored = fields({ id: string, points: nullable(number), practice });
const lessonSummary = fields<LessonSummary>({ slug: string, title: string, thumbnail: optional(string), questions: list(scored), theoryCount: number, speakingCount: optional(number), drill: optional(string), untimed: optional(boolean) });
const module = fields<Module>({ slug: string, title: string, lessons: list(lessonSummary) });
const courseFields = { slug: string, title: string, description: string, grades: stringList, cover: nullable(string), coverPicture: optional(string) };
const source = fields<CourseSource>({
  book: fields({ title: string, url: string, author: string, edition: number, year: number, copyright: string, language: string, license: link }),
  sections: list(link),
});
const recording = fields<Pronunciation>({
  word: string, src: string, speaker: string, attribution: string, source: string,
  license: string, licenseUrl: string, changes: optional(string),
});
export const isCourse = fields<Course>({ ...courseFields, modules: list(module), source: optional(source), audioCredits: optional(list(recording)), audioVoice: optional(fields({ attribution: string, source: string, license: string, licenseUrl: string })) });
const step = fields<LessonStep>({ lesson: string, questions: number, drills: optional(number) });
const courseSummary = fields<CourseSummary>({ ...courseFields, subject: optional(string), group: optional(string), lessons: number, questions: stringList, drills: optional(stringList), path: optional(list(step)) });

const programFields = { slug: string, title: string, description: string, grades: stringList };
const programSummary = fields<ProgramSummary>({ ...programFields, topics: number, topicLessons: optional(list(number)) });
const topic = fields<ProgramTopic>({
  slug: string, title: string, section: optional(string), covers: stringList,
  course: optional(fields({ slug: string, lessons: number, firstLesson: string, firstLessonTitle: string })),
});
const section = fields<ProgramSection>({ slug: string, title: string, picture: optional(string) });
export const isProgram = fields<Program>({ ...programFields, sections: list(section), topics: list(topic) });
export const isIndex = fields<CourseIndex>({ courses: list(courseSummary), programs: list(programSummary) });

const item = fields<TheoryItem>({ title: string, text: string, picture: string });
function block(value: unknown): value is TheoryBlock {
  if (!record(value)) return false;
  switch (value.kind) {
    case "steps": case "facts": case "tiles": return string(value.title) && list(item)(value.items);
    case "image": return string(value.html);
    case "says": return string(value.text);
    case "tip": return string(value.text) && string(value.picture);
    case "try": return string(value.title) && string(value.text) && string(value.answer) && nullable(string)(value.picture);
    default: return false;
  }
}
const audioClip = fields({ text: string, src: string });
const fact = fields<DrillFact>({
  prompt: string, promptHtml: optional(string), answer: number, near: optional(list(number)), trap: optional(number),
  terms: optional(list(nullable(number))), hops: optional(stringList), rows: optional((value) => value === 2), marks: optional(list(number)), rule: optional(string),
});
const choice = fields<Choice>({ id: number, label: string, text: string, html: string });
function card(value: unknown): value is Card {
  if (!record(value) || !string(value.id)) return false;
  switch (value.kind) {
    case "theory":
      return string(value.title) && string(value.body) && list(block)(value.blocks) && optional(list(audioClip))(value.audioModels) && optional(audioClip)(value.speakingModel);
    case "question":
      return string(value.body) && (value.answerKind === "single" || value.answerKind === "multi" || value.answerKind === "order") && nullable(number)(value.points) && practice(value.practice)
        && optional(string)(value.focusWord) && optional(audioClip)(value.answerAudio) && optional(audioClip)(value.listening) && boolean(value.hideOptions) && list(choice)(value.choices) && list(number)(value.correct)
        && nullable(string)(value.hint) && nullable(string)(value.explanation);
    case "drill":
      return list(fact)(value.facts) && optional(list(fact))(value.alternateFacts) && optional(boolean)(value.equation) && optional(number)(value.seconds) && optional(boolean)(value.untimed) && optional(list(fact))(value.examples)
        && (value.answerLabels === undefined || (record(value.answerLabels) && Object.values(value.answerLabels).every(string)));
    default:
      return false;
  }
}
const lesson = fields<Lesson>({ slug: string, title: string, cards: list(card), audio: optional(list(fields({ word: string, src: string }))) });
export function isLesson(value: unknown): value is Lesson {
  if (!lesson(value)) return false;
  const drill = value.cards.some((c) => c.kind === "drill");
  return drill ? value.cards.some((c) => c.kind === "theory") : value.cards.some((c) => c.kind === "question");
}
