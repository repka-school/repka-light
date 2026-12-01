import { INK, TINT, WARM, onCircle } from "../../../../scripts/figures/figure.mjs";

/** A round token with a letter: a toy, a child, a ball. */
export function token(f, centre, letter, { r = 20, fill = TINT, colour = INK, size = 22, ...style } = {}) {
  f.circle(centre, r, { fill, ...style });
  f.label(centre, letter, { size, bold: true, colour });
}

/** Numbered points on a circle, every two joined; the lines of point 1 are the accent. */
export function allPairs(f, centre, radius, count, { start = 0 } = {}) {
  const places = Array.from({ length: count }, (_, i) => onCircle(centre, radius, start + (360 / count) * i));
  for (let i = 1; i < count; i += 1) for (let j = i + 1; j < count; j += 1) f.line(places[i], places[j]);
  for (let j = 1; j < count; j += 1) f.line(places[0], places[j], { focus: true });
  places.forEach((place, i) => {
    f.dot(place, { r: 7, focus: i === 0 });
    const [x, y] = onCircle(centre, radius + 26, start + (360 / count) * i);
    f.label([x, y], i + 1, { bold: i === 0 });
  });
}

/** A digit card. */
function card(f, [x, y], digit, { width = 60, height = 80, size = 36 } = {}) {
  f.rect(x - width / 2, y - height / 2, width, height, { radius: 8, fill: WARM });
  f.label([x, y], digit, { size });
}

/** A two-card number, struck through when it is not a two-digit number. */
function pair(f, [x, y], digits, struck) {
  card(f, [x - 22, y], digits[0], { width: 40, height: 54, size: 26 });
  card(f, [x + 22, y], digits[1], { width: 40, height: 54, size: 26 });
  if (struck) f.line([x - 42, y + 22], [x + 42, y - 22], { bold: true });
}

export const figures = {
  "orders-and-pairs-three-toys-solution": {
    size: [424, 318],
    draw(f) {
      const names = { М: "Ми", З: "За", К: "Ко" };
      const orders = [
        ["МЗК", "МКЗ"],
        ["ЗМК", "ЗКМ"],
        ["КМЗ", "КЗМ"],
      ];
      // Tokens of radius 26, 10 apart in a row; rows 68 apart with the divider halfway.
      orders.forEach((group, g) => {
        const y = 41 + g * 68;
        group.forEach((order, column) => [...order].forEach((letter, i) => token(f, [45 + column * 210 + i * 62, y], names[letter], { r: 26 })));
        if (g > 0) f.line([18, y - 34], [406, y - 34], { dashed: true, thin: true });
      });
      ["Ми — мишка", "За — заяц", "Ко — кот"].forEach((line, i) => f.label([142, 234 + i * 28], line, { size: 22, anchor: "start" }));
    },
  },
  "four-all-pairs": {
    size: [260, 230],
    draw(f) {
      allPairs(f, [130, 115], 100, 4, { start: -45 });
    },
  },
  "five-all-pairs": {
    size: [300, 290],
    draw(f) {
      allPairs(f, [150, 150], 100, 5);
    },
  },
  "orders-and-pairs-cards-zero": {
    size: [260, 120],
    draw(f) {
      [0, 1, 2].forEach((digit, i) => card(f, [60 + i * 70, 60], digit));
    },
  },
  "orders-and-pairs-cards-zero-solution": {
    size: [480, 175],
    draw(f) {
      ["10", "12", "20", "21"].forEach((digits, i) => pair(f, [65 + i * 116, 45], digits, false));
      ["01", "02"].forEach((digits, i) => pair(f, [65 + i * 116, 130], digits, true));
    },
  },
};
