import { FOCUS, INK, PAPER, TINT, WARM, WATER } from "../../../../scripts/figures/figure.mjs";

const NAMES = { Ч: "человек", В: "волк", К: "коза", Кап: "капуста" };

/** A token's width: as wide as it is high for one character, with room around the letters of a longer name. */
const tokenWidth = (text, height, size) => (text.length === 1 ? height : Math.max(height, text.length * size * 0.62 + 20));

/**
 * A token: a letter in a rounded box, or a number in a circle for a child or a friend.
 * A name that starts with `*` is drawn in the accent. Returns the token's width.
 */
function token(f, x, cy, name, { height = 30, size = 22 } = {}) {
  const focus = name.startsWith("*");
  const text = focus ? name.slice(1) : name;
  const round = /^\d$/.test(text);
  const width = tokenWidth(text, height, size);
  const fill = round ? WARM : PAPER;
  if (round) f.circle([x + width / 2, cy], height / 2, { fill, focus, width: focus ? 4 : 2.5 });
  else f.rect(x, cy - height / 2, width, height, { fill, radius: 7, focus, width: focus ? 4 : 2.5 });
  f.label([x + width / 2, cy], text, { size, colour: focus ? FOCUS : INK });
  return width;
}

function tokensWidth(names, gap, height = 30, size = 22) {
  return names.reduce((sum, name) => sum + tokenWidth(name.replace("*", ""), height, size) + gap, -gap);
}

function row(f, x, cy, names, gap = 6, height = 30) {
  let at = x;
  for (const name of names) at += token(f, at, cy, name, { height }) + gap;
}

/** A boat seen from the side, its deck from x to x + width at the waterline y. */
function boat(f, x, y, width, depth = 14) {
  f.polygon([[x, y], [x + width, y], [x + width - 12, y + depth], [x + 12, y + depth]], { fill: PAPER });
}

/**
 * The trips as a table: a row per state, the first bank on the left, the river,
 * the other bank on the right. Each row is { n, left, boat, side, right }; the
 * boat with its crew stands at the bank `side` ("L" or "R"), and an arrow shows
 * where it has come from, unless `n` is empty. The crew sits `sink` deep in the
 * boat, and a row is tall enough for the two together with room to spare.
 */
function trips(f, rows, { top, rowHeight, banks, legend, token: height = 28, depth = 9, sink = 3, gap = 8 }) {
  const [leftBank, riverStart, riverEnd, rightEnd] = banks;
  const bottom = top + rows.length * rowHeight;
  if (height + depth - sink > rowHeight - 11) throw new Error("a boat with its crew does not fit the row");
  f.rect(leftBank, top, riverStart - leftBank, bottom - top, { fill: TINT, outline: false });
  f.rect(riverStart, top, riverEnd - riverStart, bottom - top, { fill: WATER, outline: false });
  f.rect(riverEnd, top, rightEnd - riverEnd, bottom - top, { fill: TINT, outline: false });
  rows.forEach((r, i) => {
    const cy = top + (i + 0.5) * rowHeight;
    if (i > 0) f.line([leftBank, top + i * rowHeight], [rightEnd, top + i * rowHeight], { colour: PAPER, width: 2 });
    f.label([leftBank - 22, cy], r.n, { size: 22 });
    for (const [x, names, end] of [[leftBank + 10, r.left, riverStart], [riverEnd + 10, r.right, rightEnd]]) {
      if (x + tokensWidth(names, gap, height) > end - 8) throw new Error(`row ${r.n}: the tokens do not fit the bank`);
      row(f, x, cy, names, gap, height);
    }
    const crewY = cy - (depth - sink) / 2;
    const crew = tokensWidth(r.boat, gap, height);
    const width = Math.max(crew + 24, 62);
    const x = r.side === "L" ? riverStart + 8 : riverEnd - 8 - width;
    row(f, x + (width - crew) / 2, crewY, r.boat, gap, height);
    boat(f, x, crewY + height / 2 - sink, width, depth);
    if (r.n) {
      const [from, to] = r.side === "R" ? [riverStart + 12, x - 10] : [riverEnd - 12, x + width + 10];
      if (Math.abs(to - from) < 30) throw new Error(`row ${r.n}: no room for the arrow`);
      f.arrow([from, crewY], [to, crewY], { head: 10 });
    }
  });
  [legend ?? []].flat().forEach((line, i) => f.label([(leftBank + rightEnd) / 2, bottom + 22 + i * 26], line, { size: 22 }));
}

