import { bars } from "./heads-and-differences.mjs";
import { table as logicTable } from "./logic-tables.mjs";
import { table, threeColours } from "./olympiad-one.mjs";
import { branches } from "./systematic-search.mjs";

export const figures = {
  "olympiad-two-arrangement": {
    size: [180, 180],
    draw(f) {
      table(f, [[4, "?"], [6, 3]]);
    },
  },
  "olympiad-two-choices-solution": {
    size: [400, 316],
    draw(f) {
      branches(f, [["вид 1", ["А", "Б"]], ["вид 2", ["А", "Б"]], ["вид 3", ["А", "Б"]]], { width: 140, leafGap: 42, rowGap: 12, leafX: 270, numberX: 360 });
    },
  },
  "olympiad-two-difference-solution": {
    size: [470, 150],
    draw(f) {
      bars(f, ["верхняя", "нижняя"], 7, 6);
    },
  },
  "olympiad-two-guarantee-solution": {
    size: [340, 175],
    draw(f) {
      threeColours(f, "pencil");
    },
  },
  "olympiad-two-logic-solution": {
    size: [480, 240],
    draw(f) {
      logicTable(f, 20, 20, ["Олег", "Петя", "Рома"], ["звезда", "луна", "солнце"], ["+--", "-+-", "--+"], { focus: [[2, 2]] });
    },
  },
};
