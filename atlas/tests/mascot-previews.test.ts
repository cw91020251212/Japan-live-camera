// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
vi.mock('../data/mascot-link-previews.json?raw',()=>({default:JSON.stringify({items:{
  'yurugp-00000491':{url:'https://www.yurugp.jp/rails/active_storage/blobs/proxy/signed-token/00000491_image3.jpg',sourceUrl:'https://www.yurugp.jp/yvs/vote/detail/00000491'},
  'association-post-1937':{url:'https://gotouchi-chara.jp/wp_jlca/wp-content/uploads/2020/05/POWkun.png',sourceUrl:'https://gotouchi-chara.jp/chara/powkun/'}
}})}));
import {buildMascotEntries,MASCOT_ENTRIES,type MascotDirectoryItem} from '../src/mascot-directory';
import {appendMascotPreview,sourceMascotPreview} from '../src/mascot-previews';
import {getArticlePhotos} from '../src/article-photos';
const item:MascotDirectoryItem={id:'yurugp-00000491',sourceId:'00000491',name:'KAZUMOちゃん',code:'01',locality:'留萌市',scope:'municipality',sourceUrl:'https://www.yurugp.jp/yvs/vote/detail/00000491',sourceLabel:'ゆるキャラグランプリ公式サイト'};
const entries=buildMascotEntries({}, {asOf:'',items:[item]});
describe('mascot card image previews',()=>{
  it('binds source-hosted image to the exact known ID and original URL',()=>{
    expect(sourceMascotPreview(entries[0])?.url).toContain('/00000491_image3.jpg');
    expect(sourceMascotPreview({...entries[0],sourceId:'00000492'})).toBeUndefined();
    expect(sourceMascotPreview({...entries[0],sourceUrl:'https://example.test/'})).toBeUndefined();
    expect(sourceMascotPreview({...entries[0],id:'unregistered'})).toBeUndefined();
  });
  it('renders a linked lazy image at the top with character alt and source attribution',()=>{
    const card=document.createElement('article');card.innerHTML='<h3>KAZUMOちゃん</h3>';
    appendMascotPreview(card,entries[0],entries);
    const image=card.querySelector<HTMLImageElement>('img')!;
    expect(card.firstElementChild?.tagName).toBe('FIGURE');expect(image.alt).toContain('KAZUMOちゃん');
    expect(image.getAttribute('loading')).toBe('lazy');expect(image.getAttribute('decoding')).toBe('async');
    expect(image.closest('a')?.href).toBe(item.sourceUrl);expect(card.querySelector('figcaption')?.textContent).toContain(item.sourceLabel);
    expect(card.textContent).not.toContain('CC BY');
  });
  it('supports the association page share preview without confusing it with a licensed local photo',()=>{
    const association=buildMascotEntries({}, {asOf:'',items:[{...item,id:'association-post-1937',sourceId:'post-1937',name:'POWくん',sourceUrl:'https://gotouchi-chara.jp/chara/powkun/',sourceLabel:'日本ご当地キャラクター協会'}]})[0];
    expect(sourceMascotPreview(association)?.url).toContain('POWkun.png');
    const card=document.createElement('article');appendMascotPreview(card,association,[association]);
    expect(card.querySelector('figcaption')?.textContent).toContain('日本ご当地キャラクター協会');
  });
  it('replaces a failed image with a clear notice while keeping its original source link',()=>{
    const card=document.createElement('article');appendMascotPreview(card,entries[0],entries);
    card.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(card.querySelector('img')).toBeNull();expect(card.textContent).toContain('預覽圖未能載入');
    expect(card.querySelector('figcaption a')?.getAttribute('href')).toBe(item.sourceUrl);
  });
  it('reuses only the exact reviewed native county article image with full original credits',()=>{
    const entry=MASCOT_ENTRIES.find(entry=>entry.code==='01'&&entry.articleTitle)!;
    const photo=getArticlePhotos('01').find(photo=>photo.title===entry.articleTitle)!;
    const card=document.createElement('article');appendMascotPreview(card,entry,[entry]);
    expect(card.querySelector('img')?.getAttribute('src')).toBe(import.meta.env.BASE_URL+photo.photo.url.slice(1));
    expect(card.querySelector('img')?.getAttribute('alt')).toBe(photo.photo.alt);
    expect(card.textContent).toContain(photo.photo.author);expect(card.textContent).toContain(photo.photo.license);
    expect(card.querySelector(`a[href="${photo.rights.characterRightsUrl}"]`)).not.toBeNull();
  });
  it('does not borrow a county image for an unrelated city mascot or invent a replacement',()=>{
    const other=buildMascotEntries({}, {asOf:'',items:[{...item,id:'another-city',sourceId:undefined}]})[0];
    const card=document.createElement('article');appendMascotPreview(card,other,MASCOT_ENTRIES);
    expect(card.querySelector('img')).toBeNull();expect(card.textContent).toContain('暫未有預覽圖');
  });
});
