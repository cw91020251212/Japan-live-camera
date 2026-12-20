// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../src/classify";
import type { Catalog } from "../src/catalog";
import { mountMap } from "../src/map-page";
import * as posters from "../src/youtube-poster";
import { rememberOfficialYoutube } from "../src/youtube-preference";

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, "createSVGRect", { configurable: true, value: () => ({}) });
});
const video: Camera = {
  id: "map-poster-one", name: "東京河畔影片", place: "東京河畔", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "video", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://example.jp/camera", mediaUrl: null, embedUrl: "https://www.youtube.com/embed/Abcdefgh_-1?autoplay=1",
  provider: "河川機構", refreshSeconds: null, hidden: false,
};
const second: Camera = { ...video, id: "map-poster-two", name: "第二支影片", latitude: 35.8, embedUrl: "https://youtu.be/123456789_0" };
const photo: Camera = { ...video, id: "map-photo", kind: "image", embedUrl: null, mediaUrl: "https://example.jp/photo.jpg" };
const link: Camera = { ...photo, id: "map-link", kind: "link", mediaUrl: null };
const invalid: Camera = { ...video, id: "map-invalid-video", embedUrl: "https://youtube.com.evil.example/embed/Abcdefgh_-1" };
const catalog: Catalog = { cameras: [video, second, photo, link, invalid], doors: [] };
let root: HTMLElement;
function click(selector: string): void {
  const target = root.querySelector<HTMLElement>(selector);
  expect(target, selector).not.toBeNull();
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
  localStorage.clear();
});

