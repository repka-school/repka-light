/**
 * Drawing primitives for course figures.
 *
 * A figure is drawn in the pixels of the lesson page, with y pointing down,
 * and rendered at twice that size. Colours follow the site: dark green ink on
 * a white ground, soft green and warm fills, one orange accent for the thing a
 * task talks about. Nothing is told by colour alone: what matters also has a
 * number, a letter, a shape or a pattern.
 */

export const INK = "#21382d";
export const PAPER = "#ffffff";
export const GRID = "#c9d0c7";
export const TINT = "#e3efe7";
export const SHADE = "#b4cdbd";
export const DEEP = "#7fa691";
export const WARM = "#f8e8d2";
export const FOCUS = "#c2651a";
export const WOOD = "#e2bf7c";
export const MATCH_HEAD = "#a5452c";
export const WATER = "#bcd9ea";
export const FONT = "DejaVu Sans";

export const STROKE = 3;
export const THIN = 1.5;
export const BOLD = 5.5;
export const LABEL = 22;
/** How far a match stops short of the points it joins. */
export const MATCH_INSET = 12;

const escape = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const round = (value) => Math.round(value * 100) / 100;
const attributes = (map) =>
  Object.entries(map)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([name, value]) => ` ${name}="${escape(typeof value === "number" ? round(value) : value)}"`)
    .join("");
const points = (list) => list.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");

/** A point between two others: 0 is the first, 1 the second. */
export const between = ([ax, ay], [bx, by], t = 0.5) => [ax + (bx - ax) * t, ay + (by - ay) * t];

/** A point on a circle; the angle is in degrees, clockwise from 12 o'clock. */
export const onCircle = ([cx, cy], radius, degrees) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
};

