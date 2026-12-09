// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Camera } from "../src/classify";
import type { Catalog } from "../src/catalog";
import { mountMap } from "../src/map-page";
import { officialWatchUrl, prefersOfficialYoutube, rememberOfficialYoutube } from "../src/youtube-preference";

const video: Camera = {
  id: "yt-preference", name: "東京河畔影片", place: "東京河畔", prefectureJa: "東京都", prefectureZh: "東京都",
  regionId: "kanto", category: "weather", kind: "video", latitude: 35.7, longitude: 139.7,
  pageUrl: "https://example.jp/camera?location=tokyo", mediaUrl: null,
  embedUrl: "https://www.youtube.com/embed/Abcdefgh_-1?autoplay=1&origin=https%3A%2F%2Fexample.jp",
  provider: "河川機構", refreshSeconds: null, hidden: false,
};
const secondVideo: Camera = {
  ...video, id: "yt-second", name: "第二支影片", latitude: 35.8,
  embedUrl: "https://youtu.be/123456789_0?t=42",
};
const catalog: Catalog = { cameras: [video, secondVideo], doors: [] };
const watchUrl = "https://www.youtube.com/watch?v=Abcdefgh_-1";
let root: HTMLElement;

function requiredLink(selector: string): HTMLAnchorElement {
  const link = root.querySelector<HTMLAnchorElement>(selector);
  expect(link, selector).not.toBeNull();
  return link!;
}

// Allow the application's click handler to run, but cancel anchor navigation
// at the document boundary so jsdom never tries to open an external page.
function clickWithoutNavigation(link: HTMLAnchorElement): void {
  const cancel = (event: MouseEvent) => event.preventDefault();
  document.addEventListener("click", cancel, { once: true });
  try {
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  } finally {
    document.removeEventListener("click", cancel);
  }
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/map/kanto");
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
  vi.useRealTimers();
});

describe("official YouTube watch URL normalization", () => {
  it.each([
    "https://www.youtube.com/watch?v=Abcdefgh_-1&list=ignored&t=20#fragment",
    "https://youtube.com/embed/Abcdefgh_-1?autoplay=1",
    "https://m.youtube.com/watch?v=Abcdefgh_-1",
    "https://youtu.be/Abcdefgh_-1?t=20",
    "https://www.youtube-nocookie.com/embed/Abcdefgh_-1?rel=0",
    "https://www.youtube.com/live/Abcdefgh_-1",
    "https://www.youtube.com/shorts/Abcdefgh_-1",
  ])("normalizes %s without playback, tracking, playlist or fragment parameters", (input) => {
    expect(officialWatchUrl(input)).toBe(watchUrl);
  });

  it.each([
    null, undefined, "", "Abcdefgh_-1", "/watch?v=Abcdefgh_-1",
    "http://www.youtube.com/watch?v=Abcdefgh_-1",
    "//www.youtube.com/watch?v=Abcdefgh_-1",
    "javascript:alert(1)",
    "https://youtube.com.evil.example/watch?v=Abcdefgh_-1",
    "https://evil.example/watch?v=Abcdefgh_-1",
    "https://notyoutube.com/embed/Abcdefgh_-1",
    "https://www.youtube.com@evil.example/watch?v=Abcdefgh_-1",
    "https://user:pass@www.youtube.com/watch?v=Abcdefgh_-1",
    "https://www.youtube.com/watch?v=abcdefghij",
    "https://www.youtube.com/watch?v=abcdefghijkl",
    "https://www.youtube.com/watch?v=abcdefghij!",
    "https://www.youtube.com/watch?v=abcdefghij%2F",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/playlist?list=Abcdefgh_-1",
    "https://www.youtube.com/watch?v=Abcdefgh_-1\n",
  ])("rejects unsafe or invalid input %s", (input) => {
    expect(officialWatchUrl(input)).toBeNull();
  });
});

