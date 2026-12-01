import { FOCUS, LABEL, PAPER } from "../../../../scripts/figures/figure.mjs";

/** Five towns and six roads. */
export const towns = { 1: [70, 235], 2: [70, 65], 3: [270, 65], 4: [270, 235], 5: [385, 30] };
export const roads = [[2, 3], [1, 2], [1, 4], [3, 4], [1, 3], [3, 5]];
export const townNames = { 1: [-22, 10], 2: [-22, -10], 3: [-8, -26], 4: [22, 10], 5: [24, 0] };

const same = ([a, b], [c, d]) => (a === c && b === d) || (a === d && b === c);

/**
 * The scheme of towns and roads, moved by `at` and shrunk by `scale`: `marked` roads bold in the accent,
 * `extra` roads dashed in the accent and bent through the point `bend`.
 */
function scheme(f, { marked = [], extra = [], bend, scale = 1, at = [0, 0], size = LABEL } = {}) {
  const place = (name) => [at[0] + towns[name][0] * scale, at[1] + towns[name][1] * scale];
  for (const road of roads) {
    const focus = marked.some((m) => same(m, road));
    f.line(place(road[0]), place(road[1]), focus ? { focus: true, bold: true } : {});
  }
  for (const [a, b] of extra) {
    const [p, q] = [place(a), place(b)];
    f.path(`M ${p[0]} ${p[1]} Q ${bend[0]} ${bend[1]} ${q[0]} ${q[1]}`, { focus: true, dashed: true, bold: true });
  }
  for (const name of [1, 2, 3, 4, 5]) {
    const [x, y] = place(name);
    f.dot([x, y], { r: 7 });
    f.label([x + townNames[name][0], y + townNames[name][1]], name, { size });
  }
  return place;
}

/** A road counter: a small filled accent disc with a white number, on the middle of a road. */
function tag(f, centre, number) {
  f.circle(centre, 13, { fill: FOCUS, outline: false });
  f.label(centre, number, { size: 18, colour: PAPER, bold: true });
}

const middle = ([a, b]) => [(towns[a][0] + towns[b][0]) / 2, (towns[a][1] + towns[b][1]) / 2];

export const figures = {
  "roads-five": {
    size: [440, 280],
    draw(f) {
      for (const [a, b] of roads) f.line(towns[a], towns[b]);
      for (const name of [1, 2, 3, 4, 5]) f.vertex(towns[name], name, { at: townNames[name], r: 7 });
    },
  },
  "graphs-shortest-path-solution": {
    size: [440, 280],
    draw(f) {
      scheme(f, { marked: [[2, 3], [3, 5]] });
      tag(f, middle([2, 3]), 1);
      tag(f, middle([3, 5]), 2);
    },
  },
  "graphs-different-paths-solution": {
    size: [480, 320],
    draw(f) {
      const routes = [[[1, 3]], [[1, 2], [2, 3]], [[1, 4], [4, 3]]];
      const corners = [[13, 17], [248, 17], [131, 175]];
      routes.forEach((marked, i) => scheme(f, { marked, scale: 0.48, at: corners[i], size: 24 }));
    },
  },
  "graphs-new-road-solution": {
    size: [440, 310],
    draw(f) {
      scheme(f, { extra: [[2, 5]], bend: [200, 0], at: [0, 30] });
    },
  },
  "graphs-roads-solution": {
    size: [440, 280],
    draw(f) {
      scheme(f);
      const order = [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3], [3, 5]];
      order.forEach((road, i) => tag(f, middle(road), i + 1));
    },
  },
  "graphs-neighbors-solution": {
    size: [440, 280],
    draw(f) {
      scheme(f, { marked: [[3, 1], [3, 2], [3, 4], [3, 5]] });
    },
  },
};
