// Every user-visible string. The interface is in Russian.
import { count } from "@/ui/i18n/plural";
import { drillMeta, gradesLine, lessonCounts, lessonForms, pageNames, SITE_TITLE, taskForms } from "@/content/head";
import { DRILL_ROUNDS } from "@/lesson/drill";
import { STEADY_LEVEL } from "@/store/xp";

const taskOfForms = ["задания", "заданий", "заданий"] as const;
const lessonOfForms = ["урока", "уроков", "уроков"] as const;
const courseForms = ["курс", "курса", "курсов"] as const;
const topicForms = ["тема", "темы", "тем"] as const;

const amount = (n: number) => n.toLocaleString("ru-RU");

function drillDuration(tenths: number) {
  const minutes = Math.floor(tenths / 600);
  const seconds = amount((tenths % 600) / 10);
  return minutes ? `${minutes} мин ${seconds} с` : `${seconds} с`;
}

export const t = {
  brand: "репка",
  brandLabel: "Репка — на главную",
  brandNote: "Растём с каждой задачей",
  leaderboard: {
    title: pageNames.leaderboard, period: "Период рейтинга", day: "День", week: "Неделя", month: "Месяц",
    current: { day: "Сегодня", week: "Эта неделя", month: "Этот месяц" },
    previous: { day: "Вчера", week: "Прошлая неделя", month: "Прошлый месяц" },
    results: "Выбор результатов", winner: "Победитель",
    noWinner: "За этот период никто не набрал XP. Победителя нет.",
    medal: ["Золотая медаль", "Серебряная медаль", "Бронзовая медаль"],
    place: (n: number) => `${n}-е место`,
    empty: "За этот период ещё никто не набрал XP.", unavailable: "Не удалось загрузить рейтинг.",
    invite: "Новые XP, аватар и рамка идут в рейтинг под игровым именем. Имя появится с первым XP.",
    takePart: "Участвовать в рейтинге",
    left: "XP, аватар и рамка в рейтинг не отправляются.",
    decline: "Не участвовать", leave: "Выйти из рейтинга", stay: "Остаться", you: " (ты)",
    leaveTitle: "Выйти из рейтинга?",
    leaveText: (name: string) => `Игровое имя ${name} и все твои XP в рейтинге будут удалены, вернуть их нельзя. Если решишь участвовать снова, получишь новое имя и начнёшь с нуля. Прогресс и опыт в этом браузере останутся.`,
    declineTitle: "Не участвовать в рейтинге?",
    declineText: "XP, аватар и рамка не будут отправляться в рейтинг. XP, заработанные без участия, в рейтинг уже не попадут.",
    joined: (name: string) => `Другие видят тебя под игровым именем ${name}. Новые XP идут в рейтинг.`,
    pending: "Есть XP в очереди на отправку.", changeFailed: "Не удалось сохранить участие. Попробуй ещё раз.",
  },
  memoryOnly: "Браузер не может сохранить изменения. Перед выходом или обновлением страницы скачай копию прогресса.",
  fileUnavailable: "Файл прогресса недоступен. Перед выходом или обновлением страницы скачай копию прогресса.",
  /** The page «Данные и лицензии» (src/screens/AboutScreen.tsx), linked from every footer. */
  about: {
    title: pageNames.about,
    storageHeading: "Где хранится прогресс",
    storage: "Прогресс, профиль и огород хранятся только в этом браузере. Чтобы перенести их на другое устройство или не потерять при очистке браузера, скачай файл на странице",
    storageFile: "Прогресс, профиль и огород сохраняются в локальный файл.",
    boardHeading: "Рейтинг",
    board: "Пока ты участвуешь в рейтинге, новые XP, аватар и рамка отправляются в него под игровым именем. Выйти из него можно на странице",
    /** Shown only in a build that loads the analytics scripts. */
    analyticsHeading: "Статистика",
    analytics: "Сайт считает посещения и пройденные уроки под случайным номером профиля, без имени: Google Analytics, Cloudflare.",
    licenseHeading: "Лицензии",
    contentLicense: "Задания и иллюстрации",
    codeLicense: "код",
    reportHeading: "Нашли ошибку?",
    report: "Напиши о ней на GitHub: ссылка «Сообщить об ошибке» есть внизу каждой страницы и под каждым заданием.",
  },
  /** Under the profile's progress heading: where it is kept. */
  storageNote: "Прогресс хранится только в этом браузере.",
  storageFileNote: "Прогресс хранится в локальном файле.",
  /** The link to a new GitHub issue (src/report.ts), in the footer and under a lesson's card. */
  report: {
    link: "Сообщить об ошибке",
    linkNote: "откроется GitHub",
    title: "Ошибка на сайте",
    taskTitle: (n: number) => `Ошибка в задании ${n}`,
    pageLine: (page: string) => `Страница: ${page}`,
    taskLine: (n: number, id: string) => `Задание ${n} (${id})`,
    prompt: "Что не так:",
  },
  loading: "Загружаем…",
  loadError: "Не удалось загрузить страницу.",
  retry: "Попробовать снова",
  notFound: "Такой страницы нет.",
  toCatalog: "Ко всем курсам",
  close: "Закрыть",

  listenToCue: "Послушать реплику",
  hearModel: "Послушать образец",
  hearModelAgain: "Послушать ещё раз",
  retrySpeaking: "Сказать ещё раз",
  modelAudio: "Послушай и повтори",
  readCue: "Прочитать реплику",
  audioCredits: "Источники и лицензии аудиозаписей",
  replay: "Повторить",
  listen: "Послушать",
  audioError: "Не удалось воспроизвести запись. Попробуй ещё раз.",
  wordBank: "Слова для фразы",
  sentence: "Твоя фраза",
  pickWords: "Нажимай на слова по порядку. Нажми ещё раз, чтобы убрать слово.",
  emptySentence: "Здесь появится твоя фраза",
  navEvents: pageNames.events,
  navLeaderboard: "Рейтинг",
  navCourses: "Курсы",
  navHomestead: "Огород",

  // The index page. Its words address no one, so a parent and a child read them alike.
  landingEyebrow: "ШКОЛЬНЫЕ И ОЛИМПИАДНЫЕ ЗАДАЧИ · БЕЗ РЕГИСТРАЦИИ",
  landingTitle: SITE_TITLE,
  landingLead: "Курсы со школьными и олимпиадными задачами. Уроки короткие, ответ проверяется сразу, а после ошибки есть подсказка и вторая попытка.",
  landingStart: "Начать заниматься",
  landingContinue: "Продолжить",
  landingAll: "Все курсы",
  landingCurrent: (title: string) => `Начатый курс: «${title}»`,
  landingNote: "Начать можно сразу. Результаты сохраняются в этом браузере.",
  landingSubjects: "Предметы",
  /** What there is to practise: «3 курса · 48 заданий · 6 уроков · 2–4 класс»; a single course is not counted. */
  landingReach: (courses: number, tasks: number, lessons: number, grades: string[]): string =>
    [courses > 1 ? count(courses, courseForms) : "", tasks ? count(tasks, taskForms) : "", count(lessons, lessonForms), gradesLine(grades)].filter(Boolean).join(" · "),
  landingGardenTitle: "От семечка до репки",
  landingGardenText: "В своём огороде можно посадить семечко и вырастить репку. Для роста нужен опыт, а его дают за решённые задачи.",
  landingGardenOpen: "Открыть огород",
  landingStepsTitle: "Как проходит урок",
  landingSteps: [
    { title: "Короткие уроки", text: "В уроке — короткое объяснение и несколько заданий на одну тему." },
    { title: "Две попытки", text: "Ответ проверяется сразу. После ошибки появляется подсказка, и можно ответить ещё раз." },
    { title: "Разбор решений", text: "В конце урока видно, какие задания получились, и к каждому можно открыть решение." },
    { title: "Прогресс сохраняется", text: "Результаты хранятся в этом браузере. После урока ошибки можно решить заново — остальное останется решённым." },
  ],
  // The sample tasks beside it.
  samplesCaption: "Пример задания",
  samplesTrack: "Примеры заданий",
  samplesRole: "карусель",
  sampleRole: "пример",
  samplesPause: "Остановить примеры",
  samplesPlay: "Листать примеры",
  samplesDots: "Выбор примера",
  sampleLetters: ["А", "Б", "В", "Г", "Д"] as const,

  catalogTitle: pageNames.courses,
  catalogIntro: "Выбери курс и решай задачи урок за уроком. Прогресс сохраняется сам.",
  openCourse: "Открыть курс",
  continueCourse: "Продолжить",
  startedCourses: "Начатые курсы",
  /** Under the first few started courses, when there are more. */
  startedAll: (n: number) => `Показать все начатые · ${n}`,
  startedFewer: "Свернуть",
  finishedCourses: "Пройденные курсы",
  /** The subjects the course list files courses under, by their key in the course files. */
  subject: (key: string) => (({ math: "Математика", english: "Английский язык" }) as Record<string, string>)[key] ?? (key ? key : "Другое"),
  filterSubject: "Предмет",
  filterGrade: "Класс",
  allGrades: "Все классы",
  allSubjects: "Все предметы",
  gradeName: (grade: string) => `${grade} класс`,
  /** Under a pack's title in the course list: «5 курсов · 1–3 класс». */
  groupMeta: (courses: number, grades: string[]) => [count(courses, courseForms), gradesLine(grades)].filter(Boolean).join(" · "),
  /** On a pack's card, once the learner has started some of its courses. */
  groupStarted: (started: number, courses: number) => `Начато ${started} из ${courses}`,
  courseFinished: "Пройден",
  tasks: (n: number) => count(n, taskForms),
  lessonsCount: (n: number) => count(n, lessonForms),
  grades: gradesLine,
  progressLabel: (title: string) => `Прогресс по курсу «${title}»`,
  /** Answered tasks of all, and how many of them went right on the first try when that is not all of them. */
  progressLine: (answered: number, total: number, first: number) => `${answered} из ${count(total, taskOfForms)}${first < answered ? ` · ${first} с первого раза` : ""}`,

  // The switch between the two lists, and the programs.
  listSwitchLabel: "Курсы и программы",
  switchCourses: "Курсы",
  switchPrograms: "Программы",
  programsTitle: pageNames.programs,
  programsIntro: "Программа\u00A0— это главные темы учебного года по порядку.",
  programsEmpty: "Программ пока нет.",
  programEyebrow: "ПРОГРАММА",
  topicsCount: (n: number) => count(n, topicForms),
  /** Under the number of topics in a program's ring. */
  programPlanned: "в плане",
  inProgram: "в программе",
  openProgram: "Открыть программу",
  programNoLessons: "Уроков пока нет",
  programPlanText: "Это план программы. Открой тему и посмотри, что в неё входит.",
  programTopics: "Темы программы",
  openPlan: "Посмотреть план",

  courseEyebrow: "КУРС",
  courseSource: "Источник курса",
  courseEdition: (edition: number, year: number) => `${edition}-е издание, ${year}`,
  courseAdaptation: "Русская адаптация Repka по лицензии",
  courseNextNew: "С чего начать",
  courseNextStarted: "Твой прогресс",
  courseNextDone: "Курс пройден!",
  lessonCounts,
  lessonProgress: (done: number, total: number) => `${done} из ${total}`,
  lessonFinished: "Пройден",
  startLesson: "Начать урок",
  continueLesson: "Продолжить",
  repeatLesson: "Повторить",

  drill: {
    title: "Игра на время",
    untimedTitle: "Игра",
    next: "К игре",
    start: "Начать игру",
    replay: "Играть ещё",
    instructions: (rounds: number, seconds: number) => `${count(rounds, taskForms)} за игру. Ответь верно за ${seconds} секунд, чтобы получить 1 XP. За день одна игра даёт не больше ${rounds} XP. Когда время выйдет, можно ответить для тренировки.`,
    untimedInstructions: (rounds: number) => `${count(rounds, taskForms)} за игру, время не ограничено. Каждый верный ответ даёт 1 XP. За день одна игра даёт не больше ${rounds} XP.`,
    controls: "Выбери один из трёх ответов или нажми 1, 2 или 3.",
    /** After a wrong answer in a game without a countdown, the rule stays in view until this is pressed. */
    onward: "Дальше",
    /** A row of numbers read aloud: the place of the number asked for. */
    gap: "пропуск",
    time: (seconds: number) => `${seconds} с`,
    remaining: "Время на ответ",
    timeUp: "Время вышло. Выбери ответ, чтобы продолжить.",
    lateAnswer: "Время вышло — 0 XP.",
    correct: "Верно!",
    wrong: (answer: string) => `Верный ответ — ${answer}.`,
    result: "Результат игры",
    totalTime: (tenths: number) => `Время на ответы — ${drillDuration(tenths)}.`,
    /** How a finished game stands against the best one before it: a higher score is the record, and among equal scores the faster game. */
    record: (score: number, rounds: number, tenths: number | undefined, previous?: { score: number; tenths?: number }) => {
      if (!previous) return "Первый рекорд!";
      if (score > previous.score) return `Новый рекорд! Раньше было ${previous.score} из ${rounds}.`;
      const best = previous.tenths;
      if (score < previous.score) return `Рекорд — ${previous.score} из ${rounds}${best === undefined ? "" : ` (${drillDuration(best)})`}.`;
      if (best === undefined || tenths === undefined || tenths === best) return "Личный рекорд повторён!";
      const difference = drillDuration(Math.abs(tenths - best));
      return tenths < best
        ? `Новый рекорд! На ${difference} быстрее прежнего (${drillDuration(best)}).`
        : `Рекорд — ${drillDuration(best)}. В этот раз на ${difference} дольше.`;
    },
    score: (correct: number, rounds: number) => `Верных ответов — ${correct} из ${rounds}`,
    /** What the game added, and what the same game had already given today when that kept some of it back. */
    xp: (gained: number, paidToday: number, rounds: number) => {
      if (paidToday === 0) return `+${gained} XP`;
      if (gained > 0) return `+${gained} XP. Сегодня эта игра уже дала ${paidToday} XP.`;
      return paidToday >= rounds
        ? `Сегодня эта игра уже дала ${paidToday} XP — больше за день не бывает.`
        : `Сегодня эта игра уже дала ${paidToday} XP. Больше будет за результат выше.`;
    },
    lessonMeta: drillMeta.timed,
    untimedLessonMeta: drillMeta.untimed,
    best: (score: number, rounds: number, bestTime?: number) => {
      const result = `Лучший результат — ${score} из ${rounds}`;
      return bestTime === undefined ? result : `${result} (${drillDuration(bestTime)})`;
    },
    progress: (played: number, total: number, perfect: number) => `${played} из ${count(total, lessonOfForms)} сыграно · ${perfect} без ошибок`,
    saved: (total: number) => `Уроков с результатом игры — ${total}.`,
  },

  backToCourse: "К курсу",
  theory: "Теория",
  theoryRule: "Правило",
  theoryWarning: "Предупреждение",
  theoryNext: "Дальше",
  theoryTry: "Попробуй",
  theoryShowAnswer: "Показать ответ",
  theoryHideAnswer: "Скрыть ответ",
  theorySolution: "Решение",
  theoryShowSolution: "Показать решение",
  theoryHideSolution: "Скрыть решение",
  theoryScreens: "Экраны карточки",
  theoryScreen: (n: number, total: number) => `Экран ${n} из ${total}`,
  theoryReadFirst: "Сначала пролистай все экраны",
  theoryWhole: "Вся карточка",
  theoryPreviousScreen: "Предыдущий экран",
  theoryFollowingScreen: "Следующий экран",
  question: (n: number) => `Задание ${n}`,
  cardPosition: (n: number, total: number) => `Карточка ${n} из ${total}`,
  cardsDone: (n: number, total: number) => `Пройдено ${n} из ${total}`,
  cardsDoneShort: (n: number) => `Пройдено ${n}`,
  navigation: "Задания урока",
  questionJump: "Номера заданий",
  choose: "Выбери ответ",
  chooseAll: "Выбери все верные ответы",
  sameSet: "Такой ответ уже был. Измени выбор.",
  revealOptions: "Показать варианты",
  submit: "Проверить ответ",
  submitAgain: "Проверить ещё раз",
  next: "Следующее задание",
  results: "Посмотреть результат",
  tryAgain: "Попробуй ещё раз.",
  hint: "Подсказка",
  solution: "Разбор решения",
  noExplanation: "У этого задания пока нет объяснения.",
  correct: "Верно! Отличный шаг вперёд.",
  incorrect: "Неверно. Разберёмся вместе.",
  right: "Верно",
  rightSecond: "Верно со второй попытки",
  incorrectStatus: "Неверно",
  waitingStatus: "Ещё одна попытка",
  unanswered: "Без ответа",
  choiceMine: "твой ответ",
  choiceRight: "верно",
  choiceWrong: "неверно",
  yourAnswer: (l: string) => `Твой ответ: ${l}`,
  yourAnswers: (first: string, second: string) => `Твои ответы: ${first}, затем ${second}`,
  correctAnswer: (l: string) => `Правильный ответ: ${l}`,
  labelSet: (...labels: string[]) => (labels.length < 2 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} и ${labels[labels.length - 1]}`),
  optionsLabel: "Варианты ответа",

  lessonDone: "Урок пройден",
  lessonDoneText: "Вот что получилось в заданиях урока. Разбери ошибки — так они запомнятся.",
  lessonPerfect: "Отлично!",
  lessonPerfectText: "Все задания урока решены с первой попытки.",
  score: (n: number, total: number) => `${n} из ${total}`,
  scoreLabel: "с первой попытки",
  legendFirst: "С первой попытки",
  legendSecond: "Со второй попытки",
  legendWrong: "Не получилось",
  secondShort: "Со второй",
  review: "Разберём задания",
  reviewHint: "Открой задание, чтобы увидеть ответ и решение.",
  nextLesson: "Следующий урок",
  againLesson: "Повторить урок",
  retryMistakes: "Решить ошибки заново",

  // Experience and levels: the header's badge and what a lesson adds.
  level: (n: number) => `Уровень ${n}`,
  levelLabel: (n: number) => `Уровень ${n}, твой опыт`,
  xpAmount: (n: number) => `${amount(n)} опыта`,
  xpGain: (n: number) => `+${amount(n)} опыта`,
  levelProgressLabel: "Опыт до следующего уровня",
  levelProgress: (earned: number, needed: number) => `${amount(earned)} из ${amount(needed)}`,
  levelRemaining: (n: number) => `До следующего уровня\u00A0— ${amount(n)} опыта.`,
  levelHow: "Как растёт уровень?",
  levelRules: [
    "На каждом задании написано, сколько опыта оно даёт: чем сложнее задание, тем больше.",
    "Верный ответ с первой попытки приносит весь опыт, со второй\u00A0— половину.",
    "Задание с ошибкой можно решить заново и получить остальной опыт. За повтор решённого задания опыт не добавляется.",
    `В игре на время каждый верный ответ даёт 1 XP. За день одна игра даёт не больше ${DRILL_ROUNDS} XP: повторная игра добавляет только за результат выше прежнего.`,
    `Первые уровни идут быстрее: каждый следующий требует чуть больше опыта. После ${STEADY_LEVEL}-го уровня все уровни требуют одинаково.`,
    "Опыт можно тратить в огороде: на семечки и на рост репок. Уровень от этого не уменьшается.",
    "Опыт хранится в этом браузере и остаётся после сброса прогресса.",
  ],
  /** In the level's panel: the experience left to spend, and the way to where it is spent. */
  xpFree: (n: number) => `Свободно для огорода: ${amount(n)} опыта`,
  toHomestead: "В огород",
  levelNew: (n: number) => `Новый уровень: ${n}`,
  lessonXp: (n: number) => `За урок: +${amount(n)} опыта`,

  profileEyebrow: "ПРОФИЛЬ",
  profileTitle: pageNames.profile,
  profileLabel: (name: string) => `${name}, профиль`,
  guest: "Гость",
  nickname: "Никнейм",
  nicknameHint: "Придуманное имя, до 32 символов. Его видно в шапке сайта.",
  pictureLegend: "Картинка",
  frameLegend: "Рамка",
  progressHeading: "Прогресс",
  solvedTotal: (n: number) => (n === 0 ? "Пока нет решённых заданий." : `Сохранено результатов: ${n}.`),
  resetProgress: "Сбросить прогресс",
  resetTitle: "Сбросить весь прогресс?",
  resetText: "Результаты всех заданий и игр будут удалены из этого браузера. Профиль, опыт, уровень и огород останутся.",
  resetConfirm: "Сбросить",
  resetCancel: "Отмена",
  resetDone: "Прогресс сброшен.",
  resetFailed: "Не удалось сохранить сброс. Прежние результаты остались на месте.",
  gardenText: (changed: boolean) => (changed ? "Огород можно начать заново." : "Огород пока как в самом начале."),
  gardenReset: "Начать огород заново",
  gardenResetTitle: "Начать огород заново?",
  gardenResetText: "Огород станет таким, как в самом начале: маленький участок, дом, грядка и куст. Всё, что уже открыто по уровню, будет ждать на складе. Посадки и урожай пропадут, а опыт, потраченный в огороде, вернётся. Уровень и дни занятий останутся.",
  gardenResetConfirm: "Начать заново",
  gardenResetDone: "Огород начат заново.",
  gardenResetFailed: "Не удалось сохранить. Огород остался прежним.",
  backupText: "Перенеси прогресс, профиль и огород в другой браузер или на другое устройство.",
  backupExport: "Скачать файл",
  backupImport: "Загрузить файл",
  backupDone: "Файл с прогрессом скачан.",
  importTitle: "Заменить сохранённое?",
  importText: (name: string, n: number, date: string) =>
    `В файле${date ? ` от ${date}` : ""}: профиль «${name}», результатов: ${n}. Всё, что сохранено в этом браузере сейчас, вместе с огородом, заменится данными из файла.`,
  importConfirm: "Заменить",
  importDone: "Прогресс и профиль загружены из файла.",
  importFailed: "Не удалось сохранить данные из файла. Прежний профиль и прогресс остались на месте.",
  importErrors: {
    unreadable: "Браузеру не удалось открыть файл. Выбери его ещё раз.",
    notJson: "Этот файл не удалось прочитать. Выбери файл, скачанный на этой странице.",
    notBackup: "Это не файл с прогрессом. Выбери файл, скачанный на этой странице.",
    tooNew: "Файл сделан в более новой версии сайта. Обнови страницу и попробуй ещё раз.",
    tooLarge: "Файл слишком большой для файла с прогрессом.",
  },

  illustration: "Иллюстрация",
  illustrationLarger: "Крупнее",
  illustrationWhole: "Целиком",
  zoom: "Открыть",
  brokenIllustration: "Иллюстрация не загрузилась.",
  table: "Таблица",
  formula: "Формула",
};

export const avatarNames: Record<string, string> = {
  "girl-braids": "Девочка с косичками",
  "girl-puffs": "Девочка с кудрявыми пучками",
  "girl-bob": "Девочка с каре",
  "girl-ponytail": "Девочка с хвостиком",
  "boy-side": "Мальчик с чёлкой набок",
  "boy-curls": "Мальчик с кудрями",
  "boy-glasses": "Мальчик в очках",
  "boy-cap": "Мальчик в кепке",
  "woman-bun": "Женщина с пучком",
  "woman-long": "Женщина с длинными волосами",
  "man-beard": "Мужчина с бородой",
  "man-glasses": "Мужчина в очках",
  kitten: "Котёнок",
  puppy: "Щенок",
  "fox-cub": "Лисёнок",
  hedgehog: "Ёжик",
  bunny: "Зайчонок",
  "bear-cub": "Медвежонок",
  owlet: "Совёнок",
  panda: "Панда",
  raccoon: "Енотик",
  frog: "Лягушонок",
  penguin: "Пингвинёнок",
  squirrel: "Бельчонок",
};

export const frameNames: Record<string, string> = {
  none: "Без рамки",
  forest: "Лесная",
  sea: "Морская",
  sun: "Солнечная",
  berry: "Ягодная",
  stars: "Звёздная",
};

export const silhouetteName = "Пока без картинки";

export const illustrationDialogLabels = { title: t.illustration, close: t.close, larger: t.illustrationLarger, whole: t.illustrationWhole, broken: t.brokenIllustration };
export const bodyLabels = { zoomLabel: t.zoom, brokenLabel: t.brokenIllustration, formulaLabel: t.formula, tableLabel: t.table };

/** One sample task of the index page, shown already answered. It is written for the page and is in no course. */
export type Sample = {
  /** The theme, shown above the card; it also names the card for a screen reader. */
  theme: string;
  /** The name of the card's dot. */
  dot: string;
  number: number;
  points: number;
  statement: string;
  /** The five options, А to Д. */
  options: [string, string, string, string, string];
  /** The right letter, one of `sampleLetters`. */
  right: string;
  verdict: string;
};

export const samples: Sample[] = [
  {
    theme: "Читаем условие внимательно",
    dot: "Пример: читаем условие внимательно",
    number: 3,
    points: 1,
    statement: "У Маши три кошки. У каждой кошки по четыре котёнка. Сколько всего хвостов у кошек и котят?",
    options: ["7", "12", "15", "16", "4"],
    right: "В",
    verdict: "Верно! 3 кошки и 12 котят — 15 хвостов.",
  },
  {
    theme: "Перебираем варианты",
    dot: "Пример: перебираем варианты",
    number: 5,
    points: 2,
    statement: "У Пети три карандаша: красный, синий и зелёный. Он берёт с собой два. Сколько разных пар карандашей он может выбрать?",
    options: ["6", "5", "4", "3", "2"],
    right: "Г",
    verdict: "Верно! Пары такие: красный и синий, красный и зелёный, синий и зелёный.",
  },
  {
    theme: "Рассуждаем по шагам",
    dot: "Пример: рассуждаем по шагам",
    number: 8,
    points: 2,
    statement: "Гусеница ползёт от земли вверх по столбу высотой 5 метров. За день она поднимается на 3 метра, а за ночь сползает на 2 метра. На какой день гусеница доберётся до верха?",
    options: ["на 2-й", "на 3-й", "на 4-й", "на 5-й", "на 6-й"],
    right: "Б",
    verdict: "Верно! К утру третьего дня гусеница на высоте 2 метра, а за день поднимается ещё на 3.",
  },
];

/** A sample tile's name for a screen reader: its letter and option, and «верно» on the right one. */
export const sampleChoiceName = (letter: string, option: string, right: boolean) => `${letter}: ${option}${right ? ", верно" : ""}`;
