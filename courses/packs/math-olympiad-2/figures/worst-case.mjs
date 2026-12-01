import { INK, PAPER, TINT, WATER, FOCUS } from "../../../../scripts/figures/figure.mjs";

const RED = "#ec9f8f";

/** Each colour has a fill and a mark: Б white, Ч black, К red, С blue, Зл green (a bare З reads as 3). */
const colours = {
  Б: { fill: PAPER, text: INK },
  Ч: { fill: INK, text: PAPER },
  К: { fill: RED, text: INK },
  С: { fill: WATER, text: INK },
  Зл: { fill: TINT, text: INK },
};

const shapes = {
  ball: { r: 22 },
  sock: [[-13, -30], [11, -30], [11, 6], [27, 13], [27, 30], [-13, 30]],
  pencil: [[-20, -36], [20, -36], [20, 18], [0, 42], [-20, 18]],
};

/**
 * One drawn item: a ball, a sock or a pencil with its colour letter. A `?`
 * is the next item, not known yet: a dashed accent outline.
 */
export function item(f, kind, [x, y], letter, { focus = false } = {}) {
  const unknown = letter === "?";
  const { fill, text } = unknown ? { fill: PAPER, text: FOCUS } : colours[letter];
  const style = unknown ? { fill, focus: true, dashed: true } : { fill, focus, width: focus ? 4.5 : undefined };
  if (kind === "ball") f.circle([x, y], shapes.ball.r, style);
  else f.polygon(shapes[kind].map(([dx, dy]) => [x + dx, y + dy]), style);
  const at = kind === "ball" ? [x, y] : kind === "sock" ? [x - 1, y - 9] : [x, y - 10];
  f.label(at, letter, { size: letter.length > 1 ? 19 : 22, bold: true, colour: text });
}

/** A bracket under the items from x1 to x2, with its words below. */
export function bracket(f, x1, x2, y, words, { focus = false } = {}) {
  f.polyline([[x1, y - 8], [x1, y], [x2, y], [x2, y - 8]], { thin: !focus, focus });
  f.label([(x1 + x2) / 2, y + 22], words, { size: 22, colour: focus ? FOCUS : INK });
}

/** A ring around the item that decides. */
export function ring(f, centre) {
  f.circle(centre, 29, { focus: true, width: 3 });
}

/** A bag drawn from its top centre, `width` wide and `height` tall. */
function bag(f, [x, y], width, height) {
  const w = width / 2;
  f.path(
    `M ${x - 34} ${y + 18} C ${x - w} ${y + 30} ${x - w - 6} ${y + height - 40} ${x - w + 30} ${y + height} ` +
      `L ${x + w - 30} ${y + height} C ${x + w + 6} ${y + height - 40} ${x + w} ${y + 30} ${x + 34} ${y + 18} Z`,
    { fill: TINT },
  );
  f.path(`M ${x - 34} ${y + 18} L ${x - 24} ${y} L ${x + 24} ${y} L ${x + 34} ${y + 18}`, { fill: TINT });
  f.line([x - 27, y + 10], [x + 27, y + 10], { bold: true });
}

/** A row of drawn items, from the left, `step` apart. */
export function row(f, kind, x, y, step, letters, { focus = -1 } = {}) {
  return letters.map((letter, i) => {
    const at = [x + i * step, y];
    item(f, kind, at, letter, { focus: i === focus });
    return at;
  });
}

export const figures = {
  "worst-case-one-black": {
    size: [340, 250],
    draw(f) {
      bag(f, [170, 20], 300, 210);
      const balls = [
        [[95, 125], "Б"], [[150, 120], "Ч"], [[205, 125], "Б"], [[260, 130], "Б"],
        [[120, 185], "Ч"], [[175, 185], "Б"], [[230, 190], "Ч"],
      ];
      for (const [at, letter] of balls) item(f, "ball", at, letter);
    },
  },
  "worst-case-one-black-solution": {
    size: [372, 154],
    draw(f) {
      // The ringed ball stands 7 further off, so the ring clears ball 4 as the balls clear each other.
      const places = [...row(f, "ball", 45, 66, 65, ["Б", "Б", "Б", "Б"]), ...row(f, "ball", 45 + 4 * 65 + 7, 66, 0, ["Ч"])];
      places.forEach(([x], i) => f.label([x, 22], i + 1, { size: 20 }));
      ring(f, places[4]);
      bracket(f, 25, 260, 104, "4 белых");
      f.label([places[4][0], 126], "чёрный", { size: 22, colour: FOCUS });
    },
  },
  "worst-case-same-color-solution": {
    size: [300, 150],
    draw(f) {
      row(f, "sock", 50, 55, 95, ["К", "С", "?"]);
      bracket(f, 28, 182, 100, "разного цвета");
      f.label([240, 122], "К или С", { size: 22, colour: FOCUS });
    },
  },
  "worst-case-three-colors-solution": {
    size: [340, 140],
    draw(f) {
      row(f, "ball", 40, 45, 75, ["Б", "К", "С", "?"]);
      bracket(f, 18, 212, 85, "все разные");
      f.label([265, 107], "Б, К или С", { size: 22, colour: FOCUS });
    },
  },
  "worst-case-three-same-solution": {
    size: [396, 180],
    draw(f) {
      row(f, "pencil", 46, 60, 60, ["К", "К"]);
      row(f, "pencil", 186, 60, 60, ["С", "С"]);
      row(f, "pencil", 336, 60, 0, ["?"]);
      bracket(f, 26, 126, 120, "2 красных");
      bracket(f, 166, 266, 120, "2 синих");
      f.label([336, 142], "К или С", { size: 22, colour: FOCUS });
    },
  },
  "worst-case-two-green-solution": {
    size: [450, 140],
    draw(f) {
      const places = row(f, "ball", 42, 46, 60, ["К", "К", "К", "К", "К", "Зл", "Зл"]);
      ring(f, places[6]);
      bracket(f, 20, 304, 89, "5 красных");
      bracket(f, 320, 424, 89, "2 зелёных", { focus: true });
    },
  },
};
