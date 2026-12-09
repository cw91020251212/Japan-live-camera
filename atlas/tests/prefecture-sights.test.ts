import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getPrefectureSights } from "../src/prefecture-sights";
import { PREFECTURES } from "../src/regions";

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const data = readJson("../data/prefecture-sights.json");
const inventory = readJson("../docs/prefecture-sights-inventory.json");
const sources = readJson("../docs/prefecture-sights-sources.json").sources;

describe("prefecture sights", () => {
  it("has exactly two named sights for all 47 JIS prefectures", () => {
    expect(Object.keys(data).sort()).toEqual(PREFECTURES.map((p) => p.code).sort());
    expect(inventory).toHaveLength(47);
    expect(sources).toHaveLength(94);
    for (const p of PREFECTURES) {
      const entries = getPrefectureSights(p.code);
      expect(entries, p.zh).toHaveLength(2);
      expect(new Set(entries.map((e) => e.name)).size).toBe(2);
      expect(new Set(entries.map((e) => e.url)).size).toBe(2);
    }
  });

  it("uses concise original descriptions and actual traditional Chinese official pages", () => {
    for (const p of PREFECTURES) {
      for (const sight of getPrefectureSights(p.code)) {
        expect(sight.description.length).toBeGreaterThanOrEqual(15);
        expect(sight.description.length).toBeLessThanOrEqual(36);
        expect(sight.description.match(/。/g)).toHaveLength(1);
        const url = new URL(sight.url);
        expect(url.origin).toBe("https://www.japan.travel");
        expect(url.pathname).toMatch(/^\/tw\/spot\/\d+\/$/);
        expect(url.searchParams.get("language")).toBe("tw");
        expect(sight.sourceName).toBe("日本政府觀光局 JNTO");
        const source = sources.find((s: any) => s.code === p.code && s.name === sight.name);
        expect(source, sight.name).toBeDefined();
        expect(source.status).toBe(200);
        expect(source.fetchedUrl).toBe(sight.url);
        expect(source.title).toContain(source.sourceTitleName);
        expect(source.evidence.length).toBeGreaterThan(10);
        expect(source.evidence).not.toContain(sight.description);
        const prefecture = inventory.find((d: any) => d.code === p.code);
        expect(prefecture.title).toContain(source.prefectureName);
        expect(prefecture.selectedCards.some((c: any) => c.url === source.url)).toBe(true);
      }
    }
  });

  it("specifically includes Zenkoji and Matsumoto Castle on different verified detail pages", () => {
    const nagano = getPrefectureSights("20");
    expect(nagano.map((s) => s.name)).toEqual(["善光寺", "松本城"]);
    expect(nagano[0].url).toBe("https://www.japan.travel/tw/spot/1338/?language=tw");
    expect(nagano[1].url).toBe("https://www.japan.travel/tw/spot/1356/?language=tw");
    expect(nagano[0].description).toContain("山門二樓");
    expect(nagano[1].description).toContain("五重六層天守");
    for (const source of sources.filter((s: any) => s.code === "20")) {
      expect(source.breadcrumbs).toContain("長野");
    }
  });

  it("documents the concrete Ozu Castle introduction instead of inventing a broken detail URL", () => {
    const source = sources.find((s: any) => s.code === "38" && s.name === "大洲城");
    expect(source.url).toBe("https://www.japan.travel/tw/spot/242/");
    expect(source.sourceTitleName).toBe("大洲市");
    expect(source.note).toContain("HTTP 404");
  });

  it("returns frozen arrays and objects and no fallback for malformed codes", () => {
    const entries = getPrefectureSights("20");
    expect(Object.isFrozen(entries)).toBe(true);
    expect(Object.isFrozen(entries[0])).toBe(true);
    for (const code of ["", "00", "48", "1", " 20", "toString", "__proto__"]) {
      expect(getPrefectureSights(code)).toEqual([]);
    }
  });
});
