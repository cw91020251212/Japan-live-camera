import type {Camera} from './classify';
import {officialWatchUrl} from './youtube-preference';
import {isUnavailableYoutubePreview} from './youtube-preview-availability';
import './youtube-poster.css';

export type PosterSize = 'list' | 'detail';
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

let sharedObserverCtor: typeof IntersectionObserver | undefined;
let sharedObserver: IntersectionObserver | undefined;
const observedPosterCallbacks = new WeakMap<Element, () => void>();
function observePoster(element: Element, onVisible: () => void): void {
  const Ctor = typeof IntersectionObserver === 'function' ? IntersectionObserver : undefined;
  if (!Ctor) { onVisible(); return; }
  if (!sharedObserver || sharedObserverCtor !== Ctor) {
    sharedObserverCtor = Ctor;
    sharedObserver = new Ctor(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const callback = observedPosterCallbacks.get(entry.target);
        sharedObserver?.unobserve(entry.target);
        observedPosterCallbacks.delete(entry.target);
        callback?.();
      }
    }, { rootMargin: '240px' });
  }
  observedPosterCallbacks.set(element, onVisible);
  sharedObserver.observe(element);
}

export function createPoster(id: string, size: PosterSize, alt: string, candidates: string[], missingLabel = '暫無封面', unavailableLabel = missingLabel, deferUntilVisible = false): HTMLElement {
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
  let started = false;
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
  const start = () => {
    if (started) return;
    started = true;
    sharedObserver?.unobserve(frame);
    observedPosterCallbacks.delete(frame);
    next();
  };
  if (deferUntilVisible && typeof IntersectionObserver === 'function') observePoster(frame, start);
  else start();
  return frame;
}

/** Static cover only; callers decide whether clicking it opens YouTube or loads a player. */
export function createStaticYoutubeThumbnail(id: string, title: string, size: PosterSize = 'detail', deferUntilVisible = false): HTMLElement | null {
  if (!VIDEO_ID.test(id)) return null;
  const candidates = size === 'detail' ? ['hqdefault', 'mqdefault'] : ['mqdefault', 'hqdefault'];
  return createPoster(id, size, `${title}：YouTube 影片封面（非即時）`, candidates, '未有影片封面', '未有影片封面', deferUntilVisible);
}

export function posterVideoId(camera: Pick<Camera,'hidden'|'kind'|'embedUrl'|'pageUrl'>):string|null {
  if(camera.hidden || camera.kind!=='video')return null;
  const watch=officialWatchUrl(camera.embedUrl)??officialWatchUrl(camera.pageUrl);
  return watch ? new URL(watch).searchParams.get('v') : null;
}
