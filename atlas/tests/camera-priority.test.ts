// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../src/classify";
import { mountMap } from "../src/map-page";
import { setSourceMode, sourceMode } from "../src/memory";
import { prefersOfficialYoutube, rememberOfficialYoutube } from "../src/youtube-preference";

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, "createSVGRect", { configurable: true, value: () => ({}) });
});
const photo: Camera = {
  id: "priority-photo", name: "河川機構第一觀測點的完整鏡頭原名", place: "東京河畔", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "image", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://river.example.jp/official/one", mediaUrl: "https://river.example.jp/one.jpg?signature=keep%2Fthis",
  embedUrl: null, provider: "河川觀測機構", refreshSeconds: null, hidden: false,
};
const video: Camera = { ...photo, id: "priority-youtube", kind: "video", mediaUrl: null, embedUrl: "https://www.youtube.com/embed/abcdefghijk" };
const link: Camera = { ...photo, id: "priority-official", kind: "link", mediaUrl: null };
const catalog = { cameras: [photo, video, link], doors: [] };
let root: HTMLElement;
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = root.querySelector<T>(selector);
  expect(found, selector).not.toBeNull();
  return found!;
}
function followWithoutNavigation(link: HTMLAnchorElement): void {
  link.addEventListener("click", event => event.preventDefault(), { once: true });
  link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/map/kanto");
  root = document.createElement("main");
  document.body.append(root);
  vi.spyOn(window, "open").mockImplementation(() => null);
});
afterEach(async () => {
  root.replaceChildren();
  await Promise.resolve();
  root.remove();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("camera viewing priority", () => {
  it.each([photo, video, link])("puts viewing before folded metadata for $kind cameras", camera => {
    mountMap(root, catalog, "kanto", camera.id);
    expect(element(".ma-card-headings").querySelector(".ma-camera-name")).toBeNull();
    expect(element(".ma-card-headings").querySelector(".ma-eyebrow")).toBeNull();
    expect(element(".ma-card-body").firstElementChild).toBe(element(".ma-media-area"));
    const metadata = element<HTMLDetailsElement>(".ma-camera-metadata");
    expect(metadata.open).toBe(false);
    expect(metadata.querySelector(".ma-eyebrow")!.textContent).toContain(camera.prefectureZh);
    expect(element(".ma-camera-name").closest("details")).toBe(metadata);
    expect(element(".ma-provider").closest("details")).toBe(metadata);
    expect(element(".ma-camera-name").textContent).toBe(camera.name);
    metadata.querySelector<HTMLElement>("summary")!.click();
    expect(metadata.open).toBe(true);
    const street = Array.from(metadata.querySelectorAll<HTMLAnchorElement>("a")).find(a => a.textContent === "附近 360° 街景")!;
    expect(street.href).toContain("viewpoint=35.7%2C139.7");
    expect(root.querySelector("iframe, img.ma-source-image")).toBeNull();
  });

  it("keeps manual photo loading first and source memory behind an operable disclosure", () => {
    mountMap(root, catalog, "kanto", photo.id);
    expect(element(".ma-media-consent").firstElementChild).toBe(element(".ma-load-media"));
    const preferences = element<HTMLDetailsElement>(".ma-source-choice .ma-viewing-preferences");
    expect(preferences.open).toBe(false);
    expect(element(".ma-source-remember-image").closest("details")).toBe(preferences);
    preferences.querySelector<HTMLElement>("summary")!.click();
    expect(preferences.open).toBe(true);
    element(".ma-source-remember-image").click();
    expect(sourceMode("river.example.jp")).toBe("image");
    expect(element<HTMLImageElement>(".ma-source-image").getAttribute("src")).toBe(photo.mediaUrl);
    element<HTMLDetailsElement>(".ma-source-choice details").querySelector<HTMLElement>("summary")!.click();
    element(".ma-source-reset").click();
    expect(sourceMode("river.example.jp")).toBe("ask");
    expect(root.querySelector(".ma-source-image")).toBeNull();
    expect(root.querySelector(".ma-load-media")).not.toBeNull();
  });

  it("lets users visit YouTube without silently changing their remembered mode", () => {
    mountMap(root, catalog, "kanto", video.id);
    expect(element(".ma-load-media").firstElementChild).toBe(element(".ma-load-label"));
    expect(element(".ma-load-label").textContent).toBe("開啟播放器");
    expect(element(".ma-load-media").getAttribute("aria-describedby")).toBe("ma-view-connection");
    expect(element("#ma-view-connection").textContent).toContain("YouTube 傳送 IP");
    expect(element(".ma-map-poster-detail .ma-map-poster-label").firstChild!.textContent).toBe("非即時封面");
    const plainWatch = element<HTMLAnchorElement>(".ma-alternate-watch");
    expect(plainWatch.href).toBe("https://www.youtube.com/watch?v=abcdefghijk");
    expect(plainWatch.closest("details")).toBeNull();
    const preferences = element<HTMLDetailsElement>(".ma-yt-choice details");
    expect(preferences.open).toBe(false);
    expect(element(".ma-yt-remember").closest("details")).toBe(preferences);
    followWithoutNavigation(plainWatch);
    expect(prefersOfficialYoutube()).toBe(false);
    expect(root.querySelector("iframe")).toBeNull();
    element(".ma-load-media").click();
    expect(element<HTMLIFrameElement>(".ma-youtube-frame").src).toContain("youtube-nocookie.com/embed/abcdefghijk?autoplay=0");
    const backup = element<HTMLDetailsElement>(".ma-playback-help");
    expect(backup.open).toBe(false);
    backup.querySelector<HTMLElement>("summary")!.click();
    expect(backup.open).toBe(true);
    expect(backup.querySelector<HTMLAnchorElement>("a")!.href).toBe(plainWatch.href);
  });

  it("keeps a remembered source's official primary link outside all disclosures", () => {
    setSourceMode("river.example.jp", "official");
    mountMap(root, catalog, "kanto", photo.id);
    const watch = element<HTMLAnchorElement>(".ma-media-area > a.ma-primary-watch");
    expect(watch.href).toBe(photo.pageUrl);
    expect(watch.target).toBe("_blank");
    expect(watch.rel).toContain("noopener");
    expect(watch.closest("details")).toBeNull();
    expect(root.querySelector(".ma-load-media, .ma-source-image")).toBeNull();
    expect(element(".ma-source-reset").closest("details")!.open).toBe(false);
    followWithoutNavigation(watch);
    expect(window.open).not.toHaveBeenCalled();
    expect(sourceMode("river.example.jp")).toBe("official");
  });

  it("keeps remembered YouTube's poster/watch primary and its reset secondary", () => {
    rememberOfficialYoutube(true);
    mountMap(root, catalog, "kanto", video.id);
    const watch = element<HTMLAnchorElement>("a.ma-yt-direct");
    expect(watch.closest("details")).toBeNull();
    expect(watch.querySelector(".ma-map-poster-detail")).not.toBeNull();
    const preferences = element(".ma-yt-reset").closest("details")!;
    expect(preferences.open).toBe(false);
    preferences.querySelector<HTMLElement>("summary")!.click();
    element(".ma-yt-reset").click();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
    expect(root.querySelector(".ma-load-media")).not.toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });

  it("keeps image failure recovery available after the new primary layout", () => {
    mountMap(root, catalog, "kanto", photo.id);
    element(".ma-load-media").click();
    const image = element<HTMLImageElement>(".ma-source-image");
    image.dispatchEvent(new Event("error"));
    expect(image.hidden).toBe(true);
    expect(element(".ma-media-status").textContent).toContain("載入失敗");
    const help = element<HTMLDetailsElement>(".ma-playback-help");
    help.querySelector<HTMLElement>("summary")!.click();
    expect(help.open).toBe(true);
    expect(help.querySelector<HTMLAnchorElement>("a")!.href).toBe(photo.pageUrl);
    expect(Array.from(root.querySelectorAll("button")).some(button => button.textContent === "重新載入圖片")).toBe(true);
  });

  it("uses place-led list rows and preserves original names, provider lookup and selection", () => {
    mountMap(root, catalog, "kanto", null);
    element(".ma-list-toggle").click();
    const rows = root.querySelectorAll<HTMLButtonElement>(".ma-result-button");
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector(".ma-result-text")!.firstElementChild!.textContent).toMatch(new RegExp(`^#\\d{3} · ${photo.place}$`));
    expect(rows[0].title).toContain(photo.provider);
    expect(rows[0].querySelector(".ma-result-provider")).toBeNull();
    expect(rows[1].getAttribute("aria-label")).toContain("非即時畫面");
    expect(rows[1].querySelector(".ma-map-poster-list")).not.toBeNull();
    rows[0].click();
    expect(element(".ma-card-title").textContent).toContain(photo.place);
    expect(element(".ma-camera-name").textContent).toBe(photo.name);
    expect(element(".ma-provider").textContent).toContain(photo.provider);
    expect(new URL(location.href).searchParams.get("camera")).toBe(photo.id);
  });

  it("uses root-relative compact thumbnails and overrides source-first layout for all kinds", () => {
    const css = readFileSync("src/camera-priority.css", "utf8");
    expect(css).toContain(".ma-map-page .ma-card-body { display: flex; flex-direction: column;");
    expect(css).toContain(".ma-map-page .ma-card-info { order: 0;");
    expect(css).toContain("flex: 0 0 5rem; width: 5rem; max-width: 5rem;");
    expect(css).toContain(".ma-map-page .ma-result-name { display: block; overflow: hidden;");
    expect(css).toContain("font-size: 1.1rem; line-height: 1.3;");
    expect(css).toContain("height: min(23dvh, 7rem); aspect-ratio: auto;");
    expect(css).not.toMatch(/font-size:\s*[\d.]+px/);
  });
});
