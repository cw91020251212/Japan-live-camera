// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {bindReadingSize} from '../src/reading-size';
import {clearMemory,getLargeMapLabels,saveLargeMapLabels,getReadingSize,lastView,saveReadingSize,saveView,setMemoryEnabled} from '../src/memory';

const key='machi-atlas.preferences.v1';
const tiers=[['small','細'],['large','中'],['xl','大']] as const;
let listeners:Array<[string,EventListenerOrEventListenerObject,boolean|AddEventListenerOptions|undefined]>;
function mount(){document.body.innerHTML='<button id="test-trigger">字體大小</button>';bindReadingSize(document.querySelector('button')!);}
function radios(){return Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'));}
function pick(size:string){document.querySelector<HTMLInputElement>(`input[value="${size}"]`)!.click();}
function expectSelected(size:string){
  expect(document.documentElement.dataset.readingSize).toBe(size);
  expect(radios().filter(input=>input.checked).map(input=>input.value)).toEqual([size]);
}
function storageChanged(eventKey:string|null=key){window.dispatchEvent(new StorageEvent('storage',{key:eventKey}));}

beforeEach(()=>{
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-reading-size');
  listeners=[];
  const add=window.addEventListener.bind(window);
  vi.spyOn(window,'addEventListener').mockImplementation((type,listener,options)=>{
    listeners.push([type,listener,options]);
    add(type,listener,options);
  });
});
afterEach(()=>{
  for(const [type,listener,options] of listeners)window.removeEventListener(type,listener,options);
  document.head.querySelector('[data-reading-test-style]')?.remove();
  vi.restoreAllMocks();
});

it('offers exactly three native radios with visible labels 細, 中, 大 in that order and defaults to the middle',()=>{
  mount();
  expect(radios().map(input=>input.value)).toEqual(tiers.map(([size])=>size));
  expect(radios().map(input=>Array.from(input.labels||[]).map(label=>label.textContent?.trim()))).toEqual(tiers.map(([,label])=>[label]));
  expect(new Set(radios().map(input=>input.name))).toEqual(new Set(['atlas-reading-size']));
  expectSelected('large');
  expect(getReadingSize()).toBe('large');
  expect(localStorage.getItem(key)).toBeNull();
});

it('retains 125% for the middle and 150% for the upper tier, with a smaller root scale for 細',()=>{
  const style=document.createElement('style');
  style.dataset.readingTestStyle='';
  style.textContent=readFileSync('src/reading.css','utf8');
  document.head.append(style);
  mount();
  expect(getComputedStyle(document.documentElement).fontSize).toBe('125%');
  pick('xl');
  expect(getComputedStyle(document.documentElement).fontSize).toBe('150%');
  pick('small');
  const smallScale=getComputedStyle(document.documentElement).fontSize;
  expect(smallScale).toMatch(/^\d+(?:\.\d+)?%$/);
  expect(parseFloat(smallScale)).toBeLessThan(125);
  pick('large');
  expect(getComputedStyle(document.documentElement).fontSize).toBe('125%');
});

it('starts in middle large print and preserves older device preferences',()=>{saveView('list');mount();expectSelected('large');expect(lastView()).toBe('list');});

it.each([['large','中'],['xl','大']] as const)('restores the legacy stored %s code as %s without overwriting other data',(size,label)=>{
  const stored=JSON.stringify({readingSize:size,view:'list',last:{region:'hokkaido',cameraId:'camera-1'},sources:{'example.jp':'image'},largeMapLabels:false});
  localStorage.setItem(key,stored);
  localStorage.setItem('unrelated','other');
  const writes=vi.spyOn(Storage.prototype,'setItem');
  mount();
  expectSelected(size);
  expect(document.querySelector<HTMLInputElement>(`input[value="${size}"]`)!.labels![0].textContent?.trim()).toBe(label);
  expect(getReadingSize()).toBe(size);
  expect(localStorage.getItem(key)).toBe(stored);
  expect(localStorage.getItem('unrelated')).toBe('other');
  expect(writes).not.toHaveBeenCalled();
});

it('applies the larger choice immediately, emits a layout event and restores it at next mount',()=>{mount();const events=vi.fn();window.addEventListener('atlas-reading-change',events,{once:true});pick('xl');expect(events).toHaveBeenCalledTimes(1);expectSelected('xl');expect(getReadingSize()).toBe('xl');mount();expectSelected('xl');});

it('applies 細 immediately, persists small without losing other preferences and restores it at next mount',()=>{
  const preferences={view:'list',last:{region:'hokkaido',cameraId:'camera-1'},sources:{'example.jp':'image'},largeMapLabels:false};
  localStorage.setItem(key,JSON.stringify(preferences));
  localStorage.setItem('unrelated','other');
  mount();
  const events=vi.fn();
  window.addEventListener('atlas-reading-change',events,{once:true});
  document.querySelector<HTMLInputElement>('input[value="small"]')!.labels![0].click();
  expectSelected('small');
  expect(events).toHaveBeenCalledTimes(1);
  expect((events.mock.calls[0][0] as CustomEvent).detail).toEqual({size:'small'});
  expect(getReadingSize()).toBe('small');
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual({...preferences,readingSize:'small'});
  expect(localStorage.getItem('unrelated')).toBe('other');
  document.documentElement.removeAttribute('data-reading-size');
  mount();
  expectSelected('small');
});

it('clearing records restores middle large print on a new page',()=>{saveReadingSize('xl');clearMemory();mount();expectSelected('large');});
it('clearing a remembered small choice also restores the default middle on a new page',()=>{mount();pick('small');clearMemory();mount();expectSelected('large');expect(localStorage.getItem(key)).toBeNull();});
it('still enlarges on this page when recording is paused, without writing data',()=>{setMemoryEnabled(false);mount();pick('xl');expectSelected('xl');expect(localStorage.getItem(key)).toBeNull();expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');});
it('rejects unknown stored size and works when browser storage is blocked',()=>{localStorage.setItem(key,'{"readingSize":"unexpected"}');expect(getReadingSize()).toBe('large');vi.spyOn(window,'localStorage','get').mockImplementation(()=>{throw Error('blocked');});mount();pick('xl');expectSelected('xl');expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');});

it('selects all three tiers locally while paused, including small, without writing preferences',()=>{
  setMemoryEnabled(false);
  localStorage.setItem('unrelated','other');
  mount();
  const writes=vi.spyOn(Storage.prototype,'setItem');
  for(const size of ['xl','large','small']){
    pick(size);
    expectSelected(size);
    expect(localStorage.getItem(key)).toBeNull();
    expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');
  }
  expect(writes).not.toHaveBeenCalled();
  expect(getReadingSize()).toBe('large');
  expect(localStorage.getItem('unrelated')).toBe('other');
});

it('selects all three tiers locally when storage is blocked without overwriting existing data',()=>{
  const store=window.localStorage;
  const stored='{"readingSize":"xl","view":"list"}';
  store.setItem(key,stored);
  store.setItem('unrelated','other');
  vi.spyOn(window,'localStorage','get').mockImplementation(()=>{throw Error('blocked');});
  const writes=vi.spyOn(Storage.prototype,'setItem');
  mount();
  expectSelected('large');
  for(const size of ['xl','large','small']){
    pick(size);
    expectSelected(size);
    expect(document.querySelector('[role=status]')!.textContent).toContain('本頁');
  }
  expect(writes).not.toHaveBeenCalled();
  expect(store.getItem(key)).toBe(stored);
  expect(store.getItem('unrelated')).toBe('other');
});

it('saves the current local small choice when memory is turned back on and restores it at next mount',()=>{
  setMemoryEnabled(false);
  mount();
  pick('small');
  expect(localStorage.getItem(key)).toBeNull();
  expect(setMemoryEnabled(true)).toBe(true);
  saveView('list');
  localStorage.setItem('unrelated','other');
  window.dispatchEvent(new CustomEvent('atlas-memory-change',{detail:{enabled:true}}));
  expectSelected('small');
  expect(getReadingSize()).toBe('small');
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual({view:'list',readingSize:'small'});
  expect(localStorage.getItem('unrelated')).toBe('other');
  mount();
  expectSelected('small');
});

it('syncs all three tiers from storage events without rewriting preferences or unrelated data',()=>{
  mount();
  localStorage.setItem('unrelated','other');
  for(const size of ['small','xl','large','small']){
    const stored=JSON.stringify({readingSize:size,view:'list',sources:{'example.jp':'image'}});
    localStorage.setItem(key,stored);
    const writes=vi.spyOn(Storage.prototype,'setItem');
    storageChanged();
    expectSelected(size);
    expect(localStorage.getItem(key)).toBe(stored);
    expect(localStorage.getItem('unrelated')).toBe('other');
    expect(writes).not.toHaveBeenCalled();
    writes.mockRestore();
  }
  localStorage.removeItem(key);
  storageChanged(null);
  expectSelected('large');
  expect(localStorage.getItem(key)).toBeNull();
});

it('ignores unrelated storage events and does not replace a local small choice while memory is paused',()=>{
  mount();
  localStorage.setItem(key,'{"readingSize":"xl"}');
  storageChanged('unrelated');
  expectSelected('large');
  setMemoryEnabled(false);
  pick('small');
  for(const size of ['large','xl','small']){
    localStorage.setItem(key,JSON.stringify({readingSize:size}));
    storageChanged();
    expectSelected('small');
  }
  localStorage.removeItem(key);
  storageChanged(null);
  expectSelected('small');
});

it('does not overwrite history, source choices or an unrelated key',()=>{localStorage.setItem(key,'{"view":"list","sources":{"example.jp":"image"}}');localStorage.setItem('unrelated','other');mount();pick('xl');expect(JSON.parse(localStorage.getItem(key)!)).toEqual({view:'list',sources:{'example.jp':'image'},readingSize:'xl'});expect(localStorage.getItem('unrelated')).toBe('other');});
it('remembers map label scale separately and honors clear and pause',()=>{expect(getLargeMapLabels()).toBe(true);saveReadingSize('xl');expect(saveLargeMapLabels(false)).toBe(true);expect(getLargeMapLabels()).toBe(false);expect(getReadingSize()).toBe('xl');clearMemory();expect(getLargeMapLabels()).toBe(true);setMemoryEnabled(false);expect(saveLargeMapLabels(false)).toBe(false);expect(localStorage.getItem(key)).toBeNull();});
