import { TINT, WARM } from "../../../../scripts/figures/figure.mjs";

const WIDTH = 140;
const STEP = 158;

/** A box with a lid 2 wider on each side, its number on the lid and its inscription inside. */
function box(f, x, number, lines) {
  f.rect(x, 48, WIDTH, 140, { fill: WARM });
  f.rect(x - 2, 20, WIDTH + 4, 30, { fill: TINT });
  f.label([x + WIDTH / 2, 35], `коробка ${number}`, { size: 22, bold: true });
  lines.forEach((line, i) => f.label([x + WIDTH / 2, 100 + i * 36], line, { size: 24 }));
}

export const figures = {
  "truth-and-lies-boxes": {
    size: [494, 208],
    draw(f) {
      box(f, 19, 1, ["Приз", "здесь"]);
      box(f, 19 + STEP, 2, ["Приз", "не здесь"]);
      box(f, 19 + 2 * STEP, 3, ["Приз не в", "коробке 1"]);
    },
  },
};
