import type {Camera} from './classify';
import {officialWatchUrl} from './youtube-preference';
import {isUnavailableYoutubePreview} from './youtube-preview-availability';
import {publisherPosterVideoId} from './camera-publisher-posters';
import './youtube-poster.css';

type PosterSize = 'list' | 'detail';
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function createPoster(id: string, size: PosterSize, alt: string, candidates: string[], missingLabel = '暫無封面', unavailableLabel = missingLabel): HTMLElement {
  const frame = document.createElement('span');
  frame.className = `yt-poster yt-poster-${size}`;
  const img = document.createElement('img');
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.width = 320;
  img.height = 180;
  const fallback = document.createElement('span');
  fallback.className = 'yt-poster-fallback';
  fallback.hidden = true;
  fallback.textContent = missingLabel;

  if (isUnavailableYoutubePreview(id)) {
    fallback.hidden = false;
    fallback.textContent = unavailableLabel;
    frame.classList.add('yt-poster-missing');
    frame.append(fallback);
    queueMicrotask(() => frame.dispatchEvent(new Event('youtube-poster-unavailable')));
    return frame;
  }

  let index = 0;
  const next = () => {
    if (index < candidates.length) {
      img.src = `https://i.ytimg.com/vi/${id}/${candidates[index++]}.jpg`;
    } else {
      img.remove();
      fallback.hidden = false;
      frame.classList.add('yt-poster-missing');
      frame.dispatchEvent(new Event('youtube-poster-unavailable'));
    }
  };
  img.addEventListener('error', next);
  img.addEventListener('load', () => {
    if (img.naturalWidth > 0 && img.naturalWidth <= 120) next();
  });
  frame.append(img, fallback);
  next();
  return frame;
}

/** Static cover only; callers decide whether clicking it opens YouTube or loads a player. */
export function createStaticYoutubeThumbnail(id: string, title: string, size: PosterSize = 'detail'): HTMLElement | null {
  if (!VIDEO_ID.test(id)) return null;
  const candidates = size === 'detail' ? ['hqdefault', 'mqdefault'] : ['mqdefault', 'hqdefault'];
  return createPoster(id, size, `${title}：YouTube 影片封面（非即時）`, candidates, '未有影片封面');
}

export function posterVideoId(camera: Pick<Camera,'hidden'|'kind'|'embedUrl'|'pageUrl'>):string|null {
  if(camera.hidden || camera.kind!=='video')return null;
  const watch=officialWatchUrl(camera.embedUrl)??officialWatchUrl(camera.pageUrl);
  return watch ? new URL(watch).searchParams.get('v') : null;
}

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
export function createYoutubePoster(camera: Camera, size: PosterSize):HTMLElement|null {
  const publisher = publisherPosterVideoId(camera);
  const id = publisher ?? posterVideoId(camera);
  if (!id) return null;
  const isPublisher = Boolean(publisher && camera.kind === 'video');
  const candidates = size === 'detail' || isPublisher ? ['hqdefault', 'mqdefault'] : ['mqdefault', 'hqdefault'];
  const frame = createPoster(id, size, isPublisher ? `${camera.name}：官方影片封面（非即時）` : '', candidates,
    '暫無封面', '未有合適實景相');
  if (publisher) frame.setAttribute('aria-label', '官方影片封面（非即時）');
  if (!isPublisher) {
    const image = frame.querySelector('img');
    if (image) image.alt = '';
  }
  return frame;
}
