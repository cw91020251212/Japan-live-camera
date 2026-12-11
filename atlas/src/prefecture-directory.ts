import {homeContentSearchHref} from './travel-anchor';
import './prefecture-directory.css';
import {PREFECTURES} from './regions';
import {escapeHtml as esc, icon} from './ui';
import {directoryContext, prefectureAtlasHref} from './directory-context';
import {createJapaneseReading, createPronunciationPlayer, getPrefecturePronunciation, stopPronunciationWithin} from './pronunciation-player';
import {countViewedContent, isContentViewed} from './memory';

export const CHAPTERS = [
  {id:'north', label:'北海道・東北', regions:['hokkaido','tohoku'], note:'從北海道出發，沿東北一路向南。'},
  {id:'kanto', label:'關東', regions:['kanto'], note:'東京與周邊六縣，城市街頭到海岸山間。'},
  {id:'chubu', label:'中部', regions:['chubu'], note:'日本中部九縣，從日本海一側走到太平洋。'},
  {id:'kansai', label:'關西', regions:['kansai'], note:'京都、大阪與周邊五縣，沿街看看關西。'},
  {id:'chugoku', label:'中國', regions:['chugoku'], note:'本州西部五縣，山陰與山陽各有風景。'},
  {id:'shikoku', label:'四國', regions:['shikoku'], note:'四縣環島，從瀨戶內海走向太平洋。'},
  {id:'kyushu', label:'九州・沖繩', regions:['kyushu'], note:'九州七縣，再往南到沖繩。'},
] as const;
export type ChapterId = typeof CHAPTERS[number]['id'];

