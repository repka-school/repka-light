import { DEEP, FOCUS, Figure, TINT, WARM, onCircle } from "../../../../scripts/figures/figure.mjs";

const COLUMNS = "АБВГ";
const CELL = 56;
const LEFT = 50;
const TOP = 18;

/** The centre of a cell named by its column letter and row number, row 1 at the bottom. */
const cell = (name) => Figure.cell(LEFT, TOP, CELL, COLUMNS.indexOf(name[0]), 4 - Number(name[1]));

/** A 4 by 4 board: columns А Б В Г from the left below it, rows 1–4 from the bottom at its left. */
function board(f, { shaded = [] } = {}) {
  f.rect(LEFT, TOP, 4 * CELL, 4 * CELL, { fill: TINT, outline: false });
  for (const name of shaded) {
    const [x, y] = cell(name);
    f.rect(x - CELL / 2, y - CELL / 2, CELL, CELL, { fill: DEEP, outline: false });
  }
  f.grid(LEFT, TOP, CELL, 4, 4);
  for (let i = 0; i < 4; i += 1) {
    f.label([LEFT + (i + 0.5) * CELL, TOP + 4 * CELL + 22], COLUMNS[i]);
    f.label([LEFT - 22, TOP + (3.5 - i) * CELL], i + 1);
  }
}

/** A round chip on a cell. */
function chip(f, name, { hollow = false } = {}) {
  f.circle(cell(name), 18, { fill: hollow ? WARM : FOCUS, focus: true, dashed: hollow });
}

const boardSize = [300, 300];

/** Letters on a circle, clockwise from the top. */
const LETTERS = "АБВГДЕ";
const centre = [150, 140];
const ring = 105;

/** The six letters on a circle, with an arrow from each to the next; `marked` arrows start at those letters and are in the accent. */
function letterCircle(f, marked = []) {
  [...LETTERS].forEach((letter, i) => {
    // Ends 6 clear of a letter's ring (radius 20) and of the bold pen's cap.
    const from = onCircle(centre, ring, i * 60 + 17);
    const to = onCircle(centre, ring, i * 60 + 44);
    const focus = marked.includes(letter);
    f.arrow(from, to, { focus, bold: focus, head: focus ? 14 : 11 });
  });
  [...LETTERS].forEach((letter, i) => {
    const at = onCircle(centre, ring, i * 60);
    if (marked.includes(letter)) f.circle(at, 20, { fill: WARM, focus: true });
    f.label(at, letter, { size: 26, bold: true });
  });
}

export const figures = {
  "coordinates-and-codes-address": {
    size: boardSize,
    draw(f) {
      board(f);
      chip(f, "В2");
    },
  },
  "coordinates-and-codes-move": {
    size: boardSize,
    draw(f) {
      board(f);
      chip(f, "Б2");
    },
  },
  "coordinates-and-codes-move-solution": {
    size: boardSize,
    draw(f) {
      board(f);
      chip(f, "Г3", { hollow: true });
      chip(f, "Б2");
      const [b2, c2, d2, d3] = ["Б2", "В2", "Г2", "Г3"].map(cell);
      // The path leaves and reaches the chips 6 clear of their outlines.
      f.arrow([b2[0] + 26, b2[1]], [c2[0] + 6, c2[1]], { focus: true, bold: true, head: 14 });
      f.arrow([c2[0] + 6, c2[1]], [d2[0] + 2, d2[1]], { focus: true, bold: true, head: 14 });
      f.arrow([d2[0], d2[1] + 2], [d3[0], d3[1] + 26], { focus: true, bold: true, head: 14 });
    },
  },
  "coordinates-and-codes-ship": {
    size: boardSize,
    draw(f) {
      board(f, { shaded: ["Б2", "Б3", "Б4"] });
    },
  },
  "coordinates-and-codes-decode": {
    size: [340, 130],
    draw(f) {
      const [x, y, width, height] = [20, 20, 60, 45];
      f.rect(x, y, 5 * width, height, { fill: TINT, outline: false });
      for (let i = 0; i <= 5; i += 1) f.line([x + i * width, y], [x + i * width, y + 2 * height]);
      for (let j = 0; j <= 2; j += 1) f.line([x, y + j * height], [x + 5 * width, y + j * height]);
      [..."КОТДМ"].forEach((letter, i) => {
        f.label([x + (i + 0.5) * width, y + height / 2], i + 1, { size: 24 });
        f.label([x + (i + 0.5) * width, y + 1.5 * height], letter, { size: 24, bold: true });
      });
    },
  },
  "coordinates-and-codes-shift": {
    size: [300, 282],
    draw(f) {
      letterCircle(f);
    },
  },
  "coordinates-and-codes-shift-solution": {
    size: [300, 318],
    draw(f) {
      letterCircle(f, ["Б", "А", "Д"]);
      f.label([150, 292], "БАД → ВБЕ", { size: 24, bold: true });
    },
  },
};
