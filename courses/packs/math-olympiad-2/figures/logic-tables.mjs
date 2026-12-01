import { FOCUS, INK, PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/**
 * A table of names (rows) against things (columns). `marks` holds a string per
 * row: "+", "-", "?" or " " for each column; `focus` lists [row, column] cells.
 */
export function table(f, x, y, rows, columns, marks, { head = 104, cell = 112, height = 50, focus = [] } = {}) {
  const width = head + columns.length * cell;
  const depth = height * (rows.length + 1);
  f.rect(x, y, width, depth, { fill: PAPER, outline: false });
  f.rect(x + head, y, columns.length * cell, height, { fill: TINT, outline: false });
  f.rect(x, y + height, head, rows.length * height, { fill: TINT, outline: false });
  const left = (column) => x + head + column * cell;
  const top = (row) => y + height * (row + 1);
  for (const [row, column] of focus) f.rect(left(column), top(row), cell, height, { fill: WARM, outline: false });
  for (let i = 0; i <= columns.length; i += 1) f.line([left(i), y], [left(i), y + depth], { thin: i > 0 });
  for (let j = 0; j <= rows.length; j += 1) f.line([x, top(j)], [x + width, top(j)], { thin: j > 0 });
  f.rect(x, y, width, depth);
  columns.forEach((name, i) => f.label([left(i) + cell / 2, y + height / 2], name));
  rows.forEach((name, j) => f.label([x + head / 2, top(j) + height / 2], name));
  marks.forEach((line, j) =>
    [...line].forEach((mark, i) => {
      if (mark === " ") return;
      const marked = focus.some(([r, c]) => r === j && c === i);
      const text = mark === "-" ? "−" : mark;
      f.label([left(i) + cell / 2, top(j) + height / 2 - 1], text, { size: 30, bold: mark === "+", colour: marked ? FOCUS : INK });
    }),
  );
}

const pets = ["кот", "пёс", "хомяк"];

export const figures = {
  "logic-tables-pets-solution": {
    size: [480, 240],
    draw(f) {
      table(f, 20, 20, ["Аля", "Боря", "Вика"], pets, ["--+", "+--", "-+-"]);
    },
  },
  "logic-tables-hats-solution": {
    size: [480, 240],
    draw(f) {
      table(f, 18, 20, ["Дима", "Коля", "Лёва"], ["белая", "синяя", "зелёная"], ["--+", "+--", "-+-"], { head: 96, cell: 116, focus: [[1, 0]] });
    },
  },
  "logic-tables-missing-clue-solution": {
    size: [480, 240],
    draw(f) {
      table(f, 20, 20, ["Ася", "Боря", "Витя"], ["звери", "космос", "сказки"], ["+--", "-??", "-??"], { focus: [[1, 1], [1, 2], [2, 1], [2, 2]] });
    },
  },
  "logic-tables-contradiction-solution": {
    size: [480, 240],
    draw(f) {
      table(f, 20, 20, ["Маша", "Коля", "Петя"], pets, ["--+", "--+", "   "], { focus: [[0, 2], [1, 2]] });
    },
  },
  "logic-tables-minus": {
    size: [480, 140],
    draw(f) {
      table(f, 20, 20, ["Соня"], ["Кот", "Пёс", "Хомяк"], ["-  "]);
    },
  },
};
