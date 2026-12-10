// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
vi.mock('../data/mascot-directory.json?raw',()=>({default:'{"asOf":"2026-12-10","items":[]}'}));
import {buildMascotEntries,mountMascotDirectory,MASCOT_PAGE_SIZE,type MascotDirectoryItem,type MascotDirectoryPhoto} from '../src/mascot-directory';
const photo:MascotDirectoryPhoto={url:'/photos/mascot-index-fixture.jpg',caption:'角色與當地活動',alt:'當地吉祥物在活動現場',author:'Fixture photographer',license:'CC BY-SA 4.0',sourceUrl:'https://example.test/photo',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',width:800,height:600};
const items:MascotDirectoryItem[]=Array.from({length:123},(_,i)=>({id:`fixture-${i}`,name:i===0?'ひこにゃん':`テスト${i}`,aliases:i===0?['Hikonyan','彥根貓']:[],code:'25',locality:'彦根市',scope:'municipality',sourceUrl:`https://example.test/profile/${i}`,sourceLabel:'市町村角色公開介紹',...(i===0?{photo}:{}),...(i===1?{imageUrl:'https://example.test/not-licensed.jpg'}:{})}));
const entries=buildMascotEntries({}, {asOf:'2026-12-10',items});
let root:HTMLElement,cleanup:(()=>void)|undefined;
beforeEach(()=>{root=document.createElement('main');document.body.append(root);history.replaceState({},'','/mascots/');});
afterEach(()=>{cleanup?.();cleanup=undefined;root.remove();vi.restoreAllMocks();});
function mount(params=new URLSearchParams()){cleanup=mountMascotDirectory(root,params,entries,'2026-12-10');}
describe('mascot directory accessible interface',()=>{
  it('shows a real count and bounded cards, with usable next/previous and page chooser',()=>{
    mount();expect(root.querySelector('.mascot-status')?.textContent).toContain('123 筆');expect(root.querySelectorAll('.mascot-card')).toHaveLength(MASCOT_PAGE_SIZE);
    expect(root.querySelector<HTMLButtonElement>('[data-mascot-prev]')!.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-mascot-next]')!.click();expect(new URL(location.href).searchParams.get('page')).toBe('2');expect(root.querySelector('.mascot-status')?.textContent).toContain('49–96');expect(document.activeElement).toBe(root.querySelector('.mascot-results-title'));
    const chooser=root.querySelector<HTMLSelectElement>('.mascot-page')!;chooser.value='3';chooser.dispatchEvent(new Event('change'));
    expect(root.querySelectorAll('.mascot-card')).toHaveLength(27);expect(root.querySelector<HTMLButtonElement>('[data-mascot-next]')!.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-mascot-prev]')!.click();expect(root.querySelectorAll('.mascot-card')).toHaveLength(48);
  });
  it('filters live, supports Enter submit, persists q/pref and resets pagination',()=>{
    mount(new URLSearchParams('page=2'));const input=root.querySelector<HTMLInputElement>('#mascot-query')!;input.value='Hikonyan';input.dispatchEvent(new Event('input'));
    expect(root.querySelectorAll('.mascot-card')).toHaveLength(1);expect(location.search).toContain('q=Hikonyan');expect(location.search).not.toContain('page=');
    root.querySelector('form')!.dispatchEvent(new Event('submit',{cancelable:true}));expect(document.activeElement).toBe(root.querySelector('.mascot-results-title'));
    const select=root.querySelector<HTMLSelectElement>('.mascot-pref')!;select.value='25';select.dispatchEvent(new Event('change'));expect(new URL(location.href).searchParams.get('pref')).toBe('25');
    root.querySelector<HTMLButtonElement>('.mascot-reset')!.click();expect(root.querySelectorAll('.mascot-card')).toHaveLength(48);expect(document.activeElement).toBe(input);
  });
  it('restores direct query links, validates filters, and reports zero without false galleries',()=>{
    mount(new URLSearchParams('q=Hikonyan&pref=25'));expect(root.querySelector('.mascot-card h3')?.textContent).toBe('ひこにゃん');
    history.replaceState({},'','/mascots/?q=nothing&pref=25');window.dispatchEvent(new PopStateEvent('popstate'));expect(root.querySelector('.mascot-status')?.textContent).toContain('0 筆');expect(root.querySelector('.mascot-empty')).not.toBeNull();expect(root.querySelector('img, iframe, .gallery')).toBeNull();
    history.replaceState({},'','/mascots/?pref=99&scope=invalid&page=999');window.dispatchEvent(new PopStateEvent('popstate'));expect(root.querySelector<HTMLSelectElement>('.mascot-pref')!.value).toBe('');expect(root.querySelectorAll('.mascot-card')).toHaveLength(27);
  });
  it('renders only the licensed optional actual-image element with correct source, sizing, lazy loading and credits',()=>{
    mount();const img=root.querySelector<HTMLImageElement>('.mascot-photo img')!;expect(img.getAttribute('src')).toBe(`${import.meta.env.BASE_URL}photos/mascot-index-fixture.jpg`);expect(img.alt).toBe(photo.alt);expect(img.getAttribute('loading')).toBe('lazy');expect(img.width).toBe(800);expect(img.height).toBe(600);expect(img.closest('a')?.href).toBe(photo.sourceUrl);
    expect(root.querySelector('.mascot-photo figcaption')?.textContent).toContain(photo.author);expect(root.querySelector(`.mascot-photo a[href="${photo.licenseUrl}"]`)).not.toBeNull();expect(root.querySelectorAll('img')).toHaveLength(1);
    expect(root.querySelector('[data-mascot-id="fixture-1"] img')).toBeNull();expect(root.querySelector('iframe')).toBeNull();
  });
  it('makes outside character identity and municipality clear in source accessible name, without false county article link',()=>{
    mount(new URLSearchParams('q=Hikonyan'));const source=root.querySelector<HTMLAnchorElement>('.mascot-source-link')!;expect(source.textContent).toContain('睇角色原頁');expect(source.getAttribute('aria-label')).toContain('ひこにゃん');expect(source.getAttribute('aria-label')).toContain('滋賀縣 · 彦根市');expect(source.target).toBe('_blank');expect(source.rel).toContain('noopener');expect(root.querySelector('.mascot-article-link')).toBeNull();
  });
  it('escapes imported labels and never renders provenance-only imageUrl',()=>{
    cleanup=mountMascotDirectory(root,new URLSearchParams(),buildMascotEntries({}, {asOf:'',items:[{...items[1],name:'<img src=x onerror=alert(1)>',summary:'<script>bad</script>',locality:'<b>town</b>'}]}));
    expect(root.querySelector('h3')?.textContent).toContain('<img');expect(root.querySelector('script, img')).toBeNull();
  });
  it('handles thousands of entries with only one page of cards in DOM',()=>{
    const big=buildMascotEntries({}, {asOf:'',items:Array.from({length:6000},(_,i)=>({...items[1],id:`big-${i}`,name:`キャラ${i}`}))});
    cleanup=mountMascotDirectory(root,new URLSearchParams(),big);expect(root.querySelectorAll('.mascot-card')).toHaveLength(48);expect(root.querySelector('.mascot-status')?.textContent).toContain('6000 筆');
  });
  it('has a single-column narrow layout, flexible controls, natural image ratio and visible keyboard focus',()=>{
    const css=readFileSync('src/mascot-directory.css','utf8');expect(css).toContain('@media (max-width: 600px)');expect(css).toContain('grid-template-columns: minmax(0, 1fr)');expect(css).toContain('min-width: 0');expect(css).toContain('height: auto');expect(css).toContain('min-height: 44px');expect(css).toContain(':focus-visible');
  });
});
