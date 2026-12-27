// @vitest-environment jsdom
import {existsSync, readFileSync} from 'node:fs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

// Stable logic fixture: metadata/source verification below uses the real module.
vi.mock('../src/seasonal-photos', () => ({seasonalPhotos:[
  {label:'東京都・新宿歌舞伎町',desktop:'/photos/hero-shinjuku.webp',mobile:'/photos/hero-shinjuku-sm.webp',position:'50% 56%',season:null},
  {label:'山梨縣・富士吉田本町通',desktop:'/photos/hero-honcho.webp',mobile:'/photos/hero-honcho-sm.webp',position:'50% 54%',season:null},
  {label:'春櫻一',desktop:'/photos/tohoku.webp',mobile:'/photos/tohoku.webp',position:'50% 50%',season:'spring',fuji:true},
  {label:'春櫻二',desktop:'/photos/tohoku.webp',mobile:'/photos/tohoku.webp',position:'50% 52%',season:'spring'},
  {label:'夏日溪谷',desktop:'/photos/shikoku.webp',mobile:'/photos/shikoku.webp',position:'50% 50%',season:'summer',fuji:true},
  {label:'冬季雪原',desktop:'/photos/hokkaido.webp',mobile:'/photos/hokkaido.webp',position:'50% 50%',season:'winter',fuji:true},
  // Deliberately literal text to verify DOM-safe captions, not an actual source.
  {label:'<img src=x onerror=alert(1)>',desktop:'/photos/test-autumn.webp',mobile:'/photos/test-autumn.webp',position:'50% 50%',season:'autumn',fuji:true}
]}));
vi.mock('../src/memory', () => ({
  getGalleryPreferences:vi.fn(() => ({season:'all',paused:false})),
  saveGallerySeason:vi.fn(), saveGalleryPaused:vi.fn()
}));
import {seasonalPhotos} from '../src/seasonal-photos';
import {getGalleryPreferences,saveGallerySeason,saveGalleryPaused} from '../src/memory';
import {mountStreetGallery, unmountStreetGallery, STREET_GALLERY_INTERVAL_MS} from '../src/street-gallery';

