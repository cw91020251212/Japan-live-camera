import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizeLiveCamJapanCamera } from "../src/livecam-japan";
import type { Camera } from "../src/classify";

const akabaneCamera: Camera = {
  id: "curated:livecam-japan:zN8GfJdIQYo",
  name: "鉄道 (東京 赤羽駅周辺) Tokyo Japan Train",
  place: "北区",
  prefectureJa: "東京都",
  prefectureZh: "東京都",
  regionId: "kanto",
  category: "tourism",
  kind: "video",
  latitude: 35.77893,
  longitude: 139.72025,
  pageUrl: "https://www.youtube.com/watch?v=zN8GfJdIQYo",
  mediaUrl: null,
  embedUrl: "https://www.youtube.com/embed/zN8GfJdIQYo",
  provider: "LiveCam Japan · Tokyo Akabane Live Camera",
  refreshSeconds: null,
  hidden: false,
};

describe("normalizeLiveCamJapanCamera", () => {
  it("keeps Akabane on the official permanent live URL instead of a rotating video ID", () => {
    const camera = normalizeLiveCamJapanCamera(akabaneCamera);

    expect(camera.id).toBe("curated:livecam-japan:akabane");
    expect(camera.name).toBe("🚅[LIVE]鉄道ライブカメラ(東京 赤羽駅周辺) Tokyo Japan Train Live Camera");
    expect(camera.pageUrl).toBe("https://www.youtube.com/@RailwayLiveCamera/live");
    expect(camera.embedUrl).toBeNull();
    expect(camera.latitude).toBe(35.77893);
    expect(camera.longitude).toBe(139.72025);
  });

  it("leaves other LiveCam Japan videos unchanged", () => {
    const camera = { ...akabaneCamera, provider: "LiveCam Japan · Another Camera" };

    expect(normalizeLiveCamJapanCamera(camera)).toEqual(camera);
  });

  it("stores one Akabane entry with the permanent official URL in the source catalog", () => {
    const catalog = JSON.parse(readFileSync(new URL("../data/livecam-japan-cameras.json", import.meta.url), "utf8")) as Camera[];
    const akabane = catalog.filter((camera) => camera.provider === "LiveCam Japan · Tokyo Akabane Live Camera");

    expect(akabane).toHaveLength(1);
    expect(akabane[0]).toMatchObject({
      id: "curated:livecam-japan:akabane",
      pageUrl: "https://www.youtube.com/@RailwayLiveCamera/live",
      embedUrl: null,
    });
  });
});
