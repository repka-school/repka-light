import { Figure, FOCUS, TINT } from "../../../../scripts/figures/figure.mjs";
import { bars } from "./heads-and-differences.mjs";
import { table as logicTable } from "./logic-tables.mjs";
import { branches } from "./systematic-search.mjs";
import { bracket, row } from "./worst-case.mjs";

/** A table of two rows and two columns; "?" is the missing number. */
export function table(f, rows) {
  const [x, y, cell] = [20, 20, 70];
  f.rect(x, y, 2 * cell, 2 * cell, { fill: TINT, outline: false });
  f.grid(x, y, cell, 2, 2);
  rows.forEach((row, j) =>
    row.forEach((value, i) => f.label(Figure.cell(x, y, cell, i, j), value, { size: 30, bold: value === "?", colour: value === "?" ? FOCUS : undefined })),
  );
}

/** The unlucky draw of three colours: one of each, then the next repeats one. */
export function threeColours(f, kind) {
  row(f, kind, 40, kind === "ball" ? 45 : 60, 75, ["К", "С", "Зл", "?"]);
  const y = kind === "ball" ? 88 : 120;
  bracket(f, 15, 215, y, "все разные");
  f.label([265, y + 22], "повторит", { size: 22, colour: FOCUS });
}

export const figures = {
  "olympiad-one-arrangement": {
    size: [180, 180],
    draw(f) {
      table(f, [[3, "?"], [5, 2]]);
    },
  },
  "olympiad-one-choices-solution": {
    size: [400, 298],
    draw(f) {
      branches(f, [["суп 1", ["А", "Б", "В"]], ["суп 2", ["А", "Б", "В"]]], { width: 140, leafGap: 42, rowGap: 12, leafX: 270, numberX: 360 });
    },
  },
  "olympiad-one-difference-solution": {
    size: [470, 150],
    draw(f) {
      bars(f, ["первая", "вторая"], 7, 4);
    },
  },
  "olympiad-one-guarantee-solution": {
    size: [340, 140],
    draw(f) {
      threeColours(f, "ball");
    },
  },
  "olympiad-one-logic-solution": {
    size: [480, 240],
    draw(f) {
      logicTable(f, 20, 20, ["Ира", "Лена", "Надя"], ["красная", "синяя", "белая"], ["--+", "-+-", "+--"], { focus: [[2, 0]] });
    },
  },
};
