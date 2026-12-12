import {PUBLIC_SITE_URL} from './public-site';
import {appPathname} from './pages-path';
import {resolveAtlasRoute} from './place-route';

let catalogueCameraIds: ReadonlySet<string> = new Set();
/** Reuse the catalogue main.ts already fetched; no extra request or click-time delay. */
export function registerShareCameraIds(ids: Iterable<string>): void {
  catalogueCameraIds = new Set(ids);
}

let heritagePlaces: ReadonlyMap<string, ReadonlySet<string>> = new Map();
let heritageComponents: ReadonlyMap<string, readonly string[]> = new Map();
export function registerShareHeritageSites(sites: Iterable<{id:string;places:readonly {code:string}[]}>): void {
  const rows=Array.from(sites);
  heritagePlaces = new Map(rows.map(site => [site.id, new Set(site.places.map(place => place.code))]));
  heritageComponents = new Map(rows.map(site => [site.id, site.places.map(place => place.code)]));
}

/** Never expose a preview origin, arbitrary query strings, or unrelated Pages paths. */
export function publicShareUrl(current: URL = new URL(window.location.href)): string {
  const site = new URL(PUBLIC_SITE_URL);
  const onPublicHost = current.origin === site.origin && !current.username && !current.password;
  const withinPublicBase = current.pathname === site.pathname.slice(0, -1) || current.pathname.startsWith(site.pathname);
  if (onPublicHost && !withinPublicBase) return site.href;
  // Explicit public-base stripping also works in a localhost/root-base test or preview.
  const pathname = appPathname(appPathname(current.pathname, site.pathname));
  const route = resolveAtlasRoute(pathname, current.searchParams);
  const parts: string[] = [];
  if (route.kind === 'missing') return site.href;
  if (route.kind === 'place') parts.push('places', route.pref.code);
  if (route.kind === 'map') parts.push('map', route.region);
  if (route.kind === 'prefecture-map') parts.push('prefecture-map');
  if (route.kind === 'heritage') parts.push('heritage', '');
  if (route.kind === 'mascots') parts.push('mascots', '');
  const shared = new URL(parts.join('/'), site);
  if ((route.kind === 'map' || route.kind === 'prefecture-map') && route.pref) shared.searchParams.set('pref', route.pref.code);
  if (route.kind === 'heritage') {
    const id = current.searchParams.get('site'), pref = current.searchParams.get('pref');
    if (id && heritagePlaces.has(id)) {
      shared.searchParams.set('site', id);
      if (pref && heritagePlaces.get(id)!.has(pref)) {
        shared.searchParams.set('pref', pref);
        const component=current.searchParams.get('place');
        if(component&&/^\d+$/.test(component)&&heritageComponents.get(id)?.[Number(component)]===pref)shared.searchParams.set('place',component);
      }
    }
  }
  const heritageFragment = /^#world-heritage-(\d+)$/.exec(current.hash)?.[1];
  if (route.kind === 'place' && heritageFragment && heritagePlaces.get(heritageFragment)?.has(route.pref.code)) shared.hash = current.hash;
  // Camera IDs are public catalogue identifiers; never retain free-text q/find searches.
  const camera = current.searchParams.get('camera');
  if (route.kind === 'map' && camera && catalogueCameraIds.has(camera)) shared.searchParams.set('camera', camera);
  const area = current.searchParams.get('area');
  if (area && ['north', 'kanto', 'chubu', 'kansai', 'chugoku', 'shikoku', 'kyushu'].includes(area)) shared.searchParams.set('area', area);
  if (['#regions', '#main'].includes(current.hash)) shared.hash = current.hash;
  return shared.href;
}
export function homepageShareUrl(): string {
  return new URL(PUBLIC_SITE_URL).href;
}

export const shareButtonMarkup = `<button type="button" class="share-trigger" aria-label="分享這一頁" aria-haspopup="dialog"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/></svg><span>分享</span></button>`;
export const shareHomeButtonMarkup = `<button type="button" class="share-home-trigger" aria-label="分享網站首頁" aria-haspopup="dialog"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6"/></svg><span>分享首頁</span></button>`;

