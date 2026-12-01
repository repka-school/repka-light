import { FOCUS, INK, TINT, WOOD, onCircle } from "../../../../scripts/figures/figure.mjs";

/** A post: a short thick bar. */
function post(f, [x, y], height) {
  f.rect(x - 6, y, 12, height, { fill: WOOD, width: 2.5 });
}

/** An arc of a circle from one angle to another, clockwise, in degrees from 12 o'clock. */
function arc(f, centre, radius, from, to, style) {
  const [x1, y1] = onCircle(centre, radius, from);
  const [x2, y2] = onCircle(centre, radius, to);
  f.path(`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`, style);
}

/** Strikes as dots in a row, the gaps between them as arcs with their seconds. */
function strikes(f, x, y, count, step, name) {
  f.label([18, y], name, { size: 22, anchor: "start" });
  for (let i = 0; i + 1 < count; i += 1) {
    const a = x + i * step;
    f.path(`M ${a + 8} ${y - 6} Q ${a + step / 2} ${y - 40} ${a + step - 8} ${y - 6}`, { focus: true });
    f.label([a + step / 2, y - 40], "2 с", { size: 22, colour: FOCUS, bold: true });
  }
  for (let i = 0; i < count; i += 1) f.dot([x + i * step, y], { r: 8 });
}

export const figures = {
  "gaps-and-intervals-fence-solution": {
    size: [520, 140],
    draw(f) {
      const xs = [0, 1, 2, 3, 4, 5].map((i) => 35 + i * 90);
      for (let i = 0; i < 5; i += 1) {
        f.line([xs[i], 50], [xs[i + 1], 50]);
        f.line([xs[i], 100], [xs[i + 1], 100]);
        f.label([(xs[i] + xs[i + 1]) / 2, 75], i + 1, { size: 24, bold: true, colour: FOCUS });
      }
      for (const x of xs) post(f, [x, 25], 95);
    },
  },
  "gaps-and-intervals-log-solution": {
    size: [474, 150],
    draw(f) {
      const left = 20;
      const piece = 62;
      f.rect(left, 65, piece * 7, 54, { radius: 16, fill: WOOD });
      for (let i = 1; i <= 6; i += 1) {
        const x = left + i * piece;
        f.line([x, 52], [x, 132], { focus: true, dashed: true, width: 3.5 });
        f.label([x, 30], i, { size: 24, colour: FOCUS, bold: true });
      }
      for (let i = 0; i < 7; i += 1) f.label([left + (i + 0.5) * piece, 92], i + 1, { size: 24 });
    },
  },
  "gaps-and-intervals-stairs-solution": {
    size: [440, 320],
    draw(f) {
      const floorY = (k) => 250 - (k - 1) * 56;
      for (let k = 1; k <= 5; k += 1) {
        const y = floorY(k);
        f.line([110, y], [300, y]);
        f.label([18, y], `${k} этаж`, { size: 22, anchor: "start" });
      }
      for (let k = 1; k < 5; k += 1) {
        const y = floorY(k);
        f.polygon([[140, y], [230, y - 56], [262, y - 56], [172, y]], { fill: TINT });
        f.label([290, y - 28], 10, { size: 24, bold: true });
      }
      f.polyline([[320, floorY(1)], [334, floorY(1)], [334, floorY(3)], [320, floorY(3)]], { thin: true });
      f.label([372, (floorY(1) + floorY(3)) / 2], 20, { size: 24 });
      f.label([220, 295], "10 + 10 + 10 + 10 = 40", { size: 24, bold: true, colour: FOCUS });
    },
  },
  "gaps-and-intervals-clock-strikes-solution": {
    size: [474, 176],
    draw(f) {
      strikes(f, 148, 66, 4, 60, "4 удара");
      strikes(f, 148, 151, 6, 60, "6 ударов");
    },
  },
  "gaps-and-intervals-round-fence-solution": {
    size: [320, 320],
    draw(f) {
      const centre = [160, 160];
      const radius = 105;
      for (let i = 0; i < 8; i += 1) {
        const last = i === 7;
        arc(f, centre, radius, i * 45, (i + 1) * 45, last ? { focus: true, width: 5 } : {});
        const at = onCircle(centre, radius + 26, i * 45 + 22.5);
        f.label(at, i + 1, { size: 22, bold: true, colour: last ? FOCUS : INK });
      }
      for (let i = 0; i < 8; i += 1) f.circle(onCircle(centre, radius, (i + 1) * 45), 8, { fill: WOOD, width: 2.5 });
    },
  },
};
