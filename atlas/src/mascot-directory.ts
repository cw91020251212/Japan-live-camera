import type {GuideCard} from './local-guide-data';
import {PREFECTURES} from './regions';
import {travelAnchor,travelPassageHref} from './travel-anchor';
import {escapeHtml as esc} from './ui';
import {loadMascotDirectoryBoot} from './mascot-boot-source';
import './mascot-directory.css';

export type MascotScope = 'prefecture'|'municipality'|'regional'|'organization';
export type MascotDirectoryPhoto = {url:string;caption:string;alt:string;author:string;license:string;sourceUrl:string;licenseUrl:string;width:number;height:number;creditLine?:string};
export type MascotDirectoryItem = {id:string;name:string;kana?:string;aliases?:string[];code:string;locality:string;scope:MascotScope;summary?:string;sourceUrl:string;sourceLabel?:string;sourceId?:string;imageUrl?:string;photo?:MascotDirectoryPhoto};
export type MascotDirectoryData = {asOf:string;items:MascotDirectoryItem[]};
export type MascotEntry = MascotDirectoryItem & {articleTitle?:string;nameTerms:readonly string[];terms:readonly string[];searchText:string};
export const MASCOT_PAGE_SIZE=48;
const scopes:Record<MascotScope,string>={prefecture:'都道府縣',municipality:'市町村',regional:'地區',organization:'機構'};
const variants:Record<string,string>={'鸟':'鳥','贺':'賀','库':'庫','広':'廣','泻':'潟','枥':'栃','冲':'沖','県':'縣','县':'縣','静':'靜','广':'廣','徳':'德','爱':'愛','岛':'島','児':'兒','儿':'兒','縄':'繩','绳':'繩','长':'長','宫':'宮','东':'東','叶':'葉','冈':'岡','马':'馬','泽':'澤','壶':'壺','侍':'侍','猫':'貓','亲':'親','龙':'龍','须':'須','滨':'濱','浜':'濱','崎':'崎','荘':'莊','庄':'莊','桜':'櫻','樱':'櫻','黒':'黑','国':'國','体':'體','塩':'鹽','盐':'鹽','観':'觀','观':'觀','乡':'鄉','彦':'彥','会':'會'};
/** NFKC folds half-width kana; katakana folds to hiragana, including accented romaji. */
export function normalizeMascotQuery(value:string):string {
  return value.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60))
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC')
    .replace(/./gu,c=>variants[c]??c).replace(/[\s\u3000・･＆&（）()：:、,\-–—'’]/g,'');
}
const romaji=['Kyun chan','Ikubee','Wanko kyodai','Musubimaru','Ndacchi','Kitekerokun','Kibitan','Fureachan','Tochimarukun','Gunmachan','Kobaton|Saitamacchi','Chibakun','Yurito','Kanagawa Kintaro','Tokkikki','Kitokito kun','Hyakumansan','Hapiryu|Dino happiness','Takeda Hishimaru','Arukuma','Minamo','Fujippi','Hidecchi','Tokomaru','Water tan|Uotan','Mayumaro','Mozuyan','Habatan','Sentokun','Kiichan','Toripy','Shimanekko','Momocchi|Uracchi','Hiroshima Kiyomori','Choruru','Sudachikun','Shinsetsuna Aoonikun','Mican|Mikyan|蜜柑狗狗','Kuroshiokun','Ecoton','Tsubosamurai|Tsubonyan','Ganbakun|Ranbachan','Kumamon|くまモン|熊本熊|酷MA萌|酷ま萌','Mejiron','Miyazakiken|ひぃくん|むぅちゃん|かぁくん|Hiikun|Muuchan|Kaakun','Greboo|ぐりぶー|さくら','Hanagasa Mahae|Maharo|マハ朗'];
const readings:Record<string,string[]>={'03':['そばっち','とふっち','こくっち','おもっち','うにっち','Sobacchi','Tofucchi','Kokucchi','Omocchi','Unicchi'],'11':['コバトン','さいたまっち'],'15':['とっぴー','きっぴー'],'18':['はぴりゅう','Dinoはぴねす','ダイノはぴねす','さとりゅう','すぽりゅう','はなりゅう','たべりゅう','Satoryu','Sporyu','Hanaryu','Taberyu'],'19':['たけだひしまる'],'25':['うぉーたん','キャッフィー','チャッフィー','Caffy','Chaffy'],'33':['ももっち','うらっち'],'34':['ひろしまきよもり'],'37':['しんせつなあおおにくん'],'41':['壺侍','壺にゃん','つぼさむらい','つぼにゃん'],'42':['がんばくん','らんばちゃん'],'47':['花笠マハエ','マハエ','はながさまはえ','まはろう']};
const prefectureRomaji=['Hokkaido','Aomori','Iwate','Miyagi','Akita','Yamagata','Fukushima','Ibaraki','Tochigi','Gunma','Saitama','Chiba','Tokyo','Kanagawa','Niigata','Toyama','Ishikawa','Fukui','Yamanashi','Nagano','Gifu','Shizuoka','Aichi','Mie','Shiga','Kyoto','Osaka','Hyogo','Nara','Wakayama','Tottori','Shimane','Okayama','Hiroshima','Yamaguchi','Tokushima','Kagawa','Ehime','Kochi','Fukuoka','Saga','Nagasaki','Kumamoto','Oita','Miyazaki','Kagoshima','Okinawa'];
const isHttp=(value:unknown):value is string=>typeof value==='string'&&/^https?:\/\//i.test(value);
export function reusableMascotPhoto(photo:MascotDirectoryPhoto|undefined):photo is MascotDirectoryPhoto {
  return !!photo&&/^\/photos\/mascot-index-[\w.-]+\.(?:jpe?g|png|webp)$/i.test(photo.url)
    &&!!photo.alt&&!!photo.caption&&!!photo.author&&isHttp(photo.sourceUrl)&&isHttp(photo.licenseUrl)
    &&Number.isInteger(photo.width)&&photo.width>0&&Number.isInteger(photo.height)&&photo.height>0
    &&!/quotation|editorial|criticism|引用|新聞|news/i.test(photo.license)
    &&/CC[ -]?BY(?:[ -]?SA)?\b|CC0|public domain|公共領域|permission|許可|授權/i.test(photo.license);
}
function indexed(item:MascotDirectoryItem,articleTitle?:string):MascotEntry {
  const pref=PREFECTURES.find(p=>p.code===item.code)!;
  const terms=Array.from(new Set([item.name,item.kana??'',...(item.aliases??[]),item.locality,pref.ja,pref.zh,prefectureRomaji[Number(item.code)-1]].filter(Boolean).map(normalizeMascotQuery)));
  const nameTerms=Array.from(new Set([item.name,item.kana??'',...(item.aliases??[])].filter(Boolean).map(normalizeMascotQuery)));
  return {...item,articleTitle,nameTerms,terms,searchText:terms.join('|')};
}
/** Same county is never enough to associate an unrelated city character with a county story. */
export function buildMascotEntries(guides:Record<string,GuideCard>,data:MascotDirectoryData):MascotEntry[] {
  const original:MascotEntry[]=[];
  for(const pref of PREFECTURES)for(const item of guides[pref.code]?.items??[])if(item.category==='mascot'){
    const name=item.title.split(/[：:]/,1)[0];
    original.push(indexed({id:`guide-${pref.code}-${travelAnchor('guide',item.title)}`,name,aliases:[...(romaji[Number(pref.code)-1]??'').split('|'),...(readings[pref.code]??[])],code:pref.code,locality:pref.zh,scope:'prefecture',summary:item.detail,sourceUrl:item.url,sourceLabel:item.sourceLabel},item.title));
  }
  const entries=[...original],ids=new Set(original.map(e=>e.id));
  for(const item of data.items??[]){
    if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.name!=='string'||!item.name||!PREFECTURES.some(p=>p.code===item.code)||!Object.hasOwn(scopes,item.scope)||typeof item.locality!=='string'||!item.locality||!isHttp(item.sourceUrl))continue;
    ids.add(item.id);
    // Only an exact named alias already belonging to the original character can merge.
    const named=[item.name,item.kana??'',...(item.aliases??[])].filter(Boolean).map(normalizeMascotQuery);
    const existing=original.find(e=>e.code===item.code&&item.scope==='prefecture'&&[e.name,...(e.aliases??[])].some(a=>named.includes(normalizeMascotQuery(a))));
    if(existing){
      const updated=indexed({...existing,aliases:Array.from(new Set([...(existing.aliases??[]),item.name,item.kana??'',...(item.aliases??[])])),photo:reusableMascotPhoto(item.photo)?item.photo:existing.photo},existing.articleTitle);
      entries[entries.indexOf(existing)]=updated;original[original.indexOf(existing)]=updated;
    }else entries.push(indexed({...item,photo:reusableMascotPhoto(item.photo)?item.photo:undefined}));
  }
  return entries.sort((a,b)=>a.code.localeCompare(b.code));
}
const mascotBoot=loadMascotDirectoryBoot(buildMascotEntries);
export const MASCOT_DATA:MascotDirectoryData=mascotBoot.data;
export const MASCOT_ENTRIES=mascotBoot.entries;
export function mascotArticleHref(entry:MascotEntry):string|undefined {
  return entry.articleTitle?travelPassageHref(entry.code,travelAnchor('guide',entry.articleTitle)):undefined;
}
export function mascotDirectoryHref(code='',query=''):string {
  const params=new URLSearchParams();if(query)params.set('q',query);if(code)params.set('pref',code);
  return `${import.meta.env.BASE_URL}mascots/${params.size?'?'+params:''}`;
}
export function filterMascots(entries:readonly MascotEntry[],query:string,pref='',scope=''):MascotEntry[] {
  const key=normalizeMascotQuery(query),rank=(e:MascotEntry)=>{
    if(!key)return 0;
    const names=e.nameTerms;
    // Character-name relevance takes precedence over a coincidentally matching county.
    if(names.includes(key))return 0;if(names.some(t=>t.startsWith(key)))return 1;if(names.some(t=>t.includes(key)))return 2;
    return e.terms.includes(key)?3:e.terms.some(t=>t.startsWith(key))?4:5;
  };
  return entries.filter(e=>(!pref||e.code===pref)&&(!scope||e.scope===scope)&&(!key||e.searchText.includes(key))).map((e,index)=>({e,index,rank:rank(e)})).sort((a,b)=>a.rank-b.rank||a.index-b.index).map(row=>row.e);
}
const cleanups=new WeakMap<HTMLElement,()=>void>();
export function mountMascotDirectory(root:HTMLElement,params:URLSearchParams,entries:readonly MascotEntry[]=MASCOT_ENTRIES,asOf=MASCOT_DATA.asOf,loadPreview:()=>Promise<typeof import('./mascot-previews')>=()=>import('./mascot-previews')):()=>void {
  cleanups.get(root)?.();
  let query=params.get('q')??'',pref=PREFECTURES.some(p=>p.code===params.get('pref'))?params.get('pref')!:'',scope=Object.hasOwn(scopes,params.get('scope')??'')?params.get('scope')!:'',page=Math.max(1,Number(params.get('page'))||1);
  root.innerHTML=`<section class="mascot-directory" aria-labelledby="mascot-title"><div class="mascot-heading"><div><p class="mascot-kicker">角色 → 出身地方</p><h1 id="mascot-title">日本吉祥物目錄</h1><p>想知一個吉祥物係邊個、來自邊度？搜尋名字，再睇所屬縣市同角色介紹。</p></div><a href="${import.meta.env.BASE_URL}#regions">← 選都道府縣</a></div>
  <p class="mascot-coverage">收錄 47 個都道府縣的原文角色／組合，並加入有公開來源的市町村、地區及機構角色。日本吉祥物遠多於 47 個；本目錄持續補充，並非全國完整名單。</p>
  <form class="mascot-controls" role="search" aria-label="搜尋日本吉祥物"><label class="mascot-search-label" for="mascot-query">吉祥物名或地方<div class="mascot-search-row"><input id="mascot-query" data-qa="mascot-query" type="search" autocomplete="off" placeholder="熊本熊、さいたまっち、Kumamon…" aria-controls="mascot-results" aria-describedby="mascot-search-help"><button type="submit">搜尋</button></div></label><label>都道府縣<select class="mascot-pref" data-qa="mascot-pref"><option value="">全日本</option>${PREFECTURES.map(p=>`<option value="${p.code}">${esc(p.zh)}</option>`).join('')}</select></label><label>角色所屬<select class="mascot-scope" data-qa="mascot-scope"><option value="">全部類別</option>${Object.entries(scopes).map(([v,label])=>`<option value="${v}">${label}</option>`).join('')}</select></label><button type="button" class="mascot-reset">清除篩選</button></form>
  <p id="mascot-search-help" class="mascot-note">可用日文、讀音、羅馬字別名或中文地名。小組成員的名字也會找到所屬角色組合。</p><h2 class="mascot-results-title" tabindex="-1">收錄角色</h2><p class="mascot-status" data-qa="mascot-status" role="status" aria-live="polite" aria-atomic="true"></p><ul id="mascot-results" data-qa="mascot-results" class="mascot-results"></ul><nav class="mascot-pagination" data-qa="mascot-pagination" aria-label="吉祥物結果分頁"><button type="button" data-mascot-prev aria-controls="mascot-results">上一頁</button><span class="mascot-page-status"></span><button type="button" data-mascot-next aria-controls="mascot-results">下一頁</button><label>跳至頁數<select class="mascot-page" aria-controls="mascot-results"></select></label></nav><p class="mascot-note">${asOf?`資料更新：${esc(asOf)}。`:''}每張卡列出角色的地方與公開來源；「睇原文及圖片」會直接開啟本站相同角色的原文。未有本站原文的角色可到來源網站睇介紹及圖片。</p></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const input=get<HTMLInputElement>('#mascot-query'),prefSelect=get<HTMLSelectElement>('.mascot-pref'),scopeSelect=get<HTMLSelectElement>('.mascot-scope'),pageSelect=get<HTMLSelectElement>('.mascot-page');
  const heading=get<HTMLElement>('.mascot-results-title');
  const save=()=>{const url=new URL(location.href);for(const [k,v] of Object.entries({q:query,pref,scope,page:page>1?String(page):''})){if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);}history.replaceState(history.state,'',url);};
  function render(focus=false){
    input.value=query;prefSelect.value=pref;scopeSelect.value=scope;
    const matches=filterMascots(entries,query,pref,scope),pages=Math.max(1,Math.ceil(matches.length/MASCOT_PAGE_SIZE));page=Math.min(pages,Math.max(1,Math.floor(page)));
    const start=(page-1)*MASCOT_PAGE_SIZE,visible=matches.slice(start,start+MASCOT_PAGE_SIZE);
    get('.mascot-status').textContent=`${query?`「${query}」：`:''}${matches.length} 筆角色／組合${matches.length?` · 顯示 ${start+1}–${start+visible.length}`:''}`;
    get('.mascot-results').innerHTML=visible.map(entry=>{
      const county=PREFECTURES.find(p=>p.code===entry.code)!,article=mascotArticleHref(entry),photo=entry.photo;
      const alias=query?(entry.aliases??[]).find(a=>normalizeMascotQuery(a)===normalizeMascotQuery(query)&&!normalizeMascotQuery(entry.name).includes(normalizeMascotQuery(query))):undefined;
      const location=entry.locality===county.zh||entry.locality===county.ja?county.zh:`${county.zh} · ${entry.locality}`;
      return `<li class="mascot-card" data-qa="mascot-card" data-mascot-id="${esc(entry.id)}"><article aria-label="${esc(entry.name+' · '+location)}"><p class="mascot-location">${esc(location)} <span class="mascot-scope-label">${scopes[entry.scope]}</span></p><h3 lang="ja">${esc(entry.name)}</h3>${alias?`<p class="mascot-kana">別名／成員：${esc(alias)}</p>`:''}${entry.kana?`<p class="mascot-kana" lang="ja">${esc(entry.kana)}</p>`:''}${entry.summary?`<p class="mascot-summary">${esc(entry.summary)}</p>`:''}${reusableMascotPhoto(photo)?`<figure class="mascot-photo"><a href="${esc(photo.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(entry.name+'：到原作查看圖片')}"><img src="${esc(import.meta.env.BASE_URL+photo.url.slice(1))}" alt="${esc(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async"></a><figcaption>${esc(photo.caption)}<br>${esc(photo.creditLine||photo.author)} · <a href="${esc(photo.sourceUrl)}" target="_blank" rel="noopener noreferrer">原作</a> · <a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)}</a></figcaption></figure>`:''}<div class="mascot-card-links">${article?`<a class="mascot-article-link" href="${esc(article)}" aria-label="${esc(entry.name+' · '+location+'：睇原文及圖片')}">睇原文及圖片</a>`:''}<a class="mascot-source-link" href="${esc(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(entry.name+' · '+location+'：'+(entry.sourceLabel??'角色來源介紹'))}">${article?'角色來源':'睇角色原頁'} ↗</a></div>${entry.sourceLabel?`<p class="mascot-source-label">${esc(entry.sourceLabel)}</p>`:''}</article></li>`;
    }).join('')||'<li class="mascot-empty">沒有相符的已收錄角色。試試日文名字，或清除地方篩選。</li>';
    root.querySelectorAll<HTMLElement>('.mascot-card > article').forEach((card,index)=>{
      const entry=visible[index];if(entry.photo)return;
      const links=card.querySelector<HTMLElement>('.mascot-card-links');if(!links)return;
      const trigger=document.createElement('button');trigger.type='button';trigger.className='mascot-preview-trigger';trigger.dataset.qa='mascot-preview-trigger';trigger.textContent='載入預覽';
      trigger.addEventListener('click',async()=>{
        if(trigger.disabled)return;
        trigger.disabled=true;trigger.textContent='載入中…';
        try{
          const {appendMascotPreview}=await loadPreview();
          if(!card.isConnected)return;
          appendMascotPreview(card,entry,entries);trigger.remove();
        }catch{
          if(!trigger.isConnected)return;
          trigger.disabled=false;trigger.textContent='重試載入預覽';trigger.setAttribute('aria-label',`${entry.name}：預覽載入失敗，可重試`);
        }
      });
      links.prepend(trigger);
    });
    get<HTMLButtonElement>('[data-mascot-prev]').disabled=page===1;get<HTMLButtonElement>('[data-mascot-next]').disabled=page===pages;
    get('.mascot-page-status').textContent=`第 ${page} / ${pages} 頁 · 每頁最多 ${MASCOT_PAGE_SIZE} 筆`;
    // A page chooser is bounded even for large imports; only result cards are paginated.
    pageSelect.innerHTML=Array.from({length:pages},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');pageSelect.value=String(page);
    save();if(focus){heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'nearest'});}
  }
  get<HTMLFormElement>('form').addEventListener('submit',event=>{event.preventDefault();query=input.value.trim();page=1;render(true);});
  input.addEventListener('input',()=>{query=input.value;page=1;render();});
  input.addEventListener('compositionend',()=>{query=input.value;page=1;render();});
  for(const select of [prefSelect,scopeSelect])select.addEventListener('change',()=>{pref=prefSelect.value;scope=scopeSelect.value;page=1;render();});
  get<HTMLButtonElement>('.mascot-reset').addEventListener('click',()=>{query='';pref='';scope='';page=1;render();input.focus();});
  get<HTMLButtonElement>('[data-mascot-prev]').addEventListener('click',()=>{page--;render(true);});get<HTMLButtonElement>('[data-mascot-next]').addEventListener('click',()=>{page++;render(true);});
  pageSelect.addEventListener('change',()=>{page=Number(pageSelect.value);render(true);});
  const pop=()=>{const p=new URLSearchParams(location.search);query=p.get('q')??'';pref=PREFECTURES.some(e=>e.code===p.get('pref'))?p.get('pref')!:'';scope=Object.hasOwn(scopes,p.get('scope')??'')?p.get('scope')!:'';page=Math.max(1,Number(p.get('page'))||1);render();};
  window.addEventListener('popstate',pop);const cleanup=()=>window.removeEventListener('popstate',pop);cleanups.set(root,cleanup);render();return cleanup;
}
