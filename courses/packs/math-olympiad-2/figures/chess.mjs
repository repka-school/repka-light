import { DEEP, Figure, INK, PAPER, SHADE } from "../../../../scripts/figures/figure.mjs";

const FILES = "abcdefgh";
const CELL = 32;
const LEFT = 42;
const TOP = 16;

/** The centre of a square named as in chess, a1 at the lower left. */
const square = (name) => {
  const column = FILES.indexOf(name[0]);
  const row = 8 - Number(name[1]);
  return Figure.cell(LEFT, TOP, CELL, column, row);
};

/** An 8 by 8 board with letters a–h below and numbers 1–8 at the left; a1 is dark. */
function board(f) {
  for (let column = 0; column < 8; column += 1) {
    for (let row = 0; row < 8; row += 1) {
      const dark = (column + row) % 2 === 1;
      f.rect(LEFT + column * CELL, TOP + row * CELL, CELL, CELL, { fill: dark ? SHADE : PAPER, outline: false });
    }
  }
  f.rect(LEFT, TOP, 8 * CELL, 8 * CELL, { thin: true });
  for (let i = 0; i < 8; i += 1) {
    f.label([LEFT + (i + 0.5) * CELL, TOP + 8 * CELL + 16], FILES[i], { size: 22 });
    f.label([LEFT - 16, TOP + (7.5 - i) * CELL], i + 1, { size: 22 });
  }
}

/** A chess piece as its glyph, centred on its square. */
function piece(f, name, glyph) {
  const [x, y] = square(name);
  f.label([x, y - 1], glyph, { size: 32 });
}

/** The squares a piece can reach, each marked with an orange dot. */
function reach(f, names) {
  for (const name of names) f.dot(square(name), { r: 6.5, focus: true });
}

const boardSize = [320, 312];
const ROOK = "♜";
const BISHOP = "♝";
const KNIGHT = "♞";

/** A small board in chess colours, its dark cells marked «Ч» and light ones «Б»; `removed` cells are crossed out. */
function smallBoard(f, x, y, cell, removed = []) {
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      const dark = (column + row) % 2 === 1;
      const gone = removed.some(([c, r]) => c === column && r === row);
      f.rect(x + column * cell, y + row * cell, cell, cell, { fill: dark ? DEEP : PAPER, outline: false });
      const centre = Figure.cell(x, y, cell, column, row);
      if (gone) {
        const d = cell * 0.28;
        for (const [pen, width] of [[{ colour: PAPER }, 9], [{ focus: true }, 5]]) {
          f.line([centre[0] - d, centre[1] - d], [centre[0] + d, centre[1] + d], { ...pen, width });
          f.line([centre[0] - d, centre[1] + d], [centre[0] + d, centre[1] - d], { ...pen, width });
        }
      } else f.label(centre, dark ? "Ч" : "Б", { size: 22, colour: INK });
    }
  }
  f.grid(x, y, cell, 4, 4, { thin: true });
  f.rect(x, y, 4 * cell, 4 * cell);
}

export const figures = {
  "chess-rook-corner": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", ROOK);
    },
  },
  "chess-rook-corner-solution": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", ROOK);
      reach(f, [..."bcdefgh"].map((file) => `${file}1`));
      reach(f, [2, 3, 4, 5, 6, 7, 8].map((rank) => `a${rank}`));
    },
  },
  "chess-bishop-corner": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", BISHOP);
    },
  },
  "chess-bishop-corner-solution": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", BISHOP);
      reach(f, ["b2", "c3", "d4", "e5", "f6", "g7", "h8"]);
    },
  },
  "chess-knight-corner": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", KNIGHT);
    },
  },
  "chess-knight-corner-solution": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "a1", KNIGHT);
      reach(f, ["b3", "c2"]);
    },
  },
  "chess-knight-center": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "d4", KNIGHT);
    },
  },
  "chess-knight-center-solution": {
    size: boardSize,
    draw(f) {
      board(f);
      piece(f, "d4", KNIGHT);
      reach(f, ["b3", "b5", "f3", "f5", "c2", "e2", "c6", "e6"]);
    },
  },
  "chess-domino-color": {
    size: [300, 300],
    draw(f) {
      smallBoard(f, 30, 30, 60);
    },
  },
  "chess-domino-color-solution": {
    size: [440, 280],
    draw(f) {
      smallBoard(f, 20, 20, 60, [[0, 3], [3, 0]]);
      f.label([300, 105], "белых: 8", { anchor: "start" });
      f.label([300, 155], "чёрных: 6", { anchor: "start" });
    },
  },
};
