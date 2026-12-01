import { FOCUS, INK, PAPER, TINT } from "../../../../scripts/figures/figure.mjs";

/** A bead: a circle with the letter of its colour; `dark` beads get a light letter. */
export function bead(f, centre, { fill, letter, dark = false, r = 20, size = 20, focus = false }) {
  f.circle(centre, r, { fill, focus, width: focus ? 4.5 : undefined });
  f.label(centre, letter, { size, colour: dark ? PAPER : INK, bold: true });
}

/** Beads on a thread, left to right; a gap after every `group` beads when `gap` is set. */
export function beadRow(f, x, y, beads, { step = 46, gap = 0, group = 3, r = 20, size = 20, numbers = false, focus = [], tail = false, first = 1 }) {
  const places = beads.map((_, i) => x + i * step + Math.floor(i / group) * gap);
  const last = places[places.length - 1];
  f.line([x - r - 12, y], [last + r + (tail ? 26 : 12), y], { thin: true });
  beads.forEach((kind, i) => bead(f, [places[i], y], { ...kind, r, size, focus: focus.includes(i + first) }));
  if (numbers) places.forEach((px, i) => f.label([px, y + r + 20], i + first, { size: 20, colour: focus.includes(i + first) ? FOCUS : INK, bold: focus.includes(i + first) }));
  if (tail) f.label([last + r + 52, y - 6], "…", { size: 30, bold: true });
  return places;
}

/** Numbered beads in rows of `perRow`, each row under the one before. */
export function beadRows(f, x, y, beads, { perRow = 6, rowStep = 82, ...style }) {
  for (let start = 0; start < beads.length; start += perRow) {
    beadRow(f, x, y + (start / perRow) * rowStep, beads.slice(start, start + perRow), { ...style, numbers: true, first: start + 1 });
  }
}

/** Numbers in a row with a labelled hop over each pair of neighbours. */
export function hops(f, x, y, numbers, steps, { step = 96, rise = 44, focus = [] } = {}) {
  const places = numbers.map((_, i) => x + i * step);
  numbers.forEach((n, i) => f.label([places[i], y], n, { size: 30, bold: focus.includes(i), colour: focus.includes(i) ? FOCUS : INK }));
  steps.forEach((label, i) => {
    const marked = focus.includes(i + 1);
    const a = [places[i] + 12, y - 24];
    const b = [places[i + 1] - 12, y - 24];
    const control = [(a[0] + b[0]) / 2, y - 24 - rise];
    f.path(`M ${a[0]} ${a[1]} Q ${control[0]} ${control[1]} ${b[0]} ${b[1]}`, { focus: marked });
    const length = Math.hypot(b[0] - control[0], b[1] - control[1]);
    const back = [b[0] - ((b[0] - control[0]) / length) * 4, b[1] - ((b[1] - control[1]) / length) * 4];
    f.arrow(back, b, { focus: marked, head: 12 });
    f.label([control[0], y - 24 - rise / 2 - 20], label, { size: 22, colour: marked ? FOCUS : INK, bold: marked });
  });
}

const white = { fill: PAPER, letter: "Б" };
const black = { fill: INK, letter: "Ч", dark: true };
const cycle = (count) => Array.from({ length: count }, (_, i) => (i % 3 === 0 ? white : black));

/** Shapes of a pattern, numbered under each. */
function shapes(f, x, y, kinds, { step = 78, half = 24 }) {
  kinds.forEach((kind, i) => {
    const cx = x + i * step;
    if (kind === "circle") f.circle([cx, y], half, { fill: TINT });
    if (kind === "triangle") f.polygon([[cx, y - half - 2], [cx + half + 3, y + half], [cx - half - 3, y + half]], { fill: TINT });
    if (kind === "square") f.rect(cx - half + 2, y - half + 2, 2 * half - 4, 2 * half - 4, { fill: TINT });
    f.label([cx, y + half + 28], i + 1, { size: 22 });
  });
}

export const figures = {
  "patterns-bead-cycle": {
    size: [400, 84],
    draw(f) {
      beadRow(f, 45, 42, cycle(6), { tail: true });
    },
  },
  "patterns-bead-cycle-solution": {
    size: [340, 260],
    draw(f) {
      beadRows(f, 42, 32, cycle(14), { gap: 14, focus: [14] });
    },
  },
  "patterns-wrong-bead": {
    size: [470, 130],
    draw(f) {
      shapes(f, 40, 50, ["circle", "triangle", "square", "circle", "square", "square"], {});
    },
  },
  "patterns-rule-solution": {
    size: [450, 124],
    draw(f) {
      hops(f, 28, 93, [2, 5, 8, 11, 14], ["+3", "+3", "+3", "+3"]);
    },
  },
  "patterns-descending-solution": {
    size: [370, 124],
    draw(f) {
      hops(f, 40, 93, [22, 18, 14, 10], ["−4", "−4", "−4"], { focus: [3] });
    },
  },
  "patterns-growing-step-solution": {
    size: [450, 124],
    draw(f) {
      hops(f, 28, 93, [1, 2, 4, 7, 11], ["+1", "+2", "+3", "+4"], { focus: [4] });
    },
  },
};
