import bindings from '../data/camera-publisher-posters.json';
import type { Camera } from './classify';
import { cameraScenePhotoFor } from './camera-scene-photos';

export type CameraPublisherPoster = { ids: string[]; videoId: string; officialPage: string };

/** Editorial evidence must identify this exact camera on this exact first-party page.
 * No discovery, scraping, player promotion or inferred same-page camera matches. */
export function normalizeCameraPublisherPosters(input: unknown): CameraPublisherPoster[] {
  if (!Array.isArray(input)) return [];
  const result: CameraPublisherPoster[] = [];
  const seen = new Set<string>();
  for (const value of input) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    if (!Array.isArray(item.ids) || !item.ids.length
      || !item.ids.every(id => typeof id === 'string' && id.length && id.trim() === id)
      || typeof item.videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(item.videoId)
      || typeof item.officialPage !== 'string' || /[\u0000-\u001f\u007f]/.test(item.officialPage)) continue;
    try {
      const url = new URL(item.officialPage);
      // Original HTTP pages are lookup identity only; thumbnails always use HTTPS i.ytimg.com.
      if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) continue;
    } catch { continue; }
    const ids = (item.ids as string[]).filter(id => !seen.has(id));
    if (!ids.length) continue;
    ids.forEach(id => seen.add(id));
    result.push({ ids: [...new Set(ids)], videoId: item.videoId, officialPage: item.officialPage });
  }
  return result;
}

const posters = normalizeCameraPublisherPosters(bindings);
export function publisherPosterVideoId(camera: Pick<Camera, 'id' | 'hidden' | 'kind' | 'pageUrl'>,
  input: readonly CameraPublisherPoster[] = posters): string | null {
  if (camera.hidden || camera.kind !== 'link' || cameraScenePhotoFor(camera)) return null;
  return input.find(item => item.ids.includes(camera.id) && item.officialPage === camera.pageUrl)?.videoId ?? null;
}
