import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { exportContent, lightManifest, withoutNote } from "./export-content.mjs";

describe("withoutNote", () => {
  it("removes a folded note at the end and keeps the final newline", () => {
    const text = "id: a\nkind: theory\nnote: >-\n  first line\n  second line\n";
    expect(withoutNote(text, "t.yaml")).toBe("id: a\nkind: theory\n");
  });

  it("removes a note in the middle and keeps the rest byte for byte", () => {
    const text = "id: a\nnote: plain\n\nbody: |\n  text\n";
    expect(withoutNote(text, "t.yaml")).toBe("id: a\n\nbody: |\n  text\n");
  });

  it("leaves nested note keys and files without a note alone", () => {
    const text = "id: a\noptions:\n  note: kept\n";
    expect(withoutNote(text, "t.yaml")).toBe(text);
  });
});

describe("lightManifest", () => {
  it("copies the light section as written, after the format and target", () => {
    const text = "format: 6\npacks:\n  - store-only\nlight:\n  packs:\n    - a\n  programs:\n    - p\n";
    expect(lightManifest(text, "bundle.yaml").text).toBe("format: 6\ntarget: light\npacks:\n  - a\nprograms:\n  - p\n");
  });

  it("refuses a manifest without a light section", () => {
    expect(() => lightManifest("format: 6\npacks: [a]\n", "bundle.yaml")).toThrow(/no light section/);
  });
});

describe("exportContent", () => {
  const dirs = [];
  const temp = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "export-test-"));
    dirs.push(dir);
    return dir;
  };
  afterEach(() => dirs.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

  it("refuses an output directory that is not empty", () => {
    const out = temp();
    fs.writeFileSync(path.join(out, "x"), "");
    const source = temp();
    fs.writeFileSync(path.join(source, "bundle.yaml"), "format: 6\nlight:\n  packs:\n    - a\n");
    expect(() => exportContent(source, out)).toThrow(/not empty/);
  });
});