describe("persistent official-player preference", () => {
  it("defaults to opt-in, stores only preference data, and can clear it without deleting other settings", () => {
    localStorage.setItem("unrelated-setting", "keep");
    expect(prefersOfficialYoutube()).toBe(false);
    expect(rememberOfficialYoutube(true)).toBe(true);
    expect(prefersOfficialYoutube()).toBe(true);
    const preferenceKeys = Object.keys(localStorage).filter((key) => key !== "unrelated-setting");
    expect(preferenceKeys).toHaveLength(1);
    const stored = localStorage.getItem(preferenceKeys[0])!;
    expect(stored).not.toContain(video.id);
    expect(stored).not.toContain("youtube.com");
    expect(stored).not.toContain("Abcdefgh_-1");
    expect(() => rememberOfficialYoutube(false)).not.toThrow();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(localStorage.getItem("unrelated-setting")).toBe("keep");
    expect(Object.keys(localStorage).filter((key) => key !== "unrelated-setting")).toHaveLength(0);
  });

  it("does not claim to save when localStorage rejects writes", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage quota denied", "QuotaExceededError");
    });
    expect(rememberOfficialYoutube(true)).toBe(false);
    expect(prefersOfficialYoutube()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("fails closed when reading storage is denied", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage access denied", "SecurityError");
    });
    expect(prefersOfficialYoutube()).toBe(false);
  });

  it("does not throw when the localStorage accessor itself is unavailable", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Storage unavailable", "SecurityError");
    });
    expect(prefersOfficialYoutube()).toBe(false);
    expect(rememberOfficialYoutube(true)).toBe(false);
    expect(rememberOfficialYoutube(false)).toBe(false);
  });

  it("does not throw when clearing the preference is denied", () => {
    expect(rememberOfficialYoutube(true)).toBe(true);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Storage access denied", "SecurityError");
    });
    expect(rememberOfficialYoutube(false)).toBe(false);
  });
});

describe("YouTube card preference and return visits", () => {
  it("offers an explicit remember-and-open link without loading an iframe by default", () => {
    mountMap(root, catalog, "kanto", video.id);
    const link = requiredLink("a.ma-yt-remember");
    expect(link.href).toBe(watchUrl);
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
    expect(root.querySelector("iframe")).toBeNull();
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
    expect(root.querySelector("button.ma-load-media")).not.toBeNull();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(window.open).not.toHaveBeenCalled();
  });

  it("remembers a click and uses this video's official watch link after remounting, without auto-opening", () => {
    mountMap(root, catalog, "kanto", video.id);
    const link = requiredLink("a.ma-yt-remember");
    expect(link.href).toBe(watchUrl);
    clickWithoutNavigation(link);
    expect(prefersOfficialYoutube()).toBe(true);
    expect(root.querySelector("iframe")).toBeNull();

    vi.mocked(window.open).mockClear();
    mountMap(root, catalog, "kanto", video.id);
    expect(requiredLink("a.ma-yt-direct").href).toBe(watchUrl);
    expect(root.querySelector("iframe")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();

    // The remembered value is a viewing preference, not a saved video URL.
    mountMap(root, catalog, "kanto", secondVideo.id);
    expect(requiredLink("a.ma-yt-direct").href).toBe("https://www.youtube.com/watch?v=123456789_0");
    expect(root.querySelector("iframe")).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });

  it("keeps a failed save non-persistent and still exposes the correct official link", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage quota denied", "QuotaExceededError");
    });
    mountMap(root, catalog, "kanto", video.id);
    const link = requiredLink("a.ma-yt-remember");
    expect(link.href).toBe(watchUrl);
    expect(() => clickWithoutNavigation(link)).not.toThrow();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(root.querySelector("iframe")).toBeNull();
    mountMap(root, catalog, "kanto", video.id);
    expect(requiredLink("a.ma-yt-remember").href).toBe(watchUrl);
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
  });

  it("reset clears the preference and returns to explicit load options, including on the next mount", () => {
    expect(rememberOfficialYoutube(true)).toBe(true);
    mountMap(root, catalog, "kanto", video.id);
    expect(requiredLink("a.ma-yt-direct").href).toBe(watchUrl);
    const reset = root.querySelector<HTMLButtonElement>("button.ma-yt-reset");
    expect(reset).not.toBeNull();
    reset!.click();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
    expect(root.querySelector("button.ma-load-media")).not.toBeNull();
    expect(requiredLink("a.ma-yt-remember").href).toBe(watchUrl);
    expect(root.querySelector("iframe")).toBeNull();
    mountMap(root, catalog, "kanto", video.id);
    expect(root.querySelector("a.ma-yt-direct")).toBeNull();
    expect(root.querySelector("button.ma-load-media")).not.toBeNull();
    expect(prefersOfficialYoutube()).toBe(false);
    expect(window.open).not.toHaveBeenCalled();
  });
});
