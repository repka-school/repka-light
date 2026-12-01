import { FOCUS, INK, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A head with two legs; `extra` adds two more legs as the accent. */
function animal(f, [x, y], extra) {
  f.line([x - 7, y + 16], [x - 14, y + 72]);
  f.line([x + 7, y + 16], [x + 14, y + 72]);
  if (extra) {
    f.line([x - 14, y + 10], [x - 36, y + 68], { focus: true, width: 4 });
    f.line([x + 14, y + 10], [x + 36, y + 68], { focus: true, width: 4 });
  }
  f.circle([x, y], 20, { fill: TINT });
}

/** Animals in a row, the last `rabbits` of them with two extra legs; brackets name the two groups. */
function animals(f, count, rabbits, step, [hens, bunnies]) {
  const x = (i) => 60 + i * step;
  for (let i = 0; i < count; i += 1) animal(f, [x(i), 35], i >= count - rabbits);
  const groups = [[0, count - rabbits - 1, hens, INK], [count - rabbits, count - 1, bunnies, FOCUS]];
  for (const [from, to, words, colour] of groups) {
    const [a, b] = [x(from) - 38, x(to) + 38];
    f.polyline([[a, 112], [a, 120], [b, 120], [b, 112]], { colour, thin: colour === INK });
    f.label([(a + b) / 2, 144], words, { size: 22, colour, bold: colour === FOCUS });
  }
}

/** A bike as its number with its wheels below; a third wheel is the accent. */
function bike(f, [x, y], number, three) {
  f.rect(x - 22, y - 18, 44, 36, { radius: 6, fill: TINT });
  f.label([x, y], number, { size: 22, bold: true });
  f.line([x, y + 18], [x, y + 30]);
  for (const dx of [-14, 14]) f.circle([x + dx, y + 44], 12);
  if (three) f.circle([x, y + 74], 12, { focus: true, width: 4 });
}

/**
 * Two bars: the longer is the shorter plus an extra piece, drawn as the
 * accent with a dashed edge and no left side; a guide marks the equal part.
 */
export function bars(f, [longName, shortName], base, extra, unit = "") {
  const x = 150;
  const scale = 300 / (base + extra);
  const join = x + base * scale;
  const end = join + extra * scale;
  const [high, low] = [40, 110];
  const text = (n) => (unit ? `${n} ${unit}` : `${n}`);
  f.label([20, high], longName, { anchor: "start" });
  f.label([20, low], shortName, { anchor: "start" });
  f.rect(x, high - 16, base * scale, 32, { fill: WARM });
  f.rect(join + 1.5, high - 16, extra * scale - 1.5, 32, { fill: WARM, outline: false });
  // The dashed edge is drawn from the join both ways, so a dash meets the bar at each corner.
  const middle = high;
  f.polyline([[join + 3, high - 16], [end, high - 16], [end, middle]], { focus: true, dashed: true });
  f.polyline([[join + 3, high + 16], [end, high + 16], [end, middle]], { focus: true, dashed: true });
  f.rect(x, low - 16, base * scale, 32, { fill: WARM });
  f.line([join, high + 24], [join, low - 24], { dashed: true, thin: true });
  f.label([(x + join) / 2, high], text(base));
  f.label([(join + end) / 2, high], text(extra), { colour: FOCUS, bold: true });
  f.label([(x + join) / 2, low], text(base));
}

const MARBLE_STEP = 40;
const SPLIT_GAP = 12;

/** The centre of marble `i` in a row from x; the accent ones after `extraFrom` sit a further gap away. */
const marbleX = (x, i, extraFrom = Infinity) => x + i * MARBLE_STEP + (i >= extraFrom ? SPLIT_GAP : 0);

/** A row of marbles from x; the ones from `extraFrom` on are the accent. */
function marbles(f, x, y, count, extraFrom = Infinity) {
  for (let i = 0; i < count; i += 1) {
    const extra = i >= extraFrom;
    f.circle([marbleX(x, i, extraFrom), y], 15, extra ? { fill: WARM, focus: true, width: 3.5 } : { fill: TINT });
  }
}

export const figures = {
  "heads-and-differences-four-animals-solution": {
    size: [470, 165],
    draw(f) {
      animals(f, 4, 1, 110, ["3 курицы", "1 кролик"]);
    },
  },
  "heads-and-differences-five-animals-solution": {
    size: [480, 165],
    draw(f) {
      animals(f, 5, 2, 90, ["3 курицы", "2 кролика"]);
    },
  },
  "heads-and-differences-bicycles-solution": {
    size: [560, 150],
    draw(f) {
      for (let i = 0; i < 7; i += 1) bike(f, [50 + i * 76, 35], i + 1, i >= 4);
    },
  },
  "heads-and-differences-ribbons-solution": {
    size: [470, 150],
    draw(f) {
      bars(f, ["длинная", "короткая"], 4, 4, "см");
    },
  },
  "heads-and-differences-marbles-solution": {
    size: [474, 165],
    draw(f) {
      const x = 105;
      f.label([20, 64], "Аня", { anchor: "start" });
      f.label([20, 124], "Боря", { anchor: "start" });
      marbles(f, x, 64, 9, 6);
      marbles(f, x, 124, 6);
      const split = (marbleX(x, 5, 6) + marbleX(x, 6, 6)) / 2;
      f.line([split, 41], [split, 146], { dashed: true, thin: true });
      f.label([marbleX(x, 7, 6), 25], "лишние 3", { size: 20, colour: FOCUS, bold: true });
    },
  },
};
