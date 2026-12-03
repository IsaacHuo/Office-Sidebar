import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const xml = readFileSync(join(root, "manifest.xml"), "utf8");
const all = (re: RegExp) => [...xml.matchAll(re)].map((m) => m[1] as string);

describe("manifest.xml", () => {
  it("declares Excel, Word and PowerPoint", () => {
    expect(all(/<Host Name="(\w+)"\/>/g)).toEqual(["Workbook", "Document", "Presentation"]);
    expect(all(/<Host xsi:type="(\w+)">/g)).toEqual(["Workbook", "Document", "Presentation"]);
  });

  it("has a version Office accepts (>= 1.0, four parts)", () => {
    const v = /<Version>(\d+)\.(\d+)\.(\d+)\.(\d+)<\/Version>/.exec(xml);
    expect(v).not.toBeNull();
    expect(Number(v?.[1])).toBeGreaterThanOrEqual(1);
  });

  it("has a valid GUID id", () => {
    expect(xml).toMatch(
      /<Id>[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}<\/Id>/,
    );
  });

  it("only references https://localhost:3000 for add-in resources", () => {
    const urls = all(/DefaultValue="(https:\/\/[^"]+)"/g).filter((u) => !u.includes("github.com"));
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u.startsWith("https://localhost:3000/")).toBe(true);
  });

  it("every resid points at a defined resource", () => {
    const ids = new Set(all(/<bt:(?:Image|Url|String) id="([^"]+)"/g));
    for (const r of new Set(all(/resid="([^"]+)"/g))) expect(ids, r).toContain(r);
  });

  it("referenced icons and pages exist in the project", () => {
    for (const u of new Set(all(/DefaultValue="https:\/\/localhost:3000\/([^"]+)"/g))) {
      const file = u.startsWith("assets/") ? join(root, "public", u) : join(root, u);
      expect(existsSync(file), file).toBe(true);
    }
  });
});
