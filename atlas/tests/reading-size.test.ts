// @vitest-environment jsdom
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {bindReadingSize} from '../src/reading-size';
import {clearMemory,getLargeMapLabels,saveLargeMapLabels,getReadingSize,lastView,saveReadingSize,saveView,setMemoryEnabled} from '../src/memory';
const key='machi-atlas.preferences.v1';
function mount(){document.body.innerHTML='<button id="test-trigger">字體大小</button>';bindReadingSize(document.querySelector('button')!);}
function pick(size:string){document.querySelector<HTMLInputElement>(`input[value="${size}"]`)!.click();}
beforeEach(()=>{window.localStorage.clear();document.documentElement.removeAttribute('data-reading-size');});
afterEach(()=>vi.restoreAllMocks());
it('starts in large print and preserves older device preferences',()=>{saveView('list');mount();expect(document.documentElement.dataset.readingSize).toBe('large');expect(document.querySelector<HTMLInputElement>('input[value=large]')!.checked).toBe(true);expect(lastView()).toBe('list');});
it('applies the larger choice immediately, emits a layout event and restores it at next mount',()=>{mount();const events=vi.fn();window.addEventListener('atlas-reading-change',events,{once:true});pick('xl');expect(events).toHaveBeenCalledTimes(1);expect(document.documentElement.dataset.readingSize).toBe('xl');expect(getReadingSize()).toBe('xl');mount();expect(document.querySelector<HTMLInputElement>('input[value=xl]')!.checked).toBe(true);});
it('clearing records restores large print on a new page',()=>{saveReadingSize('xl');clearMemory();mount();expect(document.documentElement.dataset.readingSize).toBe('large');});
it('still enlarges on this page when recording is paused, without writing data',()=>{setMemoryEnabled(false);mount();pick('xl');expect(document.documentElement.dataset.readingSize).toBe('xl');expect(localStorage.getItem(key)).toBeNull();expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');});
it('rejects unknown stored size and works when browser storage is blocked',()=>{localStorage.setItem(key,'{"readingSize":"unexpected"}');expect(getReadingSize()).toBe('large');vi.spyOn(window,'localStorage','get').mockImplementation(()=>{throw Error('blocked');});mount();pick('xl');expect(document.documentElement.dataset.readingSize).toBe('xl');expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');});
it('does not overwrite history, source choices or an unrelated key',()=>{localStorage.setItem(key,'{"view":"list","sources":{"example.jp":"image"}}');localStorage.setItem('unrelated','other');mount();pick('xl');expect(JSON.parse(localStorage.getItem(key)!)).toEqual({view:'list',sources:{'example.jp':'image'},readingSize:'xl'});expect(localStorage.getItem('unrelated')).toBe('other');});

it('remembers map label scale separately and honors clear and pause',()=>{expect(getLargeMapLabels()).toBe(true);saveReadingSize('xl');expect(saveLargeMapLabels(false)).toBe(true);expect(getLargeMapLabels()).toBe(false);expect(getReadingSize()).toBe('xl');clearMemory();expect(getLargeMapLabels()).toBe(true);setMemoryEnabled(false);expect(saveLargeMapLabels(false)).toBe(false);expect(localStorage.getItem(key)).toBeNull();});
