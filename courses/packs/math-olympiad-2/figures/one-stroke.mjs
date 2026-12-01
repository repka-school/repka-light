import { FOCUS, WARM, between } from "../../../../scripts/figures/figure.mjs";

const corner = { sw: [-22, 10], se: [22, 10], ne: [24, -6], nw: [-24, -6], n: [0, -24], e: [24, -6] };

/** A scheme of numbered points joined by lines. */
function scheme(f, places, lines, names, { far = 1 } = {}) {
  for (const [a, b] of lines) f.line(places[a], places[b]);
  for (const [name, at] of Object.entries(names)) f.vertex(places[name], name, { at: corner[at].map((d) => d * far) });
}

export const triangle = { 1: [60, 220], 2: [280, 220], 3: [170, 45] };
const triangleLines = [[1, 2], [2, 3], [3, 1]];
const triangleNames = { 1: "sw", 2: "se", 3: "n" };
export const square = { 1: [70, 240], 2: [250, 240], 3: [250, 60], 4: [70, 60] };
const squareLines = [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3]];
const squareNames = { 1: "sw", 2: "se", 3: "ne", 4: "nw" };
export const branches = { 1: [170, 158], 2: [65, 243], 3: [275, 243], 4: [170, 53] };
const branchLines = [[1, 2], [1, 3], [1, 4]];
const branchNames = { 1: "e", 2: "sw", 3: "se", 4: "n" };

/** A ring in the accent around a point where an odd number of lines meet. */
function odd(f, places, names) {
  for (const name of names) f.circle(places[name], 12, { focus: true, width: 3 });
}

/**
 * A route along the lines: an arrow on each line in turn, its step number in a tag at the middle.
 * Each arrow stops 24 short of the point it goes to, clear of a ring there, and is 0.22 of its line long.
 */
function route(f, places, stops) {
  for (let i = 1; i < stops.length; i += 1) {
    const [a, b] = [places[stops[i - 1]], places[stops[i]]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const tip = 1 - 24 / length;
    f.arrow(between(a, b, tip - 0.22), between(a, b, tip), { focus: true, bold: true, head: 15 });
  }
  for (let i = 1; i < stops.length; i += 1) {
    const middle = between(places[stops[i - 1]], places[stops[i]], 0.4);
    f.circle(middle, 14, { fill: WARM, focus: true, width: 2.5 });
    f.label(middle, i, { size: 20, colour: FOCUS, bold: true });
  }
}

export const house = { 1: [70, 280], 2: [250, 280], 3: [250, 130], 4: [70, 130], 5: [160, 48] };
const houseLines = [[1, 2], [2, 3], [3, 4], [4, 1], [4, 5], [3, 5]];
const houseNames = { 1: "sw", 2: "se", 3: "ne", 4: "nw", 5: "n" };

export const figures = {
  "triangle-route": {
    size: [340, 270],
    draw(f) {
      scheme(f, triangle, triangleLines, triangleNames);
    },
  },
  "square-one-diagonal": {
    size: [320, 290],
    draw(f) {
      scheme(f, square, squareLines, squareNames);
    },
  },
  "three-branches": {
    size: [340, 280],
    draw(f) {
      scheme(f, branches, branchLines, branchNames);
    },
  },
  "house-route": {
    size: [320, 310],
    draw(f) {
      scheme(f, house, houseLines, houseNames);
    },
  },
  "house-one-diagonal": {
    size: [320, 310],
    draw(f) {
      scheme(f, house, [...houseLines, [1, 3]], houseNames);
    },
  },
  "one-stroke-triangle-solution": {
    size: [340, 270],
    draw(f) {
      scheme(f, triangle, triangleLines, triangleNames, { far: 1.3 });
      route(f, triangle, [1, 2, 3, 1]);
    },
  },
  "one-stroke-diagonal-solution": {
    size: [320, 290],
    draw(f) {
      scheme(f, square, squareLines, squareNames, { far: 1.3 });
      odd(f, square, [1, 3]);
      route(f, square, [1, 2, 3, 4, 1, 3]);
    },
  },
  "one-stroke-house-solution": {
    size: [320, 310],
    draw(f) {
      scheme(f, house, houseLines, houseNames, { far: 1.3 });
      odd(f, house, [3, 4]);
      route(f, house, [4, 1, 2, 3, 4, 5, 3]);
    },
  },
  "one-stroke-house-diagonal-solution": {
    size: [320, 310],
    draw(f) {
      scheme(f, house, [...houseLines, [1, 3]], houseNames, { far: 1.3 });
      odd(f, house, [1, 4]);
      route(f, house, [1, 2, 3, 1, 4, 3, 5, 4]);
    },
  },
  "one-stroke-branches-solution": {
    size: [340, 280],
    draw(f) {
      scheme(f, branches, branchLines, branchNames, { far: 1.3 });
      odd(f, branches, [2, 3, 4]);
    },
  },
};
