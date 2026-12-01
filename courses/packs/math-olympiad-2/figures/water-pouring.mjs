import { FOCUS, GRID, INK, TINT, WATER } from "../../../../scripts/figures/figure.mjs";

/**
 * An open vessel standing at `base`, its walls `capacity` litres high in steps
 * of `unit`, with `water` litres in it. `faint` draws it in thin pale lines.
 */
function vessel(f, x, base, { capacity, water, unit, width, focus = false, faint = false }) {
  const top = base - capacity * unit;
  if (water > 0) f.rect(x, base - water * unit, width, water * unit, { fill: faint ? TINT : WATER, outline: false });
  if (focus && water > 0) f.line([x + 4, base - water * unit], [x + width - 4, base - water * unit], { focus: true, width: 4 });
  f.polyline([[x, top], [x, base], [x + width, base], [x + width, top]], faint ? { colour: GRID, width: 2.5 } : {});
}

const UNIT = 30;
const WIDTH = 60;

/**
 * The two vessels of 3 and 5 litres side by side, from x, standing at `base`,
 * with their capacities under them and, when `amounts` is set, the litres in each.
 */
function pair(f, x, base, small, big, { amounts = false, focus = null } = {}) {
  const sizes = [[3, small], [5, big]];
  sizes.forEach(([capacity, water], i) => {
    const left = x + i * (WIDTH + 30);
    vessel(f, left, base, { capacity, water, unit: UNIT, width: WIDTH });
    f.label([left + WIDTH / 2, base + 24], `${capacity} л`);
    if (amounts) {
      const y = water > 0 ? base - (water * UNIT) / 2 : base - 18;
      f.label([left + WIDTH / 2, y], water, { bold: true, colour: focus === i ? FOCUS : INK });
    }
  });
}

/** A question's vessels before the pouring, with the litres in each. */
const before = (small, big) => ({
  size: [200, 220],
  draw(f) {
    pair(f, 25, 170, small, big, { amounts: true });
  },
});

/** A solution: the vessels before, an arrow, the vessels after, with the litres written in. */
const after = ([small, big], [small2, big2], focus) => ({
  size: [425, 220],
  draw(f) {
    pair(f, 25, 170, small, big, { amounts: true });
    f.arrow([188, 100], [237, 100], { head: 14 });
    pair(f, 250, 170, small2, big2, { amounts: true, focus });
  },
});

/** One state of the shortest way: the small and the big vessel, and the pair of litres under them. */
function state(f, x, base, [small, big], { focus = false, faint = false } = {}) {
  const unit = 18;
  vessel(f, x, base, { capacity: 3, water: small, unit, width: 40, faint });
  vessel(f, x + 50, base, { capacity: 5, water: big, unit, width: 40, focus, faint });
  f.label([x + 45, base + 24], `(${small}, ${big})`, { size: 24, colour: focus ? FOCUS : faint ? GRID : INK, bold: focus });
}

function step(f, from, to, y, n) {
  f.arrow([from, y], [to, y], { head: 11 });
  f.label([(from + to) / 2, y - 22], n, { size: 24 });
}

export const figures = {
  "water-pouring-first-pour": before(3, 0),
  "water-pouring-first-pour-solution": after([3, 0], [0, 3], 1),
  "water-pouring-remainder": before(0, 5),
  "water-pouring-remainder-solution": after([0, 5], [3, 2], 1),
  "water-pouring-one-liter": before(3, 3),
  "water-pouring-one-liter-solution": after([3, 3], [1, 5], 0),
  "water-pouring-four-liters": before(2, 5),
  "water-pouring-four-liters-solution": after([2, 5], [3, 4], 1),
  "water-pouring-shortest-solution": {
    size: [575, 300],
    draw(f) {
      const states = [[0, 0], [0, 5], [3, 2], [0, 2], [2, 0], [2, 5], [3, 4]];
      const xs = [25, 170, 315, 460];
      const at = [...xs.map((x) => [x, 110]), ...xs.slice(1).map((x) => [x, 255])];
      states.forEach((s, i) => state(f, at[i][0], at[i][1], s, { focus: i === 6 }));
      state(f, xs[0], 255, states[3], { faint: true });
      for (let i = 1; i < 7; i += 1) {
        const [x, base] = at[i];
        step(f, x - 49, x - 8, base - 40, i);
      }
    },
  },
};
