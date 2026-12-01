import { FOCUS, INK, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A person or an animal as a circle with a letter or a number. */
function token(f, centre, text, { fill = PAPER, focus = false, r = 22 } = {}) {
  f.circle(centre, r, { fill, focus });
  f.label(centre, text, { size: 22, bold: true, colour: focus ? FOCUS : INK });
}

export const figures = {
  "reading-cats-solution": {
    size: [300, 280],
    draw(f) {
      const corners = [[60, 60], [240, 60], [240, 220], [60, 220]];
      f.rect(30, 30, 240, 220, { fill: TINT });
      const [first, ...others] = corners;
      for (const corner of others) {
        const length = Math.hypot(corner[0] - first[0], corner[1] - first[1]);
        const [ux, uy] = [(corner[0] - first[0]) / length, (corner[1] - first[1]) / length];
        f.arrow([first[0] + ux * 30, first[1] + uy * 30], [corner[0] - ux * 30, corner[1] - uy * 30], { focus: true });
      }
      corners.forEach((corner, i) => token(f, corner, i + 1, { focus: i === 0 }));
    },
  },
  "reading-horses-solution": {
    size: [520, 250],
    draw(f) {
      const [start, finish] = [80, 440];
      f.line([start, 30], [start, 200], { dashed: true });
      f.line([finish, 30], [finish, 200], { dashed: true });
      f.label([start, 225], "старт", { size: 22 });
      f.label([finish, 225], "финиш", { size: 22 });
      [60, 115, 170].forEach((y, i) => {
        token(f, [start - 34, y], i + 1, { fill: WARM, r: 18 });
        f.arrow([start + 4, y], [finish - 4, y], { focus: true });
        f.label([(start + finish) / 2, y - 18], "12 км", { size: 20, colour: FOCUS, bold: true });
      });
    },
  },
  "reading-siblings-solution": {
    size: [440, 226],
    draw(f) {
      const brothers = [70, 145, 220, 295, 370].map((x) => [x, 60]);
      const sister = [220, 180];
      for (const brother of brothers) f.line([brother[0], brother[1] + 22], [sister[0], sister[1] - 24], { thin: true });
      brothers.forEach((at) => token(f, at, "М", { fill: TINT }));
      token(f, sister, "Д", { fill: WARM, focus: true, r: 24 });
      f.label([220, 20], "5 сыновей", { size: 20 });
      f.label([256, 182], "1 дочь", { size: 20, colour: FOCUS, bold: true, anchor: "start" });
    },
  },
};