class Observer {
  static instances:Observer[] = [];
  disconnect = vi.fn();
  observe = vi.fn();
  constructor(private callback:IntersectionObserverCallback) { Observer.instances.push(this); }
  show(scene:HTMLElement, isIntersecting:boolean):void {
    this.callback([{target:scene,isIntersecting} as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}
let scene:HTMLElement;
let motion:MediaQueryList;
const current = () => scene.querySelector('.photo-switch b')!.textContent;
const total = () => scene.querySelector('.photo-total')!.textContent;
const next = () => scene.querySelector<HTMLButtonElement>('[data-shift="1"]')!.click();
const toggle = () => scene.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!.click();
function season(value:string):void {
  const select = scene.querySelector<HTMLSelectElement>('[data-gallery-season]')!;
  select.value = value;
  select.dispatchEvent(new Event('change', {bubbles:true}));
}
function setReduced(matches:boolean):void {
  Object.defineProperty(motion, 'matches', {configurable:true,value:matches});
  motion.dispatchEvent(new Event('change'));
}
function setHidden(hidden:boolean):void {
  Object.defineProperty(document, 'hidden', {configurable:true,value:hidden});
  document.dispatchEvent(new Event('visibilitychange'));
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.mocked(getGalleryPreferences).mockReturnValue({season:'all',paused:false});
  Object.defineProperty(document, 'hidden', {configurable:true,value:false});
  motion = Object.assign(new window.EventTarget(), {matches:false,media:'(prefers-reduced-motion: reduce)'}) as MediaQueryList;
  vi.stubGlobal('matchMedia', vi.fn(() => motion));
  Observer.instances = [];
  vi.stubGlobal('IntersectionObserver', Observer);
  document.body.innerHTML = `<section class="hero-scene">
    <div class="hero-picture" aria-hidden="true"></div>
    <span class="photo-place"><svg></svg><span></span></span>
    <span class="gallery-season-caption" hidden aria-hidden="true"></span>
    <span class="gallery-count-mobile" hidden aria-hidden="true"></span>
    <div class="photo-switch"><button data-shift="-1"><svg></svg></button><span aria-live="polite"><b></b>/<span class="photo-total"></span></span><button data-shift="1"><svg></svg></button></div>
    <select data-gallery-season><option value="all">四季漫遊</option><option value="spring">春</option><option value="summer">夏</option><option value="autumn">秋</option><option value="winter">冬</option><option value="fuji">富士山</option></select>
    <button data-gallery-toggle><svg><path class="gallery-toggle-play"></path><path class="gallery-toggle-pause"></path></svg></button>
    <span class="external-state" data-gallery-state></span>
  </section>`;
  scene = document.querySelector('section')!;
});
afterEach(() => {
  unmountStreetGallery(scene);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('street photography carousel', () => {
  it('keeps shinjuku first and honcho second with original responsive URLs and percentage positions', () => {
    mountStreetGallery(scene);
    const picture = scene.querySelector<HTMLElement>('.hero-picture')!;
    expect(current()).toBe('01');
    expect(total()).toBe('07');
    expect(picture.style.getPropertyValue('--hero-desktop')).toBe("url('/photos/hero-shinjuku.webp')");
    expect(picture.style.getPropertyValue('--hero-mobile')).toBe("url('/photos/hero-shinjuku-sm.webp')");
    expect(picture.style.backgroundPosition).toBe('50% 56%');
    next();
    expect(current()).toBe('02');
    expect(scene.querySelector('.photo-place span')!.textContent).toContain('富士吉田');
    expect(picture.style.getPropertyValue('--hero-mobile')).toContain('hero-honcho-sm.webp');
    expect(picture.style.backgroundPosition).toBe('50% 54%');
    expect(scene.querySelector('.gallery-count-mobile')!.textContent).toBe('02/07');
    expect(scene.querySelector('.photo-note')).toBeNull();
  });
  it('advances after 7.8 seconds, not before, and wraps in both directions', () => {
    mountStreetGallery(scene);
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS - 1);
    expect(current()).toBe('01');
    vi.advanceTimersByTime(1);
    expect(current()).toBe('02');
    scene.querySelector<HTMLButtonElement>('[data-shift="-1"]')!.click();
    scene.querySelector<HTMLButtonElement>('[data-shift="-1"]')!.click();
    expect(current()).toBe('07');
    next();
    expect(current()).toBe('01');
  });
  it('pauses after manual selection, preserves propagation and explicitly restarts', () => {
    const clicked = vi.fn();
    scene.addEventListener('click', clicked);
    mountStreetGallery(scene);
    next();
    expect(clicked).toHaveBeenCalledOnce();
    expect(scene.dataset.galleryPlaying).toBe('false');
    expect(scene.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!.dataset.galleryAction).toBe('play');
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS * 3);
    expect(current()).toBe('02');
    toggle();
    expect(scene.querySelector('[data-gallery-toggle]')!.getAttribute('aria-label')).toBe('暫停輪播');
    expect(scene.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!.dataset.galleryAction).toBe('pause');
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('03');
    toggle();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('filters seasons, counts within each season, excludes null-only photographs, and restarts within the filter', () => {
    mountStreetGallery(scene);
    season('spring');
    expect(current()).toBe('01');
    expect(total()).toBe('02');
    expect(scene.querySelector('.photo-place span')!.textContent).toBe('春櫻一');
    expect(scene.dataset.galleryPlaying).toBe('false');
    next();
    expect(current()).toBe('02');
    next();
    expect(current()).toBe('01');
    toggle();
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('02');
    for (const value of ['summer','autumn','winter']) {
      season(value);
      expect(current()).toBe('01');
      expect(total()).toBe('01');
      expect(scene.dataset.galleryPlaying).toBe('false');
    }
    season('all');
    expect(current()).toBe('01');
    expect(total()).toBe('07');
    expect(scene.querySelector('.photo-place span')!.textContent).toContain('新宿');
  });
  it('does not pass a photo caption through innerHTML', () => {
    mountStreetGallery(scene);
    season('autumn');
    expect(scene.querySelector('.photo-place span')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(scene.querySelector('.photo-place img')).toBeNull();
  });
  it('returns an empty season to the previous selection without borrowing another seasonal image', () => {
    const autumn = seasonalPhotos.splice(6, 1)[0];
    try {
      mountStreetGallery(scene);
      season('spring');
      season('autumn');
      expect(scene.querySelector<HTMLSelectElement>('[data-gallery-season]')!.value).toBe('spring');
      expect(total()).toBe('02');
      expect(scene.querySelector('.photo-place span')!.textContent).toBe('春櫻一');
    } finally { seasonalPhotos.push(autumn); }
  });
  it('defaults to paused for reduced motion, permits explicit play, and never adds fade layers while reduced', () => {
    Object.defineProperty(window, 'innerWidth', {configurable:true,value:375});
    setReduced(true);
    mountStreetGallery(scene);
    expect(vi.getTimerCount()).toBe(0);
    expect(scene.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!.dataset.galleryAction).toBe('play');
    toggle();
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('02');
    expect(scene.querySelector('.gallery-layer')).toBeNull();
    setReduced(false);
    next();
    expect(scene.querySelector('.gallery-layer')).not.toBeNull();
    toggle();
    setReduced(true);
    expect(scene.querySelector('.gallery-layer')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('suspends background tabs and offscreen scenes, with a fresh interval on return', () => {
    mountStreetGallery(scene);
    vi.advanceTimersByTime(3000);
    setHidden(true);
    expect(scene.querySelector('.external-state')!.textContent).toBe('分頁背景暫停');
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(20000);
    setHidden(false);
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS - 1);
    expect(current()).toBe('01');
    vi.advanceTimersByTime(1);
    expect(current()).toBe('02');
    Observer.instances[0].show(scene, false);
    expect(scene.querySelector('.external-state')!.textContent).toBe('離開畫面暫停');
    expect(vi.getTimerCount()).toBe(0);
    Observer.instances[0].show(scene, true);
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('03');
    next();
    setHidden(true); setHidden(false);
    Observer.instances[0].show(scene, false); Observer.instances[0].show(scene, true);
    expect(vi.getTimerCount()).toBe(0); // A manual pause must not be undone.
  });
  it('suspends pagehide and resumes pageshow without losing the selected image', () => {
    mountStreetGallery(scene);
    window.dispatchEvent(new Event('pagehide'));
    expect(vi.getTimerCount()).toBe(0);
    window.dispatchEvent(new Event('pageshow'));
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('02');
  });
  it('pauses keyboard focus until explicit play, without swallowing a pointer Pause click', () => {
    mountStreetGallery(scene);
    scene.querySelector<HTMLSelectElement>('select')!.focus();
    expect(scene.dataset.galleryPlaying).toBe('false');
    vi.advanceTimersByTime(0); // jsdom schedules selectionchange on focus.
    expect(vi.getTimerCount()).toBe(0);
    scene.querySelector<HTMLSelectElement>('select')!.blur();
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);
    toggle();
    const button = scene.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!;
    button.dispatchEvent(new Event('pointerdown', {bubbles:true}));
    button.focus();
    button.dispatchEvent(new Event('pointerup', {bubbles:true}));
    button.click();
    expect(scene.dataset.galleryPlaying).toBe('false');
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);
    button.blur();
    toggle();
    button.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab',bubbles:true}));
    button.focus();
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);
    button.click();
    expect(scene.dataset.galleryPlaying).toBe('true');
  });
  it('only creates the outgoing layer on change, preserves its position, and adds no image/preload nodes', () => {
    mountStreetGallery(scene);
    expect(scene.querySelector('.gallery-layer')).toBeNull();
    expect(scene.querySelector('img, link[rel="preload"], iframe')).toBeNull();
    next();
    const outgoing = scene.querySelector<HTMLElement>('.gallery-layer')!;
    expect(outgoing.style.getPropertyValue('--hero-desktop')).toContain('hero-shinjuku.webp');
    expect(outgoing.style.backgroundPosition).toBe('50% 56%');
    next();
    expect(scene.querySelectorAll('.gallery-layer')).toHaveLength(1);
    scene.querySelector('.gallery-layer')!.dispatchEvent(new Event('animationend'));
    expect(scene.querySelector('.gallery-layer')).toBeNull();
  });
  it('is idempotent, cleans up observers/listeners/timers, and also cleans up on document removal', async () => {
    mountStreetGallery(scene);
    mountStreetGallery(scene);
    expect(Observer.instances[0].disconnect).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(1);
    next();
    expect(current()).toBe('02');
    toggle();
    scene.remove();
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(0);
    expect(Observer.instances[1].disconnect).toHaveBeenCalledOnce();
    toggle();
    expect(vi.getTimerCount()).toBe(0);
    document.body.append(scene);
    mountStreetGallery(scene);
    unmountStreetGallery(scene);
    expect(vi.getTimerCount()).toBe(0);
    next();
    expect(current()).toBe('01');
  });
  it('does not require optional captions, controls, count or observer APIs', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('matchMedia', undefined);
    scene.replaceChildren(Object.assign(document.createElement('div'), {className:'hero-picture'}));
    expect(() => mountStreetGallery(scene)).not.toThrow();
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(scene.querySelector<HTMLElement>('.hero-picture')!.style.getPropertyValue('--hero-desktop')).toContain('hero-honcho.webp');
  });
  it('handles a detached initial mount and starts only after attachment', async () => {
    scene.remove();
    mountStreetGallery(scene);
    expect(vi.getTimerCount()).toBe(0);
    document.body.append(scene);
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(1);
  });
  it('restores a chosen season and pause preference, with reduced motion taking priority', () => {
    vi.mocked(getGalleryPreferences).mockReturnValue({season:'spring',paused:true});
    mountStreetGallery(scene);
    expect(total()).toBe('02');
    expect(scene.querySelector('.photo-place span')!.textContent).toBe('春櫻一');
    expect(scene.querySelector<HTMLSelectElement>('select')!.value).toBe('spring');
    expect(scene.dataset.galleryPlaying).toBe('false');
    expect(saveGalleryPaused).not.toHaveBeenCalled();
    expect(saveGallerySeason).not.toHaveBeenCalled();
    vi.mocked(getGalleryPreferences).mockReturnValue({season:'spring',paused:false});
    Object.defineProperty(window, 'innerWidth', {configurable:true,value:375});
    setReduced(true);
    mountStreetGallery(scene);
    expect(scene.dataset.galleryPlaying).toBe('false');
  });
  it('writes only explicit season and toggle choices, not manual/environmental pauses', () => {
    mountStreetGallery(scene);
    next();
    setHidden(true); setHidden(false);
    setReduced(true); setReduced(false);
    scene.querySelector<HTMLSelectElement>('select')!.focus();
    expect(saveGalleryPaused).not.toHaveBeenCalled();
    expect(saveGallerySeason).not.toHaveBeenCalled();
    season('spring');
    expect(saveGallerySeason).toHaveBeenLastCalledWith('spring');
    expect(saveGalleryPaused).not.toHaveBeenCalled();
    toggle();
    expect(saveGalleryPaused).toHaveBeenLastCalledWith(false);
    toggle();
    expect(saveGalleryPaused).toHaveBeenLastCalledWith(true);
    expect(saveGalleryPaused).toHaveBeenCalledTimes(2);
  });
  it('filters the Fuji theme in source order and adds only reliable seasonal prefixes', () => {
    mountStreetGallery(scene);
    expect(scene.querySelector('.gallery-season-caption')!.textContent).toBe('');
    season('fuji');
    expect(total()).toBe('04');
    expect(current()).toBe('01');
    expect(saveGallerySeason).toHaveBeenLastCalledWith('fuji');
    expect(scene.querySelector('.gallery-season-caption')!.textContent).toBe('春景・');
    next();
    expect(scene.querySelector('.gallery-season-caption')!.textContent).toBe('夏景・');
    next();
    expect(scene.querySelector('.gallery-season-caption')!.textContent).toBe('冬景・');
    next();
    expect(scene.querySelector('.gallery-season-caption')!.textContent).toBe('秋景・');
    toggle();
    vi.advanceTimersByTime(STREET_GALLERY_INTERVAL_MS);
    expect(current()).toBe('01');
    vi.mocked(getGalleryPreferences).mockReturnValue({season:'fuji',paused:false});
    mountStreetGallery(scene);
    expect(total()).toBe('04');
  });
  it('does not leave an uncleanable listener on incomplete matchMedia stubs', async () => {
    const add = vi.fn();
    vi.stubGlobal('matchMedia', () => ({matches:false,addEventListener:add}));
    mountStreetGallery(scene);
    expect(add).not.toHaveBeenCalled();
    scene.remove();
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('real metadata retains existing hero assets and documented regional locations', async () => {
    const actual = await vi.importActual<typeof import('../src/seasonal-photos')>('../src/seasonal-photos');
    const [shinjuku, honcho] = actual.seasonalPhotos;
    expect(shinjuku.desktop).toBe('/photos/hero-shinjuku.webp');
    expect(honcho.desktop).toBe('/photos/hero-honcho.webp');
    expect(shinjuku.mobile).toBe('/photos/hero-shinjuku-sm.webp');
    expect(honcho.mobile).toBe('/photos/hero-honcho-sm.webp');
    const regionalCredits = readFileSync('docs/photo-credits.md', 'utf8');
    for (const file of ['hokkaido','tohoku','chubu','shikoku']) {
      expect(regionalCredits).toContain(`${file}.webp`);
      expect(existsSync(`public/photos/${file}.webp`)).toBe(true);
    }
    const heroCredits = readFileSync('photo-credits.html', 'utf8');
    expect(heroCredits).toContain('新宿歌舞伎町');
    expect(heroCredits).toContain('富士吉田');
  });
});
