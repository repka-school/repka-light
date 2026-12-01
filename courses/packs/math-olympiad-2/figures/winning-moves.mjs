import { FOCUS, SHADE, WARM } from "../../../../scripts/figures/figure.mjs";

/** A stone: a flat oval; `taken` stones are drawn in the accent. */
function stone(f, [x, y], { taken = false } = {}) {
  f.ellipse([x, y], 22, 17, { fill: taken ? WARM : SHADE, focus: taken });
}

/** Stones in a row from x, `gap` apart. */
function row(f, x, y, count, gap = 54) {
  for (let i = 0; i < count; i += 1) stone(f, [x + i * gap, y]);
}

/** A square bracket under the stones from x1 to x2, with its label below. */
function bracket(f, x1, x2, y, text, { focus = false } = {}) {
  f.polyline([[x1, y - 8], [x1, y], [x2, y], [x2, y - 8]], { focus });
  f.label([(x1 + x2) / 2, y + 24], text, { colour: focus ? FOCUS : undefined });
}

/** A pile of four stones, two by two, inside a thin outline. */
function heap(f, x, y) {
  f.rect(x - 60, y - 48, 120, 96, { radius: 18, thin: true });
  for (const [dx, dy] of [[-26, -20], [26, -20], [-26, 20], [26, 20]]) stone(f, [x + dx, y + dy]);
}

export const figures = {
  "winning-moves-two-stones": {
    size: [290, 80],
    draw(f) {
      row(f, 118, 40, 2);
    },
  },
  "winning-moves-three-stones": {
    size: [290, 80],
    draw(f) {
      row(f, 91, 40, 3);
    },
  },
  "winning-moves-four-stones": {
    size: [290, 80],
    draw(f) {
      row(f, 64, 40, 4);
    },
  },
  "winning-moves-four-stones-solution": {
    size: [302, 128],
    draw(f) {
      stone(f, [47, 40], { taken: true });
      for (let i = 0; i < 3; i += 1) stone(f, [137 + i * 60, 40]);
      bracket(f, 21, 73, 74, "ты: 1", { focus: true });
      bracket(f, 111, 283, 74, "осталось 3");
    },
  },
  "winning-moves-eight-stones": {
    size: [470, 80],
    draw(f) {
      row(f, 46, 40, 8);
    },
  },
  "winning-moves-eight-stones-solution": {
    size: [476, 150],
    draw(f) {
      // Stones 53 apart leave 6 between outlines; each bracket reaches 24 past its outer stones' centres.
      const step = 53;
      const y = 36;
      const groups = [[40, 2], [159, 3], [331, 3]];
      groups.forEach(([x, count], g) => {
        for (let i = 0; i < count; i += 1) stone(f, [x + i * step, y], { taken: g === 0 });
      });
      const ends = groups.map(([x, count]) => [x - 24, x + (count - 1) * step + 24]);
      bracket(f, ...ends[0], y + 34, "ты: 2", { focus: true });
      bracket(f, ...ends[1], y + 34, "ход + ответ");
      bracket(f, ...ends[2], y + 34, "ход + ответ");
      f.label([groups[1][0] + step, y + 88], "= 3");
      f.label([groups[2][0] + step, y + 88], "= 3");
    },
  },
  "winning-moves-mirror-piles": {
    size: [340, 136],
    draw(f) {
      heap(f, 90, 68);
      heap(f, 250, 68);
    },
  },
};
