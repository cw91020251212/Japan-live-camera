// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { Object.defineProperty(SVGSVGElement.prototype, "createSVGRect", { configurable: true, value: () => ({}) }); });
import type { Camera } from "../src/classify";
import type { Catalog } from "../src/catalog";
import { mountMap } from "../src/map-page";
import { lastFilters, lastMap, setFilters, setMemoryEnabled, setSourceMode, sourceMode } from "../src/memory";

const photo: Camera = {
  id: "photo-one", name: "河川圖片", place: "東京河川", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "image", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://river.example.jp/official/camera?station=one", mediaUrl: "https://river.example.jp/image.jpg?signature=secret%2Fvalue&token=private",
  embedUrl: null, provider: "河川機構", refreshSeconds: 60, hidden: false,
};
const second: Camera = { ...photo, id: "photo-two", name: "第二圖片", latitude: 35.8, mediaUrl: "https://river.example.jp/two.jpg?signature=other", pageUrl: "https://river.example.jp/official/two" };
const other: Camera = { ...photo, id: "other-source", name: "其他來源", latitude: 35.9, mediaUrl: "https://other.example.jp/photo.jpg", pageUrl: "https://other.example.jp/camera" };
const link: Camera = { ...photo, id: "link-one", name: "官方來源", kind: "link", category: "road", mediaUrl: null, pageUrl: "https://river.example.jp/official/road?station=two" };
const catalog: Catalog = { cameras: [photo, second, other, link], doors: [{ id: "official-door", name: "官方入口", category: "road", regionId: "all", provider: "官方機構", note: "官方", pageUrl: "https://door.example.jp/entry", hidden: false }] };
let root: HTMLElement;
function click(selector: string): void {
  const target = root.querySelector<HTMLButtonElement>(selector);
  expect(target, selector).not.toBeNull();
  target!.click();
}
function clickLink(selector: string): HTMLAnchorElement {
  const target = root.querySelector<HTMLAnchorElement>(selector);
  expect(target, selector).not.toBeNull();
  const cancel = (event: MouseEvent) => event.preventDefault();
  document.addEventListener("click", cancel, { once: true });
  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  document.removeEventListener("click", cancel);
  return target!;
}
function filter(text: string): void {
  const target = Array.from(root.querySelectorAll<HTMLButtonElement>(".ma-filter")).find(button => button.textContent === text);
  expect(target).toBeTruthy();
  target!.click();
}
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/map/kanto");
  root = document.createElement("main");
  document.body.append(root);
  vi.spyOn(window, "open").mockImplementation(() => null);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(990);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(610);
});
afterEach(async () => {
  root.replaceChildren();
  await Promise.resolve();
  root.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

describe("non-YouTube source choices", () => {
  it("requires opt-in and explains persistence, contact timing, cancellation and existing login", () => {
    mountMap(root, catalog, "kanto", photo.id);
    expect(root.querySelector("img.ma-source-image")).toBeNull();
    expect(root.querySelector("iframe")).toBeNull();
    expect(root.querySelector(".ma-source-choice")?.textContent).toContain("下次選到此來源才會連線");
    expect(root.querySelector(".ma-source-choice")?.textContent).toContain("不保存完整網址、密碼、Cookie 或 token");
    expect(root.querySelector(".ma-source-choice")?.textContent).toContain("不需要、也不提供 iframe 登入");
    click(".ma-source-remember-image");
    expect(sourceMode("river.example.jp")).toBe("image");
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(photo.mediaUrl);
    expect(root.querySelector(".ma-source-reset")).not.toBeNull();
    const stored = Object.keys(localStorage).map(key => localStorage.getItem(key)).join(" ");
    expect(stored).toContain("river.example.jp");
    for (const secret of [photo.mediaUrl!, photo.pageUrl!, "signature", "private", "secret%2Fvalue"]) expect(stored).not.toContain(secret);
  });
  it("only loads a remembered source when selected, with the current camera URL", () => {
    setSourceMode("river.example.jp", "image");
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelector(".ma-source-image")).toBeNull();
    mountMap(root, catalog, "kanto", other.id);
    expect(root.querySelector(".ma-source-image")).toBeNull();
    mountMap(root, catalog, "kanto", second.id);
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(second.mediaUrl);
    expect(root.querySelector("iframe")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });
  it("cancels source memory immediately and leaves the next visit opt-in", () => {
    setSourceMode("river.example.jp", "image");
    mountMap(root, catalog, "kanto", photo.id);
    click(".ma-source-reset");
    expect(sourceMode("river.example.jp")).toBe("ask");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(root.querySelector(".ma-load-media")).not.toBeNull();
    mountMap(root, catalog, "kanto", second.id);
    expect(root.querySelector(".ma-source-image")).toBeNull();
  });
  it("uses the true official page URL as a normal anchor, remembers only mode, and never auto-opens", () => {
    mountMap(root, catalog, "kanto", photo.id);
    const official = clickLink(".ma-source-remember-official");
    expect(official.href).toBe(photo.pageUrl);
    expect(official.target).toBe("_blank");
    expect(official.rel).toContain("noopener");
    expect(sourceMode("river.example.jp")).toBe("official");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    mountMap(root, catalog, "kanto", second.id);
    expect(root.querySelector<HTMLAnchorElement>(".ma-media-area > a")?.href).toBe(second.pageUrl);
    expect(root.querySelector(".ma-load-media")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });
  it("provides direct official links for link-only cameras and preserves original official doors", () => {
    mountMap(root, catalog, "kanto", link.id);
    expect(root.querySelector<HTMLAnchorElement>(".ma-media-area > a")?.href).toBe(link.pageUrl);
    expect(root.querySelector("iframe")).toBeNull();
    click(".ma-list-toggle");
    const direct = Array.from(root.querySelectorAll<HTMLAnchorElement>(".ma-map-list-direct")).find(a => a.href === link.pageUrl);
    expect(direct).toBeTruthy();
    expect(root.querySelector<HTMLAnchorElement>(".ma-door-item a")?.href).toBe("https://door.example.jp/entry");
  });
  it("does not claim success on storage failure and still permits manual loading", () => {
    mountMap(root, catalog, "kanto", photo.id);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Denied", "QuotaExceededError"); });
    click(".ma-source-remember-image");
    expect(sourceMode("river.example.jp")).toBe("ask");
    expect(root.querySelector(".ma-source-note")?.textContent).toContain("無法儲存");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    click(".ma-load-media");
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(photo.mediaUrl);
  });
  it("does not load in a background document and defers until it is visible", () => {
    setSourceMode("river.example.jp", "image");
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    mountMap(root, catalog, "kanto", photo.id);
    expect(root.querySelector(".ma-source-image")).toBeNull();
    click(".ma-load-media");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(photo.mediaUrl);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(root.querySelector(".ma-source-image")?.hasAttribute("src")).toBe(false);
  });
  it("pauses source requests while the card is hidden by the list", () => {
    setSourceMode("river.example.jp", "image");
    mountMap(root, catalog, "kanto", photo.id);
    click(".ma-list-toggle");
    expect(root.querySelector(".ma-source-image")?.hasAttribute("src")).toBe(false);
    filter("天氣災害");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    click(".ma-list-toggle");
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(photo.mediaUrl);
  });
  it("reacts to global memory disabling without writing new preference data", () => {
    setSourceMode("river.example.jp", "image");
    mountMap(root, catalog, "kanto", photo.id);
    expect(root.querySelector(".ma-source-image")).not.toBeNull();
    setMemoryEnabled(false);
    const writes = vi.spyOn(Storage.prototype, "setItem");
    window.dispatchEvent(new Event("atlas-memory-change"));
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(root.querySelector(".ma-load-media")).not.toBeNull();
    expect(writes).not.toHaveBeenCalled();
    expect(lastMap()).toBeNull();
  });
});

describe("map position and filter memory", () => {
  it("records mounts and explicit selection, clears on card close, but not on redraw", () => {
    mountMap(root, catalog, "kanto", null);
    expect(lastMap()).toEqual({ region: "kanto", cameraId: null });
    click(".ma-list-toggle");
    click(".ma-result-button");
    expect(lastMap()).toEqual({ region: "kanto", cameraId: photo.id });
    filter("天氣災害");
    click(".ma-fit");
    expect(lastMap()).toEqual({ region: "kanto", cameraId: photo.id });
    click(".ma-card-header .ma-text-button");
    expect(lastMap()).toEqual({ region: "kanto", cameraId: null });
  });
  it("restores regional filters and can reset them", () => {
    setFilters("kanto", "road", true);
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelector('.ma-filter[aria-pressed="true"]')?.textContent).toBe("道路");
    expect(root.querySelector(".ma-image-filter")?.getAttribute("aria-pressed")).toBe("true");
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("0 個鏡頭 / 1 個入口");
    click(".ma-reset-filters");
    expect(lastFilters("kanto")).toEqual({ category: "all", imagesOnly: false });
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("4 個鏡頭 / 1 個入口");
  });
  it("relaxes old filters for a valid deep-linked camera instead of saying it is missing", () => {
    setFilters("kanto", "weather", true);
    mountMap(root, catalog, "kanto", link.id);
    expect(root.querySelector(".ma-camera-card")?.textContent).toContain(link.name);
    expect(root.querySelector(".ma-map-count")?.textContent).not.toContain("不存在");
    expect(root.querySelector(".ma-image-filter")?.getAttribute("aria-pressed")).toBe("false");
    expect(lastMap()).toEqual({ region: "kanto", cameraId: link.id });
    // Route-specific relaxation does not overwrite the user's saved filters.
    expect(lastFilters("kanto")).toEqual({ category: "weather", imagesOnly: true });
  });
});
