import { FOCUS, Figure, SHADE, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** Numbered squares of a net: each is [column, row, name], in cells from the corner (x, y). */
export function net(f, x, y, cell, squares) {
  for (const [column, row] of squares) f.rect(x + column * cell, y + row * cell, cell, cell, { fill: TINT });
  for (const [column, row, name] of squares) f.label(Figure.cell(x, y, cell, column, row), name, { size: 26 });
}

/**
 * Unit cubes seen from above and in front. A cube is [x, y, z]: x runs to the
 * lower right, y to the lower left, z up. Nearer cubes are drawn over farther ones.
 */
export function blocks(f, [ox, oy], side, cubes) {
  const across = side * 0.866;
  const down = side * 0.5;
  const at = (x, y, z) => [ox + (x - y) * across, oy + (x + y) * down - z * side];
  const left = "#cfe0d6";
  for (const [i, j, k] of [...cubes].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))) {
    f.polygon([at(i, j, k + 1), at(i + 1, j, k + 1), at(i + 1, j + 1, k + 1), at(i, j + 1, k + 1)], { fill: TINT });
    f.polygon([at(i, j + 1, k), at(i + 1, j + 1, k), at(i + 1, j + 1, k + 1), at(i, j + 1, k + 1)], { fill: left });
    f.polygon([at(i + 1, j, k), at(i + 1, j + 1, k), at(i + 1, j + 1, k + 1), at(i + 1, j, k + 1)], { fill: SHADE });
  }
}

const netSquares = [[0, 1, 1], [1, 1, 2], [2, 1, 3], [3, 1, 4], [1, 0, 5], [1, 2, 6]];

/** The cube net with two of its squares filled in the accent. */
function markedNet(f, names) {
  net(f, 30, 25, 80, netSquares);
  for (const [column, row, name] of netSquares.filter((square) => names.includes(square[2]))) {
    f.rect(30 + column * 80, 25 + row * 80, 80, 80, { fill: WARM, focus: true, width: 4 });
    f.label(Figure.cell(30, 25, 80, column, row), name, { size: 26, colour: FOCUS, bold: true });
  }
}

export const figures = {
  "cube-net": {
    size: [380, 290],
    draw(f) {
      net(f, 30, 25, 80, [[0, 1, 1], [1, 1, 2], [2, 1, 3], [3, 1, 4], [1, 0, 5], [1, 2, 6]]);
    },
  },
  "six-square-strip": {
    size: [520, 120],
    draw(f) {
      net(f, 32, 22, 76, [1, 2, 3, 4, 5, 6].map((name, i) => [i, 0, name]));
    },
  },
  "five-cubes": {
    size: [340, 300],
    draw(f) {
      blocks(f, [170, 152], 68, [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]]);
    },
  },
  "cubes-opposite-solution": {
    size: [380, 290],
    draw(f) {
      markedNet(f, [2, 4]);
    },
  },
  "cubes-other-opposite-solution": {
    size: [380, 290],
    draw(f) {
      markedNet(f, [5, 6]);
    },
  },
  "cubes-top-view-solution": {
    size: [475, 260],
    draw(f) {
      blocks(f, [115, 130], 56, [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]]);
      f.arrow([235, 135], [290, 135], { head: 14 });
      const [x, y, cell] = [315, 65, 70];
      f.rect(x, y, 2 * cell, 2 * cell, { fill: TINT, outline: false });
      f.grid(x, y, cell, 2, 2);
      f.label([x + cell, y + 2 * cell + 26], "вид сверху", { size: 22 });
    },
  },
  "cubes-strip-net-solution": {
    size: [520, 200],
    draw(f) {
      const [x, y, cell] = [32, 76, 76];
      net(f, x, y, cell, [1, 2, 3, 4, 5, 6].map((name, i) => [i, 0, name]));
      for (const [column, place] of [[4, 1], [5, 2]]) {
        f.rect(x + column * cell, y, cell, cell, { fill: WARM, focus: true, width: 4 });
        f.label(Figure.cell(x, y, cell, column, 0), column + 1, { size: 26, colour: FOCUS, bold: true });
        f.label([x + (column + 0.5) * cell, y + cell + 26], `на ${place}`, { colour: FOCUS });
      }
      f.polyline([[x + 4, y - 10], [x + 4, y - 20], [x + 4 * cell - 4, y - 20], [x + 4 * cell - 4, y - 10]]);
      f.label([x + 2 * cell, y - 44], "пояс вокруг куба", { size: 20 });
    },
  },
};
