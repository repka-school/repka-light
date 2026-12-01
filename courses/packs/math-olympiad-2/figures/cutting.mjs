import { BOLD, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A straight cut: a dashed accent line running a little past the paper on both ends. */
function cut(f, from, to) {
  f.line(from, to, { focus: true, dashed: true, width: 5 });
}

/** The 3 by 3 square without its upper right cell, which is left as a dashed outline. */
function cornerless(f, x, y, cell) {
  const outline = [[x, y], [x + 2 * cell, y], [x + 2 * cell, y + cell], [x + 3 * cell, y + cell], [x + 3 * cell, y + 3 * cell], [x, y + 3 * cell]];
  f.rect(x + 2 * cell, y, cell, cell, { dashed: true, thin: true });
  f.polygon(outline, { fill: TINT, outline: false });
  f.grid(x, y + cell, cell, 3, 2);
  f.grid(x, y, cell, 2, 1);
  f.polygon(outline);
}

export const figures = {
  "grid-4-by-2": {
    size: [460, 240],
    draw(f) {
      f.rect(30, 20, 400, 200, { fill: TINT, outline: false });
      f.grid(30, 20, 100, 4, 2);
    },
  },
  "cutting-strip": {
    size: [420, 110],
    draw(f) {
      f.rect(30, 25, 360, 60, { fill: TINT, outline: false });
      f.grid(30, 25, 60, 6, 1);
    },
  },
  "cutting-strip-solution": {
    size: [420, 150],
    draw(f) {
      f.rect(30, 25, 360, 60, { fill: TINT, outline: false });
      f.grid(30, 25, 60, 6, 1);
      cut(f, [210, 10], [210, 100]);
      f.label([120, 120], "3 клетки");
      f.label([300, 120], "3 клетки");
    },
  },
  "cutting-two-squares-solution": {
    size: [460, 270],
    draw(f) {
      f.rect(30, 35, 400, 200, { fill: TINT, outline: false });
      f.grid(30, 35, 100, 4, 2);
      cut(f, [230, 17], [230, 253]);
    },
  },
  "cutting-equal-shapes": {
    size: [460, 180],
    draw(f) {
      f.grid(30, 20, 40, 10, 3, { paper: true });
      f.rect(70, 40, 80, 80, { fill: TINT, outline: false });
      f.grid(70, 40, 40, 2, 2);
      f.rect(230, 60, 160, 40, { fill: WARM, outline: false });
      f.grid(230, 60, 40, 4, 1);
      f.label([110, 155], "квадрат");
      f.label([310, 155], "полоска");
    },
  },
  "cutting-dominoes": {
    size: [260, 230],
    draw(f) {
      cornerless(f, 40, 25, 60);
    },
  },
  "cutting-dominoes-solution": {
    size: [260, 230],
    draw(f) {
      const [x, y, c] = [40, 25, 60];
      cornerless(f, x, y, c);
      const bold = { width: BOLD };
      f.line([x, y + c], [x + 2 * c, y + c], bold);
      f.line([x + c, y + c], [x + c, y + 3 * c], bold);
      f.line([x + 2 * c, y + c], [x + 2 * c, y + 3 * c], bold);
      f.polygon([[x, y], [x + 2 * c, y], [x + 2 * c, y + c], [x + 3 * c, y + c], [x + 3 * c, y + 3 * c], [x, y + 3 * c]], bold);
      [[x + c, y + c / 2], [x + c / 2, y + 2 * c], [x + 1.5 * c, y + 2 * c], [x + 2.5 * c, y + 2 * c]].forEach((at, i) => {
        f.circle(at, 17, { fill: PAPER, thin: true });
        f.label(at, i + 1);
      });
    },
  },
  "cutting-three-strips": {
    size: [300, 220],
    draw(f) {
      f.rect(30, 20, 240, 180, { fill: TINT, outline: false });
      f.grid(30, 20, 60, 4, 3);
    },
  },
  "cutting-three-strips-solution": {
    size: [300, 220],
    draw(f) {
      f.rect(30, 20, 240, 180, { fill: TINT, outline: false });
      f.grid(30, 20, 60, 4, 3);
      cut(f, [16, 80], [284, 80]);
      cut(f, [16, 140], [284, 140]);
    },
  },
};
