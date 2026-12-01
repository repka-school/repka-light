import { FOCUS, INK, PAPER, SHADE, TINT, WARM, WATER, between } from "../../../../scripts/figures/figure.mjs";
import { table } from "./logic-tables.mjs";
import { tokens } from "./parity.mjs";
import { beadRow, beadRows } from "./patterns.mjs";

/** The square house with a flap: corners 1–4 from the lower left, anticlockwise, and the tip 5. */
const envelope = { 1: [90, 270], 2: [250, 270], 3: [250, 110], 4: [90, 110], 5: [170, 50] };
const envelopeNames = { 1: [-22, 8], 2: [22, 8], 3: [24, -4], 4: [-24, -4], 5: [0, -24] };
const envelopeLines = [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3], [2, 4], [4, 5], [3, 5]];

const RED = "#ec9f8f";
const red = { fill: RED, letter: "К" };
const blue = { fill: WATER, letter: "С" };
const redBlue = (count) => Array.from({ length: count }, (_, i) => (i % 3 === 2 ? blue : red));

/** A skirt: a trapezoid with its letter. */
function skirt(f, [x, y], fill, letter) {
  f.polygon([[x - 16, y - 20], [x + 16, y - 20], [x + 28, y + 20], [x - 28, y + 20]], { fill });
  f.label([x, y + 2], letter, { size: 20, bold: true });
}

/** A T-shirt: body and sleeves in one outline. */
function shirt(f, [x, y], fill) {
  f.polygon(
    [[x - 9, y - 17], [x + 9, y - 17], [x + 24, y - 8], [x + 18, y + 2], [x + 12, y - 2], [x + 12, y + 17], [x - 12, y + 17], [x - 12, y - 2], [x - 18, y + 2], [x - 24, y - 8]],
    { fill, thin: false },
  );
}

/** A number in a box. */
function box(f, [x, y], text, { focus = false } = {}) {
  f.rect(x - 34, y - 28, 68, 56, { radius: 10, fill: focus ? WARM : PAPER, focus });
  f.label([x, y], text, { size: 30, bold: focus, colour: focus ? FOCUS : INK });
}

/** An arc from one box to the next, above (`up`) or below, with its label. */
function step(f, from, to, y, text, { up = true, focus = false } = {}) {
  const lift = up ? -1 : 1;
  const a = [from, y + lift * 32];
  const b = [to, y + lift * 32];
  const control = [(from + to) / 2, y + lift * 82];
  f.path(`M ${a[0]} ${a[1]} Q ${control[0]} ${control[1]} ${b[0]} ${b[1]}`, { focus });
  const length = Math.hypot(b[0] - control[0], b[1] - control[1]);
  f.arrow([b[0] - ((b[0] - control[0]) / length) * 4, b[1] - ((b[1] - control[1]) / length) * 4], b, { focus, head: 12 });
  f.label([control[0], y + lift * 76], text, { size: 24, bold: true, colour: focus ? FOCUS : INK });
}

