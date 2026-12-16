import bindings from '../data/camera-scene-photos.json';
import type { Camera } from './classify';
import './camera-scene-photos.css';

export type CameraScenePhoto = {
  ids: string[];
  file: string;
  caption: string;
  width?: number;
  height?: number;
  kind: 'scene' | 'camera' | 'aerial';
  author: string;
  license: string;
  source: string;
  licenseUrl: string;
};

function creditUrl(value: unknown): value is string {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

/** Reviewed, explicit IDs only. Filenames cannot escape the same-origin photo directory. */
export function normalizeCameraScenePhotos(input: unknown): CameraScenePhoto[] {
  if (!Array.isArray(input)) return [];
  const photos: CameraScenePhoto[] = [];
  const seen = new Set<string>();
  for (const value of input) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    if (!Array.isArray(item.ids) || !item.ids.length
      || !item.ids.every(id => typeof id === 'string' && id.trim() === id && id.length > 0)
      || typeof item.file !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]*\.webp$/.test(item.file)
      || !['scene', 'camera', 'aerial'].includes(item.kind as string)
      || !['caption', 'author', 'license'].every(key => typeof item[key] === 'string' && (item[key] as string).trim())
      || !creditUrl(item.source) || !creditUrl(item.licenseUrl)) continue;
    const ids = (item.ids as string[]).filter(id => !seen.has(id));
    if (!ids.length) continue;
    ids.forEach(id => seen.add(id));
    photos.push({ ids: [...new Set(ids)], file: item.file, caption: (item.caption as string).trim(),
      ...(typeof item.width === 'number' && Number.isSafeInteger(item.width) && item.width > 0
        && typeof item.height === 'number' && Number.isSafeInteger(item.height) && item.height > 0
        ? {width: item.width, height: item.height} : {}),
      kind: item.kind as CameraScenePhoto['kind'], author: (item.author as string).trim(),
      license: (item.license as string).trim(), source: item.source, licenseUrl: item.licenseUrl });
  }
  return photos;
}

const photos = normalizeCameraScenePhotos(bindings);
const photosById = new Map<string, CameraScenePhoto>();
for (const photo of photos) {
  for (const id of photo.ids) photosById.set(id, photo);
}

export function cameraScenePhotoFor(camera: Pick<Camera, 'id' | 'hidden'>,
  input: readonly CameraScenePhoto[] = photos): CameraScenePhoto | undefined {
  if (camera.hidden) return undefined;
  return input === photos ? photosById.get(camera.id) : input.find(photo => photo.ids.includes(camera.id));
}

export function createCameraScenePhoto(camera: Pick<Camera, 'id' | 'name' | 'hidden'>,
  input: readonly CameraScenePhoto[] = photos): HTMLElement | null {
  const photo = cameraScenePhotoFor(camera, input);
  if (!photo) return null;
  const figure = document.createElement('figure');
  figure.className = 'ma-camera-scene-photo';
  const image = document.createElement('img');
  const label = photo.kind === 'aerial' ? '現地航拍（非鏡頭視角）' :
    photo.kind === 'camera' ? '鏡頭硬照（非即時）' : '場景參考相（非即時）';
  image.alt = `${camera.name}：${label}；${photo.caption}`;
  image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer';
  // Give lazy images their real aspect ratio before any network bytes arrive.
  if (photo.width && photo.height) { image.width = photo.width; image.height = photo.height; }
  image.src = `${import.meta.env.BASE_URL}photos/camera-scenes/${photo.file}`;
  const caption = document.createElement('figcaption');
  const title = document.createElement('p');
  title.className = 'ma-camera-scene-label'; title.textContent = label;
  const description = document.createElement('p');
  description.textContent = photo.caption;
  const credit = document.createElement('p'); credit.className = 'ma-camera-scene-credit';
  const link = (text: string, href: string) => {
    const anchor = document.createElement('a');
    anchor.textContent = text; anchor.href = href; anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer external'; anchor.referrerPolicy = 'no-referrer';
    anchor.setAttribute('aria-label', `${text}，在新分頁開啟`);
    return anchor;
  };
  credit.append(link(`${photo.author} · 相片來源`, photo.source), ' / ', link(photo.license, photo.licenseUrl));
  image.addEventListener('error', () => {
    image.remove(); title.textContent = '未有合適實景相';
    description.hidden = true;
  }, { once: true });
  caption.append(title, description, credit);
  figure.append(image, caption);
  return figure;
}
