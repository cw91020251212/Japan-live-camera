import type { Camera } from './classify';
import { posterVideoId } from './youtube-poster';

/** One requested snapshot, not a stream or refresh loop. Same trusted IDs/host as existing posters. */
export function createClusterYoutubePreview(camera: Camera): HTMLElement | null {
  const id = posterVideoId(camera);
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
  const candidates = ['hqdefault_live', 'hqdefault', 'mqdefault'];
  let index = 0;
  const next = () => {
    if (index === candidates.length) {
      image.removeAttribute('src');
      image.hidden = true;
      label.textContent = '預覽暫未能載入 · 看原站';
      return;
    }
    const candidate = candidates[index++];
    label.textContent = candidate === 'hqdefault_live'
      ? '鏡頭預覽'
      : '影片封面';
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
