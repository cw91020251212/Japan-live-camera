import {seasonalPhotos} from './seasonal-photos';
import {getGalleryPreferences, saveGallerySeason, saveGalleryPaused} from './memory';

export const STREET_GALLERY_INTERVAL_MS = 7800;
const mounted = new WeakMap<HTMLElement, () => void>();
const seasons = ['all', 'spring', 'summer', 'autumn', 'winter', 'fuji'] as const;
type Season = typeof seasons[number];
const seasonLabels = {spring:'春景・',summer:'夏景・',autumn:'秋景・',winter:'冬景・'} as const;
const selectPhotos = (season:Season) => seasonalPhotos.filter(photo => season === 'all' || (season === 'fuji' ? photo.fuji === true : photo.season === season));

/** Call before replacing a mounted scene; document removal also cleans up. */
export function unmountStreetGallery(scene:HTMLElement):void {
  mounted.get(scene)?.();
}

/**
 * .hero-picture stays the current image, with --hero-desktop/mobile and an
 * inline percentage background-position. No preloading or explicit Image fetch.
 * Optional CSS contract (do not change the parent's positioning):
 * .gallery-layer { position:absolute; inset:0; pointer-events:none;
 *   background-image:var(--hero-desktop); background-size:cover;
 *   animation:street-gallery-out 1.2s ease-in-out forwards; }
 * @keyframes street-gallery-out { from { opacity:1 } to { opacity:0 } }
 * At the SAME mobile breakpoint as .hero-picture:
 * .gallery-layer { background-image:var(--hero-mobile); }
 * Under prefers-reduced-motion:reduce: .gallery-layer { display:none; }
 * One outgoing layer holds the PREVIOUS image over the current background,
 * with its own previous position. Without this CSS, switching is immediate.
 * Integration must remove the old home.ts [data-shift] onclick handlers.
 */
