import {createArticlePhoto} from './article-photo-render';
import {appendMascotPreviewStaticEmbed,findMascotGuideArticlePhoto,getMascotLinkPreviews,type MascotSourcePreview} from './mascot-boot-source';
import {travelAnchor} from './travel-anchor';
import type {MascotEntry} from './mascot-directory';

type SourcePreview=MascotSourcePreview;
const previews=getMascotLinkPreviews();
const sourcePreviewCache=new WeakMap<MascotEntry,SourcePreview|null>();
const entriesByPrefCache=new WeakMap<readonly MascotEntry[],Map<string,MascotEntry[]>>();
function getEntriesByPref(entries:readonly MascotEntry[]):Map<string,MascotEntry[]> {
  let map=entriesByPrefCache.get(entries);
  if(!map){
    map=new Map<string,MascotEntry[]>();
    for(const item of entries){
      if(!sourceMascotPreview(item))continue;
      const list=map.get(item.code);
      if(list)list.push(item);else map.set(item.code,[item]);
    }
    entriesByPrefCache.set(entries,map);
  }
  return map;
}
/** Link previews are source-hosted, not a claim of an open image licence. */
export function sourceMascotPreview(entry:MascotEntry):SourcePreview|undefined {
  if(sourcePreviewCache.has(entry))return sourcePreviewCache.get(entry)??undefined;
  const preview=previews[entry.id];
  if(!preview||preview.sourceUrl!==entry.sourceUrl){sourcePreviewCache.set(entry,null);return undefined;}
  try {
    const url=new URL(preview.url);
    if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash){sourcePreviewCache.set(entry,null);return undefined;}
    if(entry.id.startsWith('association-')){
      if(!entry.sourceUrl.startsWith('https://gotouchi-chara.jp/chara/')||url.hostname!=='gotouchi-chara.jp'
        ||!url.pathname.startsWith('/wp_jlca/wp-content/uploads/')||!/\.(?:jpe?g|png|gif|webp)$/i.test(url.pathname)){sourcePreviewCache.set(entry,null);return undefined;}
    }else if(!entry.sourceId||!/^\d{4,8}$/.test(entry.sourceId)||entry.id!==`yurugp-${entry.sourceId}`
      ||entry.sourceUrl!==`https://www.yurugp.jp/yvs/vote/detail/${entry.sourceId}`||url.hostname!=='www.yurugp.jp'
      ||!url.pathname.startsWith('/rails/active_storage/blobs/proxy/')
      ||!/\.(?:jpe?g|png|gif|webp)$/i.test(url.pathname)){sourcePreviewCache.set(entry,null);return undefined;}
    sourcePreviewCache.set(entry,preview);
    return preview;
  }catch{sourcePreviewCache.set(entry,null);return undefined;}
}
function sourceLink(label:string,href:string):HTMLAnchorElement {
  const link=document.createElement('a');link.textContent=label;link.href=href;
  link.target='_blank';link.rel='noopener noreferrer external';return link;
}
function unavailable(figure:HTMLElement,text:string):void {
  const note=document.createElement('p');note.className='mascot-preview-empty';note.textContent=text;
  figure.prepend(note);
}
export function appendMascotPreview(card:HTMLElement,entry:MascotEntry,entries:readonly MascotEntry[]):void {
  if(card.querySelector('figure img'))return;
  let figure:HTMLElement|undefined;
  if(entry.articleTitle){
    const article=findMascotGuideArticlePhoto(entry.code,entry.articleTitle);
    if(article)figure=createArticlePhoto(article);
    else {
      // Reuse the exact reviewed source embed and its full attribution without widening its allowlist.
      const holder=document.createElement('article');holder.id=travelAnchor('guide',entry.articleTitle);
      holder.setAttribute('aria-label',entry.articleTitle);
      const text=document.createElement('div');text.className='lg-item-text';holder.append(text);
      if(appendMascotPreviewStaticEmbed(holder,entry.code,entry.articleTitle))figure=holder.querySelector<HTMLElement>('figure')!;
    }
  }
  if(!figure){
    const selfPreview=sourceMascotPreview(entry);
    const source=selfPreview?entry:entry.articleTitle?(getEntriesByPref(entries).get(entry.code)??[]).find(other=>other.nameTerms.some(term=>entry.nameTerms.includes(term))):undefined;
    const preview=source?sourceMascotPreview(source):undefined;
    if(source&&preview){
      figure=document.createElement('figure');figure.className='mascot-source-preview';
      const link=sourceLink('',preview.sourceUrl);link.setAttribute('aria-label',`${source.name}：查看來源圖片及介紹`);
      const image=document.createElement('img');image.alt=`${source.name}（${source.locality}）的來源預覽圖`;
      image.setAttribute('loading','lazy');image.setAttribute('decoding','async');image.referrerPolicy='strict-origin-when-cross-origin';
      image.width=240;image.height=180;link.append(image);
      const caption=document.createElement('figcaption');
      caption.append(source!==entry?`角色／成員預覽：${source.name} · `:'來源預覽 · ',sourceLink(source.sourceLabel??'角色原頁',preview.sourceUrl));
      figure.append(link,caption);image.src=preview.url;
    }
  }
  if(!figure){
    figure=document.createElement('figure');unavailable(figure,'暫未有預覽圖，請睇角色原頁。');
  }
  figure.classList.add('mascot-photo','mascot-preview');
  const image=figure.querySelector('img');
  if(image)image.addEventListener('error',()=>{
    const parent=image.parentElement;
    if(parent?.tagName==='A')parent.remove();else image.remove();
    if(!figure!.querySelector('.mascot-preview-empty'))unavailable(figure!,'預覽圖未能載入，請睇角色原頁。');
  },{once:true});
  card.prepend(figure);
}
