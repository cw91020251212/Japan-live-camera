// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {readFileSync, readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {PUBLIC_SITE_URL} from '../src/public-site';
import {appPathname} from '../src/pages-path';
import {resolveAtlasRoute} from '../src/place-route';
import {scopePagesSource} from '../scripts/pages-plugin';
import {bindSiteShare, publicShareUrl, registerShareCameraIds, shareButtonMarkup} from '../src/share-site';

const shareUrl = (path: string) => publicShareUrl(new URL(path, PUBLIC_SITE_URL));
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };
let trigger: HTMLButtonElement;
let clipboard: ReturnType<typeof vi.fn>;
beforeEach(() => {
  document.body.innerHTML = shareButtonMarkup;
  registerShareCameraIds(['live-1', 'tokyo_1']);
  trigger = document.querySelector<HTMLButtonElement>('.share-trigger')!;
  document.title = '東京都・景點與鏡頭｜日本在望';
  history.replaceState(null, '', '/places/13');
  clipboard = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', {clipboard: {writeText: clipboard}});
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('clean public share URLs', () => {
  it('matches the exact bookmarked homepage including its trailing slash', () => {
    expect(publicShareUrl(new URL(PUBLIC_SITE_URL))).toBe(PUBLIC_SITE_URL);
    expect(publicShareUrl(new URL(PUBLIC_SITE_URL.slice(0, -1)))).toBe(PUBLIC_SITE_URL);
    expect(publicShareUrl(new URL('http://localhost:3000/'))).toBe(PUBLIC_SITE_URL);
    expect(publicShareUrl(new URL('https://3000-preview.manus.computer/'))).toBe(PUBLIC_SITE_URL);
    expect(shareUrl('?utm_source=private&token=secret&find=private&q=private')).toBe(PUBLIC_SITE_URL);
  });
  it.each(['http://localhost:3000', 'https://3000-preview.manus.computer', 'https://cw91020251212.github.io'])(
    'maps nested county and map URLs from %s without leaking origins or double bases', origin => {
      expect(publicShareUrl(new URL(origin + '/Japan-live-camera/atlas/places/13/'))).toBe(PUBLIC_SITE_URL + 'places/13');
      expect(publicShareUrl(new URL(origin + '/Japan-live-camera/atlas/map/kanto/?pref=13&camera=tokyo_1&utm_source=friend&token=secret#main')))
        .toBe(PUBLIC_SITE_URL + 'map/kanto?pref=13&camera=tokyo_1#main');
      expect(publicShareUrl(new URL(origin + '/Japan-live-camera/atlas/prefecture-map?pref=20&area=chubu&find=private#main')))
        .toBe(PUBLIC_SITE_URL + 'prefecture-map?pref=20&area=chubu#main');
    });
  it('retains valid public route context, drops unknown values and free-text searches', () => {
    expect(shareUrl('map/kanto?pref=13&camera=live-1&q=private&find=private&area=kanto#unknown'))
      .toBe(PUBLIC_SITE_URL + 'map/kanto?pref=13&camera=live-1&area=kanto');
    expect(shareUrl('map/hokkaido')).toBe(PUBLIC_SITE_URL + 'map/hokkaido?pref=01');
    expect(shareUrl('map/all?camera=https%3A%2F%2Fprivate.test%2Ftoken&area=secret')).toBe(PUBLIC_SITE_URL + 'map/all');
    expect(shareUrl('places/13?camera=private#regions')).toBe(PUBLIC_SITE_URL + 'places/13#regions');
  });
  it('falls back to home for unrelated actual Pages paths and invalid routes', () => {
    expect(publicShareUrl(new URL('https://cw91020251212.github.io/other/places/13?token=secret'))).toBe(PUBLIC_SITE_URL);
    expect(publicShareUrl(new URL('https://cw91020251212.github.io/map/all'))).toBe(PUBLIC_SITE_URL);
    expect(shareUrl('places/99?token=secret')).toBe(PUBLIC_SITE_URL);
    expect(shareUrl('map/kanto?pref=20')).toBe(PUBLIC_SITE_URL);
  });
  it('keeps only known catalogue camera IDs, including Japanese text and coordinates', () => {
    const id = '35.689568,139.691717:東京 ライブ Tokyo Live - YouTube';
    registerShareCameraIds([id]);
    const query = new URLSearchParams({pref: '13', camera: id});
    expect(new URL(shareUrl('map/kanto?' + query)).searchParams.get('camera')).toBe(id);
    expect(shareUrl('map/kanto?pref=13&camera=private-secret')).toBe(PUBLIC_SITE_URL + 'map/kanto?pref=13');
    registerShareCameraIds([]);
    expect(shareUrl('map/kanto?' + query)).toBe(PUBLIC_SITE_URL + 'map/kanto?pref=13');
  });
  it('still resolves homepage and nested paths after the real Pages literal transform', () => {
    const source = scopePagesSource(readFileSync('src/share-site.ts', 'utf8'), 'share-site.ts', new URL(PUBLIC_SITE_URL).pathname, readdirSync('public'));
    const exports: Record<string, any> = {};
    const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
    const require = (path: string) => {
      if (path === './public-site') return {PUBLIC_SITE_URL};
      if (path === './pages-path') return {appPathname};
      if (path === './place-route') return {resolveAtlasRoute};
      throw new Error(path);
    };
    runInNewContext(compiled, {exports, require, URL});
    exports.registerShareCameraIds(['live-1']);
    expect(exports.publicShareUrl(new URL(PUBLIC_SITE_URL))).toBe(PUBLIC_SITE_URL);
    expect(exports.publicShareUrl(new URL(PUBLIC_SITE_URL + 'map/kanto?pref=13&camera=live-1#main')))
      .toBe(PUBLIC_SITE_URL + 'map/kanto?pref=13&camera=live-1#main');
    expect(exports.publicShareUrl(new URL('http://localhost:3000/places/13'))).toBe(PUBLIC_SITE_URL + 'places/13');
  });
});

describe('user-initiated sharing', () => {
  it('calls the native API synchronously on click with the current title and clean public URL', async () => {
    const native = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {share: native});
    const closeMenu = vi.fn();
    bindSiteShare(trigger, closeMenu);
    expect(native).not.toHaveBeenCalled();
    expect(clipboard).not.toHaveBeenCalled();
    history.replaceState(null, '', '/map/kanto?pref=13&camera=live-1&token=secret');
    trigger.click();
    expect(closeMenu).toHaveBeenCalledOnce();
    expect(native).toHaveBeenCalledWith({title: document.title, url: PUBLIC_SITE_URL + 'map/kanto?pref=13&camera=live-1'});
    await settle();
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.querySelector('[role="status"]')?.textContent).toBe('已交給系統分享。');
    expect(trigger.disabled).toBe(false);
    expect(clipboard).not.toHaveBeenCalled();
  });
  it('treats AbortError as cancellation without copying or opening any fallback', async () => {
    const native = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    Object.assign(navigator, {share: native});
    bindSiteShare(trigger);
    trigger.click();
    await settle();
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.querySelector('[role="status"]')?.textContent).toBe('已取消分享。');
    expect(clipboard).not.toHaveBeenCalled();
    expect(trigger.disabled).toBe(false);
  });
  it('prevents repeated shares while native sharing is pending, then allows retry', async () => {
    let complete!: () => void;
    const native = vi.fn().mockImplementation(() => new Promise<void>(resolve => { complete = resolve; }));
    Object.assign(navigator, {share: native});
    bindSiteShare(trigger);
    trigger.click(); trigger.click();
    expect(native).toHaveBeenCalledOnce();
    complete(); await settle(); trigger.click();
    expect(native).toHaveBeenCalledTimes(2);
    complete(); await settle();
  });
  it.each(['unsupported', 'rejected', 'synchronous failure'])('offers only explicit fallback actions when native sharing is %s', async mode => {
    if (mode !== 'unsupported') Object.assign(navigator, {share: mode === 'rejected'
      ? vi.fn().mockRejectedValue(new Error('not allowed'))
      : vi.fn(() => { throw new Error('not allowed'); })});
    bindSiteShare(trigger);
    trigger.click(); await settle();
    const dialog = document.querySelector<HTMLDialogElement>('.share-dialog')!;
    expect(dialog.open).toBe(true);
    const whatsapp = dialog.querySelector<HTMLAnchorElement>('.share-whatsapp')!;
    const link = new URL(whatsapp.href);
    expect(link.origin).toBe('https://wa.me');
    expect(link.searchParams.get('text')).toBe(document.title + '\n' + PUBLIC_SITE_URL + 'places/13');
    expect(whatsapp.target).toBe('_blank');
    expect(whatsapp.rel).toContain('noopener');
    expect(clipboard).not.toHaveBeenCalled();
    expect(dialog.querySelector<HTMLTextAreaElement>('.share-url')!.value).toBe(PUBLIC_SITE_URL + 'places/13');
    dialog.querySelector<HTMLButtonElement>('.share-copy')!.click(); await settle();
    expect(clipboard).toHaveBeenCalledWith(PUBLIC_SITE_URL + 'places/13');
    expect(dialog.querySelector('.share-copy-status')?.textContent).toContain('已複製連結');
    dialog.querySelector<HTMLButtonElement>('.share-close')!.click();
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
  it.each(['rejected', 'unavailable'])('selects a visible URL for manual copy when clipboard is %s', async mode => {
    if (mode === 'rejected') clipboard.mockRejectedValue(new Error('denied'));
    else vi.stubGlobal('navigator', {});
    bindSiteShare(trigger);
    trigger.click();
    const dialog = document.querySelector<HTMLDialogElement>('.share-dialog')!;
    const field = dialog.querySelector<HTMLTextAreaElement>('.share-url')!;
    dialog.querySelector<HTMLButtonElement>('.share-copy')!.click(); await settle();
    expect(document.activeElement).toBe(field);
    expect(field.readOnly).toBe(true);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(field.value.length);
    expect(dialog.querySelector('[role="status"]')?.textContent).toContain('手動複製');
    expect(dialog.querySelector<HTMLButtonElement>('.share-copy')!.disabled).toBe(false);
  });
  it('reuses one fallback dialog, refreshes the current page and exposes a text plus glyph control', async () => {
    bindSiteShare(trigger);
    trigger.click();
    document.querySelector<HTMLDialogElement>('dialog')!.close();
    history.replaceState(null, '', '/prefecture-map?pref=20');
    trigger.click();
    expect(document.querySelectorAll('.share-trigger')).toHaveLength(1);
    expect(document.querySelectorAll('.share-dialog')).toHaveLength(1);
    expect(trigger.textContent).toBe('分享');
    expect(trigger.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelector<HTMLTextAreaElement>('.share-url')!.value).toBe(PUBLIC_SITE_URL + 'prefecture-map?pref=20');
    expect(clipboard).not.toHaveBeenCalled();
  });
});
