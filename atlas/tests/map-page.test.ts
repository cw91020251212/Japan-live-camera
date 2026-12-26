// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../src/classify";
import type { Catalog } from "../src/catalog";
import { PREFECTURES } from "../src/regions";
import { isMappableCamera, matchesMapSearch, mountMap, safeExternalUrl, youtubeEmbedUrl } from "../src/map-page";

const photo: Camera = {
  id: "35.7,139.7:東京 / 鏡頭 ? & #", name: "東京河畔鏡頭", place: "東京河畔", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "image", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://example.jp/camera.jpg?signature=keep%2Fthis&key=x", mediaUrl: "https://example.jp/camera.jpg?signature=keep%2Fthis&key=x",
  embedUrl: null, provider: "河川機構", refreshSeconds: 60, hidden: false,
};
const twin: Camera = { ...photo, id: "twin", name: "同位第二鏡頭", kind: "link", mediaUrl: null };
const video: Camera = { ...photo, id: "yt", name: "東京影片", kind: "video", mediaUrl: null, embedUrl: "https://www.youtube.com/embed/abcdefghijk" };
const catalog: Catalog = {
  cameras: [photo, twin, video, { ...photo, id: "hidden", hidden: true }, { ...photo, id: "nan", latitude: NaN }, { ...photo, id: "otherregion", regionId: "hokkaido" }],
  doors: [
    { id: "national", name: "全國河川入口", regionId: "all", category: "weather", provider: "國土交通省", pageUrl: "https://www.river.go.jp/", note: "全國", hidden: false },
    { id: "other", name: "北海道道路入口", regionId: "hokkaido", category: "road", provider: "道路機構", pageUrl: "https://example.jp/road", note: "北海道", hidden: false },
    { id: "secret", name: "隱藏入口", regionId: "all", category: "weather", provider: "機構", pageUrl: "https://example.jp/hidden", note: "", hidden: true },
  ],
};
let root: HTMLElement;
function clickText(text: string): void {
  const target = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((item) => item.textContent === text);
  expect(target, `button ${text}`).toBeTruthy();
  target!.click();
}
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/map/kanto");
  root = document.createElement("main");
  document.body.append(root);
});
afterEach(async () => {
  root.replaceChildren();
  await Promise.resolve();
  root.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("map data and link safety", () => {
  it("rejects hidden, missing, infinite and implausible coordinates without guessing", () => {
    expect(isMappableCamera(photo)).toBe(true);
    for (const patch of [{ hidden: true }, { latitude: NaN }, { longitude: Infinity }, { latitude: 0 }, { longitude: 0 }, { latitude: 90 }]) {
      expect(isMappableCamera({ ...photo, ...patch })).toBe(false);
    }
  });
  it("allows only absolute HTTP(S) external links without credentials or control characters", () => {
    expect(safeExternalUrl("https://example.jp/a?q=x")).toBe("https://example.jp/a?q=x");
    expect(safeExternalUrl("http://example.jp/a")).toBe("http://example.jp/a");
    expect(safeExternalUrl("http://example.jp/a", true)).toBeNull();
    for (const value of ["javascript:alert(1)", "data:text/html,x", "//example.jp/a", "/local", "https://user:pass@example.jp/", "https://example.jp/\n"]) {
      expect(safeExternalUrl(value)).toBeNull();
    }
  });
  it("builds only trusted YouTube embeds", () => {
    expect(youtubeEmbedUrl("https://www.youtube.com/watch?v=abcdefghijk")).toBe("https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=0&rel=0");
    expect(youtubeEmbedUrl("https://youtu.be/abcdefghijk")).toContain("youtube-nocookie.com");
    expect(youtubeEmbedUrl("https://youtube.com.evil.example/embed/abcdefghijk")).toBeNull();
    expect(youtubeEmbedUrl("https://www.youtube.com/embed/invalid")).toBeNull();
  });
  it("searches place, both prefecture scripts, name, and provider with NFKC normalization", () => {
    expect(matchesMapSearch(photo, "東京 河川機構")).toBe(true);
    expect(matchesMapSearch({ ...photo, prefectureJa: "神奈川県", prefectureZh: "神奈川縣" }, "神奈川縣")).toBe(true);
    expect(matchesMapSearch(photo, "大阪")).toBe(false);
  });
});

describe("mounted map view", () => {
  it("offers a LIVE CAM prefecture picker with camera counts before selection", () => {
    const hokkaido: Camera = { ...photo, id: "hokkaido", name: "北海道海岸鏡頭", place: "札幌", prefectureJa: "北海道", prefectureZh: "北海道", regionId: "hokkaido", latitude: 43, longitude: 141 };
    mountMap(root, { ...catalog, cameras: [...catalog.cameras, hokkaido] }, "all", null);
    const toggle = root.querySelector<HTMLButtonElement>(".ma-prefecture-picker .pa-picker-toggle");
    expect(toggle?.querySelector(".ma-prefecture-picker-label")?.textContent).toBe("LIVE CAM");
    expect(toggle?.querySelector("svg")).toBeTruthy();
    expect(toggle?.querySelector(".ma-live-cam-total")?.textContent).toBe("(5)");
    expect(toggle?.getAttribute("aria-haspopup")).toBe("listbox");
    toggle!.querySelector<HTMLElement>(".ma-live-cam-total")!.click();
    const tokyo = root.querySelector<HTMLButtonElement>('.ma-prefecture-picker [data-pref-code="13"]');
    const hokkaidoOption = root.querySelector<HTMLButtonElement>('.ma-prefecture-picker [data-pref-code="01"]');
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(tokyo?.textContent).toContain("東京都");
    expect(tokyo?.querySelector(".ma-pref-camera-count")?.textContent).toBe("3");
    expect(tokyo?.getAttribute("aria-label")).toBe("東京都，3 個鏡頭");
    expect(hokkaidoOption?.querySelector(".ma-pref-camera-count")?.textContent).toBe("1");
  });
  it("shows the selected prefecture and its camera count on a scoped map", () => {
    const hokkaido: Camera = { ...photo, id: "hokkaido", name: "北海道海岸鏡頭", place: "札幌", prefectureJa: "北海道", prefectureZh: "北海道", regionId: "hokkaido", latitude: 43, longitude: 141 };
    mountMap(root, { ...catalog, cameras: [...catalog.cameras, hokkaido] }, "hokkaido", null, PREFECTURES.find(item => item.code === "01")!);
    expect(root.querySelector(".ma-prefecture-picker .ma-prefecture-picker-label")?.textContent).toBe("北海道");
    expect(root.querySelector(".ma-live-cam-total")?.textContent).toBe("(1)");
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("1 個鏡頭 / 0 個入口");
  });

  it("updates the LIVE CAM count immediately for category, media and reset filters", () => {
    const road: Camera = { ...photo, id: "road", category: "road", latitude: 36, longitude: 140 };
    mountMap(root, { ...catalog, cameras: [...catalog.cameras, road] }, "all", null);
    const total = () => root.querySelector(".ma-live-cam-total")?.textContent;
    expect(total()).toBe("(5)");
    clickText("找鏡頭");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(5);
    clickText("天氣災害");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(4);
    expect(total()).toBe("(4)");
    clickText("只看有畫面");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(3);
    expect(total()).toBe("(3)");
    clickText("其他");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(0);
    expect(total()).toBe("(0)");
    clickText("恢復預設");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(5);
    expect(total()).toBe("(5)");
  });
  it("renders only visible valid cameras; national doors stay listed under the image filter", () => {
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("3 個鏡頭 / 1 個入口");
    clickText("找鏡頭");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(3);
    expect(root.querySelectorAll(".ma-door-item")).toHaveLength(1);
    clickText("只看有畫面");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(2);
    expect(root.querySelectorAll(".ma-door-item")).toHaveLength(1);
    clickText("道路");
    expect(root.querySelectorAll(".ma-result-button")).toHaveLength(0);
    expect(root.querySelectorAll(".ma-door-item")).toHaveLength(0);
  });
  it("offers streets, clean white streets, and prefecture colour blocks", () => {
    mountMap(root, catalog, "kanto", null);
    const select = root.querySelector<HTMLSelectElement>(".ma-map-style-select");
    expect(Array.from(select?.options ?? []).map(option => option.value)).toEqual(["streets", "minimal", "prefectures"]);
    expect(select?.value).toBe("streets");
    expect(root.querySelector<HTMLDetailsElement>(".ma-map-options")?.open).toBe(false);
    expect(root.querySelector(".ma-tools-opener")?.textContent).toContain("選擇底圖");
  });
  it("supports full encoded camera IDs, same-coordinate selection and exact Street View coordinates", () => {
    mountMap(root, catalog, "kanto", null);
    clickText("找鏡頭");
    root.querySelector<HTMLButtonElement>(".ma-result-button")!.click();
    expect(new URL(window.location.href).searchParams.get("camera")).toBe(photo.id);
    expect(window.location.pathname).toBe("/map/kanto");
    expect(root.querySelector(".ma-colocated-select")?.children).toHaveLength(3);
    const streetView = Array.from(root.querySelectorAll<HTMLAnchorElement>("a")).find((a) => a.textContent === "附近 360° 街景")!;
    expect(streetView.href).toBe("https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.7%2C139.7");
    expect(streetView.rel).toContain("noopener");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(root.querySelector("iframe")).toBeNull();
  });
  it("loads media only after consent, preserves signed URLs and cleans the timer on close", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const intervals = vi.spyOn(globalThis, "setInterval");
    const clears = vi.spyOn(globalThis, "clearInterval");
    mountMap(root, catalog, "kanto", photo.id);
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(intervals.mock.calls.some((args) => args[1] === 60_000)).toBe(false);
    clickText("載入來源圖片");
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")?.getAttribute("src")).toBe(photo.mediaUrl);
    const imageIntervalIndex = intervals.mock.calls.findIndex((args) => args[1] === 60_000);
    expect(imageIntervalIndex).toBeGreaterThanOrEqual(0);
    const imageTimerId = intervals.mock.results[imageIntervalIndex].value;
    clickText("關閉");
    expect(clears).toHaveBeenCalledWith(imageTimerId);
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(new URL(window.location.href).searchParams.has("camera")).toBe(false);
  });
  it("keeps the last successful image visible until its signed-URL refresh loads", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    mountMap(root, catalog, "kanto", photo.id);
    clickText("載入來源圖片");
    const current = root.querySelector<HTMLImageElement>(".ma-source-image")!;
    current.dispatchEvent(new Event("load"));

    vi.advanceTimersByTime(60_000);
    const candidate = root.querySelector<HTMLImageElement>(".ma-source-image-candidate");
    expect(candidate?.getAttribute("src")).toBe(photo.mediaUrl);
    expect(current.isConnected).toBe(true);
    expect(current.hidden).toBe(false);
    expect(current.getAttribute("src")).toBe(photo.mediaUrl);

    candidate!.dispatchEvent(new Event("load"));
    expect(root.querySelector(".ma-source-image")).not.toBe(current);
  });
  it("times out and backs off at most three refresh attempts while reporting the retained frame", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    mountMap(root, catalog, "kanto", photo.id);
    clickText("載入來源圖片");
    const current = root.querySelector<HTMLImageElement>(".ma-source-image")!;
    current.dispatchEvent(new Event("load"));

    vi.advanceTimersByTime(60_000);
    expect(root.querySelector(".ma-source-image-candidate")).toBeTruthy();
    vi.advanceTimersByTime(15_000);
    vi.advanceTimersByTime(999);
    expect(root.querySelector(".ma-source-image-candidate")).toBeNull();
    vi.advanceTimersByTime(1);
    expect(root.querySelector(".ma-source-image-candidate")).toBeTruthy();
    vi.advanceTimersByTime(15_000 + 1_999);
    expect(root.querySelector(".ma-source-image-candidate")).toBeNull();
    vi.advanceTimersByTime(1);
    expect(root.querySelector(".ma-source-image-candidate")).toBeTruthy();
    vi.advanceTimersByTime(15_000);

    expect(root.querySelector(".ma-source-image")).toBe(current);
    expect(current.isConnected).toBe(true);
    expect(current.hidden).toBe(false);
    expect(current.getAttribute("src")).toBe(photo.mediaUrl);
    const status = root.querySelector<HTMLElement>(".ma-media-area > .ma-media-status");
    expect(status?.textContent).toContain("3 次");
    expect(status?.textContent).toContain("仍顯示上一張圖片");
  });
  it("keeps the last image when hidden and starts only one refresh on return", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    mountMap(root, catalog, "kanto", photo.id);
    clickText("載入來源圖片");
    const current = root.querySelector<HTMLImageElement>(".ma-source-image")!;
    current.dispatchEvent(new Event("load"));
    vi.advanceTimersByTime(60_000);
    const visibility = vi.spyOn(document, "visibilityState", "get");

    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(current.getAttribute("src")).toBe(photo.mediaUrl);
    expect(root.querySelector(".ma-source-image-candidate")).toBeNull();

    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(root.querySelectorAll(".ma-source-image-candidate")).toHaveLength(1);
    expect(current.getAttribute("src")).toBe(photo.mediaUrl);
  });
  it("keeps catalog text inert, never inserting source-provided HTML", () => {
    const malicious = { ...photo, name: '<img src=x onerror="alert(1)">', provider: "<script>alert(1)</script>", id: "malicious", pageUrl: "javascript:alert(1)" };
    mountMap(root, { cameras: [malicious], doors: [] }, "kanto", malicious.id);
    expect(root.querySelector(".ma-camera-name")?.textContent).toBe(malicious.name);
    expect(root.querySelector(".ma-provider")?.textContent).toContain(malicious.provider);
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector(".ma-camera-name img")).toBeNull();
    expect(root.querySelector('a[href^="javascript:"]')).toBeNull();
  });
  it("opens nationwide search from q, includes all-region doors, and remounts cleanly", () => {
    window.history.replaceState({}, "", "/map/all?q=東京");
    mountMap(root, catalog, "all", null);
    expect(root.querySelector<HTMLInputElement>(".ma-search-input")?.value).toBe("東京");
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")?.hidden).toBe(false);
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelectorAll(".ma-map-page")).toHaveLength(1);
    expect(root.querySelector(".ma-map-count")?.textContent).toBe("3 個鏡頭 / 1 個入口");
  });
});
