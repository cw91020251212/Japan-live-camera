// @vitest-environment jsdom
import {beforeEach,afterEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {CHAPTERS,findPrefectures,mountPrefectureDirectory,chapterForPrefecture} from '../src/prefecture-directory';
import {markContentViewed} from '../src/memory';
import {PREFECTURES} from '../src/regions';
let root:HTMLElement,cleanup:()=>void;
const links=()=>Array.from(root.querySelectorAll<HTMLAnchorElement>('.prefecture-list a'));
const next=()=>root.querySelector<HTMLButtonElement>('[data-chapter-next]')!;
const prev=()=>root.querySelector<HTMLButtonElement>('[data-chapter-prev]')!;
function submit(value:string){root.querySelector<HTMLInputElement>('input')!.value=value;root.querySelector('form')!.dispatchEvent(new Event('submit',{cancelable:true}));}
function restore(path:string){history.replaceState(null,'',path);window.dispatchEvent(new PopStateEvent('popstate'));}
beforeEach(()=>{localStorage.clear();history.replaceState(null,'','/');document.body.innerHTML='<main class="home-main"><div id="directory"></div></main>';root=document.querySelector('#directory')!;cleanup=mountPrefectureDirectory(root);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('seven north-to-south prefecture chapters',()=>{
 it('contains all 47 codes once, in the required seven groups, without image cards',()=>{
  const seen:string[]=[];
  [7,7,9,7,5,4,8].forEach((count,index)=>{
   expect(root.querySelector('h3')!.textContent).toBe(CHAPTERS[index].label);
   expect(links()).toHaveLength(count);
   expect(root.textContent).not.toMatch(/全國主題|47 都道府縣吉祥物|各地運動員/);
   expect(root.querySelector('.chapter-content')!.nextElementSibling).toBe(root.querySelector('.chapter-navigation'));
   links().forEach(a=>{const u=new URL(a.href);expect(u.pathname).toMatch(/^\/places\/\d{2}$/);expect(u.searchParams.get('area')).toBe(CHAPTERS[index].id);seen.push(u.pathname.slice(-2));});
   if(index<6)next().click();
  });
  expect(seen).toEqual(PREFECTURES.map(p=>p.code));expect(new Set(seen).size).toBe(47);
  expect(next().disabled).toBe(true);expect(root.querySelector('img,.region-card,[data-view]')).toBeNull();
 });
 it('marks visited prefectures, updates the 47-page progress, and offers the next unread place',()=>{
  expect(root.querySelector('[data-reading-count]')?.textContent).toBe('地方頁已看 0 / 47');
  markContentViewed('prefecture',PREFECTURES[0].code);
  window.dispatchEvent(new Event('atlas-memory-change'));
  expect(root.querySelector('[data-reading-count]')?.textContent).toBe('地方頁已看 1 / 47');
  expect(root.querySelector('.prefecture-list li.is-read .prefecture-visit-status')?.textContent).toBe('已看');
  expect(new URL(root.querySelector<HTMLAnchorElement>('[data-next-unread-prefecture]')!.href).pathname).toBe(`/places/${PREFECTURES[1].code}`);
 });
 it('starts north, bounds navigation, pushes the URL and restores keyboard focus without scroll',()=>{
  expect(prev().disabled).toBe(true);expect(root.querySelector<HTMLDetailsElement>('details')!.open).toBe(false);expect(root.querySelector('.prefecture-list')!.nextElementSibling?.classList.contains('directory-clear')).toBe(true);expect(root.querySelectorAll('.prefecture-code')).toHaveLength(0);expect(root.querySelectorAll('.prefecture-name [lang="ja"]')).toHaveLength(7);const focus=vi.spyOn(HTMLElement.prototype,'focus');next().click();
  expect(location.search).toBe('?area=kanto');expect(location.hash).toBe('#regions');expect(focus).toHaveBeenLastCalledWith({preventScroll:true});expect(document.activeElement).toBe(links()[0]);
  prev().click();expect(location.search).toBe('?area=north');
 });
 it('jumps with one compact select and restores area on popstate',()=>{
  const select=root.querySelector<HTMLSelectElement>('select')!;expect(select.options).toHaveLength(7);
  select.value='kyushu';select.dispatchEvent(new Event('change'));expect(links()).toHaveLength(8);expect(location.search).toBe('?area=kyushu');
  restore('/?area=kanto#regions');expect(select.value).toBe('kanto');expect(links().some(a=>new URL(a.href).pathname==='/places/13')).toBe(true);
  restore('/?area=unknown#regions');expect(select.value).toBe('north');
 });
 it.each(['東京都','東京','东京都','沖縄県','沖繩','冲绳','廣島縣','广岛县','鹿児島','鹿儿岛','静岡','靜岡','神奈川','和歌山','滋贺县','佐贺','鸟取','兵库县','新泻','枥木'])('searches Japanese, Chinese and common short names: %s',query=>{
  expect(findPrefectures(query).length).toBeGreaterThan(0);
 });
 it('searches all 47 across chapters and carries both area and keyword into the destination',()=>{
  next().click();submit('沖繩');expect(links()).toHaveLength(1);
  const u=new URL(links()[0].href);expect(u.pathname).toBe('/places/47');expect(u.searchParams.get('area')).toBe('kanto');expect(u.searchParams.get('find')).toBe('沖繩');
  expect(root.querySelector<HTMLDetailsElement>('details')!.open).toBe(true);expect(new URL(location.href).searchParams.get('find')).toBe('沖繩');expect(root.querySelector('[role=status]')!.textContent).toContain('1 個');
  root.querySelector<HTMLButtonElement>('.directory-clear')!.click();expect(root.querySelector('h3')!.textContent).toBe('關東');expect(links()).toHaveLength(7);expect(location.search).toBe('?area=kanto');
 });
 it('restores a searchable URL, including zero matches, without turning the query into markup',()=>{
  restore('/?area=shikoku&find='+encodeURIComponent('冲绳')+'#regions');expect(root.querySelector<HTMLInputElement>('input')!.value).toBe('冲绳');expect(new URL(links()[0].href).pathname).toBe('/places/47');
  submit('<img src=x>');expect(links()).toHaveLength(0);expect(root.querySelector('img')).toBeNull();expect(root.querySelector('.directory-empty')!.textContent).toContain('找不到');
  restore('/?area=shikoku#regions');expect(links()).toHaveLength(4);expect(root.querySelector<HTMLInputElement>('input')!.value).toBe('');
 });
 it('clears an active keyword without leaving keyboard focus inside the collapsed search',()=>{
  submit('東京');const input=root.querySelector<HTMLInputElement>('input')!;input.focus();input.value='';input.dispatchEvent(new Event('input'));
  expect(root.querySelector<HTMLDetailsElement>('details')!.open).toBe(false);expect(document.activeElement).toBe(root.querySelector('summary'));expect(new URL(location.href).searchParams.has('find')).toBe(false);expect(links()).toHaveLength(7);
 });
 it('maps single-prefecture and island destinations to their directory chapters',()=>{
  expect(chapterForPrefecture('01')).toBe('north');expect(chapterForPrefecture('47')).toBe('kyushu');
 });
 it('keeps the map entrance beside the heading and carries directory state without preselecting a prefecture',()=>{
  const entry=root.querySelector<HTMLAnchorElement>('.directory-atlas-link')!;
  expect(entry.textContent).toBe('從地圖選');expect(entry.previousElementSibling?.id).toBe('regions');
  expect(entry.closest('details')).toBeNull();expect(entry.hidden).toBe(false);
  expect(new URL(entry.href).pathname).toBe('/prefecture-map');expect(new URL(entry.href).searchParams.has('pref')).toBe(false);
  next().click();submit('沖繩');
  expect([...new URL(entry.href).searchParams.entries()]).toEqual([['area','kanto'],['find','沖繩']]);
  restore('/?area=shikoku&find=東京&pref=23&camera=private#regions');
  expect([...new URL(entry.href).searchParams.entries()]).toEqual([['area','shikoku'],['find','東京']]);
  history.replaceState(null,'','/?area=chubu#regions');window.dispatchEvent(new Event('pageshow'));
  expect(root.querySelector<HTMLSelectElement>('select')!.value).toBe('chubu');expect(new URL(entry.href).searchParams.has('find')).toBe(false);
  expect(new URL(entry.href).searchParams.get('area')).toBe('chubu');expect(links()).toHaveLength(9);
 });
 it('bounds restored and submitted searches consistently for round trips',()=>{
  restore('/?area=invalid&find='+encodeURIComponent('縣'.repeat(80))+'#regions');
  expect(root.querySelector<HTMLInputElement>('input')!.value).toHaveLength(64);
  expect(new URL(root.querySelector<HTMLAnchorElement>('.directory-atlas-link')!.href).searchParams.get('find')).toHaveLength(64);
 });
 it('defines wrapping, rem-sized text and XL 320px touch controls without thumbnail loading',()=>{
  const css=readFileSync('src/prefecture-directory.css','utf8');expect(css).toContain('min-height: 44px; min-width: 44px;');expect(css).toContain('grid-template-columns: minmax(0, 1fr)');expect(css).toContain('overflow-wrap: anywhere');expect(css).toContain("html[data-reading-size='xl'] .home-main .prefecture-search input");expect(css).not.toContain('background-image');expect(css).not.toMatch(/font-size:\s*\d+px/);
 });
});
