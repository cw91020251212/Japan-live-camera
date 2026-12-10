import type { Camera } from './classify';
import { posterVideoId } from './youtube-poster';
import { publisherPosterVideoId } from './camera-publisher-posters';

/** One requested snapshot, not a stream or refresh loop. Same trusted IDs/host as existing posters. */
export function createClusterYoutubePreview(camera: Camera, onUnavailable?: () => boolean): HTMLElement | null {
  const direct = posterVideoId(camera);
  const id = direct ?? publisherPosterVideoId(camera);
  if (!id) return null;
  const frame = document.createElement('div');
  frame.className = 'ma-cluster-preview';
  const image = document.createElement('img');
  image.alt = `${camera.name}：鏡頭預覽`;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.width = 480;
  image.height = 360;
  const label = document.createElement('p');
  label.className = 'ma-cluster-preview-note';
  const candidates = direct ? ['hqdefault_live', 'hqdefault', 'mqdefault'] : ['hqdefault', 'mqdefault'];
  let index = 0;
  const next = () => {
    if (index === candidates.length) {
      image.removeAttribute('src');
      image.hidden = true;
      label.textContent = '未有合適實景相';
      if (onUnavailable?.()) frame.hidden = true;
      return;
    }
    const candidate = candidates[index++];
    label.textContent = candidate === 'hqdefault_live'
      ? '鏡頭預覽'
      : direct ? '影片封面' : '官方影片封面（非即時）';
    image.src = `https://i.ytimg.com/vi/${id}/${candidate}.jpg`;
  };
  image.addEventListener('error', () => { if (image.hasAttribute('src')) next(); });
  image.addEventListener('load', () => {
    if (image.hasAttribute('src') && image.naturalWidth > 0 && image.naturalWidth <= 120) next();
  });
  frame.append(image, label);
  next();
  return frame;
}
