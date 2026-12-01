import { FOCUS, INK, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A person: a circle with a letter, the name below. */
function person(f, [x, y], letter, name, { focus = false } = {}) {
  f.circle([x, y], 24, focus ? { fill: WARM, focus: true, width: 4 } : { fill: TINT });
  f.label([x, y], letter, { size: 24, bold: true });
  f.label([x, y + 46], name, { size: 22 });
}

/** A bracket over two points, with its words above. */
function over(f, x1, x2, y, words) {
  f.polyline([[x1, y + 10], [x1, y], [x2, y], [x2, y + 10]]);
  f.label([(x1 + x2) / 2, y - 18], words, { size: 22 });
}

export const figures = {
  "age-and-family-two-mothers-solution": {
    size: [460, 222],
    draw(f) {
      const xs = [80, 230, 380];
      over(f, xs[0], xs[1], 52, "мама и дочка");
      person(f, [xs[0], 97], "Б", "бабушка");
      person(f, [xs[1], 97], "М", "мама", { focus: true });
      person(f, [xs[2], 97], "В", "внучка");
      f.polyline([[xs[1], 164], [xs[1], 174], [xs[2], 174], [xs[2], 164]]);
      f.label([(xs[1] + xs[2]) / 2, 198], "мама и дочка", { size: 22 });
    },
  },
  "age-and-family-brothers-solution": {
    size: [460, 295],
    draw(f) {
      const parents = [[170, 50], [290, 50]];
      f.line(parents[0], parents[1]);
      f.line([230, 50], [230, 120]);
      f.line([90, 120], [370, 120]);
      const children = [[90, "Д", "Даша"], [230, "К", "Коля"], [370, "М", "Маша"]];
      for (const [x] of children) f.line([x, 120], [x, 150]);
      parents.forEach((at, i) => {
        f.circle(at, 24, { fill: TINT });
        f.label([at[0] + (i ? 34 : -34), at[1]], i ? "папа" : "мама", { size: 20, anchor: i ? "start" : "end" });
      });
      for (const [x, letter, name] of children) person(f, [x, 174], letter, name, { focus: letter !== "К" });
      f.polyline([[90, 238], [90, 248], [370, 248], [370, 238]], { focus: true });
      f.label([230, 270], "сёстры", { size: 20, colour: FOCUS, bold: true });
    },
  },
  "age-and-family-future-age-solution": {
    size: [474, 169],
    draw(f) {
      const unit = 56;
      const x = (age) => 36 + (age - 4) * unit;
      const y = 84;
      f.arrow([x(4) - 15, y], [x(11) + 25, y], { thin: true });
      for (let age = 4; age <= 11; age += 1) {
        f.line([x(age), y - 7], [x(age), y + 7], { thin: true });
        f.label([x(age), y + 26], age, { size: 20, colour: INK });
      }
      const marks = [[5, "было"], [7, "сейчас"], [10, "будет"]];
      for (const [age, word] of marks) {
        f.dot([x(age), y], { r: 8, focus: age === 10 });
        f.label([x(age), y + 56], word, { size: 20, bold: age === 10, colour: age === 10 ? FOCUS : INK });
      }
      for (const [from, to, step] of [[5, 7, "+ 2"], [7, 10, "+ 3"]]) {
        // The arc ends about 6 clear of the dots (radius 8).
        f.path(`M ${x(from) + 7} ${y - 15} Q ${(x(from) + x(to)) / 2} ${y - 70} ${x(to) - 7} ${y - 15}`);
        f.label([(x(from) + x(to)) / 2, y - 58], step, { size: 22, bold: true });
      }
    },
  },
};
