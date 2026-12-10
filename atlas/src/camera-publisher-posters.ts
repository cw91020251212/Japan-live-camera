import bindings from '../data/camera-publisher-posters.json';
import type { Camera } from './classify';
import { cameraScenePhotoFor } from './camera-scene-photos';
import { officialWatchUrl } from './youtube-preference';
import { isUnavailableYoutubePreview } from './youtube-preview-availability';

export type CameraPublisherPoster = {
  ids: string[]; videoId: string; officialPage: string;
  cameraPage?: string; originalVideoId?: string;
};

/** Editorial evidence must identify this exact camera and publisher cover.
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
    const replacement = item.originalVideoId !== undefined || item.cameraPage !== undefined;
    if (replacement && (typeof item.originalVideoId !== 'string'
      || !/^[A-Za-z0-9_-]{11}$/.test(item.originalVideoId) || item.originalVideoId === item.videoId
      || typeof item.cameraPage !== 'string' || /[\u0000-\u001f\u007f]/.test(item.cameraPage)
      || officialWatchUrl(item.cameraPage) !== `https://www.youtube.com/watch?v=${item.originalVideoId}`)) continue;
    try {
      const url = new URL(item.officialPage);
      // Original HTTP pages are lookup identity only; thumbnails always use HTTPS i.ytimg.com.
      if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) continue;
    } catch { continue; }
    const ids = (item.ids as string[]).filter(id => !seen.has(id));
    if (!ids.length) continue;
    ids.forEach(id => seen.add(id));
    result.push({ ids: [...new Set(ids)], videoId: item.videoId, officialPage: item.officialPage,
      ...(replacement ? { cameraPage: item.cameraPage as string, originalVideoId: item.originalVideoId as string } : {}) });
  }
  return result;
}

const posters = normalizeCameraPublisherPosters(bindings);
export function publisherPosterVideoId(camera: Pick<Camera, 'id' | 'hidden' | 'kind' | 'pageUrl'> & Partial<Pick<Camera, 'embedUrl'>>,
  input: readonly CameraPublisherPoster[] = posters): string | null {
  if (camera.hidden) return null;
  if (camera.kind === 'link') {
    if (cameraScenePhotoFor(camera)) return null;
    return input.find(item => !item.originalVideoId && item.ids.includes(camera.id) && item.officialPage === camera.pageUrl)?.videoId ?? null;
  }
  if (camera.kind !== 'video') return null;
  const watch = officialWatchUrl(camera.embedUrl) ?? officialWatchUrl(camera.pageUrl);
  return input.find(item => item.originalVideoId && isUnavailableYoutubePreview(item.originalVideoId)
    && item.ids.includes(camera.id) && item.cameraPage === camera.pageUrl
    && watch === `https://www.youtube.com/watch?v=${item.originalVideoId}`)?.videoId ?? null;
}