export function mountStreetGallery(scene:HTMLElement):void {
  unmountStreetGallery(scene);
  const picture = scene.querySelector<HTMLElement>('.hero-picture');
  if (!picture || !seasonalPhotos.length) return;
  const doc = scene.ownerDocument, view = doc.defaultView;
  if (!view) return;
  const win = view;
  const media = typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  const narrowScreen = win.innerWidth < 930;
  const preferences = getGalleryPreferences();
  let selectedSeason:Season = 'all';
  let photos = seasonalPhotos.filter(() => true);
  if (preferences.season !== 'all') {
    const initial = selectPhotos(preferences.season);
    if (initial.length) { selectedSeason = preferences.season; photos = initial; }
  }
  let index = 0;
  // Reduced motion only disables the transition effect; it must not override
  // the user's saved play/pause preference or make desktop start paused.
  let wantsPlay = !preferences.paused && !(narrowScreen && media?.matches);
  let inView = true, pageSuspended = false, disposed = false;
  let timer:number|undefined;
  let layer:HTMLElement|undefined;
  let pointerFocus = false;
  const listeners:(()=>void)[] = [];
  function listen(target:EventTarget, name:string, handler:EventListener):void {
    // Some test/browser adapters supply only half of EventTarget's contract.
    if (typeof target.addEventListener !== 'function' || typeof target.removeEventListener !== 'function') return;
    const remove = target.removeEventListener.bind(target);
    target.addEventListener(name, handler);
    listeners.push(() => remove(name, handler));
  }
  const active = () => wantsPlay && !doc.hidden && !pageSuspended && inView && scene.isConnected;
  const clearTimer = () => { if (timer !== undefined) win.clearTimeout(timer); timer = undefined; };
  const removeLayer = () => { layer?.remove(); layer = undefined; };
  function status():void {
    const playing = active();
    scene.dataset.galleryPlaying = String(playing);
    const text = !wantsPlay ? '已暫停' : doc.hidden || pageSuspended ? '分頁背景暫停' : !inView ? '離開畫面暫停' : '自動播放中';
    scene.querySelectorAll<HTMLElement>('[data-gallery-state]').forEach(node => {
      node.textContent = node.closest('[data-gallery-toggle]') ? (wantsPlay ? '暫停' : '播放') : text;
    });
    scene.querySelectorAll<HTMLElement>('[data-gallery-toggle]').forEach(button => {
      const action = wantsPlay ? '暫停輪播' : '播放輪播';
      button.setAttribute('aria-label', action);
      button.setAttribute('title', action);
      button.setAttribute('aria-pressed', String(wantsPlay));
      button.dataset.galleryAction = wantsPlay ? 'pause' : 'play';
    });
    // Automatic changes should not repeatedly interrupt a screen reader.
    const live = playing ? 'off' : 'polite';
    scene.querySelector('.photo-switch b')?.parentElement?.setAttribute('aria-live', live);
    scene.querySelector('.photo-place')?.setAttribute('aria-live', live);
  }
  function schedule():void {
    clearTimer();
    status();
    if (disposed || !active()) return;
    timer = win.setTimeout(() => {
      timer = undefined;
      if (!scene.isConnected) { cleanup(); return; }
      if (active()) render(index + 1, true);
      schedule();
    }, STREET_GALLERY_INTERVAL_MS);
  }
  function render(next:number, fade:boolean):void {
    removeLayer();
    if (fade && !media?.matches) {
      layer = doc.createElement('div');
      layer.className = 'gallery-layer';
      layer.setAttribute('aria-hidden', 'true');
      layer.style.setProperty('--hero-desktop', picture!.style.getPropertyValue('--hero-desktop'));
      layer.style.setProperty('--hero-mobile', picture!.style.getPropertyValue('--hero-mobile'));
      layer.style.backgroundPosition = picture!.style.backgroundPosition;
      const outgoing = layer;
      outgoing.addEventListener('animationend', () => {
        outgoing.remove();
        if (layer === outgoing) layer = undefined;
      }, {once:true});
      picture!.append(outgoing);
    }
    index = (next + photos.length) % photos.length;
    const photo = photos[index];
    picture!.style.setProperty('--hero-desktop', `url('${photo.desktop}')`);
    picture!.style.setProperty('--hero-mobile', `url('${photo.mobile}')`);
    picture!.style.backgroundPosition = photo.position;
    const place = scene.querySelector('.photo-place span');
    if (place) place.textContent = photo.label;
    scene.querySelectorAll('.gallery-season-caption').forEach(node => { node.textContent = photo.season ? seasonLabels[photo.season] : ''; });
    const number = scene.querySelector('.photo-switch b');
    if (number) number.textContent = String(index + 1).padStart(2, '0');
    const total = String(photos.length).padStart(2, '0');
    scene.querySelectorAll('.photo-switch .photo-total').forEach(node => { node.textContent = total; });
    scene.querySelectorAll('.gallery-count-mobile').forEach(count => { count.textContent = `${String(index + 1).padStart(2, '0')}/${total}`; });
  }
  function pause():void { wantsPlay = false; schedule(); }
  listen(scene, 'click', event => {
    const target = event.target;
    if (!(target instanceof win.Element)) return;
    const button = target.closest<HTMLElement>('[data-shift], [data-gallery-toggle]');
    if (!button || !scene.contains(button)) return;
    if (button.hasAttribute('data-gallery-toggle')) {
      wantsPlay = !wantsPlay;
      saveGalleryPaused(!wantsPlay);
      schedule();
      return; // Neither preventDefault nor stopPropagation: native click works.
    }
    const shift = button.dataset.shift;
    if (shift !== '-1' && shift !== '1') return;
    pause();
    render(index + Number(shift), true);
  });
  listen(scene, 'change', event => {
    const target = event.target;
    if (!(target instanceof win.HTMLSelectElement) || !target.matches('[data-gallery-season]')) return;
    if (!seasons.includes(target.value as Season)) return;
    const season = target.value as Season;
    const subset = selectPhotos(season);
    // An unprovided season never borrows a photograph from another season.
    if (!subset.length) { target.value = selectedSeason; pause(); return; }
    selectedSeason = season;
    photos = subset;
    saveGallerySeason(season);
    pause();
    render(0, true);
  });
  // Pointer focus on Pause must not pause first and accidentally restart on click.
  listen(scene, 'pointerdown', () => { pointerFocus = true; });
  listen(scene, 'pointerup', () => { pointerFocus = false; });
  listen(scene, 'pointercancel', () => { pointerFocus = false; });
  listen(scene, 'keydown', () => { pointerFocus = false; });
  listen(scene, 'focusin', event => {
    const target = event.target;
    if (pointerFocus && target instanceof win.Element && target.closest('[data-gallery-toggle]')) return;
    pause();
  });
  listen(doc, 'visibilitychange', () => schedule());
  listen(win, 'pagehide', () => { pageSuspended = true; schedule(); });
  listen(win, 'pageshow', () => { pageSuspended = false; schedule(); });
  const onMotion:EventListener = () => {
    if (media?.matches) {
      removeLayer();
      if (narrowScreen) wantsPlay = false;
    }
    schedule();
  };
  if (media && typeof media.addEventListener === 'function') listen(media, 'change', onMotion);
  else if (media && typeof media.addListener === 'function' && typeof media.removeListener === 'function') {
    media.addListener(onMotion);
    const remove = media.removeListener.bind(media);
    listeners.push(() => remove(onMotion));
  }
  const intersection = typeof win.IntersectionObserver === 'function' ? new win.IntersectionObserver(entries => {
    const entry = entries.find(item => item.target === scene);
    if (entry) { inView = entry.isIntersecting; schedule(); }
  }) : undefined;
  intersection?.observe(scene);
  // Also supports mounting before insertion; no timer until the scene is attached.
  let watchingSubtree = false;
  const watchRemoval = () => {
    removal.disconnect();
    if (scene.isConnected) {
      watchingSubtree = false;
      for (let node: Node | null = scene.parentNode; node; node = node.parentNode) {
        removal.observe(node, {childList:true});
        if (node === doc.documentElement) break;
      }
    } else {
      watchingSubtree = true;
      removal.observe(doc.documentElement, {childList:true, subtree:true});
    }
  };
  const removal = new win.MutationObserver(() => {
    if (!scene.isConnected) cleanup();
    else {
      if (watchingSubtree) watchRemoval();
      if (timer === undefined && active()) schedule();
    }
  });
  watchRemoval();
  function cleanup():void {
    if (disposed) return;
    disposed = true;
    clearTimer();
    removeLayer();
    intersection?.disconnect();
    removal.disconnect();
    listeners.forEach(remove => remove());
    scene.dataset.galleryPlaying = 'false';
    mounted.delete(scene);
  }
  mounted.set(scene, cleanup);
  scene.querySelectorAll<HTMLSelectElement>('[data-gallery-season]').forEach(select => { select.value = selectedSeason; });
  render(0, false);
  schedule();
}
