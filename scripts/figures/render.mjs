/**
 * Draws a pack's figures: every module in courses/packs/<pack>/figures/
 * exports `figures`, a map from a picture's name to its size and drawing,
 * and each becomes courses/packs/<pack>/images/<name>.png.
 *
 *   node scripts/figures/render.mjs <pack> [name...]   draw all, or the named ones
 *   node scripts/figures/render.mjs <pack> --check     fail when a picture differs from its drawing
 *   node scripts/figures/render.mjs <pack> --out <dir> draw into another folder, to look before replacing
 *   node scripts/figures/render.mjs <pack> --only <module.mjs>   read one module of the folder only
 *
 * The type is DejaVu Sans, read from the fonts of the machine that draws.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Transformer, losslessCompressPng } from "@napi-rs/image";
import { Figure } from "./figure.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Every figure of a pack, by name, with the module that draws it. */
export async function packFigures(pack, only) {
  const dir = path.join(root, "courses", "packs", pack, "figures");
  const found = new Map();
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".mjs") && (!only || name === only)).sort()) {
    const { figures } = await import(pathToFileURL(path.join(dir, file)).href);
    if (!figures) continue;
    for (const [name, figure] of Object.entries(figures)) {
      if (!NAME.test(name)) throw new Error(`${file}: a figure is named ${name}`);
      if (found.has(name)) throw new Error(`${file}: the figure ${name} is also in ${found.get(name).file}`);
      const [width, height] = figure.size ?? [];
      if (!(width > 0 && height > 0) || typeof figure.draw !== "function") throw new Error(`${file}: ${name} needs a size and a draw function`);
      found.set(name, { ...figure, file });
    }
  }
  return found;
}

export async function renderFigure({ size: [width, height], draw }) {
  const sheet = new Figure(width, height);
  draw(sheet);
  // A lesson shows a picture as wide as its column, so a narrow drawing is enlarged more:
  // at least twice its size and at least 1000 pixels wide, which is also the least
  // width the rasteriser draws as asked.
  const scale = Math.max(2, Math.ceil(1000 / width));
  const png = await Transformer.fromSvg(sheet.svg(scale)).png();
  const drawn = await new Transformer(png).metadata();
  if (drawn.width !== width * scale || drawn.height !== height * scale) {
    throw new Error(`a ${width}×${height} figure came out ${drawn.width}×${drawn.height}, not ${scale} times its size`);
  }
  return losslessCompressPng(png);
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const outAt = args.indexOf("--out");
  const out = outAt >= 0 ? path.resolve(args[outAt + 1]) : null;
  const onlyAt = args.indexOf("--only");
  const only = onlyAt >= 0 ? path.basename(args[onlyAt + 1]) : null;
  const plain = args.filter((arg, i) => !arg.startsWith("--") && (outAt < 0 || i !== outAt + 1) && (onlyAt < 0 || i !== onlyAt + 1));
  const [pack, ...names] = plain;
  if (!pack) throw new Error("name a pack: node scripts/figures/render.mjs <pack> [name...]");
  const figures = await packFigures(pack, only);
  if (only && figures.size === 0) throw new Error(`${pack} has no figures in ${only}`);
  for (const name of names) if (!figures.has(name)) throw new Error(`${pack} has no figure ${name}`);
  const target = out ?? path.join(root, "courses", "packs", pack, "images");
  fs.mkdirSync(target, { recursive: true });
  const stale = [];
  let written = 0;
  for (const [name, figure] of figures) {
    if (names.length && !names.includes(name)) continue;
    const png = await renderFigure(figure);
    const file = path.join(target, `${name}.png`);
    const same = fs.existsSync(file) && fs.readFileSync(file).equals(png);
    if (same) continue;
    if (check) stale.push(name);
    else {
      fs.writeFileSync(file, png);
      written += 1;
    }
  }
  if (stale.length) throw new Error(`${pack}: pictures differ from their drawings: ${stale.join(", ")}`);
  console.log(check ? `${pack}: ${figures.size} figures match their drawings` : `${pack}: ${written} written, ${figures.size} figures in all`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
