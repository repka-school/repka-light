import { FOCUS, INK, PAPER, SHADE, TINT, WARM } from "../../../../scripts/figures/figure.mjs";
import { chain } from "./work-backwards.mjs";
import { bracket, row } from "./worst-case.mjs";

const left = [[80, 70], [145, 150], [100, 235]];
const MIRROR = 210;

/** The dots left of the dashed mirror line; `pairs` adds their mirror images. */
function mirror(f, pairs) {
  f.line([MIRROR, 20], [MIRROR, 285], { dashed: true });
  for (const [x, y] of left) {
    if (pairs) {
      f.line([x, y], [2 * MIRROR - x, y], { thin: true, dashed: true });
      f.dot([2 * MIRROR - x, y], { r: 10, focus: true });
    }
    f.dot([x, y], { r: 10 });
  }
}

const days = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

export const figures = {
  "year-mix-sets-solution": {
    size: [480, 320],
    draw(f) {
      f.rect(20, 20, 440, 280, { radius: 8, fill: PAPER });
      f.label([34, 46], "12 детей", { size: 22, anchor: "start" });
      f.circle([180, 192], 92, { fill: TINT });
      f.circle([300, 192], 92, { fill: TINT });
      f.circle([180, 192], 92);
      f.label([150, 80], "шахматы", { size: 22 });
      f.label([330, 80], "шашки", { size: 22 });
      f.label([130, 192], 4, { size: 28, bold: true });
      f.label([240, 192], 2, { size: 28, bold: true });
      f.label([350, 192], 3, { size: 28, bold: true });
      f.circle([60, 268], 20, { fill: WARM, focus: true, width: 3 });
      f.label([60, 268], 3, { size: 26, bold: true, colour: FOCUS });
    },
  },
  "year-mix-symmetry": {
    size: [420, 305],
    draw(f) {
      mirror(f, false);
    },
  },
  "year-mix-symmetry-solution": {
    size: [420, 305],
    draw(f) {
      mirror(f, true);
    },
  },
  "year-mix-backwards-solution": {
    size: [470, 240],
    draw(f) {
      chain(f, { gap: 110, wide: true, top: ["?", "?", "5"], forward: ["− половина", "− 3"], bottom: ["16", "8", "5"], back: ["8 + 8", "+ 3"] });
    },
  },
  "year-mix-calendar-solution": {
    size: [458, 220],
    draw(f) {
      const xs = [63, 228, 393];
      const rows = [
        [["ср", "сегодня"], ["ср", "7 дней"], ["ср", "14 дней"]],
        [["ср", "14 дней"], ["чт", "15 дней"], ["пт", "16 дней"]],
      ];
      const steps = [["+ 7", "+ 7"], ["+ 1", "+ 1"]];
      rows.forEach((row, r) => {
        const y = 43 + r * 108;
        row.forEach(([day, note], i) => {
          const last = r === 1 && i === 2;
          f.rect(xs[i] - 36, y - 24, 72, 48, { radius: 8, ...(last ? { fill: WARM, focus: true, width: 4 } : { fill: day === "ср" ? SHADE : TINT }) });
          f.label([xs[i], y], day, { size: 26, bold: true, colour: last ? FOCUS : INK });
          f.label([xs[i], y + 44], note, { size: 22, colour: last ? FOCUS : INK, bold: last });
        });
        steps[r].forEach((step, i) => {
          f.arrow([xs[i] + 44, y], [xs[i + 1] - 44, y]);
          f.label([(xs[i] + xs[i + 1]) / 2, y - 20], step, { size: 24, bold: true });
        });
      });
    },
  },
  "year-mix-guarantee-solution": {
    size: [360, 140],
    draw(f) {
      const places = row(f, "ball", 40, 45, 68, ["Б", "Б", "Б", "С", "С"]);
      f.circle(places[4], 29, { focus: true, width: 3 });
      bracket(f, 18, 198, 85, "3 белых");
      bracket(f, 222, 334, 85, "2 синих", { focus: true });
    },
  },
  "year-mix-strategy-solution": {
    size: [480, 165],
    draw(f) {
      // Stones 45 apart leave 10 between outlines; the divider stands midway between two brackets.
      const [step, groupStep, reach] = [45, 154, 22];
      [0, 1, 2].forEach((group) => {
        const x = 41 + group * groupStep;
        for (let i = 0; i < 3; i += 1) f.circle([x + i * step, 44], 16, { fill: SHADE });
        bracket(f, x - reach, x + 2 * step + reach, 79, "3");
        if (group) f.line([x - (groupStep - 2 * step) / 2, 19], [x - (groupStep - 2 * step) / 2, 69], { dashed: true, thin: true });
      });
      f.label([240, 134], "ход первого + ход второго = 3", { size: 22 });
    },
  },
};
