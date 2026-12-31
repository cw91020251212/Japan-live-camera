import './photo-lightbox.css';

const EXCLUDED_ANCESTORS = [
  '.site-header', 'nav', 'button', '[role="button"]', 'svg', 'video', '.brand', '.logo', '.site-logo', '[class*="logo"]', '[class*="icon"]',
  '.leaflet-container', '.maplibregl-map', '.wh-map-frame', '.castle-map-frame',
  '.mt-map-frame', '.hm-map-frame', '.pa-sheet',
  '.map-cluster-preview', '.video-preview', '.yt-poster', '.featured-cover', '.featured-video', '.photo-lightbox',
].join(',');
const EXCLUDED_IMAGE = '.logo,.site-logo,[class*="logo"],[class*="icon"]';
const MAP_POPUP_PHOTO = '.ma-pin-thumbnail,.wh-popup-thumbnail,.cm-popup-thumbnail,.mt-popup-thumbnail';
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
  const mapPopupPhoto = image.matches(MAP_POPUP_PHOTO) && Boolean(image.closest('.leaflet-popup, .mt-map-popup'));
  const detailPoster = Boolean(image.closest('.ma-map-poster-detail'));
  const heritageDetailPhoto = Boolean(image.closest('.wh-detail-dialog, .wh-selection'));
  // Covers embedded in a mascot story are readable story images as well as parts of play controls.
  const storyVideoCover = Boolean(image.closest('article.lg-item .lg-official-media-load .yt-poster-detail'));
  if (image.parentElement?.closest(EXCLUDED_ANCESTORS) && !storyVideoCover && !mapPopupPhoto && !detailPoster && !heritageDetailPhoto) return false;
  if ((VIDEO_ALT.test(image.alt) || /video|youtube/i.test(image.className)) && !storyVideoCover && !mapPopupPhoto && !detailPoster && !heritageDetailPhoto) return false;
  const figure = image.closest('figure');
  const cameraCard = image.closest<HTMLElement>('article.card.image');
  const declaredPhoto=image.classList.contains('photo')||image.classList.contains('photograph')
    ||image.classList.contains('portrait-photo')||image.dataset.photoLightbox==='true';
  // Most site photos carry a figure and attribution. Also cover standalone editorial
  // photos without making small thumbnails, controls, portraits-as-icons or maps clickable.
  if (!figure && !(cameraCard && image.parentElement === cameraCard) && !declaredPhoto && !storyVideoCover && !mapPopupPhoto) {
    const attrWidth = Number(image.getAttribute('width')) || image.naturalWidth;
    const attrHeight = Number(image.getAttribute('height')) || image.naturalHeight;
    const width = attrWidth || (image.complete ? image.width : 0);
    const height = attrHeight || (image.complete ? image.height : 0);
    if (!(width >= 200 && height >= 120)) return false;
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
  const zoomControls = doc.createElement('div'); zoomControls.className = 'photo-lightbox-controls';
  const zoomOut = doc.createElement('button'); zoomOut.type = 'button'; zoomOut.setAttribute('aria-label', '縮小照片'); zoomOut.textContent = '−';
  const zoomStatus = doc.createElement('span'); zoomStatus.className = 'photo-lightbox-zoom-status'; zoomStatus.setAttribute('aria-live', 'polite');
  const zoomIn = doc.createElement('button'); zoomIn.type = 'button'; zoomIn.setAttribute('aria-label', '放大照片'); zoomIn.textContent = '+';
  const zoomFit = doc.createElement('button'); zoomFit.type = 'button'; zoomFit.className = 'photo-lightbox-fit'; zoomFit.textContent = '適合畫面';
  zoomControls.append(zoomOut, zoomStatus, zoomIn, zoomFit);
  const close = doc.createElement('button'); close.type = 'button'; close.className = 'photo-lightbox-close';
  close.setAttribute('aria-label', '關閉照片'); close.innerHTML = '<span aria-hidden="true">×</span>';
  const figure = doc.createElement('figure'); figure.className = 'photo-lightbox-figure';
  const stage = doc.createElement('div'); stage.className = 'photo-lightbox-stage';
  const image = doc.createElement('img'); image.className = 'photo-lightbox-image';
  image.alt = ''; image.decoding = 'async'; image.draggable = false;
  const caption = doc.createElement('figcaption'); caption.className = 'photo-lightbox-caption';
  stage.append(image); figure.append(stage, caption); dialog.append(close, zoomControls, figure); doc.body.append(dialog);
  let zoomScale = 1, offsetX = 0, offsetY = 0;
  let appliedScale = 1;
  let stageMetrics: { stageLeft: number; stageTop: number; stageW: number; stageH: number; imgBaseW: number; imgBaseH: number } | null = null;
  let lastZoomedAttr = '';
  let lastCursor = '';
  let lastZoomText = '';
  let lastTransform = '';
  let activePointer: number | null = null, dragX = 0, dragY = 0, didPan = false, didPinch = false;
  const pointers = new Map<number,{x:number;y:number}>();
  let pinchStartDistance = 0, pinchStartZoom = 1;
  const invalidateMetrics = () => { stageMetrics = null; };
  const readMetrics = () => {
    if (stageMetrics && stageMetrics.stageW > 0 && stageMetrics.imgBaseW > 0) return stageMetrics;
    const stageBox = stage.getBoundingClientRect();
    const imageBox = image.getBoundingClientRect();
    const divisor = appliedScale || 1;
    const metrics = {
      stageLeft: stageBox.left,
      stageTop: stageBox.top,
      stageW: stageBox.width,
      stageH: stageBox.height,
      imgBaseW: imageBox.width / divisor,
      imgBaseH: imageBox.height / divisor,
    };
    if (metrics.stageW > 0 && metrics.stageH > 0 && metrics.imgBaseW > 0 && metrics.imgBaseH > 0) {
      stageMetrics = metrics;
    }
    return metrics;
  };
  const onImageLoad = () => invalidateMetrics();
  image.addEventListener('load', onImageLoad);
  win.addEventListener('resize', invalidateMetrics);
  const pointerDistance = () => {
    const [first,second]=Array.from(pointers.values());
    return first&&second?Math.hypot(second.x-first.x,second.y-first.y):0;
  };
  const renderZoom = () => {
    if (zoomScale === 1) {
      offsetX = 0;
      offsetY = 0;
    } else {
      const metrics = readMetrics();
      const maxX = Math.max(0, (metrics.imgBaseW * zoomScale - metrics.stageW) / 2);
      const maxY = Math.max(0, (metrics.imgBaseH * zoomScale - metrics.stageH) / 2);
      offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
      offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
    }
    const nextTransform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${zoomScale})`;
    if (nextTransform !== lastTransform) {
      lastTransform = nextTransform;
      image.style.transform = nextTransform;
    }
    appliedScale = zoomScale;
    const zoomed = String(zoomScale > 1);
    if (zoomed !== lastZoomedAttr) {
      lastZoomedAttr = zoomed;
      image.dataset.zoomed = zoomed;
    }
    const cursor = zoomScale > 1 ? (activePointer === null ? 'grab' : 'grabbing') : 'zoom-in';
    if (cursor !== lastCursor) {
      lastCursor = cursor;
      image.style.cursor = cursor;
    }
    const zoomText = `${Math.round(zoomScale * 100)}%`;
    if (zoomText !== lastZoomText) {
      lastZoomText = zoomText;
      zoomStatus.textContent = zoomText;
    }
  };
  const setZoom = (next: number, clientX?: number, clientY?: number) => {
    const bounded = Math.max(1, Math.min(4, next));
    if (clientX !== undefined && clientY !== undefined) {
      const metrics = readMetrics();
      const x = clientX - (metrics.stageLeft + metrics.stageW / 2), y = clientY - (metrics.stageTop + metrics.stageH / 2);
      offsetX = x - ((x - offsetX) / zoomScale) * bounded;
      offsetY = y - ((y - offsetY) / zoomScale) * bounded;
    }
    zoomScale = bounded;
    if (zoomScale === 1) offsetX = offsetY = 0;
    renderZoom();
  };
  const resetZoom = () => setZoom(1);

  const restoreFocus = () => {
    if (focusRestored) return;
    focusRestored = true;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  };
  const closeViewer = () => {
    if (!dialog.open && !dialog.hasAttribute('open')) return;
    invalidateMetrics();
    resetZoom();
    image.removeAttribute('src');
    image.alt = '';
    caption.replaceChildren();
    caption.hidden = true;
    if (typeof dialog.close === 'function') {
      dialog.close();
      win.queueMicrotask(restoreFocus);
    } else {
      dialog.removeAttribute('open');
      restoreFocus();
    }
  };
  const openViewer = (source: HTMLImageElement, trigger?: HTMLElement) => {
    const sourceLink = source.closest<HTMLAnchorElement>('a[href]');
    let linkedImage = '';
    try {
      const url = sourceLink && new URL(sourceLink.href, doc.baseURI);
      if (url && IMAGE_FILE.test(url.pathname)) linkedImage = url.href;
    } catch { /* Fall back to the image's original src. */ }
    const src = linkedImage || source.src;
    if (!src) return;
    opener = trigger ?? (source.closest('a[href]') as HTMLElement | null)
      ?? (source.closest('.lg-official-media-load') as HTMLElement | null) ?? source;
    focusRestored = false;
    invalidateMetrics();
    resetZoom();
    image.src = src;
    image.alt = source.alt;
    caption.replaceChildren();
    const copied = copyCaption(source, doc);
    const captionText = copied?.textContent?.trim() ?? '';
    if (copied && captionText && captionText !== source.alt.trim()) caption.append(copied);
    caption.hidden = caption.childNodes.length === 0;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    close.focus({ preventScroll: true });
  };
  const isDetailImage = (source: HTMLImageElement): boolean => Boolean(source.closest('.ma-map-poster-detail, .wh-detail-dialog, .wh-selection'));
  zoomIn.addEventListener('click', () => setZoom(zoomScale * 1.5));
  zoomOut.addEventListener('click', () => setZoom(zoomScale / 1.5));
  zoomFit.addEventListener('click', resetZoom);
  stage.addEventListener('wheel', event => {
    event.preventDefault();
    setZoom(zoomScale * (event.deltaY < 0 ? 1.15 : 1 / 1.15), event.clientX, event.clientY);
  }, {passive:false});
  stage.addEventListener('pointerdown', event => {
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size===2){
      pinchStartDistance=pointerDistance();pinchStartZoom=zoomScale;didPinch=true;activePointer=null;
      event.preventDefault();return;
    }
    if (zoomScale>1){
      activePointer=event.pointerId;dragX=event.clientX;dragY=event.clientY;didPan=false;
      stage.setPointerCapture?.(event.pointerId);renderZoom();event.preventDefault();
    }
  });
  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size>=2&&pinchStartDistance>0){
      setZoom(pinchStartZoom*(pointerDistance()/pinchStartDistance));event.preventDefault();return;
    }
    if (activePointer !== event.pointerId) return;
    const dx = event.clientX - dragX, dy = event.clientY - dragY;
    if (Math.abs(dx) + Math.abs(dy) > 2) didPan = true;
    offsetX += dx; offsetY += dy; dragX = event.clientX; dragY = event.clientY; renderZoom();
  });
  const endPan = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    if (pointers.size<2) pinchStartDistance=0;
    if (activePointer !== event.pointerId) return;
    activePointer=null;renderZoom();
    if (stage.hasPointerCapture?.(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  };
  stage.addEventListener('pointerup', endPan); stage.addEventListener('pointercancel', endPan);
  image.addEventListener('click', () => { if (didPinch||didPan) { didPinch=false;didPan=false;return; } setZoom(zoomScale > 1 ? 1 : 2); });
  const onClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target instanceof win.Element ? event.target : null;
    const zoom = target?.closest<HTMLButtonElement>('.photo-lightbox-thumbnail-zoom') ?? null;
    const source = (zoom && container.contains(zoom) ? zoomButtonSources.get(zoom) : undefined) ?? nearestImage(event.target, doc);
    if (!source || !isPhotoImage(source, container)) return;
    if (isDetailImage(source) && (dialog.open || dialog.hasAttribute('open'))) return;
    event.preventDefault(); event.stopPropagation(); openViewer(source, zoom ?? undefined);
  };
  const onDoubleClick = (event: MouseEvent) => {
    const source = nearestImage(event.target, doc);
    if (!source || !isDetailImage(source) || !isPhotoImage(source, container)) return;
    event.preventDefault(); event.stopPropagation();
    if (!dialog.open && !dialog.hasAttribute('open')) openViewer(source);
    setZoom(2, event.clientX, event.clientY);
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
  container.addEventListener('dblclick', onDoubleClick, true);
  container.addEventListener('keydown', onKeydown, true);
  doc.addEventListener('keydown', onDocumentKeydown, true);

  const SKIP_SUBTREE = '.leaflet-tile-pane,.leaflet-marker-pane,.leaflet-shadow-pane,.leaflet-overlay-pane,.leaflet-cameraGeography-pane,.leaflet-cameraGeographyNames-pane,.maplibregl-map,.pa-picker-panel,.mt-picker,.castle-picker-panel,.on-search-options,.wh-site-options,.pb-phrase-list';
  const prepareOne = (img: HTMLImageElement) => {
    if (img.dataset.photoLightboxReady === 'true') return;
    prepareImage(img, container);
    if (img.dataset.photoLightboxReady !== 'true' && !img.complete && !img.getAttribute('width')) {
      img.addEventListener('load', () => prepareImage(img, container), { once: true });
    }
  };
  const shouldSkipNode = (node: Node): boolean => {
    if (node.nodeType !== 1) return true;
    const element = node as Element;
    if (element instanceof win.SVGElement || element.classList.contains('leaflet-tile')) return true;
    return Boolean(element.closest(SKIP_SUBTREE));
  };
  const prepare = (node: Node) => {
    if (shouldSkipNode(node)) return;
    if (node instanceof win.HTMLImageElement) prepareOne(node);
    else if (node instanceof win.Element && node.firstElementChild) node.querySelectorAll('img').forEach(prepareOne);
  };
  container.querySelectorAll('img').forEach(prepareOne);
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
    image.removeEventListener('load', onImageLoad);
    win.removeEventListener('resize', invalidateMetrics);
    container.removeEventListener('click', onClick, true);
    container.removeEventListener('dblclick', onDoubleClick, true);
    container.removeEventListener('keydown', onKeydown, true);
    doc.removeEventListener('keydown', onDocumentKeydown, true);
    closeViewer(); dialog.remove();
  };
}
