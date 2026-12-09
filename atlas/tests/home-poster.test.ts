// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountHome } from '../src/home';
import { mapHref } from '../src/ui';
import { rememberOfficialYoutube } from '../src/youtube-preference';
import type { Camera } from '../src/classify';
import type { Catalog } from '../src/catalog';

function camera(id: string, changes: Partial<Camera> = {}): Camera {
  return {
    id, name: `東京鏡頭 ${id}`, place: `東京街景 ${id}`,
    prefectureJa: '東京都', prefectureZh: '東京都', regionId: 'kanto',
    category: 'tourism', kind: 'video', latitude: 35.7, longitude: 139.7,
    pageUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
    embedUrl: 'https://www.youtube.com/embed/abcdefghijk',
    mediaUrl: null, provider: '測試', refreshSeconds: null, hidden: false,
    ...changes,
  };
}
const cameras = [
  camera('video-a'),
  camera('video-b', { embedUrl: 'https://www.youtube.com/embed/lmnopqrstuv', pageUrl: 'https://youtu.be/lmnopqrstuv' }),
  camera('image', { kind: 'image', mediaUrl: 'https://example.org/camera.jpg', embedUrl: null, pageUrl: 'https://example.org/image' }),
  camera('link', { kind: 'link', embedUrl: null, pageUrl: 'https://example.org/watch' }),
  camera('unsupported-video', { embedUrl: null, pageUrl: 'https://example.org/video' }),
  ...Array.from({ length: 7 }, (_, index) => camera(`more-${index}`)),
];
const catalog: Catalog = { cameras, doors: [] };
let root: HTMLElement;
let input: HTMLInputElement;
function submitSearch() {
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
}
function mainLinks() {
  return root.querySelectorAll<HTMLAnchorElement>('.match-row > a:first-child');
}
beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<main class="home-main"></main>';
  root = document.querySelector('main')!;
  mountHome(root, catalog);
  input = root.querySelector('#spot')!;
});

describe('homepage YouTube result posters', () => {
  it('matches each video to its thumbnail and keeps the primary map deep link', () => {
    submitSearch();
    ['abcdefghijk', 'lmnopqrstuv'].forEach((id, index) => {
      const link = mainLinks()[index];
      expect(link.getAttribute('href')).toBe(mapHref(cameras[index]));
      expect(link.querySelector<HTMLImageElement>('.match-poster img')!.src).toContain(id);
      expect(link.querySelector('.match-icon')).toBeNull();
      expect(link.classList.contains('has-poster')).toBe(true);
      expect(link.querySelector('.match-label strong')?.textContent).toBe(cameras[index].place);
      expect(link.querySelector('.match-poster a, .match-poster button, .match-poster [tabindex]')).toBeNull();
    });
  });

  it('keeps image, source-only and unsupported-video rows as icons without invented photos', () => {
    submitSearch();
    [2, 3, 4].forEach(index => {
      const link = mainLinks()[index];
      expect(link.getAttribute('href')).toBe(mapHref(cameras[index]));
      expect(link.querySelector('.match-icon svg')).not.toBeNull();
      expect(link.querySelector('img')).toBeNull();
      expect(link.classList.contains('has-poster')).toBe(false);
    });
  });

  it('keeps the native main link and optional official YouTube preference separate', () => {
    submitSearch();
    expect(root.querySelector('.match-youtube')).toBeNull();
    rememberOfficialYoutube(true);
    submitSearch();
    const row = root.querySelector('.match-row')!;
    const official = row.querySelector<HTMLAnchorElement>('.match-youtube')!;
    expect(mainLinks()[0].getAttribute('href')).toBe(mapHref(cameras[0]));
    expect(official.href).toBe('https://www.youtube.com/watch?v=abcdefghijk');
    expect(official.target).toBe('_blank');
    expect(official.rel).toContain('noopener');
    expect(official.querySelector('.match-poster')).toBeNull();
  });

  it('retains image error handling and the same main link after fallback', () => {
    submitSearch();
    const link = mainLinks()[0];
    const image = link.querySelector<HTMLImageElement>('img')!;
    const before = link.querySelector('.match-poster')!.outerHTML;
    const click = vi.fn((event: Event) => event.preventDefault());
    link.addEventListener('click', click);
    image.dispatchEvent(new Event('error'));
    expect(link.querySelector('.match-poster')!.outerHTML).not.toBe(before);
    image.dispatchEvent(new Event('error'));
    expect(link.querySelector('.match-poster img')).toBeNull();
    const fallback = link.querySelector<HTMLElement>('.yt-poster-fallback')!;
    expect(fallback.hidden).toBe(false);
    expect(fallback.textContent).toBe('暫無封面');
    expect(mainLinks()[0]).toBe(link);
    expect(link.getAttribute('href')).toBe(mapHref(cameras[0]));
    link.click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('preserves ArrowDown, Escape, submission focus and focus on newly expanded rows', () => {
    input.value = '東京';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    expect(document.activeElement).toBe(mainLinks()[0]);
    const count = mainLinks().length;
    root.querySelector<HTMLButtonElement>('.more-matches')!.click();
    expect(mainLinks().length).toBe(cameras.length);
    expect(document.activeElement).toBe(mainLinks()[count]);
    expect(mainLinks()[count].querySelector('.match-poster img')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.querySelector<HTMLElement>('.result-box')!.hidden).toBe(true);
    expect(document.activeElement).toBe(input);
    submitSearch();
    expect(document.activeElement).toBe(mainLinks()[0]);
  });

  it('keeps full long place names in the result DOM', () => {
    const longName = '東京都新宿區歌舞伎町很長的街景地名'.repeat(4);
    mountHome(root, { cameras: [camera('long', { place: longName })], doors: [] });
    submitSearch();
    expect(root.querySelector('.match-label strong')!.textContent).toBe(longName);
  });

  it('defines rem-sized imagery and a separate full-width label row on narrow phones (static CSS contract)', () => {
    const css = readFileSync('src/home-reading.css', 'utf8');
    expect(css).toMatch(/\.home-main \.match-poster\s*\{[^}]*max-width: 9rem;[^}]*aspect-ratio: 16 \/ 9;/);
    expect(css).toMatch(/@media\(max-width:480px\)\s*\{[^}]*\.match-row > a\.has-poster[^}]*minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.has-poster \.match-label\s*\{[^}]*grid-column: 1 \/ -1;[^}]*grid-row: 2;/);
    expect(css).toContain('overflow-wrap: anywhere;');
    expect(css).toContain('white-space: normal;');
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});