export class Figure {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.body = [];
  }

  add(tag, map, text) {
    this.body.push(text === undefined ? `<${tag}${attributes(map)}/>` : `<${tag}${attributes(map)}>${escape(text)}</${tag}>`);
    return this;
  }

  /**
   * The stroke of a line: `focus` is the accent, `dashed` a construction line,
   * `thin` a guide, `bold` a highlighted path. `colour` and `width` override.
   */
  pen({ focus = false, dashed = false, thin = false, bold = false, colour, width, cap } = {}) {
    return {
      stroke: colour ?? (focus ? FOCUS : INK),
      "stroke-width": width ?? (bold ? BOLD : thin ? THIN : STROKE),
      "stroke-dasharray": dashed ? "7 6" : undefined,
      "stroke-linecap": cap,
    };
  }

  line([x1, y1], [x2, y2], style) {
    return this.add("line", { x1, y1, x2, y2, ...this.pen(style) });
  }

  /** An open chain of segments. */
  polyline(list, style) {
    return this.add("polyline", { points: points(list), fill: "none", ...this.pen(style) });
  }

  /** A closed shape; `fill` paints its inside, `outline: false` leaves it without a border. */
  polygon(list, { fill = "none", outline = true, ...style } = {}) {
    return this.add("polygon", { points: points(list), fill, ...(outline ? this.pen(style) : { stroke: "none" }) });
  }

  rect(x, y, width, height, { fill = "none", radius = 0, outline = true, ...style } = {}) {
    return this.add("rect", { x, y, width, height, rx: radius || undefined, fill, ...(outline ? this.pen(style) : { stroke: "none" }) });
  }

  circle([cx, cy], r, { fill = "none", outline = true, ...style } = {}) {
    return this.add("circle", { cx, cy, r, fill, ...(outline ? this.pen(style) : { stroke: "none" }) });
  }

  ellipse([cx, cy], rx, ry, { fill = "none", outline = true, ...style } = {}) {
    return this.add("ellipse", { cx, cy, rx, ry, fill, ...(outline ? this.pen(style) : { stroke: "none" }) });
  }

  /** Any SVG path, for curves the other shapes do not cover. */
  path(d, { fill = "none", outline = true, ...style } = {}) {
    return this.add("path", { d, fill, ...(outline ? this.pen(style) : { stroke: "none" }) });
  }

  /** One line of type centred on the point; `anchor` is `start` or `end` to align it by a side. */
  label([x, y], text, { size = LABEL, colour = INK, bold = false, anchor = "middle", italic = false } = {}) {
    return this.add(
      "text",
      {
        x,
        y: y + size * 0.36,
        "font-family": FONT,
        "font-size": size,
        "font-weight": bold ? 700 : undefined,
        "font-style": italic ? "italic" : undefined,
        "text-anchor": anchor,
        fill: colour,
        stroke: "none",
      },
      text,
    );
  }

  /** A line with an arrowhead at its second point. */
  arrow(from, to, { head = 11, ...style } = {}) {
    const [x1, y1] = from;
    const [x2, y2] = to;
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
    const base = [x2 - ux * head, y2 - uy * head];
    const wing = head * 0.5;
    const pen = this.pen(style);
    this.line(from, [x2 - ux * head * 0.6, y2 - uy * head * 0.6], style);
    return this.add("polygon", {
      points: points([to, [base[0] - uy * wing, base[1] + ux * wing], [base[0] + uy * wing, base[1] - ux * wing]]),
      fill: pen.stroke,
      stroke: pen.stroke,
      "stroke-width": 1,
    });
  }

  /** A marked point: filled, or `hollow` for a point that is left out. */
  dot(centre, { r = 5.5, hollow = false, focus = false } = {}) {
    const colour = focus ? FOCUS : INK;
    return this.circle(centre, r, { fill: hollow ? PAPER : colour, colour, width: 2.5 });
  }

  /** A named point of a scheme: a dot and its name beside it, moved by `at`. */
  vertex(centre, name, { at = [0, -22], ...style } = {}) {
    this.dot(centre, style);
    return this.label([centre[0] + at[0], centre[1] + at[1]], name);
  }

  /**
   * Square cells from the corner (x, y). `paper: true` draws the pale lines
   * of squared paper; otherwise the cells are a figure of their own.
   */
  grid(x, y, cell, columns, rows, { paper = false, ...style } = {}) {
    const pen = paper ? { colour: GRID, thin: true, ...style } : style;
    for (let i = 0; i <= columns; i += 1) this.line([x + i * cell, y], [x + i * cell, y + rows * cell], pen);
    for (let j = 0; j <= rows; j += 1) this.line([x, y + j * cell], [x + columns * cell, y + j * cell], pen);
    return this;
  }

  /** The centre of the cell in `column` and `row` of a grid, both counted from 0 at its corner (x, y). */
  static cell(x, y, cell, column, row) {
    return [x + (column + 0.5) * cell, y + (row + 0.5) * cell];
  }

  /**
   * A matchstick from one point to another, its head at the second. It stops
   * `inset` short of both points, far enough for two heads that meet at a
   * corner to stay apart.
   */
  match(from, to, { inset = MATCH_INSET } = {}) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const a = [from[0] + ux * inset, from[1] + uy * inset];
    const b = [to[0] - ux * inset, to[1] - uy * inset];
    this.line(a, b, { colour: INK, width: 9, cap: "round" });
    this.line(a, b, { colour: WOOD, width: 6, cap: "round" });
    const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
    return this.add("ellipse", {
      cx: b[0] - ux * 3,
      cy: b[1] - uy * 3,
      rx: 8,
      ry: 5.5,
      fill: MATCH_HEAD,
      stroke: INK,
      "stroke-width": 1.5,
      transform: `rotate(${round(angle)} ${round(b[0] - ux * 3)} ${round(b[1] - uy * 3)})`,
    });
  }

  svg(scale = 2) {
    const { width, height } = this;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}" ` +
      `stroke-linecap="round" stroke-linejoin="round"><rect width="${width}" height="${height}" fill="${PAPER}"/>${this.body.join("")}</svg>`
    );
  }
}
