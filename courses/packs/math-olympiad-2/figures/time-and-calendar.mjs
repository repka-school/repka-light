import { FOCUS, INK, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** An arc over a line from one x to another, with an arrowhead at its end and its note on top. */
function hop(f, x1, x2, y, note, { rise = 50, focus = true } = {}) {
  const pen = focus ? FOCUS : INK;
  f.path(`M ${x1} ${y - 4} C ${x1 + 10} ${y - rise * 1.3}, ${x2 - 10} ${y - rise * 1.3}, ${x2} ${y - 6}`, { focus });
  f.add("polygon", { points: `${x2},${y - 3} ${x2 - 8},${y - 16} ${x2 + 5},${y - 15}`, fill: pen, stroke: pen, "stroke-width": 1 });
  f.label([(x1 + x2) / 2, y - rise - 14], note, { colour: pen });
}

/**
 * A time line in minutes: `from` and `to` are minutes after midnight, `scale`
 * pixels to a minute, a short tick every 5 minutes and a long one every 10.
 * Returns the x of a moment.
 */
function timeLine(f, x0, y, from, to, scale) {
  const at = (minute) => x0 + (minute - from) * scale;
  f.line([at(from) - 12, y], [at(to) + 12, y]);
  for (let m = from; m <= to; m += 5) f.line([at(m), y - (m % 10 ? 6 : 10)], [at(m), y + (m % 10 ? 6 : 10)], { thin: m % 10 !== 0 });
  return at;
}

const clock = (minute) => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;

/** A day tile: a small month name, the date, the day of the week. */
function dayTile(f, x, y, { month, date, day }, focus, w = 92) {
  f.rect(x, y, w, 116, { fill: focus ? WARM : PAPER, radius: 8, focus, width: focus ? 4 : 3 });
  f.rect(x, y, w, 32, { fill: TINT, outline: false });
  f.rect(x, y, w, 116, { radius: 8, focus, width: focus ? 4 : 3 });
  f.label([x + w / 2, y + 16], month, { size: 20 });
  f.label([x + w / 2, y + 60], date, { size: 34, bold: true, colour: focus ? FOCUS : INK });
  f.label([x + w / 2, y + 95], day, { colour: focus ? FOCUS : INK });
}

export const figures = {
  "time-and-calendar-end-time-solution": {
    size: [468, 170],
    draw(f) {
      // 10:00 stays above the line: below, it would run into 9:55.
      const at = timeLine(f, 41, 110, 9 * 60 + 20, 10 * 60, 9.5);
      for (const m of [560, 570, 580]) f.label([at(m), 142], clock(m));
      f.label([at(600), 80], clock(600));
      f.label([at(595), 142], "9:55", { colour: FOCUS, bold: true });
      f.dot([at(595), 110], { focus: true });
      f.dot([at(560), 110]);
      hop(f, at(560), at(595), 110, "35 минут", { rise: 62 });
    },
  },
  "time-and-calendar-duration-solution": {
    size: [520, 165],
    draw(f) {
      const at = timeLine(f, 50, 105, 10 * 60 + 45, 11 * 60 + 10, 17);
      for (const m of [645, 660, 670]) {
        f.label([at(m), 137], clock(m));
        f.dot([at(m), 105]);
      }
      hop(f, at(645), at(660), 105, "15 минут", { rise: 56 });
      hop(f, at(660), at(670), 105, "10 минут", { rise: 56 });
    },
  },
  "time-and-calendar-weekday-solution": {
    size: [484, 184],
    draw(f) {
      const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс", "Пн", "Вт", "Ср", "Чт"];
      const [x0, y, w] = [22, 91, 40];
      days.forEach((day, i) => {
        const focus = i === 10;
        f.rect(x0 + i * w, y, w, 44, { fill: focus ? WARM : i === 0 || i === 7 ? TINT : PAPER, focus, width: focus ? 4 : 3 });
        f.label([x0 + (i + 0.5) * w, y + 22], day, { colour: focus ? FOCUS : INK, bold: focus });
      });
      f.label([x0, y + 66], "сегодня", { anchor: "start" });
      const mid = (i) => x0 + (i + 0.5) * w;
      // The two arcs meet the second Пн apart, so the dark arrowhead and the orange start do not touch.
      hop(f, mid(0), mid(7) - 6, y, "7 дней", { rise: 52, focus: false });
      hop(f, mid(7) + 7, mid(10), y, "3 дня", { rise: 52 });
    },
  },
  "time-and-calendar-roman-solution": {
    size: [400, 170],
    draw(f) {
      const [x0, y, w, gap] = [27, 24, 62, 16];
      [["V", 5], ["I", 1], ["I", 1], ["I", 1]].forEach(([sign, value], i) => {
        const x = x0 + i * (w + gap);
        f.rect(x, y, w, 66, { fill: i === 0 ? TINT : WARM, radius: 8 });
        f.label([x + w / 2, y + 33], sign, { size: 36, bold: true });
        f.label([x + w / 2, y + 112], value, { size: 30 });
        if (i > 0) f.label([x - gap / 2, y + 112], "+", { size: 30 });
      });
      f.label([x0 + 4 * (w + gap) - gap - 4, y + 112], "= 8", { size: 30, bold: true, colour: FOCUS, anchor: "start" });
    },
  },
  "time-and-calendar-month-boundary-solution": {
    size: [475, 230],
    draw(f) {
      const tiles = [
        { month: "апреля", date: 30, day: "пн" },
        { month: "мая", date: 1, day: "вт" },
        { month: "мая", date: 2, day: "ср" },
        { month: "мая", date: 3, day: "чт" },
      ];
      const [x0, y, step] = [20, 90, 114];
      tiles.forEach((tile, i) => dayTile(f, x0 + i * step, y, tile, i === 3));
      for (let i = 0; i < 3; i += 1) hop(f, x0 + i * step + 46, x0 + (i + 1) * step + 46, y, "+1", { rise: 34, focus: false });
    },
  },
};
