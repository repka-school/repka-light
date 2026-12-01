import { FOCUS, INK, PAPER } from "../../../../scripts/figures/figure.mjs";

/** Two overlapping circles with their names above and a number in each region, moved down by `dy`. */
function twoSets(f, [only, both, other], { names, focus, dy = 0 } = {}) {
  f.circle([170, 150 + dy], 100);
  f.circle([290, 150 + dy], 100);
  f.label([130, 32 + dy], names[0], { size: 22 });
  f.label([330, 32 + dy], names[1], { size: 22 });
  [[118, only], [230, both], [342, other]].forEach(([x, value], i) =>
    f.label([x, 150 + dy], value, { size: 30, bold: focus === i, colour: focus === i ? FOCUS : INK }),
  );
}

export const figures = {
  "sets-regions": {
    size: [460, 290],
    draw(f) {
      f.rect(20, 20, 420, 250, { radius: 8, fill: PAPER });
      f.circle([170, 140], 100);
      f.circle([290, 140], 100);
      f.label([118, 140], 1, { size: 26 });
      f.label([230, 140], 2, { size: 26 });
      f.label([342, 140], 3, { size: 26 });
      f.label([408, 240], 4, { size: 26 });
    },
  },
  "sets-and-circles-union-solution": {
    size: [460, 280],
    draw(f) {
      twoSets(f, [3, 4, 2], { names: ["шахматы", "шашки"] });
    },
  },
  "sets-and-circles-overlap-solution": {
    size: [460, 280],
    draw(f) {
      twoSets(f, [2, 3, 3], { names: ["яблоки: 5", "груши: 6"], focus: 1 });
    },
  },
  "sets-and-circles-outside-solution": {
    size: [460, 320],
    draw(f) {
      // The frame stands 20 from every edge; the names keep about 10 below its top.
      f.rect(20, 20, 420, 280, { radius: 8, fill: PAPER });
      twoSets(f, [3, 1, 2], { names: ["рисование", "музыка"], dy: 8 });
      f.label([36, 280], "всего 10", { size: 20, anchor: "start" });
      f.label([405, 272], 4, { size: 30, bold: true, colour: FOCUS });
    },
  },
};
