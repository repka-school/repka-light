// Exports the site's courses from an authoring bundle whose manifest lists them
// under `light:` (packs, programs and sources). The output is what courses/
// holds: a bundle.yaml, the content licence, the listed packs without their
// quality reports, task YAML without editorial `note` fields, and the listed
// programs. The result is built once with the site's content builder, which
// rejects anything the published site would reject.
//
//   node scripts/export-content.mjs <bundle> [out]
//
// Without `out` it only checks. `out` must not exist yet or be empty.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";
import { buildContent } from "./build-content.mjs";

const LICENSE = path.join("docs", "light-content-license.md");
const SKIPPED = new Set(["quality.yaml"]);

const readYaml = (file) => parse(fs.readFileSync(file, "utf8"));

/** The `light:` block of the manifest, dedented, after its format and `target: light`. */
export function lightManifest(text, file) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => /^light:\s*$/.test(line));
  if (start < 0) throw new Error(`${file}: no light section`);
  let end = lines.findIndex((line, i) => i > start && /^\S/.test(line));
  if (end < 0) end = lines.length;
  const body = lines.slice(start + 1, end).map((line) => (line.startsWith("  ") ? line.slice(2) : line.trimEnd()));
  while (body.length && body.at(-1) === "") body.pop();
  const manifest = parse(text);
  const out = `format: ${manifest.format}\ntarget: light\n${body.join("\n")}\n`;
  if (!isDeepStrictEqual(parse(out), { format: manifest.format, target: "light", ...manifest.light })) {
    throw new Error(`${file}: could not copy the light section as written`);
  }
  return { text: out, light: manifest.light };
}

/** Removes a top-level `note:` entry and its indented lines, keeping the rest byte for byte. */
export function withoutNote(text, file) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => /^note:/.test(line));
  if (start < 0) return text;
  let end = start + 1;
  while (end < lines.length && (lines[end] === "" || /^\s/.test(lines[end]))) end++;
  // Blank lines after the note (and the file's final newline) belong to the layout.
  while (end > start + 1 && lines[end - 1] === "") end--;
  const out = [...lines.slice(0, start), ...lines.slice(end)].join("\n");
  const { note, ...rest } = parse(text);
  if (!isDeepStrictEqual(parse(out), rest)) throw new Error(`${file}: could not remove the note as written`);
  return out;
}

function copyPack(from, to) {
  fs.cpSync(from, to, {
    recursive: true,
    filter: (src) => {
      const name = path.basename(src);
      if (name.startsWith(".")) return false;
      return !(path.dirname(src) === from && SKIPPED.has(name));
    },
  });
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".yaml")) {
        const text = fs.readFileSync(full, "utf8");
        const out = withoutNote(text, full);
        if (out !== text) fs.writeFileSync(full, out);
      }
    }
  };
  const tasks = path.join(to, "tasks");
  if (fs.existsSync(tasks)) walk(tasks);
}

export function exportContent(source, out) {
  const manifestFile = path.join(source, "bundle.yaml");
  const { text, light } = lightManifest(fs.readFileSync(manifestFile, "utf8"), manifestFile);
  if (!light?.packs?.length) throw new Error(`${manifestFile}: light lists no packs`);

  fs.mkdirSync(out, { recursive: true });
  if (fs.readdirSync(out).length) throw new Error(`${out}: not empty`);
  fs.writeFileSync(path.join(out, "bundle.yaml"), text);
  fs.copyFileSync(path.join(source, LICENSE), path.join(out, "LICENSE.md"));
  for (const id of light.packs) {
    const from = path.join(source, "packs", id);
    if (readYaml(path.join(from, "pack.yaml"))?.id !== id) throw new Error(`${from}: pack.yaml id is not ${id}`);
    copyPack(from, path.join(out, "packs", id));
  }
  for (const slug of light.programs ?? []) {
    fs.mkdirSync(path.join(out, "programs"), { recursive: true });
    fs.copyFileSync(path.join(source, "programs", `${slug}.yaml`), path.join(out, "programs", `${slug}.yaml`));
  }

  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "light-export-"));
  try {
    return buildContent({ root: out, out: scratch });
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [source, target] = process.argv.slice(2);
  if (!source) {
    console.error("Usage: node scripts/export-content.mjs <bundle> [out]");
    process.exit(2);
  }
  const out = target ?? fs.mkdtempSync(path.join(os.tmpdir(), "light-export-"));
  try {
    const index = exportContent(path.resolve(source), path.resolve(out));
    const n = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
    console.log(`${n(index.courses.length, "course")}, ${n(index.programs.length, "program")}${target ? ` exported to ${target}` : " checked"}`);
  } finally {
    if (!target) fs.rmSync(out, { recursive: true, force: true });
  }
}
