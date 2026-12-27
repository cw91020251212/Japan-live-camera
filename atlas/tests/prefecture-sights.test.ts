import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getPrefectureSights } from "../src/prefecture-sights";
import { PREFECTURES } from "../src/regions";

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const data = readJson("../data/prefecture-sights.json");
const inventory = readJson("../docs/prefecture-sights-inventory.json");
const sources = readJson("../docs/prefecture-sights-sources.json").sources;
const shizuokaEvidence = readJson("../docs/shizuoka-tourism-evidence.json");

 describe("prefecture sights", () => {
  it("keeps two JNTO sights in 46 prefectures and expands Shizuoka to 12", () => {
    expect(Object.keys(data).sort()).toEqual(PREFECTURES.map((p) => p.code).sort());
    expect(inventory).toHaveLength(47);
    expect(sources).toHaveLength(94);
    for (const p of PREFECTURES) {
      const entries = getPrefectureSights(p.code);
      expect(entries, p.zh).toHaveLength(p.code === "22" ? 12 : 2);
      expect(new Set(entries.map((e) => e.name)).size).toBe(entries.length);
      expect(new Set(entries.map((e) => e.url)).size).toBe(entries.length);
    }
  });

  it("preserves all 94 verified JNTO entries and their concise descriptions", () => {
    for (const p of PREFECTURES) {
      const entries = getPrefectureSights(p.code).filter((sight) => sight.sourceName === "日本政府觀光局 JNTO");
      expect(entries, p.zh).toHaveLength(2);
      for (const sight of entries) {
        expect(sight.description.length).toBeGreaterThanOrEqual(15);
        expect(sight.description.length).toBeLessThanOrEqual(36);
        expect(sight.description.match(/。/g)).toHaveLength(1);
        const url = new URL(sight.url);
        expect(url.origin).toBe("https://www.japan.travel");
        expect(url.pathname).toMatch(/^\/tw\/spot\/\d+\/$/);
        expect(url.searchParams.get("language")).toBe("tw");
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

  it("documents Shizuoka's ten tourism additions, source evidence, maps and heritage cross-links", () => {
    const shizuoka = data["22"] as Array<any>;
    const additions = shizuoka.filter((sight) => sight.sourceName !== "日本政府觀光局 JNTO");
    expect(shizuokaEvidence.prefectureCode).toBe("22");
    expect(shizuokaEvidence.sights.map((sight: any) => sight.name)).toEqual(additions.map((sight) => sight.name));
    const inventoryRecord = inventory.find((entry: any) => entry.code === "22");
    expect(inventoryRecord.supplementalSights.map((sight: any) => sight.name)).toEqual(additions.map((sight) => sight.name));

    for (const sight of additions) {
      const evidence = shizuokaEvidence.sights.find((entry: any) => entry.name === sight.name);
      expect(sight.description).toBe(evidence.visitor_description);
      expect(sight.description.length).toBeGreaterThanOrEqual(25);
      expect(sight.description.length).toBeLessThanOrEqual(110);
      expect(sight.description.match(/。/g)).toHaveLength(1);
      expect(sight.mapQuery).toBeTruthy();
      expect(sight.links.length).toBeGreaterThanOrEqual(2);
      for (const link of sight.links) {
        expect(new URL(link.url).protocol).toBe("https:");
        expect(evidence.sources.some((source: any) => source.url === link.url)).toBe(true);
      }
      expect(evidence.sources.some((source: any) => source.url === sight.url)).toBe(true);
    }
    expect(additions.filter((sight) => sight.heritageId === "1418").map((sight) => sight.name)).toEqual([
      "富士山（靜岡側）", "白糸瀑布", "三保松原", "富士山本宮淺間大社",
    ]);
    expect(additions.find((sight) => sight.name === "靜岡縣富士山世界遺產中心").heritageId).toBeUndefined();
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

  it("returns frozen arrays, sights and nested supplemental links", () => {
    const entries = getPrefectureSights("22");
    expect(Object.isFrozen(entries)).toBe(true);
    expect(Object.isFrozen(entries[0])).toBe(true);
    const shizuokaAdditions = entries.filter((sight) => sight.sourceName !== "日本政府觀光局 JNTO");
    expect(Object.isFrozen(shizuokaAdditions[0].links)).toBe(true);
    expect(Object.isFrozen(shizuokaAdditions[0].links?.[0])).toBe(true);
    for (const code of ["", "00", "48", "1", " 20", "toString", "__proto__"]) {
      expect(getPrefectureSights(code)).toEqual([]);
    }
  });
});
