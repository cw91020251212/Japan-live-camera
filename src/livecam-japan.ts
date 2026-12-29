import type { Camera } from "./classify";

const AKABANE_PROVIDER = "LiveCam Japan · Tokyo Akabane Live Camera";

export function normalizeLiveCamJapanCamera(camera: Camera): Camera {
  if (camera.provider !== AKABANE_PROVIDER) return camera;
  return {
    ...camera,
    id: "curated:livecam-japan:akabane",
    name: "🚅[LIVE]鉄道ライブカメラ(東京 赤羽駅周辺) Tokyo Japan Train Live Camera",
    pageUrl: "https://www.youtube.com/@RailwayLiveCamera/live",
    mediaUrl: null,
    embedUrl: null,
  };
}
