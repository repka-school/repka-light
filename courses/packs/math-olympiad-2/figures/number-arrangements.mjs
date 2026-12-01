import { Figure, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A table of cells with numbers; "?" marks the unknown cell, 0 an empty one. */
function cells(f, x, y, size, rows) {
  rows.forEach((row, j) =>
    row.forEach((value, i) => {
      f.rect(x + i * size, y + j * size, size, size, { fill: value === "?" ? WARM : PAPER, outline: false });
      if (value) f.label(Figure.cell(x, y, size, i, j), value, { size: 30, bold: value === "?" });
    }),
  );
  f.grid(x, y, size, rows[0].length, rows.length);
}

/** A circle for a number, empty when no value is given. */
function slot(f, centre, value) {
  f.circle(centre, 24, { fill: value === "?" ? WARM : PAPER });
  if (value !== undefined) f.label(centre, value, { size: 26, bold: value === "?" });
}

export const figures = {
  "number-arrangements-row": {
    size: [260, 110],
    draw(f) {
      cells(f, 25, 20, 70, [[4, "?", 3]]);
    },
  },
  "number-arrangements-magic-center": {
    size: [260, 260],
    draw(f) {
      cells(f, 25, 25, 70, [[8, 1, 6], [3, "?", 7], [4, 9, 2]]);
    },
  },
  "number-arrangements-shared-cell": {
    size: [190, 190],
    draw(f) {
      cells(f, 25, 25, 70, [[2, "?"], [5, 1]]);
    },
  },
  "number-arrangements-triangle-side": {
    size: [400, 260],
    draw(f) {
      const [a, b, c] = [[60, 220], [340, 220], [200, 40]];
      f.polygon([a, b, c], { fill: TINT });
      slot(f, c);
      slot(f, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]);
      slot(f, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]);
      slot(f, a, 2);
      slot(f, [(a[0] + b[0]) / 2, a[1]], "?");
      slot(f, b, 4);
    },
  },
  "number-arrangements-impossible-square": {
    size: [500, 200],
    draw(f) {
      f.rect(25, 25, 150, 150, { fill: TINT, outline: false });
      f.grid(25, 25, 75, 2, 2);
      [235, 305, 375, 445].map((cx) => [cx, 100]).forEach((at, i) => {
        f.rect(at[0] - 28, at[1] - 28, 56, 56, { radius: 10, fill: WARM });
        f.label(at, i + 1, { size: 30 });
      });
    },
  },
};
