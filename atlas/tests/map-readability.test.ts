// @vitest-environment jsdom
import L from "leaflet";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountMap } from "../src/map-page";
import type { Catalog } from "../src/catalog";

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, "createSVGRect", { configurable: true, value: () => ({}) });
});
const catalog: Catalog = {
  cameras: [{
    id: "tokyo", name: "東京河川鏡頭", place: "東京河川", prefectureJa: "東京都", prefectureZh: "東京都",
    regionId: "kanto", category: "weather", kind: "image", latitude: 35.7, longitude: 139.7,
    pageUrl: "https://example.jp/camera", mediaUrl: "https://example.jp/camera.jpg",
    embedUrl: null, provider: "河川機構", refreshSeconds: null, hidden: false,
  }], doors: [],
};
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/map/kanto");
  root = document.createElement("main");
  document.body.append(root);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});
afterEach(async () => {
  root.replaceChildren();
  await Promise.resolve();
  root.remove();
  document.querySelector("header")?.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("readable map controls", () => {
  it("toggles the vector prefecture names without moving the view or replacing the camera", () => {
    const tiles = vi.spyOn(L, "tileLayer");
    const maps = vi.spyOn(L, "map");
    mountMap(root, catalog, "kanto", null);
    const map = maps.mock.results[0].value as L.Map;
    const toggle = root.querySelector<HTMLButtonElement>(".ma-label-toggle")!;
    expect(toggle.textContent).toBe("大字縣名：開");
    expect(root.querySelector(".leaflet-control-attribution")?.textContent).toContain("國土交通省");
    expect(root.querySelector(".ma-map-source")?.textContent).not.toMatch(/VMAP0|地理院圖磚/);
    for (const zoom of [3, 8, 18]) {
      map.setView([35.7, 139.7], zoom, { animate: false });
      const center = map.getCenter();
      const marker = root.querySelector(".ma-camera-marker");
      for (const pressed of [false, true]) {
        toggle.click();
        expect(toggle.getAttribute("aria-pressed")).toBe(String(pressed));
        expect(map.getZoom()).toBe(zoom);
        expect(map.getCenter().equals(center)).toBe(true);
        expect(root.querySelector(".ma-camera-marker")).toBe(marker);
      }
    }
    expect(tiles).toHaveBeenCalledWith("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", expect.objectContaining({
      maxZoom: 19, attribution: expect.stringContaining("OpenStreetMap"),
    }));
  });

  it("keeps the large list outside collapsed filters and moves explanations into secondary details", () => {
    mountMap(root, catalog, "kanto", "tokyo");
    const options = root.querySelector<HTMLDetailsElement>(".ma-map-options")!;
    expect(options.open).toBe(false);
    expect(options.querySelector(".ma-map-filters")).not.toBeNull();
    expect(options.querySelector(".ma-map-source")).not.toBeNull();
    const list = root.querySelector<HTMLButtonElement>(".ma-list-toggle")!;
    expect(options.contains(list)).toBe(false);
    expect(list.getAttribute("aria-label")).toContain("大字清單");
    expect(root.querySelector(".ma-coordinate")?.closest("details")?.open).toBe(false);
    expect(root.querySelector(".ma-source-choice details")?.textContent).toContain("不保存完整網址");
    list.click();
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")!.hidden).toBe(false);
    expect(root.querySelector('.ma-result-button[aria-pressed="true"]')).not.toBeNull();
    root.querySelector(".ma-search-drawer")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")!.hidden).toBe(true);
    expect(document.activeElement).toBe(list);
    list.click();
    expect(document.activeElement).toBe(root.querySelector(".ma-drawer-header h2"));
    root.querySelector<HTMLButtonElement>(".ma-result-button")!.click();
    expect(document.activeElement).toBe(root.querySelector(".ma-card-title"));
    root.querySelector(".ma-camera-card")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(document.activeElement).toBe(list);
  });

  it("scrolls whole drawers and cards into view at the next layout frame", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    mountMap(root, catalog, "kanto", null);
    const drawer = root.querySelector<HTMLElement>(".ma-search-drawer")!;
    const card = root.querySelector<HTMLElement>(".ma-camera-card")!;
    drawer.scrollIntoView = vi.fn();
    card.scrollIntoView = vi.fn();
    root.querySelector<HTMLButtonElement>(".ma-list-toggle")!.click();
    expect(drawer.scrollIntoView).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(drawer.scrollIntoView).toHaveBeenCalledWith({ block: "start", inline: "nearest", behavior: "instant" });
    root.querySelector<HTMLButtonElement>(".ma-result-button")!.click();
    expect(document.activeElement).toBe(root.querySelector(".ma-card-title"));
    expect(card.scrollIntoView).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(card.scrollIntoView).toHaveBeenCalledWith({ block: "start", inline: "nearest", behavior: "instant" });
  });

  it("has one map finder and keeps region, layers, filters and reset inside the visible tool disclosure", () => {
    mountMap(root,catalog,"kanto",null);
    const tools=root.querySelector<HTMLDetailsElement>(".ma-toolbox")!;
    const opener=tools.querySelector("summary")!;
    expect(tools.open).toBe(false);
    expect(root.querySelectorAll(".ma-find")).toHaveLength(1);
    for(const sel of [".ma-region-select", ".ma-label-toggle", ".ma-map-filters", ".ma-fit", ".ma-map-source"])
      expect(tools.contains(root.querySelector(sel))).toBe(true);
    expect(root.querySelector(".ma-dock-bar")).toBeNull();
    tools.open=true;
    tools.querySelector<HTMLButtonElement>(".ma-filter")!.click();
    expect(tools.open).toBe(true);
    tools.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    expect(tools.open).toBe(false);expect(document.activeElement).toBe(opener);
  });

  it("moves keyboard focus to the first newly revealed result after showing more", () => {
    const many: Catalog = { cameras: Array.from({ length: 170 }, (_, index) => ({ ...catalog.cameras[0], id: `camera-${index}` })), doors: [] };
    mountMap(root, many, "kanto", null);
    root.querySelector<HTMLButtonElement>(".ma-list-toggle")!.click();
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(80);
    const more = Array.from(root.querySelectorAll<HTMLButtonElement>(".ma-search-results button")).find(button => button.textContent?.startsWith("顯示更多"))!;
    more.focus();
    more.click();
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(160);
    expect(document.activeElement).toBe(root.querySelectorAll(".ma-result-button")[80]);
  });

  it("re-measures after reading-size changes and observes the variable-height site header", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    const header = document.createElement("header");
    document.body.prepend(header);
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class { observe = observe; disconnect = disconnect; });
    let top = 80;
    vi.spyOn(root, "getBoundingClientRect").mockImplementation(() => ({ top } as DOMRect));
    mountMap(root, catalog, "kanto", null);
    vi.advanceTimersByTime(20);
    expect(observe).toHaveBeenCalledWith(header);
    expect(observe).toHaveBeenCalledWith(root.querySelector(".ma-map-controls"));
    top = 160;
    window.dispatchEvent(new Event("atlas-reading-change"));
    vi.advanceTimersByTime(20);
    expect(root.querySelector<HTMLElement>(".ma-map-page")!.style.getPropertyValue("--ma-available-height")).toBe(`${window.innerHeight - 160}px`);
    root.replaceChildren();
    await Promise.resolve();
    expect(disconnect).toHaveBeenCalled();
  });

  it("uses root-relative text, 48px controls and a non-overlay layout at narrow widths", () => {
    const css = readFileSync("src/map-page.css", "utf8");
    expect(css).toContain('font: 1rem/1.5');
    expect(css).toContain('font-size: .9rem');
    expect(css).not.toMatch(/font-size:\s*[\d.]+px/);
    expect(css).not.toMatch(/\bzoom\s*:|transform\s*:/);
    expect(css).toContain('min-height: 48px');
    expect(css).toContain('grid-template-rows: auto minmax(280px, 1fr) auto');
    expect(css).toContain('.ma-result-button[aria-pressed="true"]::before');
    expect(css).toContain('content: "✓ 已選取"');
    expect(css).toContain('overflow-y: auto');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
  });
});
