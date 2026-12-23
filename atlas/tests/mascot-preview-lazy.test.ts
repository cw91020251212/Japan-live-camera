// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dataSplitPlugin } from '../scripts/data-split-plugin';

vi.mock('../data/local-guides.json?raw', () => ({ default: '{}' }));
vi.mock('../data/mascot-directory.json?raw', () => ({ default: '{"asOf":"2026-12-10","items":[]}' }));

import { buildMascotEntries, mountMascotDirectory, type MascotDirectoryItem } from '../src/mascot-directory';

const item: MascotDirectoryItem = {
  id: 'fixture-city-mascot', name: '預覽測試角色', code: '25', locality: '彦根市',
  scope: 'municipality', sourceUrl: 'https://example.test/mascot', sourceLabel: '公開角色介紹',
};
const entries = buildMascotEntries({}, { asOf: '2026-12-10', items: [item] });
let root: HTMLElement;
let cleanup: (() => void) | undefined;

beforeEach(() => {
  root = document.createElement('main');
  document.body.append(root);
  history.replaceState({}, '', '/mascots/?q=%E9%A0%90%E8%A6%BD%E6%B8%AC%E8%A9%A6&pref=25#keep');
});

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  root.remove();
  vi.restoreAllMocks();
});

describe('Mascot preview lazy loading', () => {
  it('keeps the basic list preview-free until clicked, retries a failed module load, and preserves query/hash', async () => {
    let attempt = 0;
    const appendPreview = vi.fn((card: HTMLElement) => {
      const preview = document.createElement('figure');
      preview.dataset.loadedPreview = 'true';
      card.prepend(preview);
    });
    const loadPreview = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('temporary chunk failure');
      return { appendMascotPreview: appendPreview } as unknown as typeof import('../src/mascot-previews');
    });

    cleanup = mountMascotDirectory(root, new URLSearchParams(location.search), entries, '2026-12-10', loadPreview);
    const card = root.querySelector<HTMLElement>('[data-mascot-id="fixture-city-mascot"]')!;
    const trigger = card.querySelector<HTMLButtonElement>('[data-qa="mascot-preview-trigger"]')!;
    expect(root.querySelector('.mascot-status')?.textContent).toContain('1 筆');
    expect(card.querySelector('img, [data-loaded-preview]')).toBeNull();
    expect(trigger.textContent).toBe('載入預覽');
    expect(loadPreview).not.toHaveBeenCalled();

    trigger.click();
    await vi.waitFor(() => expect(trigger.textContent).toBe('重試載入預覽'));
    expect(trigger.disabled).toBe(false);
    expect(appendPreview).not.toHaveBeenCalled();

    trigger.click();
    await vi.waitFor(() => expect(card.querySelector('[data-loaded-preview]')).not.toBeNull());
    expect(loadPreview).toHaveBeenCalledTimes(2);
    expect(appendPreview).toHaveBeenCalledOnce();
    expect(card.querySelector('[data-qa="mascot-preview-trigger"]')).toBeNull();
    expect(new URL(location.href).searchParams.get('q')).toBe('預覽測試');
    expect(new URL(location.href).searchParams.get('pref')).toBe('25');
    expect(location.hash).toBe('#keep');
  });

  it('keeps production directory boot payload separate from article photos, static embeds, and source previews', () => {
    const plugin = dataSplitPlugin() as any;
    plugin.configResolved({ root: process.cwd(), command: 'build' });

    expect(plugin.resolveId('./mascot-boot-source', `${process.cwd()}/src/mascot-directory.ts`))
      .toBe('\0virtual:mascot-boot-compiled');
    expect(plugin.resolveId('./mascot-preview-source', `${process.cwd()}/src/mascot-previews.ts`))
      .toBe('\0virtual:mascot-preview-compiled');

    const context = { addWatchFile: vi.fn() };
    const directoryBoot = plugin.load.call(context, '\0virtual:mascot-boot-compiled') as string;
    const previewBoot = plugin.load.call(context, '\0virtual:mascot-preview-compiled') as string;
    expect(directoryBoot).toContain('loadMascotDirectoryBoot');
    expect(directoryBoot).toContain('compactEntries');
    expect(directoryBoot).not.toContain('compactPreviews');
    expect(directoryBoot).not.toContain('const articlePhotos =');
    expect(directoryBoot).not.toContain('const staticEmbeds =');
    expect(previewBoot).toContain('compactPreviews');
    expect(previewBoot).toContain('const articlePhotos =');
    expect(previewBoot).toContain('const staticEmbeds =');
  });
});
