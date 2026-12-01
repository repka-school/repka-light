import { FOCUS, INK, SHADE, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/** Small counters a child lays out in pairs. */
export const tokens = {
  pebble(f, [x, y], focus) {
    f.ellipse([x, y], 15, 12, { fill: SHADE, focus });
  },
  chip(f, [x, y], focus) {
    f.circle([x, y], 13, { fill: TINT, focus });
    f.circle([x, y], 7, { thin: true, focus });
  },
  sweet(f, [x, y], focus) {
    for (const side of [-1, 1]) f.polygon([[x + side * 9, y], [x + side * 18, y - 8], [x + side * 18, y + 8]], { fill: WARM, focus });
    f.ellipse([x, y], 11, 9, { fill: WARM, focus });
  },
  button(f, [x, y], focus) {
    f.circle([x, y], 15, { fill: WARM, focus });
    for (const [dx, dy] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) f.circle([x + dx, y + dy], 2, { fill: INK, outline: false });
  },
};

/**
 * A pair of counters in a dashed frame, from its left edge: `span` between their centres,
 * `inset` from the frame's side to the nearer centre.
 */
export function pair(f, x, y, token, { focus = false, span = 36, inset = 18 } = {}) {
  f.rect(x, y - 24, span + 2 * inset, 48, { radius: 14, dashed: true, thin: !focus, focus });
  token(f, [x + inset, y], focus);
  token(f, [x + inset + span, y], focus);
}

/** The width of a framed pair. */
export const pairWidth = ({ span = 36, inset = 18 } = {}) => span + 2 * inset;

/**
 * `pairs` framed pairs from x, `gap` apart, then `single` counters left alone, the first
 * `loose` from the last frame's right side; returns the x of the first single.
 */
export function pairsRow(f, x, y, pairs, token, { single = 1, focus = true, span = 36, inset = 18, gap = 12, loose } = {}) {
  const step = pairWidth({ span, inset }) + gap;
  for (let i = 0; i < pairs; i += 1) pair(f, x + i * step, y, token, { span, inset });
  const first = x + pairs * step - gap + (loose ?? gap + 22 + (span - 36) / 2);
  for (let i = 0; i < single; i += 1) token(f, [first + i * 40, y], focus);
  return first;
}

/** Pebbles: 7 apart in a pair, their frame about 5 clear of them. */
const PEBBLES = { span: 40, inset: 22, gap: 12 };
const PEBBLE_STEP = pairWidth(PEBBLES) + PEBBLES.gap;

/** Chips: 6 apart in a pair, their frame about 5 clear of them. */
const CHIPS = { span: 35, inset: 20, gap: 8 };
const CHIP_STEP = pairWidth(CHIPS) + CHIPS.gap;

/** A bracket under a stretch of the row with its caption. */
function brace(f, from, to, y, text, { focus = false } = {}) {
  f.polyline([[from, y], [from, y + 8], [to, y + 8], [to, y]], { thin: true, colour: focus ? FOCUS : INK });
  f.label([(from + to) / 2, y + 30], text, { size: 22, colour: focus ? FOCUS : INK, bold: focus });
}

export const figures = {
  "parity-leftover-solution": {
    size: [362, 188],
    draw(f) {
      pairsRow(f, 20, 40, 3, tokens.pebble, { single: 0, ...PEBBLES });
      const loose = pairsRow(f, 20, 100, 3, tokens.pebble, { ...PEBBLES, loose: 30 });
      brace(f, 20, 20 + 2 * PEBBLE_STEP + pairWidth(PEBBLES), 134, "6 пар");
      brace(f, loose - 16, loose + 16, 134, "1", { focus: true });
    },
  },
  "parity-odd-plus-odd-solution": {
    size: [420, 210],
    draw(f) {
      f.label([30, 50], 5, { size: 30, bold: true });
      f.label([30, 130], 7, { size: 30, bold: true });
      pairsRow(f, 60, 50, 2, tokens.pebble, { single: 0, ...PEBBLES });
      pairsRow(f, 60, 130, 3, tokens.pebble, { single: 0, ...PEBBLES });
      // The accent frame stands about 8 clear of the last pair's frame.
      const x = 60 + 3 * PEBBLE_STEP - PEBBLES.gap + 37;
      tokens.pebble(f, [x, 50], true);
      tokens.pebble(f, [x, 130], true);
      f.rect(x - 26, 20, 52, 140, { radius: 18, dashed: true, focus: true });
      f.label([x, 185], "пара", { size: 22, colour: FOCUS, bold: true });
    },
  },
  "parity-remove-solution": {
    size: [510, 136],
    draw(f) {
      const loose = pairsRow(f, 20, 42, 5, tokens.chip, { ...CHIPS, loose: 25 });
      f.line([loose - 12, 30], [loose + 12, 54], { focus: true, width: 4 });
      f.line([loose + 12, 30], [loose - 12, 54], { focus: true, width: 4 });
      brace(f, 20, 20 + 4 * CHIP_STEP + pairWidth(CHIPS), 76, "5 пар");
      f.label([loose, 106], "убрать", { size: 22, colour: FOCUS, bold: true });
    },
  },
};
