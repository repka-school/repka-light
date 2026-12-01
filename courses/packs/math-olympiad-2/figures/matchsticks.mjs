import { FOCUS, MATCH_INSET } from "../../../../scripts/figures/figure.mjs";

/** A match outlined in the accent: the one a step moves. The outline ends with the match, clear of its neighbours. */
function focusMatch(f, from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const [tail, head] = [MATCH_INSET + 1, MATCH_INSET + 0.25];
  f.line([from[0] + ux * tail, from[1] + uy * tail], [to[0] - ux * head, to[1] - uy * head], { colour: FOCUS, width: 16, cap: "round" });
  f.match(from, to);
}

/** Squares of matches in a row, each side one match. */
function matchRow(f, x, y, side, count) {
  for (let i = 0; i < count; i += 1) for (const top of [y, y + side]) f.match([x + i * side, top], [x + (i + 1) * side, top]);
  for (let i = 0; i <= count; i += 1) f.match([x + i * side, y + side], [x + i * side, y]);
}

/** A digit of seven matches: the matches named as on a calculator, a at the top, then clockwise, g in the middle. */
export function digit(f, x, top, segments, { width = 70, height = 70 } = {}) {
  const mid = top + height;
  const bottom = mid + height;
  const right = x + width;
  const sticks = {
    a: [[x, top], [right, top]],
    b: [[right, mid], [right, top]],
    c: [[right, bottom], [right, mid]],
    d: [[x, bottom], [right, bottom]],
    e: [[x, bottom], [x, mid]],
    f: [[x, mid], [x, top]],
    g: [[x, mid], [right, mid]],
  };
  for (const name of segments) f.match(...sticks[name]);
}

export const figures = {
  "two-match-squares": {
    size: [400, 230],
    draw(f) {
      for (const y of [40, 190]) for (const x of [50, 200]) f.match([x, y], [x + 150, y]);
      for (const x of [50, 200, 350]) f.match([x, 190], [x, 40]);
    },
  },
  "match-equation": {
    size: [560, 220],
    draw(f) {
      digit(f, 30, 40, "afgecd");
      f.match([135, 110], [205, 110]);
      f.match([170, 145], [170, 75]);
      digit(f, 240, 40, "fgbc");
      f.match([345, 95], [415, 95]);
      f.match([345, 125], [415, 125]);
      digit(f, 450, 40, "fgbc");
    },
  },
  "matchsticks-three-squares": {
    size: [500, 190],
    draw(f) {
      matchRow(f, 40, 25, 140, 3);
    },
  },
  "matchsticks-remove-middle-solution": {
    size: [400, 230],
    draw(f) {
      for (const y of [40, 190]) for (const x of [50, 200]) f.match([x, y], [x + 150, y]);
      for (const x of [50, 350]) f.match([x, 190], [x, 40]);
      f.line([200, 52], [200, 178], { focus: true, dashed: true });
    },
  },
  "matchsticks-four-cells": {
    size: [300, 300],
    draw(f) {
      const [x, y, side] = [40, 40, 110];
      for (let j = 0; j <= 2; j += 1) for (let i = 0; i < 2; i += 1) f.match([x + i * side, y + j * side], [x + (i + 1) * side, y + j * side]);
      for (let i = 0; i <= 2; i += 1) for (let j = 0; j < 2; j += 1) f.match([x + i * side, y + (j + 1) * side], [x + i * side, y + j * side]);
    },
  },
  "matchsticks-move-one-solution": {
    size: [560, 220],
    draw(f) {
      digit(f, 30, 40, "afgecd");
      focusMatch(f, [100, 110], [100, 40]);
      f.match([135, 110], [205, 110]);
      digit(f, 240, 40, "fgbc");
      f.match([345, 95], [415, 95]);
      f.match([345, 125], [415, 125]);
      digit(f, 450, 40, "fgbc");
    },
  },
};
