// What an address is called outside its own screen: in the browser's tab, in
// a search result and in the preview of a shared link. A screen sets the
// tab's title from here, and the build writes the same words into the file
// of each address (scripts/route-pages.mjs), so the two always agree.
//
// The build script loads this file as it is, so it imports nothing but the
// plural forms, and that by a relative path with its extension.
import { count } from "../ui/i18n/plural.ts";

export const SITE_NAME = "Репка";
// A no-break space keeps the dash on the line of «Репка», as Russian typesetting wants.
/** The index page's heading and title, and the site's name in a preview. */
export const SITE_TITLE = "Репка\u00A0— тренажёр для школьников";
export const SITE_DESCRIPTION = "Репка\u00A0— тренажёр для школьников: школьные и олимпиадные задачи короткими уроками. Ответ проверяется сразу, заниматься можно без регистрации.";
/**
 * The picture of a shared link (scripts/share-pictures): the words on the
 * site's own, and what a picture shows, for those who cannot see it. A course
 * has a picture of its own, with its title on it.
 */
export const SHARE_PICTURE = {
  heading: "Тренажёр для школьников",
  line: "Школьные и олимпиадные задачи короткими уроками. Без регистрации.",
  alt: "Репка\u00A0— тренажёр для школьников. Огород с домиком и репкой на грядке.",
  courseAlt: (title: string) => `Курс «${title}». Репка\u00A0— тренажёр для школьников.`,
} as const;

export const taskForms = ["задание", "задания", "заданий"] as const;
export const theoryForms = ["теория", "теории", "теорий"] as const;
export const lessonForms = ["урок", "урока", "уроков"] as const;
const speakingForms = ["устная карточка", "устные карточки", "устных карточек"] as const;

/** «2 класс», «2–4 класс», or nothing when no grade is named. */
export const gradesLine = (grades: readonly string[]) => (grades.length === 0 ? "" : grades.length === 1 ? `${grades[0]} класс` : `${grades[0]}–${grades[grades.length - 1]} класс`);

/** What a lesson holds: «2 теории, 7 заданий». */
export const lessonCounts = (theory: number, questions: number, speaking = 0) =>
  [theory && count(theory, theoryForms), count(questions, taskForms), speaking && count(speaking, speakingForms)].filter(Boolean).join(", ");

/** What a lesson that is a game holds, as the course page says it. */
export const drillMeta = { timed: "Таблица и игра на время", untimed: "Примеры и игра" } as const;

/** The screens with a fixed address, by the name each has in a tab. */
export const pageNames = {
  courses: "Все курсы",
  programs: "Программы",
  profile: "Мой профиль",
  events: "События",
  leaderboard: "Рейтинг по опыту",
  homestead: "Мой огород",
  notFound: "Страница не найдена",
  about: "Данные и лицензии",
} as const;

/** A lesson's name in a tab: its own title, then its course's. */
export const lessonName = (lesson: string, course: string) => `${lesson} · ${course}`;
/** A program's name in a tab; a course of the same title is told apart by it. */
export const programName = (title: string) => `Программа «${title}»`;

/** The tab's title: the screen's name, then the site's. Without a name it is the index page's. */
export const pageTitle = (name?: string) => (name ? `${name}\u00A0— ${SITE_NAME}` : SITE_TITLE);

const sentence = (text: string) => {
  const trimmed = text.trim();
  return !trimmed || /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** A program's description is at most this long: a preview shows about as much. */
const PROGRAM_LIMIT = 300;

/** «Темы: …» with as many whole names as fit in `room`, and «…» when some are left out; nothing when not one fits. */
function topicsLine(topics: readonly string[], room: number) {
  let line = "";
  for (const [i, topic] of topics.entries()) {
    const next = line ? `${line}; ${topic}` : `Темы: ${topic}`;
    // The end mark: a full stop after the last name, «…» in place of the names left out.
    if (next.length + 1 > room) return line && `${line}; …`;
    line = next;
    if (i === topics.length - 1) return sentence(line);
  }
  return line;
}

export const descriptions = {
  courses: "Все курсы Репки: школьные и олимпиадные задачи короткими уроками. Начать можно сразу, без регистрации.",
  programs: "Программы Репки: главные темы учебного года по порядку.",
  profile: SITE_DESCRIPTION,
  events: "Постоянные события Репки.",
  leaderboard: "Рейтинг участников Репки по заработанному опыту за день, неделю и месяц.",
  homestead: "Огород Репки: здесь из семечка растёт репка. Для роста нужен опыт, а его дают за решённые задачи.",
  notFound: SITE_DESCRIPTION,
  about: "Где Репка хранит прогресс, что уходит в рейтинг и статистику, и на каких условиях можно брать задания и код.",

  /** A course's own words, then how much there is of it: «… 2 класс · 35 уроков · 195 заданий.» */
  course: (course: { description: string; grades: readonly string[]; lessons: number; questions: number }) =>
    [sentence(course.description), sentence([gradesLine(course.grades), count(course.lessons, lessonForms), course.questions ? count(course.questions, taskForms) : ""].filter(Boolean).join(" · "))].filter(Boolean).join(" "),

  /** Which lesson it is, whose, and what it holds. */
  lesson: (course: string, title: string, lesson: { theoryCount: number; questions: number; speakingCount?: number; drill?: boolean; untimed?: boolean }) =>
    lesson.drill
      ? `Урок «${title}» курса «${course}»: ${lowerFirst(lesson.untimed ? drillMeta.untimed : drillMeta.timed)}.`
      : `Урок «${title}» курса «${course}»: ${lessonCounts(lesson.theoryCount, lesson.questions, lesson.speakingCount)}. Ответ проверяется сразу, после ошибки есть подсказка и вторая попытка.`,

  /** A program's own words, then its topics by name, as many as fit. */
  program: (program: { description: string; topics: readonly string[] }) => {
    const own = sentence(program.description);
    return [own, topicsLine(program.topics, PROGRAM_LIMIT - own.length - 1)].filter(Boolean).join(" ");
  },
};
