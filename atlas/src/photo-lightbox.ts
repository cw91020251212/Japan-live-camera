import './photo-lightbox.css';

const EXCLUDED_ANCESTORS = [
  '.site-header', 'nav', 'button', '[role="button"]', 'svg', 'video', '.brand', '.logo', '.site-logo', '[class*="logo"]', '[class*="icon"]',
  '.leaflet-container', '.maplibregl-map', '.wh-map-frame', '.castle-map-frame',
  '.mt-map-frame', '.hm-map-frame', '.pa-sheet',
  '.map-cluster-preview', '.video-preview', '.yt-poster', '.featured-cover', '.featured-video', '.photo-lightbox',
].join(',');
const EXCLUDED_IMAGE = '.logo,.site-logo,[class*="logo"],[class*="icon"]';
const MAP_POPUP_PHOTO = '.ma-pin-thumbnail,.wh-popup-thumbnail,.cm-popup-thumbnail';
const VIDEO_ALT = /youtube|影片\s*(?:封面|縮圖)|視頻\s*(?:封面|縮圖)|video\s*(?:cover|thumbnail)/i;
const IMAGE_FILE = /\.(?:avif|bmp|gif|heic|heif|jpe?g|png|tiff?|webp)$/i;
const zoomButtonSources = new WeakMap<HTMLButtonElement, HTMLImageElement>();

function nearestImage(target: EventTarget | null, doc: Document): HTMLImageElement | null {
  const win = doc.defaultView;
  if (!win || !(target instanceof win.Element)) return null;
  if (target instanceof win.HTMLImageElement) return target;
  if (target instanceof win.HTMLAnchorElement) return target.querySelector('img');
  return null;
}

function isPhotoImage(image: HTMLImageElement, container: HTMLElement): boolean {
  if (!container.contains(image) || image.matches(EXCLUDED_IMAGE) || image.closest('summary')) return false;
  const mapPopupPhoto = image.matches(MAP_POPUP_PHOTO) && Boolean(image.closest('.leaflet-popup'));
  // Covers embedded in a mascot story are readable story images as well as parts of play controls.
  const storyVideoCover = Boolean(image.closest('article.lg-item .lg-official-media-load .yt-poster-detail'));
  if (image.parentElement?.closest(EXCLUDED_ANCESTORS) && !storyVideoCover && !mapPopupPhoto) return false;
  if ((VIDEO_ALT.test(image.alt) || /video|youtube/i.test(image.className)) && !storyVideoCover && !mapPopupPhoto) return false;
  const figure = image.closest('figure');
  const cameraCard = image.closest<HTMLElement>('article.card.image');
  const declaredPhoto=image.classList.contains('photo')||image.classList.contains('photograph')
    ||image.classList.contains('portrait-photo')||image.dataset.photoLightbox==='true';
  // Most site photos carry a figure and attribution. Also cover standalone editorial
  // photos without making small thumbnails, controls, portraits-as-icons or maps clickable.
  if (!figure && !(cameraCard && image.parentElement === cameraCard) && !declaredPhoto && !storyVideoCover && !mapPopupPhoto) {
    const width=Number(image.getAttribute('width'))||image.naturalWidth||image.width;
    const height=Number(image.getAttribute('height'))||image.naturalHeight||image.height;
    if (!(width>=200&&height>=120)) return false;
  }
  const link = image.closest<HTMLAnchorElement>('a[href]');
  if (link) {
    if (link.matches('.video-preview,[data-video],.youtube-link')) return false;
    let destination: URL;
    try { destination = new URL(link.href, image.ownerDocument.baseURI); } catch { return false; }
    // Same-site page links remain navigation; external source pages are retained in the copied caption.
    if (!IMAGE_FILE.test(destination.pathname) && destination.origin === image.ownerDocument.defaultView?.location.origin) return false;
  }
  return true;
}

