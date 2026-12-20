import type {Camera} from './classify';
import {isUnavailableYoutubePreview} from './youtube-preview-availability';
import {publisherPosterVideoId} from './camera-publisher-posters';
import {createPoster, createStaticYoutubeThumbnail, posterVideoId, type PosterSize} from './youtube-thumbnail';

export {createStaticYoutubeThumbnail, posterVideoId};

/** Pure URL lookup without allocating detached DOM nodes or triggering image fetches. */
export function youtubePosterUrl(camera: Camera, size: PosterSize): string | null {
  const publisher = publisherPosterVideoId(camera);
  const id = publisher ?? posterVideoId(camera);
  if (!id || isUnavailableYoutubePreview(id)) return null;
  const isPublisher = Boolean(publisher && camera.kind === 'video');
  const quality = size === 'detail' || isPublisher ? 'hqdefault' : 'mqdefault';
  return `https://i.ytimg.com/vi/${id}/${quality}.jpg`;
}

/** Static cover only, never a player; use inside the caller's link or button. */
export function createYoutubePoster(camera: Camera, size: PosterSize, deferUntilVisible = false):HTMLElement|null {
  const publisher = publisherPosterVideoId(camera);
  const id = publisher ?? posterVideoId(camera);
  if (!id) return null;
  const isPublisher = Boolean(publisher && camera.kind === 'video');
  const candidates = size === 'detail' || isPublisher ? ['hqdefault', 'mqdefault'] : ['mqdefault', 'hqdefault'];
  const frame = createPoster(id, size, isPublisher ? `${camera.name}：官方影片封面（非即時）` : '', candidates,
    '暫無封面', '未有合適實景相', deferUntilVisible);
  if (publisher) frame.setAttribute('aria-label', '官方影片封面（非即時）');
  if (!isPublisher) {
    const image = frame.querySelector('img');
    if (image) image.alt = '';
  }
  return frame;
}
