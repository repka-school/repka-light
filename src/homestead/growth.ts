// The words for what the levels bring, apart from the homestead's other
// words: the panel under the scene, the plot's card and the note after a
// lesson load them when they are shown.
import { KINDS, type Gift } from "./rules";
import { w } from "./strings";

const amount = (n: number) => n.toLocaleString("ru-RU");

/** What a level gives, as a list: «забор ×2, новая земля 8×8». */
function giftWords({ kinds, land }: Gift): string {
  const things = KINDS.flatMap((kind) => (kinds[kind] ? [`${w.kinds[kind].toLocaleLowerCase("ru")}${kinds[kind]! > 1 ? ` ×${kinds[kind]}` : ""}`] : []));
  return [...things, ...(land ? [`новая земля ${land}×${land}`] : [])].join(", ");
}

export const growthWords = {
  title: "Что дальше",
  level: (level: number) => `Уровень ${level}`,
  gift: giftWords,
  hint: "Новые вещи появляются на складе под огородом.",
  all: "В огороде открыто всё, что в нём бывает.",
  /** After a lesson that brought a level, over what the level gave the homestead. */
  news: "Новое в огороде",
  /** The card of the plot the ground can grow to. */
  land: {
    grows: (from: number, to: number) => `Огород сейчас ${from} на ${from} клеток, а станет ${to} на ${to}. Всё, что на нём стоит, останется на месте.`,
    locked: (level: number, now: number) => `Участок начнут продавать на ${level} уровне. Сейчас уровень ${now}.`,
    action: (n: number) => `Расширить за ${amount(n)} опыта`,
    close: "Закрыть",
  },
};
