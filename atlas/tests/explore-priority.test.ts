// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach,expect,it,vi} from 'vitest';
import {bindMemoryControls} from '../src/memory-controls';
import {bindReadingSize} from '../src/reading-size';
import {memoryEnabled,saveReadingSize,getReadingSize} from '../src/memory';

beforeEach(()=>{localStorage.clear();document.body.replaceChildren();});
function guide(){
  const source=readFileSync('src/main.ts','utf8');
  document.body.innerHTML=source.match(/<dialog class="guide"[\s\S]*?<\/dialog>/)![0];
  const dialog=document.querySelector<HTMLDialogElement>('.guide')!;
  bindMemoryControls(dialog);
  dialog.querySelector<HTMLDetailsElement>('.guide-memory')!.open=true;
  return dialog;
}
it('puts watching steps before collapsed privacy, records and source sections',()=>{
  const dialog=guide();
  const wrap=dialog.querySelector('.guide-wrap')!;
  expect(wrap.children[1].classList.contains('guide-steps')).toBe(true);
  expect(dialog.querySelectorAll('.guide-steps li')).toHaveLength(3);
  for(const cls of ['guide-privacy','guide-sources'])expect(dialog.querySelector<HTMLDetailsElement>(`.${cls}`)!.open).toBe(false);
  expect(dialog.querySelector('.memory-controls')!.parentElement!.className).toBe('guide-memory');
  expect(dialog.querySelector('.guide-sources p a')!.getAttribute('href')).toBe('/photo-credits.html');
});
it('never clears on opening or cancelling and restores focus',()=>{
  saveReadingSize('xl');const dialog=guide();
  const open=dialog.querySelector<HTMLButtonElement>('.clear-open')!;
  const cancel=dialog.querySelector<HTMLButtonElement>('.clear-cancel')!;
  const prompt=dialog.querySelector<HTMLElement>('.clear-prompt')!;
  expect(open.getAttribute('aria-controls')).toBe(prompt.id);
  open.click();expect(prompt.hidden).toBe(false);expect(document.activeElement).toBe(cancel);
  expect(getReadingSize()).toBe('xl');expect(open.getAttribute('aria-expanded')).toBe('true');
  cancel.click();expect(prompt.hidden).toBe(true);expect(getReadingSize()).toBe('xl');expect(document.activeElement).toBe(open);
  open.click();cancel.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  expect(prompt.hidden).toBe(true);expect(document.activeElement).toBe(open);
});
it('asks before disabling recording because that also deletes preferences',()=>{
  saveReadingSize('xl');const dialog=guide();
  const checkbox=dialog.querySelector<HTMLInputElement>('.memory-controls input')!;
  checkbox.click();expect(memoryEnabled()).toBe(true);expect(checkbox.checked).toBe(true);expect(getReadingSize()).toBe('xl');
  expect(dialog.querySelector<HTMLElement>('.clear-prompt')!.hidden).toBe(false);
  dialog.querySelector<HTMLButtonElement>('.clear-cancel')!.click();expect(memoryEnabled()).toBe(true);
  checkbox.click();dialog.querySelector<HTMLButtonElement>('.clear-confirm')!.click();
  expect(memoryEnabled()).toBe(false);expect(localStorage.getItem('machi-atlas.preferences.v1')).toBeNull();
  expect(dialog.querySelector('[role=status]')!.textContent).toContain('已停止');expect(document.activeElement).toBe(checkbox);
});
it('resets unfinished confirmation when the guide closes',()=>{
  const dialog=guide();dialog.querySelector<HTMLButtonElement>('.clear-open')!.click();
  dialog.dispatchEvent(new Event('close'));
  expect(dialog.querySelector<HTMLElement>('.clear-prompt')!.hidden).toBe(true);
  expect(dialog.querySelector('.clear-open')!.getAttribute('aria-expanded')).toBe('false');
});
it('keeps reading choices and done action before storage feedback',()=>{
  document.body.innerHTML='<button>字體大小</button>';bindReadingSize(document.querySelector('button')!);
  const inner=document.querySelector('.reading-inner')!;
  expect(Array.from(inner.children).indexOf(inner.querySelector('.reading-done')!)).toBeLessThan(Array.from(inner.children).indexOf(inner.querySelector('.reading-feedback')!));
  expect(inner.querySelectorAll('input[type=radio]')).toHaveLength(3);
});
it('has reachable credit indexes and keeps every named author and external source link',()=>{
  document.body.innerHTML=readFileSync('photo-credits.html','utf8');
  const authors=['Ramon Buçard','sabari nathan','Reginald Pentinio','Charlie_or_Y-N','Alpsdake','Haha169','Captain76','T-KIMURA','さかおり','TOKUMI','Angaurits','Basile Morin','na0905','David Kernan','Marion & Christoph Aistleitner','redlegsfan21','そらみみ'];
  authors.forEach(name=>expect(document.body.textContent).toContain(name));
  const links=document.querySelectorAll<HTMLAnchorElement>('.credit-index a');
  expect(Array.from(links,a=>a.getAttribute('href'))).toEqual(['#credit-home','#credit-seasons','#credit-regions','#credit-prefectures','#credit-mountains']);
  links.forEach(a=>expect(document.querySelector(a.getAttribute('href')!)).not.toBeNull());
  expect(document.querySelector<HTMLDetailsElement>('.credit-technical')!.open).toBe(false);
  expect(document.querySelectorAll('a[href^="https:"]').length).toBeGreaterThanOrEqual(30);
  expect(document.querySelectorAll('section')).toHaveLength(10);
});
it('statically keeps homepage navigation visible and does not override the photograph or header',()=>{
  const css=readFileSync('src/explore-priority.css','utf8');
  expect(css).toContain('.home-main .hero-inner .home-start {\n  display: flex;');
  expect(css).not.toMatch(/\.hero-scene|\.hero-picture|\.site-header|\.spot-search/);
  expect(css).toContain('min-height: 44px;');
  expect(css).not.toMatch(/font-size:\s*\d+px/);
});
