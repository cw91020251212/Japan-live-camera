import {escapeHtml as esc} from './ui';
import variantWidths from './mountain-photo-variant-widths.json';

export type MountainResearchLink={title:string;url:string};
export type MountainResearchRoute={name:string;trailhead:string;feature:string;sourceUrl:string;sourceTitle:string};
export type MountainResearchHut={name:string;route:string;feature:string;sourceUrl:string;sourceTitle:string};
export type MountainResearchHighlight={text:string;sourceUrl:string;sourceTitle:string};
export type MountainVisitorStats={period:string;count:number;metric:string;sourceUrl:string;sourceTitle:string};
export type MountainEnrichment={
  description:string;
  routes:MountainResearchRoute[];
  huts:MountainResearchHut[];
  highlights:MountainResearchHighlight[];
  visitorStats:MountainVisitorStats|null;
  sources:MountainResearchLink[];
};
export type MountainGalleryPhoto={
  src:string;
  alt:string;
  caption:string;
  author:string;
  originalTitle?:string;
  sourceUrl:string;
  license:string;
  licenseUrl?:string;
  modification?:string;
};

function httpsUrl(value:string):string|undefined{
  try{
    const url=new URL(value);
    return url.protocol==='https:'?url.href:undefined;
  }catch{return undefined;}
}
function link(url:string,title:string):string{
  const safe=httpsUrl(url);
  return safe?`<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`:esc(title);
}
function localImageUrl(baseUrl:string,src:string):string|undefined{
  const relative=src.replace(/^\/+/, '');
  if(!/^photos\/mountains\/[\w./-]+$/.test(relative)||relative.split('/').includes('..'))return undefined;
  const base=baseUrl.endsWith('/')?baseUrl:`${baseUrl}/`;
  return `${base}${relative}`;
}

export function renderMountainPhotoGallery(mountainName:string,photos:readonly MountainGalleryPhoto[],baseUrl:string):string{
  if(!photos.length)return '';
  const figures=photos.map(photo=>{
    const src=localImageUrl(baseUrl,photo.src);
    if(!src)return '';
    const filename=photo.src.split('/').pop()??'';
    const widths=(variantWidths as Record<string,number[]>)[filename]??[];
    const sizes='(max-width: 500px) calc(100vw - 50px), (max-width: 760px) calc((100vw - 78px)/2), 305px';
    const srcset=(format:'avif'|'webp'|'jpg')=>widths.map(width=>{
      const name=filename.replace(/\.webp$/,'');
      const url=localImageUrl(baseUrl,`photos/mountains/research/variants/${name}-${width}.${format}`);
      return url?`${url} ${width}w`:'';
    }).filter(Boolean).join(', ');
    const avif=srcset('avif'),webp=srcset('webp'),jpeg=srcset('jpg');
    const fallback=widths.length?localImageUrl(baseUrl,`photos/mountains/research/variants/${filename.replace(/\.webp$/,'')}-${widths[0]}.jpg`):src;
    const sourceUrl=httpsUrl(photo.sourceUrl);
    const title=photo.originalTitle||'照片來源作品';
    const source=sourceUrl?link(sourceUrl,title):esc(title);
    const license=photo.licenseUrl?link(photo.licenseUrl,photo.license):esc(photo.license);
    const picture=`<picture>${avif?`<source type="image/avif" srcset="${esc(avif)}" sizes="${sizes}">`:''}${webp?`<source type="image/webp" srcset="${esc(webp)}" sizes="${sizes}">`:''}<img class="photo" src="${esc(fallback??src)}"${jpeg?` srcset="${esc(jpeg)}" sizes="${sizes}"`:''} alt="${esc(photo.alt)}" loading="lazy" decoding="async"></picture>`;
    return `<figure class="mt-mountain-photo"><a href="${esc(src)}">${picture}</a><figcaption><span class="mt-photo-caption">${esc(photo.caption)}</span><span class="mt-photo-credit">作者：${esc(photo.author)}；原作：${source}；授權：${license}${photo.license.startsWith('CC BY-SA')?'；本站轉檔版本依此授權條款分享。':''}</span>${photo.modification?`<span class="mt-photo-modification">修改：${esc(photo.modification)}</span>`:''}</figcaption></figure>`;
  }).join('');
  if(!figures)return '';
  return `<section class="mt-photo-gallery" aria-label="${esc(mountainName)}實景照片"><h3>實景照片（${photos.length}）</h3><div class="mt-photo-gallery-grid">${figures}</div></section>`;
}

export function renderMountainEnrichmentMarkup(item:MountainEnrichment):string{
  const routes=item.routes.length?`<section class="mt-research-section"><h4>主要登山路線</h4><ul>${item.routes.map(route=>`<li><strong>${esc(route.name)}</strong><p>登山口：${esc(route.trailhead)}</p><p>${esc(route.feature)}</p><p class="mt-research-source">資料：${link(route.sourceUrl,route.sourceTitle)}</p></li>`).join('')}</ul></section>`:'';
  const huts=`<section class="mt-research-section"><h4>山屋與避難小屋</h4>${item.huts.length?`<ul>${item.huts.map(hut=>`<li><strong>${esc(hut.name)}</strong><p>所屬路線：${esc(hut.route)}</p><p>${esc(hut.feature)}</p><p class="mt-research-source">資料：${link(hut.sourceUrl,hut.sourceTitle)}</p></li>`).join('')}</ul>`:'<p>目前未找到可核實的代表性山屋資料。</p>'}</section>`;
  const highlights=item.highlights.length?`<section class="mt-research-section"><h4>山岳亮點</h4><ul>${item.highlights.map(highlight=>`<li><p>${esc(highlight.text)}</p><p class="mt-research-source">資料：${link(highlight.sourceUrl,highlight.sourceTitle)}</p></li>`).join('')}</ul></section>`:'';
  const stats=item.visitorStats&&Number.isFinite(item.visitorStats.count)&&item.visitorStats.count>=0?`<section class="mt-research-section mt-visitor-stats"><h4>登山人數統計</h4><p><strong>${esc(item.visitorStats.period)}：${item.visitorStats.count.toLocaleString('en-US')}</strong></p><p>${esc(item.visitorStats.metric)}</p><p class="mt-research-source">資料：${link(item.visitorStats.sourceUrl,item.visitorStats.sourceTitle)}</p></section>`:'';
  const sources=item.sources.length?`<details class="mt-research-sources"><summary>介紹資料來源（${item.sources.length}）</summary><ul>${item.sources.map(source=>`<li>${link(source.url,source.title)}</li>`).join('')}</ul></details>`:'';
  return `<section class="mt-research"><h3>山岳介紹</h3><p class="mt-mountain-description">${esc(item.description)}</p>${routes}${huts}${highlights}${stats}${sources}<p class="mt-mountain-disclaimer">資料整理自列出的官方或可靠來源，供行程研究參考；登山路線、登山口、山屋營業及道路安排可能因季節、天候或災害改變。出發前請查管理單位最新公告，並自行評估裝備、體能、天氣與火山警戒。</p></section>`;
}
