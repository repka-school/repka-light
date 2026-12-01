import { FOCUS, INK, PAPER, SHADE, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

/**
 * Level pan scales: a stand at cx with its foot at `base`, a beam, and two flat
 * pans at the height `pan`, each `half` wide on either side of its centre.
 * Returns the centres of the two pans.
 */
function scales(f, cx, base, { pan = 150, arm = 150, half = 95 } = {}) {
  const beam = pan + 34;
  f.polygon([[cx - 50, base], [cx + 50, base], [cx + 30, base - 14], [cx - 30, base - 14]], { fill: SHADE });
  f.line([cx, base - 14], [cx, beam]);
  f.line([cx - arm, beam], [cx + arm, beam], { width: 5 });
  f.circle([cx, beam], 7, { fill: PAPER });
  const centres = [cx - arm, cx + arm];
  for (const x of centres) {
    f.line([x, beam], [x, pan + 6]);
    f.path(`M ${x - half} ${pan} Q ${x} ${pan + 16} ${x + half} ${pan} Z`, { fill: TINT });
  }
  return centres;
}

/** A coin: a circle with its number; `focus` marks it. */
function coin(f, at, n, { r = 19, focus = false } = {}) {
  f.circle(at, r, { fill: WARM, focus, width: focus ? 4 : 2.5 });
  f.label(at, n, { colour: focus ? FOCUS : INK });
}

/** An apple: a round fruit with a stem and the letter Я; `ghost` draws it dashed, taken away. */
function apple(f, [x, y], { ghost = false } = {}) {
  const style = ghost ? { dashed: true, focus: true, thin: true } : {};
  f.circle([x, y], 20, { fill: ghost ? "none" : WARM, ...style });
  f.line([x, y - 20], [x + 4, y - 28], ghost ? style : { thin: true });
  if (!ghost) f.label([x, y + 1], "Я", { size: 20 });
}

/** A plum: a small oval. */
function plum(f, [x, y]) {
  f.ellipse([x, y], 12, 15, { fill: SHADE });
}

/** A melon: a wide oval with the letter Д. */
function melon(f, [x, y]) {
  f.ellipse([x, y], 44, 30, { fill: TINT });
  f.label([x, y], "Д", { size: 22 });
}

/** Things standing in a row on a pan centred at x, the pan's top at y. */
function onPan(x, y, count, step, lift) {
  return Array.from({ length: count }, (_, i) => [x + (i - (count - 1) / 2) * step, y - lift]);
}

/** Two rows of things on a pan: `lower` below, `upper` above it. */
function stacked(x, y, lower, upper, step, lift, rise) {
  return [...onPan(x, y, lower, step, lift), ...onPan(x, y, upper, step, lift + rise)];
}

function captions(f, [left, right], y, [a, b]) {
  f.label([left, y], a);
  f.label([right, y], b);
}

/** The melon scales: a melon and an apple against 5 apples; `taken` dashes one apple on each pan. */
function melonScales(f, taken) {
  const centres = scales(f, 260, 205, { pan: 115 });
  const [l, r] = centres;
  melon(f, [l - 26, 83]);
  apple(f, [l + 52, 93], { ghost: taken });
  // Upper apples sit in the gaps of the lower row, clear of their stems.
  const right = stacked(r, 115, 3, 2, 46, 22, 48);
  right.forEach((at, i) => apple(f, at, { ghost: taken && i === 4 }));
  captions(f, centres, 236, taken ? ["дыня", "4 яблока"] : ["дыня и яблоко", "5 яблок"]);
}

/** Coins on the pans and a group of coins aside, with a question mark over the beam. */
function coinScales(f, left, right, aside) {
  const step = 45;
  const centres = scales(f, 186, 163, { pan: 63, arm: 100, half: 70 });
  const put = (x, list) => onPan(x, 63, list.length, step, 20).forEach((at, i) => coin(f, at, list[i], { r: 18 }));
  put(centres[0], left);
  put(centres[1], right);
  // The box of coins aside keeps 16 from the right edge.
  const box = aside.length * step + 12;
  const ax = f.width - 16 - box / 2;
  aside.forEach((n, i) => coin(f, [ax + (i - (aside.length - 1) / 2) * step, 141], n, { r: 18 }));
  f.rect(ax - box / 2, 114, box, 54, { dashed: true, thin: true, radius: 10 });
  f.label([ax, 193], "в стороне");
  f.label([186, 48], "?", { size: 34, colour: FOCUS, bold: true });
}

export const figures = {
  "balance-scales-fruit-weight": {
    size: [520, 240],
    draw(f) {
      const centres = scales(f, 260, 180, { pan: 90 });
      const [l, r] = centres;
      onPan(l, 90, 2, 48, 22).forEach((at) => apple(f, at));
      // The two upper plums stand on the middle ones, 6 clear of them.
      stacked(r, 90, 4, 2, 36, 18, 39).forEach((at) => plum(f, at));
      captions(f, centres, 213, ["2 яблока", "6 слив"]);
    },
  },
  "balance-scales-remove-both": {
    size: [520, 262],
    draw(f) {
      melonScales(f, false);
    },
  },
  "balance-scales-remove-both-solution": {
    size: [520, 262],
    draw(f) {
      melonScales(f, true);
    },
  },
  "balance-scales-three-coins": {
    size: [468, 175],
    draw(f) {
      const centres = scales(f, 186, 150, { pan: 60, arm: 110, half: 60 });
      coin(f, [centres[0], 38], 1);
      coin(f, [centres[1], 38], 2);
      coin(f, [411, 131], 3);
      f.line([370, 152], [452, 152], { thin: true });
    },
  },
  "balance-scales-nine-coins-solution": {
    size: [440, 225],
    draw(f) {
      coinScales(f, [1, 2, 3], [4, 5, 6], [7, 8, 9]);
    },
  },
  "balance-scales-eight-coins-solution": {
    size: [440, 225],
    draw(f) {
      coinScales(f, [1, 2, 3], [4, 5, 6], [7, 8]);
    },
  },
};
