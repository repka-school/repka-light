import { FOCUS, Figure, INK, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/**
 * A sudoku: thin lines between cells, thick ones around each box of `boxColumns` by `boxRows` cells.
 * `fills` paints cells first: each is [column, row, colour].
 */
export function sudoku(f, x, y, cell, rows, { boxColumns, boxRows, size, fills = [] }) {
  const count = rows.length;
  f.rect(x, y, count * cell, count * cell, { fill: PAPER, outline: false });
  for (const [i, j, fill] of fills) f.rect(x + i * cell, y + j * cell, cell, cell, { fill, outline: false });
  f.grid(x, y, cell, count, count, { thin: true });
  for (let i = 0; i <= count; i += boxColumns) f.line([x + i * cell, y], [x + i * cell, y + count * cell], { width: 4 });
  for (let j = 0; j <= count; j += boxRows) f.line([x, y + j * cell], [x + count * cell, y + j * cell], { width: 4 });
  rows.forEach((row, j) => row.forEach((value, i) => value && f.label(Figure.cell(x, y, cell, i, j), value, { size })));
}

/** A sudoku with one column tinted and the asked cell filled in the accent. */
function solvedSudoku(f, x, y, cell, rows, column, value, options) {
  const fills = rows.map((_, j) => [column, j, TINT]);
  fills[0] = [column, 0, WARM];
  sudoku(f, x, y, cell, rows, { ...options, fills });
  f.rect(x + column * cell, y, cell, cell, { focus: true, width: 4 });
  f.label(Figure.cell(x, y, cell, column, 0), value, { size: options.size, colour: FOCUS, bold: true });
}

/** The pips of one half of a domino: 0, 1, 2 or 3 dots in a square of side `side` centred on (x, y). */
function pips(f, [x, y], count, side) {
  const d = side * 0.24;
  const spots = { 0: [], 1: [[0, 0]], 2: [[-d, -d], [d, d]], 3: [[-d, -d], [0, 0], [d, d]] }[count];
  for (const [dx, dy] of spots) f.circle([x + dx, y + dy], side * 0.085, { fill: INK, outline: false });
}

/** A horizontal domino tile with its left corner at (x, y); halves are `side` square. */
function domino(f, x, y, [a, b], { side = 50, mark } = {}) {
  f.rect(x, y, 2 * side, side, { fill: PAPER, radius: 8 });
  f.line([x + side, y + 8], [x + side, y + side - 8], { thin: true });
  pips(f, [x + side / 2, y + side / 2], a, side);
  pips(f, [x + side * 1.5, y + side / 2], b, side);
  // The mark clears the tile's outline and the divider by about 4.
  if (mark !== undefined) f.rect(x + mark * side + 7, y + 7, side - 14, side - 14, { focus: true, radius: 6 });
}

/** A 2 by 2 grid of squares from the corner (x, y), its lines thin. */
function smallGrid(f, x, y, cell) {
  f.rect(x, y, 2 * cell, 2 * cell, { fill: TINT, outline: false });
  f.grid(x, y, cell, 2, 2, { thin: true });
}

/** A path along the grid lines from the lower left corner: "В" is a step up, "П" one to the right. */
function gridPath(f, x, y, cell, steps) {
  let point = [x, y + 2 * cell];
  const route = [point];
  for (const step of steps) {
    point = step === "В" ? [point[0], point[1] - cell] : [point[0] + cell, point[1]];
    route.push(point);
  }
  f.polyline(route, { focus: true, bold: true });
  f.dot(route[0], { r: 5 });
  f.dot(route[route.length - 1], { r: 5 });
}

const ORDERS = ["ВВПП", "ВПВП", "ВППВ", "ПВВП", "ПВПВ", "ППВВ"];

export const figures = {
  "sudoku-four": {
    size: [300, 280],
    draw(f) {
      sudoku(f, 30, 20, 60, [[1, 0, 0, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]], { boxColumns: 2, boxRows: 2, size: 28 });
    },
  },
  "sudoku-six": {
    size: [330, 312],
    draw(f) {
      const rows = [[1, 0, 0, 4, 5, 6], [4, 5, 6, 1, 2, 3], [2, 3, 4, 5, 6, 1], [5, 6, 1, 2, 3, 4], [3, 4, 5, 6, 1, 2], [6, 1, 2, 3, 4, 5]];
      sudoku(f, 21, 12, 48, rows, { boxColumns: 3, boxRows: 2, size: 24 });
    },
  },
  "grids-and-dominoes-sudoku-four-solution": {
    size: [300, 280],
    draw(f) {
      solvedSudoku(f, 30, 20, 60, [[1, 0, 0, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]], 1, 2, { boxColumns: 2, boxRows: 2, size: 28 });
    },
  },
  "grids-and-dominoes-sudoku-six-solution": {
    size: [330, 312],
    draw(f) {
      const rows = [[1, 0, 0, 4, 5, 6], [4, 5, 6, 1, 2, 3], [2, 3, 4, 5, 6, 1], [5, 6, 1, 2, 3, 4], [3, 4, 5, 6, 1, 2], [6, 1, 2, 3, 4, 5]];
      solvedSudoku(f, 21, 12, 48, rows, 2, 3, { boxColumns: 3, boxRows: 2, size: 24 });
    },
  },
  "grids-and-dominoes-sum-cage": {
    size: [262, 184],
    draw(f) {
      const [x, y, cell] = [30, 20, 72];
      f.rect(x, y, cell, 2 * cell, { fill: TINT, outline: false });
      f.grid(x, y, cell, 1, 2);
      f.label(Figure.cell(x, y, cell, 0, 0), "?", { size: 32, colour: FOCUS, bold: true });
      f.label(Figure.cell(x, y, cell, 0, 1), 1, { size: 32 });
      const right = x + cell + 18;
      f.polyline([[right, y], [right + 10, y], [right + 10, y + 2 * cell], [right, y + 2 * cell]]);
      f.label([right + 22, y + cell], "сумма 4", { anchor: "start" });
    },
  },
  "grids-and-dominoes-paths": {
    size: [325, 300],
    draw(f) {
      const [x, y, cell] = [65, 40, 100];
      f.rect(x, y, 2 * cell, 2 * cell, { fill: TINT, outline: false });
      f.grid(x, y, cell, 2, 2);
      f.dot([x, y + 2 * cell], { r: 7 });
      f.dot([x + 2 * cell, y], { r: 7 });
      f.label([x, y + 2 * cell + 26], "старт");
      f.label([x + 2 * cell, y - 24], "финиш");
    },
  },
  "grids-and-dominoes-paths-solution": {
    size: [480, 312],
    draw(f) {
      ORDERS.forEach((steps, i) => {
        const x = 40 + (i % 3) * 155;
        const y = 16 + Math.floor(i / 3) * 152;
        smallGrid(f, x, y, 50);
        gridPath(f, x, y, 50, steps);
        f.label([x + 50, y + 100 + 24], steps, { size: 24 });
      });
    },
  },
  "grids-and-dominoes-domino-set-solution": {
    size: [380, 220],
    draw(f) {
      const tiles = [[[0, 0], [0, 1], [0, 2]], [[1, 1], [1, 2]], [[2, 2]]];
      tiles.forEach((row, j) => row.forEach((tile, i) => domino(f, 20 + i * 120, 20 + j * 66, tile)));
    },
  },
  "grids-and-dominoes-domino-chain": {
    size: [400, 90],
    draw(f) {
      [[1, 2], [2, 3], [3, 1]].forEach((tile, i) => domino(f, 20 + i * 130, 20, tile));
    },
  },
  "grids-and-dominoes-domino-chain-solution": {
    size: [340, 90],
    draw(f) {
      [[1, 2], [2, 3], [3, 1]].forEach((tile, i) => domino(f, 20 + i * 100, 20, tile, { mark: i === 2 ? 1 : undefined }));
    },
  },
};
