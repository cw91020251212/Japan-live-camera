import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applyLinkChecks,
  buildCatalog,
  parseCsv,
  withCameraLocationOverrides,
  withCuratedCameras,
  type CameraLocationOverride,
} from "../src/catalog";
import type { OfficialDoor } from "../src/select";

const csv = [
  "stream_title,stream_url,stream_status,stream_type,category,poi,provider,provider_url,address,latitude,longitude",
  "浪岡IC,https://example.jp/a.jpg,TRUE,image,道路,浪岡IC,公開目錄,https://example.jp,青森県青森市,40.71,140.57",
  "壞鏡頭,https://example.jp/dead.jpg,FALSE,image,道路,壞,公開目錄,https://example.jp,青森県青森市,40.72,140.58",
].join("\n");

const locationOverrides = JSON.parse(
  readFileSync(new URL("../data/camera-location-overrides.json", import.meta.url), "utf8"),
) as CameraLocationOverride[];

const doors: OfficialDoor[] = [
  {
    id: "tohoku-road",
    name: "ドラぷら東北",
    regionId: "tohoku",
    category: "road",
    provider: "NEXCO東日本",
    pageUrl: "https://www.driveplaza.com/traffic/camera/tohoku.html",
    note: "東北高速道路",
    hidden: false,
  },
];

const holdoutPageUrls = [
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000169",
  "https://www.hbc.co.jp/info-cam/otaru.html",
  "https://www.stv.jp/webcam/kitahiroshima/index.html",
  "https://www.terrace.co.jp/busena/livecam/",
];

describe("catalog", () => {
  it("parses quotes and builds only viewable cameras", () => {
    expect(parseCsv('"a,b",c\n"1,2",3')).toEqual([{ "a,b": "1,2", c: "3" }]);
    const catalog = buildCatalog(csv, doors);
    expect(catalog.cameras).toHaveLength(1);
    expect(catalog.cameras[0].name).toBe("浪岡IC");
    expect(catalog.doors).toHaveLength(1);
  });

  it("hides a door when its page does not open and keeps the record", () => {
    const catalog = buildCatalog(csv, doors);
    const next = applyLinkChecks(catalog, [{ url: doors[0].pageUrl, status: 404 }]);
    expect(next.doors[0].hidden).toBe(true);
    expect(next.doors[0].name).toBe("ドラぷら東北");
  });

  it("shows a previously hidden record again when the page opens", () => {
    const hiddenDoor = { ...doors[0], hidden: true };
    const catalog = buildCatalog(csv, [hiddenDoor]);
    const next = applyLinkChecks(catalog, [{ url: hiddenDoor.pageUrl, status: 200 }]);
    expect(next.doors[0].hidden).toBe(false);
  });

  it("merges curated cameras without duplicating page URLs", () => {
    const catalog = buildCatalog(csv, doors);
    const existing = catalog.cameras[0];
    const extra = { ...existing, id: "curated:extra", name: "額外鏡頭", pageUrl: "https://example.jp/extra" };
    const duplicateFeed = { ...extra, id: "curated:duplicate", pageUrl: existing.pageUrl };
    const duplicateCurated = { ...extra, id: "curated:duplicate-again" };
    const next = withCuratedCameras(catalog, [duplicateFeed, extra, duplicateCurated]);

    expect(next.cameras.map((camera) => camera.pageUrl)).toEqual([existing.pageUrl, extra.pageUrl]);
  });

  it("applies the seven sourced overrides and leaves the three evidence-insufficient records and Busena untouched", () => {
    expect(locationOverrides).toHaveLength(7);
    expect(locationOverrides.every((override) => override.place.includes("代表點") && override.sources.length > 0)).toBe(true);
    for (const pageUrl of holdoutPageUrls) {
      expect(locationOverrides.map((override) => override.pageUrl)).not.toContain(pageUrl);
    }

    const template = buildCatalog(csv, doors).cameras[0];
    const changed = locationOverrides.map((override, index) => ({
      ...template,
      id: `stable:${index}`,
      pageUrl: override.pageUrl,
      latitude: 40.5,
      longitude: 130.5,
      place: "舊目錄位置",
    }));
    const untouched = holdoutPageUrls.map((pageUrl, index) => ({
      ...template,
      id: `holdout:${index}`,
      pageUrl,
      latitude: 42 + index,
      longitude: 132 + index,
      place: `待保留項目 ${index}`,
    }));
    const cameras = [...changed, ...untouched];
    const before = cameras.map((camera) => ({ ...camera }));
    const base = { ...buildCatalog(csv, doors), cameras };
    const next = withCameraLocationOverrides(base, locationOverrides);

    locationOverrides.forEach((override, index) => {
      expect(next.cameras[index].id).toBe(cameras[index].id);
      expect(next.cameras[index].latitude).toBe(override.latitude);
      expect(next.cameras[index].longitude).toBe(override.longitude);
      expect(next.cameras[index].place).toBe(override.place);
    });
    expect(next.cameras.slice(locationOverrides.length)).toEqual(before.slice(locationOverrides.length));
    expect(cameras).toEqual(before);
  });

  it("rejects duplicate, missing, ambiguous, or invalid location overrides", () => {
    const override = locationOverrides[0];
    const template = buildCatalog(csv, doors).cameras[0];
    const matched = { ...template, pageUrl: override.pageUrl };
    const catalog = { ...buildCatalog(csv, doors), cameras: [matched] };

    expect(() => withCameraLocationOverrides(catalog, [override, override])).toThrow("Duplicate camera location override");
    expect(() => withCameraLocationOverrides(buildCatalog(csv, doors), [override])).toThrow("matched 0 catalog records");
    expect(() =>
      withCameraLocationOverrides({ ...catalog, cameras: [matched, { ...matched, id: "duplicate" }] }, [override]),
    ).toThrow("matched 2 catalog records");
    expect(() => withCameraLocationOverrides(catalog, [{ ...override, latitude: 51 }])).toThrow(
      "Invalid camera location override",
    );
  });
});
