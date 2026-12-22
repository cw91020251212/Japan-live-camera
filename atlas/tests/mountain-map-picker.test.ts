// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { JAPAN_100_MOUNTAINS } from '../src/mountain-data';
import { bindMountainPicker, type MountainPicker } from '../src/mountain-map-picker';

const fuji = JAPAN_100_MOUNTAINS.find(mountain => mountain.name === '富士山')!;
const instances: MountainPicker[] = [];
afterEach(() => {
  instances.splice(0).forEach(picker => picker.destroy());
  document.body.replaceChildren();
});
function setup() {
  document.body.innerHTML = '<div class="mt-map-frame"><div class="mt-picker"></div></div><button class="outside">外部</button>';
  const host = document.querySelector<HTMLElement>('.mt-picker')!;
  const onPick = vi.fn();
  const picker = bindMountainPicker(host, JAPAN_100_MOUNTAINS, onPick);
  instances.push(picker);
  return {
    host,
    onPick,
    picker,
    toggle: host.querySelector<HTMLButtonElement>('.pa-picker-toggle')!,
    panel: host.querySelector<HTMLElement>('.pa-picker-panel')!,
    options: Array.from(host.querySelectorAll<HTMLButtonElement>('[data-mount-id]')),
    search: host.querySelector<HTMLInputElement>('input[type="search"]')!,
  };
}
function key(target: HTMLElement, value: string) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('日本百名山地圖選單', () => {
  it('以地圖內按鈕開啟 100 座山的清單，沒有重複的原生下拉選單', () => {
    const { host, toggle, panel, options, search } = setup();
    expect(toggle.textContent).toBe('');
    expect(toggle.getAttribute('aria-label')).toBe('選百名山');
    expect(toggle.querySelector('.mt-picker-mountain svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(toggle.querySelector('.mt-picker-mountain svg')?.querySelectorAll('path')).toHaveLength(2);
    expect(toggle.querySelector('.mt-picker-chevron')).not.toBeNull();
    expect(toggle.querySelector('.mt-picker-mountain')?.nextElementSibling?.className).toBe('mt-picker-chevron');
    expect(toggle.querySelector('svg')?.innerHTML).not.toContain('m26 9');
    expect(host.querySelectorAll('.pa-picker-toggle')).toHaveLength(1);
    expect(options).toHaveLength(100);
    expect(host.querySelector('select')).toBeNull();
    expect(panel.hidden).toBe(true);
    expect(panel.getAttribute('aria-label')).toBe('日本百名山選單');
    expect(host.querySelector('[role="listbox"]')?.getAttribute('aria-label')).toBe('百名山（按编号排序）');
    expect(options[0].dataset.mountId).toBe('m001');
    expect(options.at(-1)?.dataset.mountId).toBe('m100');
    expect(toggle.getAttribute('aria-controls')).toBe(host.querySelector('[role="listbox"]')?.id);
    expect(search.getAttribute('aria-label')).toBe('搜尋百名山');
    expect(search.placeholder).toBe('搜尋山名或地區');
    const numbered=options.find(option=>option.dataset.mountId==='m001')!;
    expect(numbered.querySelector('.pa-picker-code')?.textContent).toBe('001');
  });

  it('可依山名或地區篩選，選取後收合清單並更新目前山峰', () => {
    const { onPick, picker, toggle, panel, options, search } = setup();
    picker.setCurrent(fuji.id);
    expect(toggle.getAttribute('aria-label')).toBe('選百名山，目前選擇富士山');
    expect(options.filter(option => option.getAttribute('aria-selected') === 'true').map(option => option.dataset.mountId)).toEqual([fuji.id]);

    toggle.click();
    expect(panel.hidden).toBe(false);
    search.value = '富士';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const visible = options.filter(option => !option.hidden);
    expect(visible).toHaveLength(1);
    expect(visible[0].dataset.mountId).toBe(fuji.id);
    visible[0].click();

    expect(onPick).toHaveBeenCalledOnce();
    expect(onPick).toHaveBeenCalledWith(fuji.id);
    expect(panel.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
    expect(toggle.getAttribute('aria-label')).toBe('選百名山，目前選擇富士山');
  });

  it('支援以區域搜尋、無結果提示及唯一結果 Enter 選取', () => {
    const { onPick, toggle, panel, options, search } = setup();
    toggle.click();
    search.value = '北海道';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(options.filter(option => !option.hidden).length).toBeGreaterThan(0);
    expect(options.filter(option => !option.hidden).every(option => option.dataset.searchText?.includes('北海道'))).toBe(true);

    search.value = '不存在的山';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(options.every(option => option.hidden)).toBe(true);
    expect(panel.querySelector<HTMLElement>('.mt-picker-empty')?.hidden).toBe(false);

    search.value = '富士山';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(key(search, 'Enter').defaultPrevented).toBe(true);
    expect(onPick).toHaveBeenCalledWith(fuji.id);
    expect(panel.hidden).toBe(true);
  });

  it('支援方向鍵及 Escape，且 destroy 會移除清單和控制項', () => {
    const { picker, toggle, panel, options } = setup();
    expect(key(toggle, 'ArrowDown').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(options[0]);
    key(options[0], 'ArrowDown');
    expect(document.activeElement).toBe(options[1]);
    key(options[1], 'Escape');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);

    picker.destroy();
    expect(document.querySelector('.pa-picker-toggle')).toBeNull();
    expect(document.querySelector('[data-mount-id]')).toBeNull();
  });

  it('使選峰按鈕與底圖按鈕同為34px，並把選峰目錄寬度限制為240px', () => {
    const { toggle } = setup();
    const css = readFileSync('src/map-control-standard.css', 'utf8');
    const pickerCss = readFileSync('src/mountain-map.css', 'utf8');
    expect(toggle.classList.contains('mt-picker-toggle')).toBe(true);
    expect(css).toContain('width:34px!important;min-width:34px!important;max-width:34px!important;height:34px!important;min-height:34px!important;max-height:34px!important');
    expect(pickerCss).toContain('width:min(240px,calc(100vw - 28px),var(--pa-picker-width,240px))');
    expect(pickerCss).toContain('max-width:min(240px,calc(100vw - 28px),var(--pa-picker-width,240px))');
  });
});
