import { PAPER, TINT, WARM } from "../../../../scripts/figures/figure.mjs";

const BOX = 70;
const ROW_TOP = 45;
const ROW_BOTTOM = 150;

function box(f, [x, y], value, style = {}) {
  f.rect(x - BOX / 2, y - 24, BOX, 48, { radius: 8, fill: TINT, ...style });
  f.label([x, y], value, { size: 26, bold: true });
}

/**
 * The actions forward along the top row, and the way back along the bottom
 * row with the opposite actions; the first box of the way back is the answer.
 */
export function chain(f, { left = 55, gap, top, forward, bottom, back, wide = false }) {
  const xs = top.map((_, i) => left + i * (BOX + gap));
  // Wide labels sit above and below the boxes, so they may be longer than the gaps.
  const [TOP, BOTTOM] = wide ? [72, 172] : [ROW_TOP, ROW_BOTTOM];
  const reach = wide ? 42 : 20;
  xs.forEach((x, i) => {
    box(f, [x, TOP], top[i], { fill: top[i] === "?" ? PAPER : TINT });
    box(f, [x, BOTTOM], bottom[i], i === 0 ? { fill: WARM, focus: true, width: 4 } : {});
  });
  forward.forEach((action, i) => {
    f.arrow([xs[i] + BOX / 2 + 8, TOP], [xs[i + 1] - BOX / 2 - 8, TOP]);
    f.label([(xs[i] + xs[i + 1]) / 2, TOP - reach], action, { size: 24 });
  });
  back.forEach((action, i) => {
    f.arrow([xs[i + 1] - BOX / 2 - 8, BOTTOM], [xs[i] + BOX / 2 + 8, BOTTOM], { focus: true });
    f.label([(xs[i] + xs[i + 1]) / 2, BOTTOM + reach + 2], action, { size: 24, bold: true });
  });
  const last = xs[xs.length - 1];
  f.line([last, TOP + 24], [last, BOTTOM - 24], { dashed: true, thin: true });
}

export const figures = {
  "work-backwards-chain-solution": {
    size: [450, 195],
    draw(f) {
      chain(f, { gap: 100, top: ["?", "?", "12"], forward: ["+ 4", "− 3"], bottom: ["11", "15", "12"], back: ["− 4", "+ 3"] });
    },
  },
  "work-backwards-bus-solution": {
    size: [450, 195],
    draw(f) {
      chain(f, { gap: 100, top: ["?", "?", "9"], forward: ["− 5", "+ 2"], bottom: ["12", "7", "9"], back: ["+ 5", "− 2"] });
    },
  },
  "work-backwards-half-solution": {
    size: [470, 240],
    draw(f) {
      chain(f, { gap: 110, wide: true, top: ["?", "?", "4"], forward: ["− половина", "− 2"], bottom: ["12", "6", "4"], back: ["6 + 6", "+ 2"] });
    },
  },
  "work-backwards-double-solution": {
    size: [470, 240],
    draw(f) {
      chain(f, { gap: 110, wide: true, top: ["?", "?", "10"], forward: ["+ столько же", "− 4"], bottom: ["7", "14", "10"], back: ["7 + 7 = 14", "+ 4"] });
    },
  },
  "work-backwards-two-boxes-solution": {
    size: [480, 195],
    draw(f) {
      chain(f, { gap: 100, top: ["?", "11"], forward: ["+ 3"], bottom: ["8", "11"], back: ["− 3"] });
      f.label([270, ROW_TOP], "вторая коробка", { size: 22, anchor: "start" });
      f.label([270, ROW_BOTTOM], "в первой тоже 8", { size: 22, anchor: "start" });
    },
  },
};
