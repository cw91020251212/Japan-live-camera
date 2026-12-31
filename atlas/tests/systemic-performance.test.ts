// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { injectRouteHints, routeModuleTargets } from '../scripts/pages-plugin';
import { encodeCameraLandModule } from '../scripts/data-split-plugin';
import {
  visibleMountainLabels,
  type LabelRect,
  type MountainLabelCandidate,
  type MountainLabelSide,
} from '../src/mountain-map-labels';
import { JAPAN_100_MOUNTAINS } from '../src/mountain-data';
import { mountJapaneseMountains } from '../src/mountain-map';
import { bindPhotoLightbox } from '../src/photo-lightbox';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';

vi.mock('../data/mascot-static-embeds.json?raw', async () => {
  const fs = await import('node:fs');
  const rows = JSON.parse(fs.readFileSync('data/mascot-static-embeds.json', 'utf8')).map((row: any) => {
    const copy = structuredClone(row);
    delete copy.evidence;
    return copy;
  });
  return { default: JSON.stringify(rows) };
});

function referenceVisibleMountainLabels(
  candidates: MountainLabelCandidate[],
  viewport: LabelRect,
  obstacles: LabelRect[] = [],
): Map<string, MountainLabelSide> {
  const overlaps = (a: LabelRect, b: LabelRect, gap = 2) =>
    a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
  const inside = (rect: LabelRect, vp: LabelRect) =>
    rect.left >= vp.left && rect.right <= vp.right && rect.top >= vp.top && rect.bottom <= vp.bottom;
  const atSide = (candidate: MountainLabelCandidate, side: MountainLabelSide): LabelRect => {
    const width = candidate.label.right - candidate.label.left;
    const height = candidate.label.bottom - candidate.label.top;
    const pin = candidate.pin;
    const gap = 6;
    const centerX = (pin.left + pin.right) / 2;
    const centerY = (pin.top + pin.bottom) / 2;
    if (side === 'top') return { left: centerX - width / 2, top: pin.top - gap - height, right: centerX + width / 2, bottom: pin.top - gap };
    if (side === 'right') return { left: pin.right + gap, top: centerY - height / 2, right: pin.right + gap + width, bottom: centerY + height / 2 };
    if (side === 'left') return { left: pin.left - gap - width, top: centerY - height / 2, right: pin.left - gap, bottom: centerY + height / 2 };
    return { left: centerX - width / 2, top: pin.bottom + gap, right: centerX + width / 2, bottom: pin.bottom + gap + height };
  };
  const result = new Map<string, MountainLabelSide>();
  const accepted: LabelRect[] = [];
  const ordered = [...candidates].sort((a, b) =>
    Number(b.selected) - Number(a.selected) || a.pin.top - b.pin.top || a.pin.left - b.pin.left || a.id.localeCompare(b.id));
  for (const candidate of ordered) {
    for (const side of ['bottom', 'top', 'right', 'left'] as const) {
      const label = atSide(candidate, side);
      if (!inside(label, viewport)) continue;
      let blocked = false;
      for (const other of ordered) {
        if (other.id !== candidate.id && overlaps(label, other.pin)) { blocked = true; break; }
      }
      if (blocked) continue;
      if (obstacles.some(obstacle => overlaps(label, obstacle)) || accepted.some(previous => overlaps(label, previous))) continue;
      accepted.push(label);
      result.set(candidate.id, side);
      break;
    }
  }
  return result;
}

afterEach(() => {
  document.body.replaceChildren();
  document.body.className = '';
  history.replaceState({}, '', '/');
  vi.restoreAllMocks();
});