/** The river scene of a question: named tokens on both banks and the boat at the first bank. */
function scene(f, first, second) {
  const [left, river, right, end] = [20, 256, 356, 466];
  f.rect(left, 20, river - left, 220, { fill: TINT, outline: false });
  f.rect(river, 20, right - river, 220, { fill: WATER, outline: false });
  f.rect(right, 20, end - right, 220, { fill: TINT, outline: false });
  boat(f, river + 15, 130, 70);
  const spots = [[80, 70], [196, 70], [80, 170], [196, 170]];
  const place = ([cx, cy], name) => {
    const width = tokensWidth([name], 0, 40, 24);
    token(f, cx - width / 2, cy, name, { height: 40, size: 24 });
    f.label([cx, cy + 42], NAMES[name], { size: 22 });
  };
  first.forEach((name, i) => place(spots[i], name));
  second.forEach((name, i) => place([(right + end) / 2, 70 + i * 100], name));
}

export const figures = {
  "river-crossings-first-trip": {
    size: [486, 260],
    draw(f) {
      scene(f, ["Ч", "В", "К", "Кап"], []);
    },
  },
  "river-crossings-second-cargo": {
    size: [486, 260],
    draw(f) {
      scene(f, ["Ч", "В", "Кап"], ["К"]);
    },
  },
  "river-crossings-wolf-route-solution": {
    size: [470, 317],
    draw(f) {
      trips(
        f,
        [
          { n: "1", left: ["В", "Кап"], boat: ["Ч", "К"], side: "R", right: [] },
          { n: "2", left: ["В", "Кап"], boat: ["Ч"], side: "L", right: ["К"] },
          { n: "3", left: ["Кап"], boat: ["Ч", "В"], side: "R", right: ["К"] },
          { n: "4", left: ["Кап"], boat: ["Ч", "*К"], side: "L", right: ["В"] },
          { n: "5", left: ["К"], boat: ["Ч", "Кап"], side: "R", right: ["В"] },
          { n: "6", left: ["К"], boat: ["Ч"], side: "L", right: ["В", "Кап"] },
          { n: "7", left: [], boat: ["Ч", "К"], side: "R", right: ["В", "Кап"] },
        ],
        { top: 8, rowHeight: 43, banks: [40, 156, 340, 456], token: 26, depth: 8 },
      );
    },
  },
  "river-crossings-two-children-solution": {
    size: [500, 320],
    draw(f) {
      trips(
        f,
        [
          { n: "", left: ["В", "1", "2"], boat: [], side: "L", right: [] },
          { n: "1", left: ["В"], boat: ["1", "2"], side: "R", right: [] },
          { n: "2", left: ["В"], boat: ["1"], side: "L", right: ["2"] },
          { n: "3", left: ["1"], boat: ["*В"], side: "R", right: ["2"] },
          { n: "4", left: ["1"], boat: ["2"], side: "L", right: ["В"] },
          { n: "5", left: [], boat: ["1", "2"], side: "R", right: ["В"] },
        ],
        { top: 8, rowHeight: 45, banks: [46, 180, 356, 484], legend: "В — взрослый, 1 и 2 — дети" },
      );
    },
  },
  "river-crossings-four-friends-solution": {
    size: [520, 320],
    draw(f) {
      trips(
        f,
        [
          { n: "", left: ["1", "2", "3", "4"], boat: [], side: "L", right: [] },
          { n: "1", left: ["3", "4"], boat: ["1", "2"], side: "R", right: [] },
          { n: "2", left: ["3", "4"], boat: ["1"], side: "L", right: ["2"] },
          { n: "3", left: ["4"], boat: ["1", "3"], side: "R", right: ["2"] },
          { n: "4", left: ["4"], boat: ["1"], side: "L", right: ["2", "3"] },
          { n: "5", left: [], boat: ["1", "4"], side: "R", right: ["2", "3"] },
        ],
        { top: 8, rowHeight: 45, banks: [46, 212, 386, 504], legend: "1, 2, 3, 4 — друзья" },
      );
    },
  },
};
