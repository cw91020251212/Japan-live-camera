// @vitest-environment jsdom
import L from "leaflet";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalog } from "../src/catalog";
import type { Camera } from "../src/classify";
import type { Prefecture } from "../src/regions";
import * as memory from "../src/memory";
import { liveBoundaryBounds } from "../src/live-boundary";
import { mapRegionUrl, mountMap } from "../src/map-page";
import {canonicalAtlasUrl,resolveAtlasRoute} from "../src/place-route";

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, "createSVGRect", { configurable: true, value: () => ({}) });
});
vi.mock("../src/prefecture-resources", () => ({
  getPrefectureResource: (code: string) => code === "01" ? {
    name: "北海道官方網站", provider: "北海道廳", url: "https://www.pref.hokkaido.lg.jp/",
    note: "官方網站入口，非即時鏡頭。",
  } : code === "02" ? {
    name: "不安全入口", provider: "測試", url: "javascript:alert(1)", note: "不可使用",
  } : undefined,
}));

const tokyo: Prefecture = { code: "13", ja: "東京都", zh: "東京都", regionId: "kanto" };
const hokkaido: Prefecture = { code: "01", ja: "北海道", zh: "北海道", regionId: "hokkaido" };
const photo: Camera = {
  id: "tokyo", name: "東京都河川鏡頭", place: "淺草", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "image", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://example.jp/tokyo", mediaUrl: "https://example.jp/tokyo.jpg", embedUrl: null,
  provider: "河川機構", refreshSeconds: null, hidden: false,
};
const catalog: Catalog = {
  cameras: [photo, { ...photo, id: "tokyo-road", place: "都內道路", category: "road", latitude: 35.8, longitude: 139.8 },
    { ...photo, id: "kanagawa", prefectureJa: "神奈川県", prefectureZh: "神奈川縣", name: "東京都附近", latitude: 35.4, longitude: 139.3 },
    { ...photo, id: "prefix", prefectureJa: "東京都周邊" },
    { ...photo, id: "wrong-region", regionId: "chubu" },
    { ...photo, id: "hidden", hidden: true },
    { ...photo, id: "no-coordinates", latitude: NaN }],
  doors: [{ id: "national", name: "全國河川入口", regionId: "all", category: "weather", provider: "國土交通省", pageUrl: "https://www.river.go.jp/", note: "全國", hidden: false },
    { id: "regional", name: "關東官方入口", regionId: "kanto", category: "road", provider: "道路機構", pageUrl: "https://example.jp/kanto", note: "關東", hidden: false }],
};
let root: HTMLElement;
const pathFor=(code:string)=>JSON.parse(readFileSync(`public/prefecture-boundaries/${code}.json`,"utf8"));
const success=(code:string)=>new Response(JSON.stringify(pathFor(code)),{status:200});
function click(selector: string): void { root.querySelector<HTMLButtonElement>(selector)!.click(); }
function filter(label: string): void {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>(".ma-map-filters button")).find(item => item.textContent === label);
  expect(button).toBeTruthy();
  button!.click();
}
function search(value: string): void {
  root.querySelector<HTMLInputElement>(".ma-search-input")!.value = value;
  root.querySelector<HTMLFormElement>(".ma-search-form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}
function boundsOf(value: L.LatLngBoundsExpression): L.LatLngBounds {
  return value instanceof L.LatLngBounds ? value : L.latLngBounds(value);
}
beforeEach(() => {
  vi.stubGlobal("fetch",vi.fn(async (url:string)=>success(url.match(/(\d\d)\.json$/)![1])));
  localStorage.clear();
  history.replaceState({}, "", "/map/kanto?pref=13");
  root = document.createElement("main");
  document.body.append(root);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(360);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});
afterEach(async () => {
  root.replaceChildren();
  await Promise.resolve();
  root.remove();
  vi.restoreAllMocks();vi.unstubAllGlobals();
});

describe("prefecture-scoped map", () => {
  it("gives both real Hokkaido entry paths the same usable cameras, scoped sources and boundary", () => {
    const actual:Catalog=JSON.parse(readFileSync("public/catalog.json","utf8"));
    const expected=actual.cameras.filter(c=>!c.hidden&&c.regionId==='hokkaido'&&c.prefectureJa==='北海道'&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude));
    const expectedCount=expected.length;
    const markers=vi.spyOn(L,"marker");
    let previousPoints:unknown[]|undefined;
    for(const path of ['/map/hokkaido','/map/hokkaido?pref=01']){
      const url=canonicalAtlasUrl(new URL(path,location.origin));history.replaceState({},'',url);
      const route=resolveAtlasRoute(url.pathname,url.searchParams);if(route.kind!=='map')throw Error('expected map');
      markers.mockClear();mountMap(root,actual,route.region,null,route.pref);
      expect(root.querySelector('.ma-prefecture-map')).toBeTruthy();
      expect(root.querySelector('.ma-map-count')?.textContent).toBe(`${expectedCount} 個鏡頭 / 0 個入口`);
      expect(root.querySelector('.ma-boundary-count')?.textContent).toBe(`${expectedCount} 個鏡頭`);
      const points=markers.mock.calls.map(args=>args[0] as [number,number]);
      const expectedLocations=new Set(expected.map(camera=>`${camera.latitude},${camera.longitude}`));
      expect(points).toHaveLength(expectedLocations.size);
      expect(new Set(points.map(point=>`${point[0]},${point[1]}`))).toEqual(expectedLocations);
      if(previousPoints)expect(points).toEqual(previousPoints);previousPoints=points;
      click('.ma-list-toggle');expect(root.querySelectorAll('.ma-result-button')).toHaveLength(80);
      expect(root.querySelector('.ma-regional-sources')?.textContent).toContain('ドラぷら索引');
      expect(root.querySelector('.ma-regional-sources')?.textContent).toContain('不計入本縣');
      expect(root.querySelector('.ma-door-results')?.textContent).not.toContain('川の防災情報');
      expect(memory.lastMap()).toEqual({region:'hokkaido',cameraId:null,prefCode:'01'});
      expect(new URL(location.href).searchParams.get('pref')).toBe('01');
    }
    mountMap(root,actual,'all',null);click('.ma-list-toggle');
    expect(root.querySelector('.ma-door-results')?.textContent).toContain('川の防災情報');
    expect(root.querySelector('.ma-door-results')?.textContent).toContain('ドラぷら索引');
  });
  it("keeps an old Hokkaido camera deep link and resume scoped without rewriting context or reselecting the same region", () => {
    const actual:Catalog=JSON.parse(readFileSync("public/catalog.json","utf8"));
    const camera=actual.cameras.find(c=>!c.hidden&&c.regionId==='hokkaido'&&c.prefectureJa==='北海道')!;
    const old=new URL('/map/hokkaido',location.origin);old.searchParams.set('camera',camera.id);old.searchParams.set('q','北海道');old.searchParams.set('area','north');old.searchParams.set('find','釧路');old.hash='camera';
    const canonical=canonicalAtlasUrl(old);history.replaceState({resume:true},'',canonical);
    const route=resolveAtlasRoute(canonical.pathname,canonical.searchParams);if(route.kind!=='map')throw Error('expected map');
    memory.setFilters('hokkaido','road',true);
    const replace=vi.spyOn(history,'replaceState'),push=vi.spyOn(history,'pushState');
    mountMap(root,actual,route.region,camera.id,route.pref);
    expect(root.querySelector('.ma-camera-card')?.textContent).toContain(camera.place);
    expect(memory.lastMap()).toEqual({region:'hokkaido',cameraId:memory.rememberedCameraKey(camera.id),prefCode:'01'});
    expect(memory.lastFilters('hokkaido')).toEqual({category:'road',imagesOnly:true});
    const select=root.querySelector<HTMLSelectElement>('.ma-region-select')!;
    select.value='hokkaido';select.dispatchEvent(new Event('change',{bubbles:true}));
    expect(location.href).toBe(canonical.href);expect(replace).not.toHaveBeenCalled();expect(push).not.toHaveBeenCalled();
  });
  it("uses exact prefectureJa and region, excludes hidden/missing coordinates and national doors", () => {
    const markers = vi.spyOn(L, "marker");
    mountMap(root, catalog, "kanto", null, tokyo);
    expect(root.querySelector(".ma-area-title")?.textContent).toBe("東京都地圖");
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("2 個鏡頭 / 0 個入口");
    expect(markers.mock.calls.map(args => args[0])).toEqual([[35.7, 139.7], [35.8, 139.8]]);
    click(".ma-list-toggle");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(2);
    expect(root.querySelectorAll(".ma-door-item")).toHaveLength(0);
    expect(root.querySelector(".ma-door-results")?.textContent).not.toContain("全國河川入口");
  });

  it("keeps search, category and reset inside the selected prefecture", () => {
    mountMap(root, catalog, "kanto", null, tokyo);
    click(".ma-list-toggle");
    search("神奈川");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(0);
    search("東京都附近");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(0);
    search("");
    filter("道路");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(1);
    expect(root.querySelector(".ma-result-place")?.textContent).toMatch(/^#\d{3} · 都內道路$/);
    filter("恢復預設");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(2);
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("2 個鏡頭 / 0 個入口");
  });

  it("refreshes a prefecture map without changing its scope or directory return context", () => {
    history.replaceState({oldCamera: true}, "", "/map/kanto?pref=13&area=kanto&find=Tokyo&camera=tokyo&q=asakusa#camera");
    mountMap(root, catalog, "kanto", "tokyo", tokyo);
    filter("道路");
    click(".atlas-map-refresh");
    const url = new URL(location.href);
    expect(url.pathname).toBe("/map/kanto");
    expect(url.searchParams.get("pref")).toBe("13");
    expect(url.searchParams.get("area")).toBe("kanto");
    expect(url.searchParams.get("find")).toBe("Tokyo");
    expect(url.searchParams.has("camera")).toBe(false);
    expect(url.searchParams.has("q")).toBe(false);
    expect(url.hash).toBe("");
    expect(history.state).toBeNull();
    const route = resolveAtlasRoute(url.pathname, url.searchParams);
    expect(route.kind).toBe("map");
    if (route.kind !== "map") throw Error("expected map");
    mountMap(root, catalog, route.region, null, route.pref);
    expect(root.querySelector(".ma-area-title")?.textContent).toBe("東京都地圖");
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("2 個鏡頭 / 0 個入口");
  });

  it("preserves pref on selecting/closing/searching and writes scoped selection memory", () => {
    const remember = vi.spyOn(memory, "rememberMap");
    mountMap(root, catalog, "kanto", "tokyo", tokyo);
    expect(remember).toHaveBeenLastCalledWith("kanto", "tokyo", "13");
    expect(memory.lastMap()).toEqual({ region: "kanto", cameraId: "tokyo", prefCode: "13" });
    click(".ma-card-header .ma-text-button");
    expect(new URL(location.href).searchParams.get("pref")).toBe("13");
    expect(new URL(location.href).searchParams.has("camera")).toBe(false);
    expect(remember).toHaveBeenLastCalledWith("kanto", null, "13");
    click(".ma-list-toggle");
    search("淺草");
    click(".ma-result-button");
    const url = new URL(location.href);
    expect(url.pathname).toBe("/map/kanto");
    expect(url.searchParams.get("pref")).toBe("13");
    expect(url.searchParams.get("q")).toBe("淺草");
    expect(url.searchParams.get("camera")).toBe("tokyo");
    expect(root.querySelector<HTMLAnchorElement>(".ma-prefecture-back")?.getAttribute("href")).toBe("/places/13");
  });

  it("rejects a cameraId from another county without expanding the county scope", () => {
    history.replaceState({}, "", "/map/kanto?pref=13&camera=kanagawa");
    const remember = vi.spyOn(memory, "rememberMap");
    mountMap(root, catalog, "kanto", "kanagawa", tokyo);
    expect(root.querySelector<HTMLElement>(".ma-camera-card")!.hidden).toBe(true);
    expect(root.querySelector(".ma-map-count")?.textContent).toContain("不屬本縣");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(2);
    expect(new URL(location.href).searchParams.has("camera")).toBe(false);
    expect(new URL(location.href).searchParams.get("pref")).toBe("13");
    expect(remember).toHaveBeenLastCalledWith("kanto", null, "13");
    expect(memory.lastMap()).toEqual({ region: "kanto", cameraId: null, prefCode: "13" });
  });

  it("does not reuse or overwrite regional saved filters on a prefecture page", () => {
    memory.setFilters("kanto", "road", true);
    mountMap(root, catalog, "kanto", null, tokyo);
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("2 個鏡頭 / 0 個入口");
    filter("觀光");
    filter("恢復預設");
    expect(memory.lastFilters("kanto")).toEqual({ category: "road", imagesOnly: true });
  });

  it("fits the full prefecture including islands, regardless of marker locations, filters or zero results", () => {
    const fit = vi.spyOn(L.Map.prototype, "fitBounds");
    mountMap(root,catalog,"kanto",null,tokyo);
    const full=liveBoundaryBounds("13"), initial=boundsOf(fit.mock.calls[0][0]);
    expect(initial.equals(full)).toBe(true);
    expect(full.getSouth()).toBeLessThan(28); // Tokyo is not only its urban mainland.
    for(const label of ["道路","觀光"]){
      filter(label);click(".ma-fit");expect(boundsOf(fit.mock.calls.at(-1)![0]).equals(full)).toBe(true);
    }
  });
  it("shows a noninteractive Fukushima boundary below cameras; toggling labels and filters does not remove it", async()=>{
    const actual:Catalog=JSON.parse(readFileSync("public/catalog.json","utf8"));
    const pref={code:"07",ja:"福島県",zh:"福島縣",regionId:"tohoku" as const};
    const expectedCount=actual.cameras.filter(c=>!c.hidden&&c.regionId==='tohoku'&&c.prefectureJa==='福島県'&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)).length;
    const spy=vi.spyOn(L,"map");mountMap(root,actual,"tohoku",null,pref);
    expect(root.querySelector(".ma-map-count")?.textContent).toContain(`${expectedCount} 個鏡頭`);
    expect(root.querySelector(".ma-boundary-count")?.textContent).toBe(`${expectedCount} 個鏡頭`);
    await vi.waitFor(()=>expect(root.querySelector(".ma-county-boundary")).toBeTruthy());
    const map=spy.mock.results[0].value as L.Map,pane=map.getPane("prefectureBoundary")!;
    expect(Number(pane.style.zIndex)).toBeGreaterThan(200);expect(Number(pane.style.zIndex)).toBeLessThan(400);
    expect(pane.style.pointerEvents).toBe("none");expect(pane.querySelectorAll(".leaflet-interactive")).toHaveLength(0);
    expect(map.getBounds().contains(liveBoundaryBounds("07"))).toBe(true);
    const path=pane.querySelector(".ma-county-boundary");filter("道路");click(".ma-fit");click(".ma-label-toggle");
    expect(pane.querySelector(".ma-county-boundary")).toBe(path);expect(root.querySelector(".ma-boundary-note")?.textContent).toBe("行政界線");
  });
  it("keeps a camera deep link at its own location if the polygon arrives later", async()=>{
    const finishers:Array<(value:Response)=>void>=[];
    const fetchMock=vi.fn((_input:RequestInfo|URL)=>new Promise<Response>(resolve=>finishers.push(resolve)));vi.stubGlobal("fetch",fetchMock);
    const spy=vi.spyOn(L,"map");mountMap(root,catalog,"kanto","tokyo",tokyo);
    const map=spy.mock.results[0].value as L.Map,center=map.getCenter(),zoom=map.getZoom();expect(zoom).toBeGreaterThanOrEqual(14);
    const refit=vi.spyOn(map,"fitBounds"),recenter=vi.spyOn(map,"setView");
    await vi.waitFor(()=>expect(fetchMock.mock.calls.some(([url])=>url==="/prefecture-boundaries/13.json")).toBe(true));
    finishers.forEach(finish=>finish(success("13")));
    await vi.waitFor(()=>expect(root.querySelector(".ma-county-boundary")).toBeTruthy());
    expect(map.getZoom()).toBe(zoom);expect(refit).not.toHaveBeenCalled();expect(recenter).not.toHaveBeenCalled();
    // invalidateSize may derive the same center from rounded world pixels.
    expect(map.project(map.getCenter(),zoom).distanceTo(map.project(center,zoom))).toBeLessThan(1);
  });
  it("keeps scoped map and cameras usable after a bad response, and retries without changing the view",async()=>{
    const fetchMock=vi.fn().mockResolvedValueOnce(new Response("bad",{status:503})).mockImplementation(()=>Promise.resolve(success("13")));
    vi.stubGlobal("fetch",fetchMock);const spy=vi.spyOn(L,"map");mountMap(root,catalog,"kanto",null,tokyo);
    await vi.waitFor(()=>expect(root.querySelector(".ma-boundary-note")?.textContent).toBe("行政界線（簡化）"));
    expect(root.querySelector<HTMLButtonElement>(".ma-retry-boundary")!.hidden).toBe(false);
    expect(root.querySelector(".ma-map-count")?.textContent).toContain("2 個鏡頭");
    const map=spy.mock.results[0].value as L.Map;map.setView([35.7,139.8],10,{animate:false});click(".ma-retry-boundary");
    await vi.waitFor(()=>expect(root.querySelector(".ma-county-boundary")).toBeTruthy());expect(map.getZoom()).toBe(10);
  });
  it("does not attach stale shapes after switching from one map to another or fetch polygons for a regional map",async()=>{
    let finish!:(value:Response)=>void;const req=vi.fn(()=>new Promise<Response>(resolve=>finish=resolve));vi.stubGlobal("fetch",req);
    mountMap(root,catalog,"kanto",null,tokyo);
    await vi.waitFor(()=>expect(req).toHaveBeenCalledTimes(1));
    mountMap(root,catalog,"kanto",null);
    const response=success("13"),readJson=vi.spyOn(response,"json");finish(response);
    await vi.waitFor(()=>expect(readJson).toHaveBeenCalledTimes(1));expect(root.querySelector(".ma-county-boundary")).toBeNull();
    expect(req).toHaveBeenCalledTimes(1);expect(root.querySelector(".ma-boundary-note")).toBeNull();
  });

  it("offers only the actual prefecture website at zero coordinates, with no fake points or automatic drawer", () => {
    const markers = vi.spyOn(L, "marker");
    const fit = vi.spyOn(L.Map.prototype, "fitBounds");
    const noCoordinates = { ...photo, id: "hokkaido", prefectureJa: "北海道", prefectureZh: "北海道", regionId: "hokkaido" as const, latitude: NaN };
    mountMap(root, { ...catalog, cameras: [noCoordinates] }, "hokkaido", null, hokkaido);
    expect(markers).not.toHaveBeenCalled();
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("0 個鏡頭 / 1 個入口");
    expect(root.querySelector(".ma-prefecture-empty")?.textContent).toContain("0 個有座標鏡頭");
    expect(boundsOf(fit.mock.calls[0][0]).equals(liveBoundaryBounds("01"))).toBe(true);
    expect(root.querySelector(".ma-map-stage .ma-prefecture-empty")).toBeNull();
    expect(root.querySelector<HTMLAnchorElement>(".ma-prefecture-empty a")?.href).toBe("https://www.pref.hokkaido.lg.jp/");
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")!.hidden).toBe(true);
    expect(fit.mock.calls[0][1]?.maxZoom).toBeUndefined();
    click(".ma-list-toggle");
    filter("道路");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(0);
    expect(root.querySelectorAll(".ma-door-item")).toHaveLength(1);
    expect(root.querySelector(".ma-door-results")?.textContent).not.toContain("全國");
  });

  it("reports zero usable entrances when no safe prefecture resource exists", () => {
    for (const pref of [{ code: "02", ja: "青森県", zh: "青森縣", regionId: "tohoku" as const },
      { code: "03", ja: "岩手県", zh: "岩手縣", regionId: "tohoku" as const }]) {
      mountMap(root, catalog, "tohoku", null, pref);
      expect(root.querySelector(".ma-map-count")?.textContent).toBe("0 個鏡頭 / 0 個入口");
      expect(root.querySelector(".ma-prefecture-empty")?.textContent).toContain("目前沒有可用官方入口");
      expect(root.querySelector(".ma-prefecture-empty a")).toBeNull();
    }
  });

  it("region switch URLs clear pref/camera, while old nationwide and regional calls retain behavior", () => {
    expect(mapRegionUrl("kansai", "東京 & 道路")).toBe("/map/kansai?q=%E6%9D%B1%E4%BA%AC+%26+%E9%81%93%E8%B7%AF");
    expect(mapRegionUrl("hokkaido")).toBe("/map/hokkaido?pref=01");
    expect(mapRegionUrl("hokkaido", "北海道 & 道路")).toBe("/map/hokkaido?pref=01&q=%E5%8C%97%E6%B5%B7%E9%81%93+%26+%E9%81%93%E8%B7%AF");
    expect(mapRegionUrl("all")).toBe("/map/all");
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelector(".ma-prefecture-map")).toBeNull();
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("4 個鏡頭 / 2 個入口");
    mountMap(root, catalog, "all", null);
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("5 個鏡頭 / 2 個入口");
  });

  it("preserves the single-row, map-first layout for a 360×540 viewport", () => {
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(540);
    const css = readFileSync("src/map-workspace.css", "utf8");
    expect(css).toContain("grid-template-rows: auto minmax(0, 1fr) auto");
    expect(css).toContain("height: var(--ma-available-height, 85dvh)");
    expect(css).toContain(".ma-map-topline { min-height: 48px");
    mountMap(root, catalog, "kanto", null, tokyo);
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>(".ma-camera-card")!.hidden).toBe(true);
    expect(root.querySelector<HTMLDetailsElement>(".ma-toolbox")!.open).toBe(false);
  });
});