const variants: Record<string,string> = {'鸟':'鳥','贺':'賀','库':'庫','広':'廣','泻':'潟','枥':'栃','冲':'沖','県':'縣','县':'縣','静':'靜','广':'廣','徳':'德','爱':'愛','岛':'島','児':'兒','儿':'兒','縄':'繩','绳':'繩','长':'長','宫':'宮','东':'東','叶':'葉','冈':'岡','马':'馬','泽':'澤','栃':'栃'};
export function normalizePrefectureName(value:string){
  return value.normalize('NFKC').replace(/\s/g,'').replace(/[鸟贺库広泻枥冲県县静广徳爱岛児儿縄绳长宫东叶冈马泽]/g,c=>variants[c]??c).toLowerCase();
}
export function findPrefectures(query:string){
  const name=normalizePrefectureName(query);
  if(!name)return [...PREFECTURES];
  return PREFECTURES.filter(p=>[p.ja,p.zh].some(value=>normalizePrefectureName(value).includes(name)));
}
export function chapterForPrefecture(code:string):ChapterId {
  const p=PREFECTURES.find(p=>p.code===code);
  return CHAPTERS.find(c=>c.regions.some(region=>region===p?.regionId))?.id??'north';
}
const cleanups=new WeakMap<HTMLElement,()=>void>();
export function mountPrefectureDirectory(container:HTMLElement){
  cleanups.get(container)?.();
  let area:ChapterId='north', query='';
  const readLocation=()=>{
    const params=directoryContext(new URLSearchParams(location.search));
    area=CHAPTERS.find(c=>c.id===params.get('area'))?.id??'north';
    query=params.get('find')??'';
  };
  readLocation();
  container.innerHTML=`<section class="prefecture-directory regional" aria-labelledby="regions">
    <div class="directory-intro"><h2 id="regions">選都道府縣</h2><a class="directory-atlas-link" href="/prefecture-map" aria-label="從地圖選都道府縣">從地圖選</a><a class="directory-heritage-link" href="/heritage/">日本世界遺產地圖</a><a class="directory-mascot-link directory-heritage-link" href="${import.meta.env.BASE_URL}mascots/">日本吉祥物目錄</a></div>
    <div class="directory-controls"><label class="chapter-picker"><span class="directory-sr-only">地方篇章</span><select aria-label="直接跳至地方篇章">${CHAPTERS.map(c=>`<option value="${c.id}">${c.label}</option>`).join('')}</select></label>
    <details class="directory-search-disclosure"><summary>找縣名</summary><form class="prefecture-search" role="search" aria-label="搜尋都道府縣"><label for="prefecture-query">搜尋全 47 縣</label><div>${icon('search',20)}<input id="prefecture-query" type="search" placeholder="縣名，例如東京、沖繩" autocomplete="off" aria-controls="prefecture-list"><button type="submit">搜尋</button></div></form></details></div>
    <div class="directory-reading-progress" aria-label="地方頁閱讀進度"><span class="directory-reading-count" data-reading-count></span><progress max="47" value="0" aria-label="已看地方頁數"></progress><a data-next-unread-prefecture></a></div>
    <div class="chapter-content"><h3 class="directory-sr-only" tabindex="-1"></h3><ul id="prefecture-list" class="prefecture-list"></ul><button type="button" class="directory-clear" hidden>返回地方篇章</button><a class="directory-text-search" hidden>改搜旅遊內文</a></div>
    <div class="chapter-navigation"><p class="directory-status" role="status" aria-live="polite" aria-atomic="true"></p><div><button type="button" data-chapter-prev aria-label="上一地方篇章">${icon('prev',18)} 上一篇</button><button type="button" data-chapter-next aria-label="下一地方篇章">下一篇 ${icon('next',18)}</button></div></div>
  </section>`;
  const select=container.querySelector<HTMLSelectElement>('select')!;
  const input=container.querySelector<HTMLInputElement>('#prefecture-query')!;
  const heading=container.querySelector<HTMLElement>('h3')!;
  const list=container.querySelector<HTMLElement>('.prefecture-list')!;
  const prev=container.querySelector<HTMLButtonElement>('[data-chapter-prev]')!;
  const next=container.querySelector<HTMLButtonElement>('[data-chapter-next]')!;
  const clear=container.querySelector<HTMLButtonElement>('.directory-clear')!;
  const readingCount=container.querySelector<HTMLElement>('[data-reading-count]')!;
  const readingBar=container.querySelector<HTMLProgressElement>('.directory-reading-progress progress')!;
  const nextUnread=container.querySelector<HTMLAnchorElement>('[data-next-unread-prefecture]')!;
  const render=()=>{
    const index=CHAPTERS.findIndex(c=>c.id===area), chapter=CHAPTERS[index];
    select.value=area;input.value=query;
    const matches=query.trim()?findPrefectures(query):PREFECTURES.filter(p=>chapter.regions.some(r=>r===p.regionId));
    heading.textContent=query.trim()?'縣名搜尋':chapter.label;
    container.querySelector('.directory-status')!.textContent=query.trim()?`「${query}」：${matches.length} 個都道府縣`:`第 ${index+1} / 7 篇 · ${matches.length} 個都道府縣`;
    container.querySelector<HTMLDetailsElement>('details')!.open=!!query.trim();
    prev.disabled=index===0;next.disabled=index===CHAPTERS.length-1;
    stopPronunciationWithin(list);
    list.innerHTML=matches.map(p=>{const viewed=isContentViewed('prefecture',p.code);return `<li class="${viewed?'is-read':'is-unread'}"><a href="/places/${p.code}?${esc(new URLSearchParams({area,...(query.trim()?{find:query}: {})}).toString())}"><span class="prefecture-name"><strong>${esc(p.zh)}</strong></span><span class="prefecture-visit-status" aria-label="${viewed?'已看':'未看'}">${viewed?'已看':'未看'}</span></a><span class="prefecture-chevron" aria-hidden="true">${icon('right',20)}</span></li>`;}).join('');
    matches.forEach((p,index)=>{
      const row=list.children[index] as HTMLElement;
      const sample=getPrefecturePronunciation(p.code);
      if(!sample)return;
      row.querySelector('.prefecture-name')!.append(createJapaneseReading(sample,p.zh));
      const player=createPronunciationPlayer(sample);
      if(player){player.classList.add('pronunciation-compact');row.querySelector('.prefecture-chevron')!.before(player);}
    });
    if(!matches.length)list.innerHTML='<li class="directory-empty">找不到相符縣名。試試「東京」或「沖繩」。</li>';
    const viewed=countViewedContent('prefecture',PREFECTURES.map(p=>p.code));
    readingCount.textContent=`地方頁已看 ${viewed} / ${PREFECTURES.length}`;readingBar.value=viewed;
    const remaining=PREFECTURES.find(p=>!isContentViewed('prefecture',p.code));
    nextUnread.hidden=!remaining;
    if(remaining){nextUnread.href=`/places/${remaining.code}?${new URLSearchParams({area:chapterForPrefecture(remaining.code)})}`;nextUnread.textContent=`下一個未看：${remaining.zh}（由北至南）`;}
    else{nextUnread.removeAttribute('href');nextUnread.textContent='47 個地方頁都看過了';}
    const textSearch=container.querySelector<HTMLAnchorElement>('.directory-text-search')!;
    textSearch.hidden=!!matches.length || !query.trim();
    if(textSearch.hidden) textSearch.removeAttribute('href');
    else textSearch.href=homeContentSearchHref(query);
    clear.hidden=!query.trim();
    container.querySelector('.prefecture-directory')!.classList.toggle('is-searching',!!query.trim());
    container.querySelector<HTMLAnchorElement>('.directory-atlas-link')!.href=prefectureAtlasHref(undefined,new URLSearchParams({area,find:query}));
  };
  const save=(focus=false)=>{
    const url=new URL(location.href);url.searchParams.set('area',area);
    if(query.trim())url.searchParams.set('find',query);else url.searchParams.delete('find');
    url.hash='regions';
    if(url.href!==location.href)history.pushState(null,'',url);
    render();if(focus){
      const target=list.querySelector<HTMLElement>('a')??container.querySelector<HTMLElement>('.directory-text-search:not([hidden])')??clear;
      target.focus({preventScroll:true});
      const rect=target.getBoundingClientRect();
      // Only reveal the new first row if it is outside the viewport; never jump to the footer.
      if(rect.bottom<0||rect.top>window.innerHeight)target.scrollIntoView({block:'nearest'});
    }
  };
  select.addEventListener('change',()=>{area=select.value as ChapterId;query='';save(true);});
  prev.addEventListener('click',()=>{area=CHAPTERS[CHAPTERS.findIndex(c=>c.id===area)-1].id;query='';save(true);});
  next.addEventListener('click',()=>{area=CHAPTERS[CHAPTERS.findIndex(c=>c.id===area)+1].id;query='';save(true);});
  container.querySelector('form')!.addEventListener('submit',e=>{e.preventDefault();query=input.value.trim().slice(0,64);save(true);});
  input.addEventListener('input',()=>{if(!input.value&&query){query='';save();container.querySelector<HTMLElement>('summary')!.focus({preventScroll:true});}});
  clear.addEventListener('click',()=>{query='';save(true);});
  const pop=()=>{if(!container.isConnected)return;readLocation();render();};
  window.addEventListener('popstate',pop);
  window.addEventListener('pageshow',pop);
  window.addEventListener('storage',pop);
  window.addEventListener('atlas-memory-change',pop);
  cleanups.set(container,()=>{window.removeEventListener('popstate',pop);window.removeEventListener('pageshow',pop);window.removeEventListener('storage',pop);window.removeEventListener('atlas-memory-change',pop);});
  render();
  return ()=>{cleanups.get(container)?.();cleanups.delete(container);};
}
