// The shape of the course and program files the content build writes (scripts/build-content.mjs).

export type Choice = { id: number; label: string; text: string; html: string };

/** A drawing with a title and, for most, a line under it. */
export type TheoryItem = { picture: string; title: string; text: string };

/** One piece of a theory card, in the order the card shows them. */
export type TheoryBlock =
  | { kind: "says"; text: string }
  | { kind: "steps" | "facts" | "tiles"; title: string; items: TheoryItem[] }
  | { kind: "image"; html: string }
  | { kind: "try"; title: string; text: string; answer: string; picture: string | null }
  | { kind: "tip"; picture: string; text: string };

/** A theory card: a body, blocks, or both; `body` is empty when the card is blocks alone. */
export type AudioClip = { text: string; src: string };
export type TheoryCard = { speakingModel?: AudioClip; audioModels?: AudioClip[]; id: string; kind: "theory"; title: string; body: string; blocks: TheoryBlock[] };

export type QuestionCard = {
  id: string;
  kind: "question";
  answerKind: "single" | "multi" | "order";
  body: string;
  focusWord?: string;
  answerAudio?: AudioClip;
  listening?: AudioClip;
  /** The options stay hidden until the learner asks for them. */
  hideOptions: boolean;
  points: number | null;
  practice?: "recognition" | "applied" | "reasoning";
  choices: Choice[];
  /** Ids of the right options. */
  correct: number[];
  hint: string | null;
  explanation: string | null;
};

/**
 * `near` holds likely wrong answers for the game to pick from; `trap`, when present, is always offered.
 * A row of numbers has `terms`, with `null` where the answer goes. Once it is answered the game draws
 * `hops`, the step from each term to the next (with `rows: 2`, to the next but one: two rows in turn),
 * outlines the terms at `marks` and tells the `rule`.
 */
export type DrillFact = {
  prompt: string; promptHtml?: string; answer: number; near?: number[]; trap?: number;
  terms?: (number | null)[]; hops?: string[]; rows?: 2; marks?: number[]; rule?: string;
};
export type DrillCard = {
  id: string;
  kind: "drill";
  facts: DrillFact[];
  alternateFacts?: DrillFact[];
  answerLabels?: Record<number, string>;
  equation?: boolean;
  /** Seconds per question; the default is DRILL_SECONDS. */
  seconds?: number;
  /** A game without a countdown: a wrong answer stays in view until the learner goes on. */
  untimed?: boolean;
  /** Solved rows for the lesson's first card, where a timed drill has its table. */
  examples?: DrillFact[];
};

export type Card = TheoryCard | QuestionCard | DrillCard;
export type Pronunciation = {
  word: string; src: string; speaker: string; attribution: string; source: string;
  license: string; licenseUrl: string; changes?: string;
};
export type Lesson = { slug: string; title: string; cards: Card[]; audio?: Pick<Pronunciation, "word" | "src">[] };
/** Course outlines carry only the fields needed for navigation, progress and legacy XP. */
export type LessonSummary = {
  slug: string;
  title: string;
  thumbnail?: string;
  questions: Pick<QuestionCard, "id" | "points" | "practice">[];
  theoryCount: number;
  speakingCount?: number;
  drill?: string;
  /** The lesson's game has no countdown. */
  untimed?: boolean;
};
export type Module = { slug: string; title: string; lessons: LessonSummary[] };

type ReferenceLink = { title: string; url: string };

export type CourseSource = {
  book: ReferenceLink & {
    author: string;
    edition: number;
    year: number;
    copyright: string;
    language: string;
    license: ReferenceLink;
  };
  sections: ReferenceLink[];
};

export type Course = {
  slug: string;
  title: string;
  description: string;
  cover: string | null;
  coverPicture?: string;
  grades: string[];
  modules: Module[];
  source?: CourseSource;
  audioCredits?: Pronunciation[];
  audioVoice?: Pick<Pronunciation, "attribution" | "source" | "license" | "licenseUrl">;
};

export type CourseSummary = {
  slug: string;
  title: string;
  description: string;
  cover: string | null;
  coverPicture?: string;
  grades: string[];
  /** The subject the course list files the course under, «math» or «english». */
  subject?: string;
  /** The title of the pack of several courses this one belongs to; the course list folds them under it. */
  group?: string;
  lessons: number;
  /** Ids of every question of the course, for its progress. */
  questions: string[];
  /** Ids of repeatable games whose best score counts towards progress. */
  drills?: string[];
  /** The lessons in order, so the course list can lead straight into the next one. */
  path?: LessonStep[];
};

/** A lesson of a course summary: its slug, and how many of the course's `questions` and `drills`, taken in order, are its own. */
export type LessonStep = { lesson: string; questions: number; drills?: number };

/** A part of the subject a program's topics belong to, «Алгебра» or «Геометрия», and the built-in drawing it is told by. */
export type ProgramSection = { slug: string; title: string; picture?: string };

/** A topic of a program, the slug of its section, when it has one, and the points it covers; the list may be empty. */
export type ProgramTopic = {
  slug: string; title: string; section?: string; covers: string[];
  course?: { slug: string; lessons: number; firstLesson: string; firstLessonTitle: string };
};

/** The main topics of a school year in teaching order. */
export type Program = { slug: string; title: string; description: string; grades: string[]; sections: ProgramSection[]; topics: ProgramTopic[] };

export type ProgramSummary = Omit<Program, "topics" | "sections"> & {
  /** How many topics the program has. */
  topics: number;
  topicLessons?: number[];
};

export type CourseIndex = { courses: CourseSummary[]; programs: ProgramSummary[] };

export const isQuestion = (card: Card): card is QuestionCard => card.kind === "question";
export const questionsOf = (lesson: Lesson): QuestionCard[] => lesson.cards.filter(isQuestion);
export const drillOf = (lesson: Lesson) => lesson.cards.find((card) => card.kind === "drill");
export const lessonsOf = (course: Course): LessonSummary[] => course.modules.flatMap((m) => m.lessons);
