import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ICONS } from "../src/components/ui/icons.js";

// Ein Tippfehler im Icon-Namen rendert still nichts — deshalb jeder statische Name gegen die Registry.
function vueFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? vueFiles(p) : e.name.endsWith(".vue") ? [p] : [];
  });
}

const uses = vueFiles(path.resolve(__dirname, "../src")).flatMap((file) => {
  const src = fs.readFileSync(file, "utf8");
  const names = [...src.matchAll(/<Icon\b[^>]*?\sname="([^"]+)"/g)].map((m) => m[1]);
  for (const tag of src.matchAll(/<(?:CrudListSection|MetadataPanel)\b[^>]*?>/gs)) {
    const m = tag[0].match(/\sicon="([^"]+)"/);
    if (m) names.push(m[1]);
  }
  return names.map((name) => ({ file: path.relative(process.cwd(), file), name }));
});

describe("Icon-Registry", () => {
  it("findet überhaupt Icon-Verwendungen", () => expect(uses.length).toBeGreaterThan(20));
  it("jeder statische Icon-Name existiert in ICONS", () => {
    expect(uses.filter((u) => !ICONS[u.name])).toEqual([]);
  });
});