function readablePhotoLabel(image: HTMLImageElement): string {
  const figure = image.closest('figure');
  const card = image.closest<HTMLElement>('article.card.image');
  const text = image.alt.trim() || card?.querySelector('h2')?.textContent?.trim()
    || figure?.querySelector('figcaption')?.textContent?.trim() || '照片';
  return `放大照片：${text.replace(/\s+/g, ' ').slice(0, 120)}`;
}

function prepareImage(image: HTMLImageElement, container: HTMLElement): void {
  if (!isPhotoImage(image, container) || image.dataset.photoLightboxReady === 'true') return;
  image.dataset.photoLightboxReady = 'true';
  image.classList.add('photo-lightbox-trigger');
  const storyVideoCover = image.closest('article.lg-item .lg-official-media-load .yt-poster-detail');
  if (storyVideoCover) {
    const playControl = image.closest<HTMLButtonElement>('.lg-official-media-load');
    if (playControl && !playControl.nextElementSibling?.matches('.photo-lightbox-thumbnail-zoom')) {
      const zoom = container.ownerDocument.createElement('button');
      zoom.type = 'button'; zoom.className = 'photo-lightbox-thumbnail-zoom';
      zoom.textContent = '放大封面'; zoom.setAttribute('aria-label', readablePhotoLabel(image));
      playControl.after(zoom); zoomButtonSources.set(zoom, image);
    }
    // The image remains inside the play button; the adjacent button gives keyboard users zoom access.
    return;
  }
  // Photo source anchors now open the viewer, with the source URL retained in the caption.
  const sourceLink = image.closest<HTMLAnchorElement>('a[href]');
  if (sourceLink) {
    sourceLink.setAttribute('aria-haspopup', 'dialog');
    sourceLink.setAttribute('aria-label', `${readablePhotoLabel(image)}；原始來源連結在照片圖說中`);
  } else {
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    image.setAttribute('aria-haspopup', 'dialog');
    image.setAttribute('aria-label', readablePhotoLabel(image));
  }
}

function copyCaption(image: HTMLImageElement, doc: Document): HTMLElement | null {
  const source = image.closest('figure')?.querySelector<HTMLElement>('figcaption');
  if (source) {
    const copy = source.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    const sourceLink = image.closest<HTMLAnchorElement>('a[href]');
    if (sourceLink && !Array.from(copy.querySelectorAll('a')).some(link => link.href === sourceLink.href)) {
      try {
        const url = new URL(sourceLink.href, doc.baseURI);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          const row = doc.createElement('p'); row.className = 'photo-lightbox-source';
          const link = doc.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
          link.textContent = '開啟照片原始來源 ↗'; link.setAttribute('aria-label', '開啟照片原始來源（新分頁）');
          row.append(link); copy.append(row);
        }
      } catch { /* Keep the existing figure caption if a source URL is malformed. */ }
    }
    return copy;
  }
  const card = image.closest<HTMLElement>('article.card.image');
  if (card) {
    const caption = doc.createElement('figcaption');
    caption.textContent = [card.querySelector('h2')?.textContent, ...Array.from(card.querySelectorAll('p')).map(p => p.textContent)]
      .filter((text): text is string => Boolean(text?.trim())).join(' · ');
    return caption;
  }
  if (image.alt.trim()) {
    const caption = doc.createElement('figcaption'); caption.textContent = image.alt; return caption;
  }
  return null;
}

