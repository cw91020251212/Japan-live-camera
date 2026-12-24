// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const detailState = vi.hoisted(() => ({failOnce: false}));
vi.mock('../src/onsen-details', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/onsen-details')>();
  return {
    ...actual,
    findOnsenDetails: (...args: Parameters<typeof actual.findOnsenDetails>) => {
      if (detailState.failOnce) {
        detailState.failOnce = false;
        throw new Error('simulated detail load failure');
      }
      return actual.findOnsenDetails(...args);
    },
  };
});

import {mountOnsenMap} from '../src/onsen-map';

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', {configurable: true, value: () => ({})});
});

let root:HTMLElement;
afterEach(async () => {
  root.remove();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  vi.restoreAllMocks();
});
beforeEach(() => {
  detailState.failOnce = true;
  history.replaceState({}, '', '/onsen/');
  root = document.createElement('main');
  document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
});

describe('onsen detail load failure and retry', () => {
  it('shows an explicit error and retries loading the original detail data', async () => {
    mountOnsenMap(root, new URLSearchParams({area:'10:草津温泉'}));
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    await vi.waitFor(() => expect(detail.querySelector('[role="alert"]')?.textContent).toContain('載入失敗'));
    const retry = detail.querySelector<HTMLButtonElement>('.on-detail-retry')!;
    expect(retry.textContent).toBe('重試載入');
    retry.click();
    await vi.waitFor(() => expect(detail.querySelector('.on-detail-title')?.textContent).toContain('草津溫泉'));
    expect(detail.querySelector('[role="alert"]')).toBeNull();
  });
});
