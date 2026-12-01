import { Figure, SHADE, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** The seven pieces of a tangram, in parts of the side of its square. */
export const tangram = {
  1: [[0, 0], [1, 0], [0.5, 0.5]],
  2: [[0, 0], [0, 1], [0.5, 0.5]],
  3: [[0, 1], [0.25, 0.75], [0.5, 1]],
  4: [[0.5, 0.5], [0.75, 0.75], [0.5, 1], [0.25, 0.75]],
  5: [[0.5, 0.5], [0.75, 0.25], [0.75, 0.75]],
  6: [[0.75, 0.25], [1, 0], [1, 0.5], [0.75, 0.75]],
  7: [[0.5, 1], [1, 0.5], [1, 1]],
};

const centre = (list) => [list.reduce((sum, [x]) => sum + x, 0) / list.length, list.reduce((sum, [, y]) => sum + y, 0) / list.length];

/** Six numbered columns of three cells, a dashed mirror line between the third and the fourth, and some cells filled. */
function mirrorSheet(f, filled) {
  const [x, y, cell] = [30, 50, 52];
  for (const [column, row, fill] of filled) f.rect(x + column * cell, y + row * cell, cell, cell, { fill, outline: false });
  f.grid(x, y, cell, 6, 3);
  for (let i = 0; i < 6; i += 1) f.label([x + (i + 0.5) * cell, 25], i + 1);
  f.line([x + 3 * cell, y - 14], [x + 3 * cell, y + 3 * cell + 14], { focus: true, dashed: true, width: 4 });
  return { x, y, cell };
}

/** A rectangle of 6 by 4 cells on squared paper. */
function paperRectangle(f) {
  const [x, y, cell] = [25, 20, 36];
  f.grid(x, y, cell, 8, 6, { paper: true });
  f.rect(x + cell, y + cell, 6 * cell, 4 * cell, { fill: TINT, outline: false });
  f.grid(x + cell, y + cell, cell, 6, 4, { thin: true });
  f.rect(x + cell, y + cell, 6 * cell, 4 * cell);
  return { left: x + cell, top: y + cell, right: x + 7 * cell, bottom: y + 5 * cell };
}

/** A strip of five cells. */
function bar(f, x, y, cell, fill) {
  f.rect(x, y, 5 * cell, cell, { fill, outline: false });
  f.grid(x, y, cell, 5, 1);
}

export const figures = {
  "tangram-seven": {
    size: [320, 300],
    draw(f) {
      const at = ([x, y]) => [25 + x * 270, 15 + y * 270];
      for (const piece of Object.values(tangram)) f.polygon(piece.map(at), { fill: TINT });
      for (const [name, piece] of Object.entries(tangram)) f.label(at(centre(piece)), name);
    },
  },
  "symmetry-and-puzzles-mirror-cell": {
    size: [372, 236],
    draw(f) {
      mirrorSheet(f, [[1, 1, SHADE]]);
    },
  },
  "symmetry-and-puzzles-mirror-cell-solution": {
    size: [372, 286],
    draw(f) {
      const { x, y, cell } = mirrorSheet(f, [[1, 1, SHADE], [4, 1, WARM]]);
      f.rect(x + 4 * cell, y + cell, cell, cell, { focus: true, bold: true });
      const bottom = y + 3 * cell + 20;
      const pair = (a, b, depth, style) => {
        const [xa, xb] = [x + (a + 0.5) * cell, x + (b + 0.5) * cell];
        f.path(`M ${xa} ${bottom} C ${xa} ${bottom + depth}, ${xb} ${bottom + depth}, ${xb} ${bottom}`, style);
      };
      pair(2, 3, 30, { thin: true });
      pair(1, 4, 58, { focus: true });
    },
  },
  "symmetry-and-puzzles-rectangle-axes": {
    size: [338, 256],
    draw(f) {
      paperRectangle(f);
    },
  },
  "symmetry-and-puzzles-rectangle-axes-solution": {
    size: [338, 256],
    draw(f) {
      const { left, top, right, bottom } = paperRectangle(f);
      const [cx, cy] = [(left + right) / 2, (top + bottom) / 2];
      f.line([cx, top - 26], [cx, bottom + 26], { focus: true, dashed: true, width: 4 });
      f.line([left - 26, cy], [right + 26, cy], { focus: true, dashed: true, width: 4 });
    },
  },
  "symmetry-and-puzzles-small-triangles-solution": {
    size: [450, 210],
    draw(f) {
      const side = 130;
      const pieces = (x, y, gap) => {
        const three = [[x - gap, y + side - gap], [x - gap, y - gap], [x + side - gap, y - gap]];
        const five = [[x + gap, y + side + gap], [x + side + gap, y + side + gap], [x + side + gap, y + gap]];
        f.polygon(three, { fill: TINT });
        f.polygon(five, { fill: WARM });
        f.line(three[0], three[2], { focus: true, bold: true });
        f.line(five[0], five[2], { focus: true, bold: true });
        f.label(centre(three), 3);
        f.label(centre(five), 5);
      };
      pieces(40, 40, 14);
      f.arrow([215, 105], [265, 105], { head: 14 });
      pieces(290, 40, 0);
    },
  },
  "symmetry-and-puzzles-pentomino-bars": {
    size: [330, 170],
    draw(f) {
      bar(f, 40, 25, 50, TINT);
      bar(f, 40, 105, 50, WARM);
    },
  },
  "symmetry-and-puzzles-pentomino-bars-solution": {
    size: [330, 150],
    draw(f) {
      bar(f, 40, 25, 50, TINT);
      bar(f, 40, 75, 50, WARM);
      f.rect(40, 25, 250, 100, { bold: true });
      for (let i = 0; i < 10; i += 1) f.label(Figure.cell(40, 25, 50, i % 5, Math.floor(i / 5)), i + 1);
    },
  },
};