/** Install once on a stable application root; delegated actions include lazily rendered photos. */
export function bindPhotoLightbox(container: HTMLElement): () => void {
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  if (!win) return () => undefined;
  let opener: HTMLElement | null = null;
  let focusRestored = true;
  const dialog = doc.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-label', '照片全螢幕檢視');
  const close = doc.createElement('button'); close.type = 'button'; close.className = 'photo-lightbox-close';
  close.setAttribute('aria-label', '關閉照片'); close.innerHTML = '<span aria-hidden="true">×</span>';
  const figure = doc.createElement('figure'); figure.className = 'photo-lightbox-figure';
  const stage = doc.createElement('div'); stage.className = 'photo-lightbox-stage';
  const image = doc.createElement('img'); image.className = 'photo-lightbox-image';
  image.alt = ''; image.decoding = 'async'; image.draggable = false;
  const caption = doc.createElement('figcaption'); caption.className = 'photo-lightbox-caption';
  stage.append(image); figure.append(stage, caption); dialog.append(close, figure); doc.body.append(dialog);

  const restoreFocus = () => {
    if (focusRestored) return;
    focusRestored = true;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  };
  const closeViewer = () => {
    if (!dialog.open && !dialog.hasAttribute('open')) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
      win.queueMicrotask(restoreFocus);
    } else {
      dialog.removeAttribute('open');
      restoreFocus();
    }
  };
  const openViewer = (source: HTMLImageElement, trigger?: HTMLElement) => {
    const src = source.currentSrc || source.src;
    if (!src) return;
    opener = trigger ?? (source.closest('a[href]') as HTMLElement | null)
      ?? (source.closest('.lg-official-media-load') as HTMLElement | null) ?? source;
    focusRestored = false;
    image.src = src;
    image.alt = source.alt;
    caption.replaceChildren();
    const copied = copyCaption(source, doc);
    if (copied) caption.append(copied);
    const captionText = caption.textContent?.trim();
    caption.hidden = !captionText && !source.alt.trim();
    if (!captionText && source.alt.trim()) caption.textContent = source.alt;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    close.focus({ preventScroll: true });
  };
  const onClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target instanceof win.Element ? event.target : null;
    const zoom = target?.closest<HTMLButtonElement>('.photo-lightbox-thumbnail-zoom') ?? null;
    const source = (zoom && container.contains(zoom) ? zoomButtonSources.get(zoom) : undefined) ?? nearestImage(event.target, doc);
    if (!source || !isPhotoImage(source, container)) return;
    event.preventDefault(); event.stopPropagation(); openViewer(source, zoom ?? undefined);
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target instanceof win.Element ? event.target : null;
    const zoom = target?.closest<HTMLButtonElement>('.photo-lightbox-thumbnail-zoom') ?? null;
    const source = (zoom && container.contains(zoom) ? zoomButtonSources.get(zoom) : undefined) ?? nearestImage(event.target, doc);
    if (!source || !isPhotoImage(source, container)) return;
    event.preventDefault(); event.stopPropagation(); openViewer(source, zoom ?? undefined);
  };
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && (dialog.open || dialog.hasAttribute('open'))) {
      event.preventDefault(); event.stopPropagation(); closeViewer();
    }
  };
  close.addEventListener('click', closeViewer);
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeViewer(); });
  dialog.addEventListener('close', () => win.queueMicrotask(restoreFocus));
  dialog.addEventListener('click', event => { if (event.target === dialog) closeViewer(); });
  container.addEventListener('click', onClick, true);
  container.addEventListener('keydown', onKeydown, true);
  doc.addEventListener('keydown', onDocumentKeydown, true);

  const prepare = (node: Node) => {
    if (node instanceof win.HTMLImageElement) prepareImage(node, container);
    else if (node instanceof win.Element) node.querySelectorAll('img').forEach(img => prepareImage(img, container));
  };
  container.querySelectorAll('img').forEach(img => prepareImage(img, container));
  const Observer = win.MutationObserver;
  const observer = Observer ? new Observer(records => {
    for (const record of records) {
      if (record.type === 'attributes') prepare(record.target);
      else record.addedNodes.forEach(prepare);
    }
  }) : undefined;
  observer?.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset'] });

  return () => {
    observer?.disconnect();
    container.removeEventListener('click', onClick, true);
    container.removeEventListener('keydown', onKeydown, true);
    doc.removeEventListener('keydown', onDocumentKeydown, true);
    closeViewer(); dialog.remove();
  };
}
