import { classifyRow, type Camera, type CatalogRow } from "./classify";
import { shouldHide, type OfficialDoor } from "./select";

export type Catalog = { cameras: Camera[]; doors: OfficialDoor[] };

function youtubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtube.com") {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
      if (parsed.pathname.startsWith("/embed/") || parsed.pathname.startsWith("/live/")) return parsed.pathname.split("/")[2] ?? null;
    }
    if (host === "youtu.be") return parsed.pathname.slice(1).split("/")[0] ?? null;
  } catch {
    return null;
  }
  return null;
}

export type CameraLocationOverride = {
  pageUrl: string;
  latitude: number;
  longitude: number;
  place: string;
  pointType: "facility-representative" | "neighborhood-representative" | "road-representative" | "official-camera-location" | "official-observation-station-marker";
  reason: string;
  sources: string[];
};

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;

  const pushRow = () => {
    row.push(field);
    field = "";
    if (row.some((cell) => cell !== "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") pushRow();
    else if (char !== "\r") field += char;
  }
  if (field.length > 0 || row.length > 0) pushRow();

  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((cells) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = cells[index] ?? "";
    });
    return record;
  });
}

export function buildCatalog(csvText: string, doors: OfficialDoor[]): Catalog {
  const cameras = parseCsv(csvText)
    .map((row) => classifyRow(row as CatalogRow))
    .filter((camera): camera is Camera => camera !== null);
  return { cameras, doors };
}

export function withCuratedCameras(catalog: Catalog, curated: Camera[]): Catalog {
  const byId = new Map(curated.map((camera) => [camera.id, camera]));
  const replacedIds = new Set<string>();
  const cameras = catalog.cameras.map((camera) => {
    const replacement = byId.get(camera.id);
    if (!replacement) return camera;
    replacedIds.add(camera.id);
    return replacement;
  });
  const seenPageUrls = new Set(cameras.map((camera) => camera.pageUrl));
  const seenYoutubeIds = new Set(cameras.map((camera) => youtubeId(camera.pageUrl)).filter((id): id is string => Boolean(id)));
  const additions: Camera[] = [];
  for (const camera of curated) {
    const videoId = youtubeId(camera.pageUrl);
    if (replacedIds.has(camera.id) || seenPageUrls.has(camera.pageUrl) || (videoId !== null && seenYoutubeIds.has(videoId))) continue;
    seenPageUrls.add(camera.pageUrl);
    if (videoId) seenYoutubeIds.add(videoId);
    additions.push(camera);
  }
  return { ...catalog, cameras: [...cameras, ...additions] };
}

export function withCameraLocationOverrides(catalog: Catalog, overrides: CameraLocationOverride[]): Catalog {
  const byPageUrl = new Map<string, CameraLocationOverride>();
  for (const override of overrides) {
    if (byPageUrl.has(override.pageUrl)) throw new Error(`Duplicate camera location override: ${override.pageUrl}`);
    if (
      !Number.isFinite(override.latitude) ||
      !Number.isFinite(override.longitude) ||
      override.latitude < 20 ||
      override.latitude > 50 ||
      override.longitude < 122 ||
      override.longitude > 154 ||
      !override.place.trim() ||
      !override.reason.trim() ||
      override.sources.length === 0 ||
      !["facility-representative", "neighborhood-representative", "road-representative", "official-camera-location", "official-observation-station-marker"].includes(override.pointType)
    ) {
      throw new Error(`Invalid camera location override: ${override.pageUrl}`);
    }
    byPageUrl.set(override.pageUrl, override);
  }

  const cameraCounts = new Map<string, number>();
  for (const camera of catalog.cameras) {
    cameraCounts.set(camera.pageUrl, (cameraCounts.get(camera.pageUrl) ?? 0) + 1);
  }
  for (const pageUrl of byPageUrl.keys()) {
    const matches = cameraCounts.get(pageUrl) ?? 0;
    if (matches !== 1) throw new Error(`Camera location override ${pageUrl} matched ${matches} catalog records`);
  }

  return {
    ...catalog,
    cameras: catalog.cameras.map((camera) => {
      const override = byPageUrl.get(camera.pageUrl);
      return override
        ? { ...camera, latitude: override.latitude, longitude: override.longitude, place: override.place }
        : camera;
    }),
  };
}

export function applyLinkChecks(catalog: Catalog, results: { url: string; status: number }[]): Catalog {
  const status = new Map(results.map((result) => [result.url, result.status]));
  const hiddenFor = (url: string, hidden: boolean) => {
    const code = status.get(url);
    if (code === undefined) return hidden;
    return shouldHide(code);
  };
  return {
    cameras: catalog.cameras.map((camera) => ({ ...camera, hidden: hiddenFor(camera.pageUrl, camera.hidden) })),
    doors: catalog.doors.map((door) => ({ ...door, hidden: hiddenFor(door.pageUrl, door.hidden) })),
  };
}