describe("map YouTube poster integration", () => {
  it("does not build hidden rows, outgoing list links, posters or a player before a camera/list is opened", () => {
    const create = vi.spyOn(posters, "createYoutubePoster");
    rememberOfficialYoutube(true);
    mountMap(root, catalog, "kanto", null);
    expect(root.querySelector<HTMLElement>(".ma-search-drawer")!.hidden).toBe(true);
    expect(root.querySelector(".ma-search-results")!.children).toHaveLength(0);
    expect(root.querySelector(".ma-map-list-direct")).toBeNull();
    expect(root.querySelector(".ma-map-poster")).toBeNull();
    expect(root.querySelector("iframe")).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
  });

  it("puts each genuine YouTube poster inside the existing selection button, never on other cameras", async () => {
    const create = vi.spyOn(posters, "createYoutubePoster");
    mountMap(root, catalog, "kanto", null);
    click(".ma-list-toggle");
    const rows = root.querySelectorAll<HTMLButtonElement>(".ma-result-button");
    expect(rows).toHaveLength(5);
    await vi.waitFor(() => expect(rows[0].querySelector(".ma-map-poster-list img")).not.toBeNull());
    await vi.waitFor(() => expect(rows[1].querySelector(".ma-map-poster-list img")).not.toBeNull());
    for (const index of [0, 1]) {
      expect(rows[index].querySelector(".ma-map-poster-list img")).not.toBeNull();
      expect(rows[index].textContent).toContain("YouTube 影片封面 · 非即時畫面");
      expect(rows[index].querySelector("a, button, iframe")).toBeNull();
    }
    expect(rows[0].querySelector<HTMLImageElement>("img")!.src).toBe("https://i.ytimg.com/vi/Abcdefgh_-1/mqdefault.jpg");
    expect(rows[1].querySelector<HTMLImageElement>("img")!.src).toBe("https://i.ytimg.com/vi/123456789_0/mqdefault.jpg");
    await vi.waitFor(() => expect(rows[4].querySelector(".ma-map-poster")).toBeNull());
    for (const index of [2, 3, 4]) expect(rows[index].querySelector(".ma-map-poster, img")).toBeNull();
    expect(create).toHaveBeenCalledWith(video, "list");
    expect(create).toHaveBeenCalledWith(second, "list");
    expect(root.querySelector("iframe")).toBeNull();
    click(".ma-list-toggle");
    expect(root.querySelector(".ma-search-results")!.children).toHaveLength(0);
  });

  it("shows a poster on an explicit load button and only creates the existing inline player after clicking", async () => {
    const create = vi.spyOn(posters, "createYoutubePoster");
    mountMap(root, catalog, "kanto", video.id);
    const load = root.querySelector<HTMLButtonElement>("button.ma-load-media")!;
    expect(load.type).toBe("button");
    expect(load.textContent).toContain("開啟播放器");
    expect(load.textContent).toContain("載入 YouTube 畫面");
    await vi.waitFor(() => expect(load.querySelector(".ma-map-poster-detail img")).not.toBeNull());
    expect(load.querySelector(".ma-map-poster-detail img")).not.toBeNull();
    expect(load.querySelector<HTMLImageElement>("img")!.src).toBe("https://i.ytimg.com/vi/Abcdefgh_-1/hqdefault.jpg");
    expect(load.textContent).toContain("YouTube 影片封面 · 非即時畫面");
    expect(load.querySelector("a, button, iframe")).toBeNull();
    expect(create).toHaveBeenCalledWith(video, "detail");
    expect(root.querySelector("iframe")).toBeNull();
    expect(root.querySelector(".ma-card-links a")).not.toBeNull();
    load.click();
    const iframe = root.querySelector<HTMLIFrameElement>("iframe.ma-youtube-frame")!;
    expect(iframe.src).toBe("https://www.youtube-nocookie.com/embed/Abcdefgh_-1?autoplay=0&rel=0");
    expect(root.querySelector(".ma-map-poster-detail")).toBeNull();
    expect(root.querySelector(".ma-card-links a")).not.toBeNull();
    click(".ma-card-header button");
    expect(root.querySelector("iframe")).toBeNull();
  });

  it("keeps the explicit player action usable when the shared poster falls back", async () => {
    mountMap(root, catalog, "kanto", video.id);
    const load = root.querySelector<HTMLButtonElement>("button.ma-load-media")!;
    await vi.waitFor(() => expect(load.querySelector("img")).not.toBeNull());
    const image = load.querySelector<HTMLImageElement>("img")!;
    image.dispatchEvent(new Event("error"));
    image.dispatchEvent(new Event("error"));
    expect(load.querySelector("img")).toBeNull();
    expect(load.textContent).toContain("暫無封面");
    expect(load.textContent).toContain("開啟播放器");
    expect(root.querySelector("iframe")).toBeNull();
    load.click();
    expect(root.querySelector<HTMLIFrameElement>("iframe")!.src).toContain("/embed/Abcdefgh_-1?autoplay=0");
  });

  it("uses the current video's normal official watch anchor for the remembered mode, without nested controls or autoplay", async () => {
    rememberOfficialYoutube(true);
    mountMap(root, catalog, "kanto", second.id);
    const watch = root.querySelector<HTMLAnchorElement>("a.ma-yt-direct")!;
    expect(watch.href).toBe("https://www.youtube.com/watch?v=123456789_0");
    expect(watch.target).toBe("_blank");
    expect(watch.rel).toContain("noopener");
    await vi.waitFor(() => expect(watch.querySelector(".ma-map-poster-detail img")).not.toBeNull());
    expect(watch.querySelector(".ma-map-poster-detail img")).not.toBeNull();
    expect(watch.querySelector<HTMLImageElement>("img")!.src).toBe("https://i.ytimg.com/vi/123456789_0/hqdefault.jpg");
    expect(watch.textContent).toContain("YouTube 影片封面 · 非即時畫面");
    expect(watch.querySelector("a, button, iframe")).toBeNull();
    expect(root.querySelector(".ma-load-media")).toBeNull();
    expect(root.querySelector("iframe")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
    expect(root.querySelector(".ma-card-links a")).not.toBeNull();
    click(".ma-yt-reset");
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
    await vi.waitFor(() => expect(root.querySelector(".ma-load-media .ma-map-poster-detail img")).not.toBeNull());
    expect(root.querySelector(".ma-load-media .ma-map-poster-detail img")).not.toBeNull();
    expect(root.querySelector("iframe")).toBeNull();
  });

  it("does not attach a made-up poster or change opt-in media for images, links, or invalid video URLs", async () => {
    for (const camera of [photo, link, invalid]) {
      mountMap(root, catalog, "kanto", camera.id);
      await vi.waitFor(() => expect(root.querySelector(".ma-map-poster")).toBeNull());
      expect(root.querySelector(".ma-map-poster")).toBeNull();
      expect(root.querySelector(".ma-source-image")).toBeNull();
      expect(root.querySelector("iframe")).toBeNull();
      expect(root.querySelector(".ma-source-choice")).not.toBeNull();
    }
    mountMap(root, catalog, "kanto", photo.id);
    click(".ma-load-media");
    expect(root.querySelector<HTMLImageElement>(".ma-source-image")!.src).toBe(photo.mediaUrl);
  });

  it("places YouTube preview before source info in the DOM and overrides mobile source-first ordering only for YouTube", () => {
    mountMap(root, catalog, "kanto", video.id);
    expect(root.querySelector(".ma-camera-card")!.classList.contains("ma-camera-card-youtube")).toBe(true);
    const body = root.querySelector(".ma-card-body")!;
    expect(body.firstElementChild!.classList.contains("ma-media-area")).toBe(true);
    expect(body.lastElementChild!.classList.contains("ma-card-info")).toBe(true);
    const css = readFileSync("src/map-page.css", "utf8");
    expect(css).toContain(".ma-card-info { order: -1; }");
    expect(css).toContain(".ma-camera-card-youtube .ma-card-info { order: 0; }");
    expect(css).toMatch(/\.ma-map-poster-label\s*\{[^}]*font-size:\s*1rem/);
    mountMap(root, catalog, "kanto", photo.id);
    expect(root.querySelector(".ma-camera-card")!.classList.contains("ma-camera-card-youtube")).toBe(false);
  });
});
