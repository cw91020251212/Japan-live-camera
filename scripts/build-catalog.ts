import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { applyLinkChecks, buildCatalog, withCameraLocationOverrides, withCuratedCameras } from "../src/catalog";
import type { Camera } from "../src/classify";
import type { CameraLocationOverride } from "../src/catalog";
import type { OfficialDoor } from "../src/select";

const doors = JSON.parse(readFileSync(new URL("../data/official-doors.json", import.meta.url), "utf8")) as OfficialDoor[];
const curated = JSON.parse(readFileSync(new URL("../data/curated-cameras.json", import.meta.url), "utf8")) as Camera[];
const liveCamJapan = JSON.parse(readFileSync(new URL("../data/livecam-japan-cameras.json", import.meta.url), "utf8")) as Camera[];
const locationOverrides = JSON.parse(readFileSync(new URL("../data/camera-location-overrides.json", import.meta.url), "utf8")) as CameraLocationOverride[];
const source = process.env.LIVE_CAMERA_CSV;
const csv = source
  ? readFileSync(source, "utf8")
  : await fetch("https://raw.githubusercontent.com/w16y/opendata-livecamera-jp/main/livecamera-jp.csv").then((response) => {
      if (!response.ok) throw new Error(`CSV request failed: ${response.status}`);
      return response.text();
    });

async function linkStatus(url: string): Promise<number> {
  try {
    const response = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000) });
    await response.body?.cancel();
    return response.status;
  } catch {
    return 0;
  }
}

async function checkLinks(urls: string[]): Promise<{ url: string; status: number }[]> {
  const unique = [...new Set(urls)];
  const results: { url: string; status: number }[] = [];
  const queue = [...unique];
  const workers = Array.from({ length: Math.min(8, queue.length) }, async () => {
    while (queue.length > 0) {
      const url = queue.shift();
      if (!url) return;
      results.push({ url, status: await linkStatus(url) });
    }
  });
  await Promise.all(workers);
  return results;
}

const catalog = withCameraLocationOverrides(
  withCuratedCameras(buildCatalog(csv, doors), [...curated, ...liveCamJapan]),
  locationOverrides,
);
const checked = await checkLinks([
  ...catalog.cameras.map((camera) => camera.pageUrl),
  ...catalog.doors.map((door) => door.pageUrl),
]);
const output = JSON.stringify(applyLinkChecks(catalog, checked));
for (const path of ["../public/catalog.json", "../atlas/public/catalog.json"]) {
  const target = new URL(path, import.meta.url);
  mkdirSync(new URL(".", target), { recursive: true });
  writeFileSync(target, output);
}