/** All clipboard and outward navigation actions have their own user click. */
export function bindSiteShare(
  trigger: HTMLButtonElement,
  beforeOpen: () => void = () => {},
  options: {url?: () => string; dialogTitle?: string; shareTitle?: string; dialogId?: string} = {},
): void {
  const dialogTitle = options.dialogTitle ?? '分享這一頁';
  const dialogId = options.dialogId ?? 'share-page';
  const status = document.createElement('p');
  status.className = 'share-announcement';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  document.body.append(status);
  let pending = false;
  let dialog: HTMLDialogElement | undefined;
  const showFallback = (title: string, url: string, failed: boolean) => {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'share-dialog';
      dialog.setAttribute('aria-labelledby', `${dialogId}-title`);
      dialog.innerHTML = `<div class="share-dialog-inner"><div class="share-dialog-heading"><h2 id="${dialogId}-title">${dialogTitle}</h2><button type="button" class="share-close">關閉</button></div><p class="share-explanation"></p><div class="share-actions"><a class="share-whatsapp" target="_blank" rel="noopener noreferrer">用 WhatsApp 分享</a><button type="button" class="share-copy">複製連結</button></div><label for="${dialogId}-url">公開連結（也可長按或選取後複製）</label><textarea id="${dialogId}-url" class="share-url" rows="3" readonly spellcheck="false"></textarea><p class="share-copy-status" role="status" aria-live="polite" aria-atomic="true"></p></div>`;
      document.body.append(dialog);
      dialog.querySelector<HTMLButtonElement>('.share-close')!.addEventListener('click', () => dialog!.close());
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog!.close(); });
      dialog.addEventListener('close', () => {
        const navigation = trigger.closest<HTMLElement>('.nav-row');
        if (navigation?.hidden) {
          document.querySelector<HTMLButtonElement>('.home-menu-trigger,.map-menu-trigger')?.focus();
          return;
        }
        trigger.focus();
      });
      const field = dialog.querySelector<HTMLTextAreaElement>('.share-url')!;
      field.addEventListener('click', () => field.select());
      dialog.querySelector<HTMLButtonElement>('.share-copy')!.addEventListener('click', async () => {
        const copy = dialog!.querySelector<HTMLButtonElement>('.share-copy')!;
        const feedback = dialog!.querySelector<HTMLElement>('.share-copy-status')!;
        copy.disabled = true;
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
          await navigator.clipboard.writeText(field.value);
          feedback.textContent = '已複製連結。可貼到訊息中分享。';
        } catch {
          field.focus();
          field.select();
          field.setSelectionRange(0, field.value.length);
          feedback.textContent = '未能自動複製。連結已選取，請長按連結或按 Ctrl+C（Mac：⌘C）手動複製。';
        } finally {
          copy.disabled = false;
        }
      });
    }
    dialog.querySelector<HTMLElement>('.share-explanation')!.textContent = failed
      ? '系統分享未能開啟。你可以選用 WhatsApp，或複製公開連結。'
      : '選用 WhatsApp，或複製公開連結。訊息須由你確認後送出。';
    dialog.querySelector<HTMLAnchorElement>('.share-whatsapp')!.href = `https://wa.me/?text=${encodeURIComponent(title + '\n' + url)}`;
    dialog.querySelector<HTMLTextAreaElement>('.share-url')!.value = url;
    dialog.querySelector<HTMLElement>('.share-copy-status')!.textContent = '';
    dialog.showModal();
  };
  trigger.addEventListener('click', async () => {
    if (pending) return;
    beforeOpen();
    status.textContent = '';
    const url = (options.url ?? publicShareUrl)();
    const title = options.shareTitle ?? (document.title || '日本在望');
    if (typeof navigator.share !== 'function') {
      showFallback(title, url, false);
      return;
    }
    pending = true;
    trigger.disabled = true;
    try {
      // Called directly within the click: preserve browser transient user activation.
      await navigator.share({title, url});
      status.textContent = '已交給系統分享。';
    } catch (error) {
      if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') {
        status.textContent = '已取消分享。';
      } else {
        showFallback(title, url, true);
      }
    } finally {
      pending = false;
      trigger.disabled = false;
    }
  });
}
