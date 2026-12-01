import { TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A grid of cells with one block of them picked out: a warm fill and an accent border. */
function gridWithBlock(f, x, y, cell, columns, rows, [column, row, width, height]) {
  f.rect(x, y, columns * cell, rows * cell, { fill: TINT, outline: false });
  f.rect(x + column * cell, y + row * cell, width * cell, height * cell, { fill: WARM, outline: false });
  f.grid(x, y, cell, columns, rows);
  f.rect(x + column * cell, y + row * cell, width * cell, height * cell, { focus: true, bold: true });
}

/** An arc above a line from one x to another, its height growing with the span. */
function hop(f, x1, x2, y, style) {
  const rise = 12 + (x2 - x1) * 0.13;
  f.path(`M ${x1} ${y} C ${x1 + (x2 - x1) * 0.15} ${y - rise * 1.33}, ${x2 - (x2 - x1) * 0.15} ${y - rise * 1.33}, ${x2} ${y}`, style);
}

export const figures = {
  "grid-3-by-2": {
    size: [380, 250],
    draw(f) {
      f.rect(40, 25, 300, 200, { fill: TINT, outline: false });
      f.grid(40, 25, 100, 3, 2);
    },
  },
  "grid-3-by-3": {
    size: [320, 300],
    draw(f) {
      f.rect(25, 15, 270, 270, { fill: TINT, outline: false });
      f.grid(25, 15, 90, 3, 3);
    },
  },
  "four-points": {
    size: [460, 120],
    draw(f) {
      f.line([35, 50], [425, 50]);
      [70, 177, 283, 390].forEach((x, i) => f.vertex([x, 50], i + 1, { at: [0, 34] }));
    },
  },
  "square-diagonals": {
    size: [300, 270],
    draw(f) {
      f.rect(40, 25, 220, 220, { fill: TINT });
      f.line([40, 25], [260, 245]);
      f.line([260, 25], [40, 245]);
    },
  },
  "count-figures-six-cells-solution": {
    size: [450, 195],
    draw(f) {
      gridWithBlock(f, 25, 20, 60, 3, 2, [0, 0, 2, 2]);
      gridWithBlock(f, 245, 20, 60, 3, 2, [1, 0, 2, 2]);
      f.label([85, 165], "левый");
      f.label([365, 165], "правый");
    },
  },
  "count-figures-segments-solution": {
    size: [512, 312],
    draw(f) {
      const xs = [50, 140, 230, 320];
      const rows = [
        [0, "3 отрезка"],
        [1, "2 отрезка"],
        [2, "1 отрезок"],
      ];
      rows.forEach(([from, note], i) => {
        const y = 65 + i * 98;
        f.line([25, y], [345, y], { thin: true });
        for (let to = from + 1; to < 4; to += 1) hop(f, xs[from], xs[to], y, { focus: true });
        xs.forEach((x, k) => f.vertex([x, y], k + 1, { at: [0, 24], focus: k === from }));
        f.label([375, y - 8], note, { anchor: "start" });
      });
    },
  },
  "count-figures-diagonals-solution": {
    size: [478, 285],
    draw(f) {
      // The big square and the group of four share a centre line, with equal side margins.
      const big = [28, 40, 170];
      const [bx, by, bs] = big;
      const c = [bx + bs / 2, by + bs / 2];
      const corners = [[bx, by], [bx + bs, by], [bx + bs, by + bs], [bx, by + bs]];
      corners.forEach((corner, i) => f.polygon([corner, corners[(i + 1) % 4], c], { fill: i % 2 ? TINT : WARM }));
      [[0, -50], [50, 0], [0, 50], [-50, 0]].forEach(([dx, dy], i) => f.label([c[0] + dx, c[1] + dy], i + 1));
      f.label([c[0], 258], "4 маленьких");
      const small = 90;
      [[244, 23], [359, 23], [244, 138], [359, 138]].forEach(([x, y], i) => {
        const k = [[x, y], [x + small, y], [x + small, y + small], [x, y + small]];
        f.polygon([k[i], k[(i + 1) % 4], k[(i + 2) % 4]], { fill: WARM, outline: false });
        f.rect(x, y, small, small);
        f.line(k[0], k[2]);
        f.line(k[1], k[3]);
        f.polygon([k[i], k[(i + 1) % 4], k[(i + 2) % 4]], { focus: true, bold: true });
      });
      f.label([346.5, 258], "4 больших");
    },
  },
  "count-figures-nine-cells-solution": {
    size: [470, 225],
    draw(f) {
      gridWithBlock(f, 40, 45, 30, 3, 3, [0, 0, 1, 1]);
      f.label([85, 190], "9", { size: 28 });
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([c, r], i) => {
        gridWithBlock(f, 165 + (i % 2) * 78, 20 + Math.floor(i / 2) * 78, 22, 3, 3, [c, r, 2, 2]);
      });
      f.label([237, 190], "4", { size: 28 });
      gridWithBlock(f, 355, 45, 30, 3, 3, [0, 0, 3, 3]);
      f.label([400, 190], "1", { size: 28 });
    },
  },
  "count-figures-rectangles-solution": {
    size: [470, 215],
    draw(f) {
      const columns = [
        [[0, 0, 1, 1]],
        [[0, 0, 2, 1], [0, 1, 2, 1]],
        [[0, 0, 1, 2], [1, 0, 1, 2]],
        [[0, 0, 2, 2]],
      ];
      columns.forEach((blocks, i) => {
        const x = 30 + i * 115;
        blocks.forEach((block, j) => {
          const y = blocks.length === 1 ? 50 : 15 + j * 85;
          gridWithBlock(f, x, y, 35, 2, 2, block);
        });
        f.label([x + 35, 192], ["4", "2", "2", "1"][i], { size: 26 });
      });
    },
  },
};