export const figures = {
  "four-squares": {
    size: [320, 260],
    draw(f) {
      f.rect(50, 20, 220, 220, { fill: TINT, outline: false });
      f.grid(50, 20, 110, 2, 2);
    },
  },
  "open-envelope": {
    size: [340, 300],
    draw(f) {
      const p = envelope;
      for (const [a, b] of [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3], [2, 4], [4, 5], [3, 5]]) f.line(p[a], p[b]);
      for (const name of [1, 2, 3, 4, 5]) f.vertex(p[name], name, { at: envelopeNames[name] });
    },
  },
  "exploration-envelope-solution": {
    size: [340, 300],
    draw(f) {
      const p = envelope;
      for (const [a, b] of envelopeLines) f.line(p[a], p[b]);
      for (const name of [1, 2, 3, 4, 5]) f.vertex(p[name], name, { at: envelopeNames[name], focus: name === 1 });
      const route = [1, 4, 5, 3, 4, 2, 3, 1, 2];
      for (let i = 0; i + 1 < route.length; i += 1) {
        const diagonal = p[route[i]][0] !== p[route[i + 1]][0] && p[route[i]][1] !== p[route[i + 1]][1] && route[i] !== 5 && route[i + 1] !== 5;
        const [from, to] = [p[route[i]], p[route[i + 1]]];
        // On a diagonal the step sits nearer its start, so the arrows of steps 5 and 7 stop short of the crossing.
        const at = between(from, to, diagonal ? 0.25 : 0.45);
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        f.arrow([at[0] + ux * 12, at[1] + uy * 12], [at[0] + ux * 38, at[1] + uy * 38], { focus: true, width: 4, head: 14 });
        f.circle(at, 14, { fill: FOCUS, outline: false });
        f.label(at, i + 1, { size: 20, bold: true, colour: PAPER });
      }
    },
  },
  "exploration-beads": {
    size: [400, 84],
    draw(f) {
      beadRow(f, 45, 42, redBlue(6), { tail: true });
    },
  },
  "exploration-beads-solution": {
    size: [340, 178],
    draw(f) {
      beadRows(f, 42, 32, redBlue(10), { gap: 14, focus: [10] });
    },
  },
  "exploration-outfits-solution": {
    size: [470, 316],
    draw(f) {
      const skirts = [[80, 80, RED, "К", "красная"], [80, 236, WATER, "С", "синяя"]];
      const shirts = [[PAPER, "белая"], ["#f2dc8b", "жёлтая"], [SHADE, "зелёная"]];
      let n = 0;
      skirts.forEach(([x, y, fill, letter, name]) => {
        [-1, 0, 1].forEach((k, i) => {
          const ty = y + k * 44;
          n += 1;
          f.line([x + 30, y], [226, ty], { thin: true });
          shirt(f, [255, ty], shirts[i][0]);
          f.label([292, ty], shirts[i][1], { size: 20, anchor: "start" });
          f.label([440, ty], n, { size: 22, bold: true, colour: FOCUS });
        });
        skirt(f, [x, y], fill, letter);
        f.label([x, y + 40], name, { size: 20 });
      });
    },
  },
  "exploration-backwards-solution": {
    size: [470, 250],
    draw(f) {
      const [a, b, c] = [70, 235, 400];
      const y = 125;
      box(f, [a, y], 7, { focus: true });
      box(f, [b, y], 12);
      box(f, [c, y], 10);
      step(f, a + 20, b - 20, y, "+5");
      step(f, b + 20, c - 20, y, "−2");
      step(f, c - 20, b + 20, y, "+2", { up: false, focus: true });
      step(f, b - 20, a + 20, y, "−5", { up: false, focus: true });
    },
  },
  "exploration-fruits-solution": {
    size: [480, 240],
    draw(f) {
      table(f, 20, 20, ["Аня", "Боря", "Вера"], ["яблоко", "банан", "груша"], ["+--", "-+-", "--+"], { cell: 112 });
    },
  },
  "exploration-even-sweets-solution": {
    size: [398, 122],
    draw(f) {
      // A sweet reaches 18 either side of its centre: its pair frame keeps 8 beyond the tips, and the two sweets 8 apart.
      const [x, y, span, inset, gap] = [16, 40, 46, 26, 8];
      const width = span + 2 * inset;
      for (let i = 0; i < 3; i += 1) {
        const left = x + i * (width + gap);
        f.rect(left, y - 24, width, 48, { radius: 14, dashed: true, thin: true });
        tokens.sweet(f, [left + inset, y], false);
        tokens.sweet(f, [left + inset + span, y], false);
      }
      const end = x + 3 * width + 2 * gap;
      const loose = end + 36;
      tokens.sweet(f, [loose, y], true);
      f.label([(x + end) / 2, 98], "3 пары", { size: 22 });
      f.label([loose, 98], "1", { size: 22, bold: true, colour: FOCUS });
    },
  },
};