describe('systemic performance regressions', () => {
  it('injects route preloads and OpenStreetMap preconnect hints for home, phrasebook, and map routes', () => {
    const srcRoot = '/src';
    expect(routeModuleTargets('', srcRoot)).toEqual(['/src/home.ts', '/src/home-hydrate.ts']);
    expect(routeModuleTargets('phrasebook', srcRoot)).toEqual(['/src/phrasebook.ts']);

    const index = {
      byFile: new Map([
        ['assets/home.js', { fileName: 'assets/home.js', imports: [], css: ['assets/home.css'] }],
        ['assets/home-hydrate.js', { fileName: 'assets/home-hydrate.js', imports: [], css: [] }],
        ['assets/phrasebook.js', { fileName: 'assets/phrasebook.js', imports: [], css: ['assets/phrasebook.css'] }],
        ['assets/map-page.js', { fileName: 'assets/map-page.js', imports: [], css: [] }],
        ['assets/onsen-map.js', { fileName: 'assets/onsen-map.js', imports: [], css: [] }],
        ['assets/heritage-map.js', { fileName: 'assets/heritage-map.js', imports: [], css: [] }],
      ]),
      byModule: new Map([
        ['/src/home.ts', 'assets/home.js'],
        ['/src/home-hydrate.ts', 'assets/home-hydrate.js'],
        ['/src/phrasebook.ts', 'assets/phrasebook.js'],
        ['/src/map-page.ts', 'assets/map-page.js'],
        ['/src/onsen-map.ts', 'assets/onsen-map.js'],
        ['/src/heritage-map.ts', 'assets/heritage-map.js'],
      ]),
    };

    const shell = '<html><head></head><body></body></html>';
    const homeHtml = injectRouteHints(shell, '', '/atlas/', srcRoot, index);
    expect(homeHtml).toContain('<link rel="modulepreload" crossorigin href="/atlas/assets/home.js"/>');
    expect(homeHtml).toContain('<link rel="modulepreload" crossorigin href="/atlas/assets/home-hydrate.js"/>');

    const phrasebookHtml = injectRouteHints(shell, 'phrasebook', '/atlas/', srcRoot, index);
    expect(phrasebookHtml).toContain('<link rel="modulepreload" crossorigin href="/atlas/assets/phrasebook.js"/>');
    expect(phrasebookHtml).toContain('<link rel="stylesheet" href="/atlas/assets/phrasebook.css"/>');

    for (const route of ['map/all', 'onsen', 'heritage']) {
      const html = injectRouteHints(shell, route, '/atlas/', srcRoot, index);
      expect(html, route).toContain('<link rel="preconnect" href="https://tile.openstreetmap.org" crossorigin/>');
    }
  });

  it('matches brute-force O(N^2) mountain label placement exactly for 260 candidates using the spatial grid', () => {
    const viewport: LabelRect = { left: 0, top: 0, right: 1280, bottom: 800 };
    const obstacles: LabelRect[] = [
      { left: 12, top: 12, right: 200, bottom: 64 },
      { left: 1080, top: 720, right: 1268, bottom: 788 },
    ];
    const candidates: MountainLabelCandidate[] = Array.from({ length: 260 }, (_, i) => {
      const px = ((i * 97) % 1180) + 40;
      const py = ((i * 61) % 700) + 40;
      const w = 48 + (i % 5) * 14;
      const h = 20;
      return {
        id: `m-${String(i).padStart(3, '0')}`,
        pin: { left: px - 16, top: py - 39, right: px + 16, bottom: py + 1 },
        label: { left: 0, top: 0, right: w, bottom: h },
        selected: i === 17,
      };
    });

    const expected = referenceVisibleMountainLabels(candidates, viewport, obstacles);
    const start = performance.now();
    const actual = visibleMountainLabels(candidates, viewport, obstacles);
    const elapsedMs = performance.now() - start;

    expect(Array.from(actual.entries())).toEqual(Array.from(expected.entries()));
    expect(elapsedMs).toBeLessThan(25);
  });

  it('round-trips camera-land.json losslessly through encodeCameraLandModule', () => {
    const raw = readFileSync('src/camera-land.json', 'utf8');
    const code = encodeCameraLandModule(raw);
    const decoded = new Function(code.replace('export default', 'return'))();
    expect(decoded).toEqual(JSON.parse(raw));
  });

  it('removes active YouTube iframes when closing the mountain detail dialog', () => {
    const mountainWithVideo = JAPAN_100_MOUNTAINS.find(m => Boolean(m.videoId))!;
    expect(mountainWithVideo).toBeDefined();
    const root = document.createElement('main');
    document.body.append(root);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    try {
      mountJapaneseMountains(root, new URLSearchParams(`mount=${mountainWithVideo.id}`), [mountainWithVideo]);
      const opener = document.createElement('button');
      opener.type = 'button';
      opener.className = 'mt-popup-detail';
      opener.dataset.mountainId = mountainWithVideo.id;
      document.body.append(opener);
      opener.click();

      const dialog = root.querySelector<HTMLElement>('.mt-detail-dialog')!;
      expect(dialog.hidden).toBe(false);
      const playButton = root.querySelector<HTMLButtonElement>('.mt-dialog-detail .mt-play-video')!;
      playButton.click();
      expect(root.querySelectorAll('.mt-dialog-detail iframe')).toHaveLength(1);

      root.querySelector<HTMLButtonElement>('.mt-dialog-close')!.click();
      expect(dialog.hidden).toBe(true);
      expect(root.querySelectorAll('.mt-dialog-detail iframe')).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('clears photo lightbox image src and caption contents when closed', async () => {
    const root = document.createElement('main');
    root.id = 'main';
    document.body.append(root);
    const dispose = bindPhotoLightbox(root);
    try {
      root.innerHTML = '<figure><img src="/photos/test.webp" alt="測試風景" width="800" height="600"><figcaption>圖說署名</figcaption></figure>';
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      root.querySelector<HTMLImageElement>('img')!.click();

      const dialog = document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
      const image = dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')!;
      const caption = dialog.querySelector<HTMLElement>('.photo-lightbox-caption')!;
      expect(dialog.hasAttribute('open')).toBe(true);
      expect(image.getAttribute('src')).toBeTruthy();

      dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
      expect(image.getAttribute('src')).toBeNull();
      expect(caption.childNodes.length).toBe(0);
    } finally {
      dispose();
    }
  });

  it('prioritizes prefecture hero images while keeping non-hero photos lazy-loaded', () => {
    const root = document.createElement('main');
    document.body.append(root);
    let checkedHero = 0;
    let checkedLazy = 0;
    for (const code of ['01', '13']) {
      const pref = PREFECTURES.find(item => item.code === code)!;
      mountPrefecture(root, { cameras: [], doors: [] }, pref);
      const heroImage = root.querySelector<HTMLImageElement>('.pf-photo-image, .pf-extra-lead img');
      if (heroImage) {
        expect(heroImage.fetchPriority, pref.code).toBe('high');
        checkedHero++;
      }
      const nonHeroImages = Array.from(root.querySelectorAll<HTMLImageElement>('.pf-extra-gallery img, .lg-inline-photo img, .pf-extra-photo img'))
        .filter(img => img !== heroImage);
      for (const img of nonHeroImages) {
        expect(img.loading, pref.code).toBe('lazy');
        checkedLazy++;
      }
    }
    expect(checkedHero).toBeGreaterThan(0);
    expect(checkedLazy).toBeGreaterThan(0);
  });
});
