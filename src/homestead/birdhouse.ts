import { count } from "@/ui/i18n/plural";
import { DAILY_XP_GOAL, VISIT_INTERVAL } from "@/store/practiceDays";

export const birds = [
  { name: "Большая синица", back: "#586c42", wing: "#647f91", belly: "#f6d361", cap: "#263c43", cheek: "#fff7da" },
  { name: "Зарянка", back: "#927a59", wing: "#766951", belly: "#ead6aa", cap: "#9b8060", cheek: "#e7854d" },
  { name: "Снегирь", back: "#88929b", wing: "#3d495b", belly: "#e47971", cap: "#303444", cheek: "#df776e" },
  { name: "Поползень", back: "#7094a8", wing: "#506e83", belly: "#e5ba88", cap: "#7193aa", cheek: "#f7e9ca" },
  { name: "Щегол", back: "#b29370", wing: "#423e39", belly: "#f0e2be", cap: "#433e39", cheek: "#d9654f" },
  { name: "Свиристель", back: "#ad938b", wing: "#716875", belly: "#dbbda7", cap: "#ad938b", cheek: "#d1b3a0" },
] as const;
export type GardenBird = typeof birds[number];

export function visitorAt(visit: number) {
  return birds[visit % birds.length];
}

export const birdWords = {
  title: "Скворечник",
  choose: "Выбрать место",
  days: ["Выбери место для скворечника", "Столбик на месте", "Пол готов", "Стенки на месте", "Крыша готова", "Жёрдочка на месте"],
  rule: `Набери ${DAILY_XP_GOAL} XP в заданиях или играх, чтобы день засчитался.`,
  goal: "Дневная цель",
  xp: (xp: number) => `${xp} из ${DAILY_XP_GOAL} XP`,
  progress: (n: number) => `Дни занятий: ${n} из ${VISIT_INTERVAL}`,
  done: "Дневная цель выполнена!",
  first: "После пяти дней занятий в скворечник прилетит большая синица.",
  total: (days: number) => `Всего: ${count(days, ["день занятий", "дня занятий", "дней занятий"])}`,
  towardVisitor: (n: number) => `Дни занятий до прилёта птицы: ${n} из ${VISIT_INTERVAL}`,
  next: (name: string, remaining: number) => `Через ${count(remaining, ["день занятий", "дня занятий", "дней занятий"])} в гости прилетит ${name.toLocaleLowerCase("ru")}.`,
  guest: (name: string) => `В гостях — ${name.toLocaleLowerCase("ru")}`,
  visitors: "Птицы, которые уже прилетали",
};

export function dayReward(days: number) {
  if (days < VISIT_INTERVAL) return birdWords.days[days];
  if (days % VISIT_INTERVAL === 0) return birdWords.guest(visitorAt(Math.floor(days / VISIT_INTERVAL) - 1).name);
  return birdWords.progress(days % VISIT_INTERVAL);
}
