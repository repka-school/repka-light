import { bracket, row } from "./worst-case.mjs";

export const figures = {
  "enough-information-hidden-count-solution": {
    size: [520, 180],
    draw(f) {
      // A ball reaches 23.5 from its centre with its outline: 6 between balls, 12 between groups,
      // each bracket as wide as its balls; the last caption overhangs its bracket by about 9.
      const [step, reach, gap, y] = [53, 23.5, 12, 88];
      const groups = [["К", 4, "4 красных"], ["С", 3, "3 синих"], ["Зл", 2, "2 зелёных"]];
      let left = 14;
      const spans = groups.map(([letter, count, words], i) => {
        const right = left + (count - 1) * step + 2 * reach;
        row(f, "ball", left + reach, y, step, Array(count).fill(letter));
        bracket(f, left, right, y + 40, words, { focus: i === 2 });
        const span = [left, right];
        left = right + gap;
        return span;
      });
      const [start, end] = [spans[0][0], spans[2][1]];
      f.polyline([[start, y - 32], [start, y - 42], [end, y - 42], [end, y - 32]], { thin: true });
      f.label([(start + end) / 2, y - 64], "всего 9", { size: 20 });
    },
  },
};
