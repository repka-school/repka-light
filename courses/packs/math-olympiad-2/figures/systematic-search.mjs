import { FOCUS, GRID, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** A place on a map: a rounded box with its name. */
function place(f, [x, y], name, width) {
  f.rect(x - width / 2, y - 24, width, 48, { radius: 10, fill: TINT });
  f.label([x, y], name, { size: 26 });
}

/** A path from one point to another, bent sideways by `bend` at its middle. */
function path(f, [x1, y1], [x2, y2], bend) {
  const control = [(x1 + x2) / 2, (y1 + y2) / 2 + bend * 2];
  f.path(`M ${x1} ${y1} Q ${control[0]} ${control[1]} ${x2} ${y2}`);
  return [(x1 + x2) / 2, (y1 + y2) / 2 + bend];
}

/** A name of a path, on a white disc over its line. */
function tag(f, at, name) {
  f.circle(at, 16, { fill: PAPER, outline: false });
  f.label(at, name, { size: 26, colour: FOCUS, bold: true });
}

const home = [58, 0];
const park = [240, 0];
const lake = [420, 0];

/** The map of the routes: home, park and lake with 2 and 3 paths, at height y. */
function routes(f, y, named) {
  const at = ([x]) => [x, y];
  const a = [home[0] + 42, y];
  const b = [park[0] - 52, y];
  const c = [park[0] + 52, y];
  const d = [lake[0] - 53, y];
  const first = [path(f, a, b, -32), path(f, a, b, 32)];
  const second = [path(f, c, d, -40), path(f, c, d, 0), path(f, c, d, 40)];
  place(f, at(home), "дом", 84);
  place(f, at(park), "парк", 104);
  place(f, at(lake), "озеро", 106);
  if (named) {
    first.forEach((mid, i) => tag(f, mid, i + 1));
    second.forEach((mid, i) => tag(f, mid, "абв"[i]));
  }
}

/**
 * A tree on its side: each row is a choice in a box, its branches go right to
 * the next choices, and every end gets its number.
 */
export function branches(f, rows, { width, leafGap, rowGap, top = 20, x = 20, leafX, numberX }) {
  let count = 0;
  let y = top;
  for (const [name, leaves] of rows) {
    const height = leaves.length * leafGap;
    const centre = y + height / 2;
    leaves.forEach((leaf, i) => {
      const ly = y + (i + 0.5) * leafGap;
      f.line([x + width, centre], [leafX - 44, ly]);
      f.label([leafX, ly], leaf, { size: 24 });
      count += 1;
      f.circle([numberX, ly], 16, { fill: WARM, outline: false });
      f.label([numberX, ly], count, { size: 22, bold: true });
    });
    f.rect(x, centre - 24, width, 48, { radius: 10, fill: TINT });
    f.label([x + width / 2, centre], name, { size: 24 });
    y += height + rowGap;
  }
}

/** A T-shirt centred at the point. */
function shirt(f, [x, y]) {
  const shape = [[-12, -24], [-5, -18], [5, -18], [12, -24], [27, -14], [21, -2], [15, -6], [15, 24], [-15, 24], [-15, -6], [-21, -2], [-27, -14]];
  f.polygon(shape.map(([dx, dy]) => [x + dx, y + dy]), { fill: TINT });
}

/** A pair of shorts centred at the point, its colour named below. */
function shorts(f, [x, y], word) {
  const shape = [[-22, -16], [22, -16], [24, 18], [6, 18], [0, 2], [-6, 18], [-24, 18]];
  f.polygon(shape.map(([dx, dy]) => [x + dx, y + dy]), { fill: TINT });
  f.label([x, y + 42], word, { size: 22 });
}

/** A number with its last digit marked. */
function ending(f, [x, y], number) {
  const [first, last] = String(number);
  f.label([x - 1, y], first, { size: 26, anchor: "end" });
  f.label([x + 1, y], last, { size: 26, anchor: "start", colour: FOCUS, bold: true });
}

export const figures = {
  "systematic-search-routes": {
    size: [490, 140],
    draw(f) {
      routes(f, 70, false);
    },
  },
  "systematic-search-routes-solution": {
    size: [490, 257],
    draw(f) {
      routes(f, 64, true);
      ["1а", "1б", "1в", "2а", "2б", "2в"].forEach((name, i) => {
        const at = [115 + (i % 3) * 130, 162 + Math.floor(i / 3) * 54];
        f.rect(at[0] - 38, at[1] - 22, 76, 44, { radius: 8, fill: WARM, outline: false });
        f.label(at, name, { size: 26, bold: true });
      });
    },
  },
  "systematic-search-ice-cream-solution": {
    size: [400, 316],
    draw(f) {
      branches(f, [["ваниль", ["орехи", "изюм"]], ["шоколад", ["орехи", "изюм"]], ["клубника", ["орехи", "изюм"]]], {
        width: 140,
        leafGap: 42,
        rowGap: 12,
        top: 20,
        leafX: 270,
        numberX: 360,
      });
    },
  },
  "systematic-search-different-colors-solution": {
    size: [470, 308],
    draw(f) {
      // Each row's shirt stands over its word, so the columns are wide enough for the longest shorts word.
      const left = 122;
      const top = 112;
      const cell = 110;
      const height = 88;
      ["красные", "синие", "зелёные"].forEach((word, i) => shorts(f, [left + (i + 0.5) * cell, 36], word));
      ["красная", "синяя"].forEach((word, j) => {
        const y = top + (j + 0.5) * height;
        shirt(f, [62, y - 12]);
        f.label([62, y + 29], word, { size: 22 });
      });
      // A pale line keeps each word with the shirt above it.
      f.line([14, top + height], [left, top + height], { colour: GRID, thin: true });
      for (let j = 0; j <= 2; j += 1) f.line([left, top + j * height], [left + 3 * cell, top + j * height]);
      for (let i = 0; i <= 3; i += 1) f.line([left + i * cell, top], [left + i * cell, top + 2 * height]);
      const centre = (i, j) => [left + (i + 0.5) * cell, top + (j + 0.5) * height];
      const fits = [[1, 0, 1], [2, 0, 2], [0, 1, 3], [2, 1, 4]];
      for (const [i, j, n] of fits) f.label(centre(i, j), n, { size: 28, bold: true, colour: FOCUS });
      for (const [i, j] of [[0, 0], [1, 1]]) {
        const [x, y] = centre(i, j);
        f.line([x - 20, y - 20], [x + 20, y + 20]);
        f.line([x - 20, y + 20], [x + 20, y - 20]);
      }
    },
  },
  "systematic-search-two-digits-solution": {
    size: [560, 220],
    draw(f) {
      const tops = [[100, "1"], [280, "2"], [460, "3"]];
      tops.forEach(([x, digit]) => {
        const rest = ["1", "2", "3"].filter((d) => d !== digit);
        rest.forEach((second, i) => {
          const lx = x + (i - 0.5) * 90;
          f.line([x, 62], [lx, 112]);
          f.circle([lx, 130], 20, { fill: PAPER });
          f.label([lx, 130], second, { size: 24 });
          f.label([lx, 185], digit + second, { size: 26, bold: true, colour: FOCUS });
        });
        f.circle([x, 40], 22, { fill: TINT });
        f.label([x, 40], digit, { size: 26, bold: true });
      });
    },
  },
  "systematic-search-even-ending-solution": {
    size: [500, 170],
    draw(f) {
      [[30, 2, [12, 32, 42]], [260, 4, [14, 24, 34]]].forEach(([x, last, numbers]) => {
        f.rect(x, 20, 210, 130, { radius: 12, fill: TINT, outline: false });
        f.label([x + 105, 48], `на конце ${last}`);
        numbers.forEach((number, i) => ending(f, [x + 45 + i * 60, 108], number));
      });
    },
  },
};
