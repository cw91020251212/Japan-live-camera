import './style.css';
import './map-layout.css';
import './reading.css';
import './home-header.css';
import './map-header.css';
import './explore-priority.css';
import './live-cam.css';
import './share-site.css';
import './site-edition.css';
import './interface-corners.css';
import './map-corners.css';
import './onsen-icon.css';
import {bindPhotoLightbox} from './photo-lightbox';
import './map-zoom-controls.css';
import './journal-shell.css';
import './site-back.css';
import './map-control-standard.css';
import {bindSiteShare,homepageShareUrl,registerShareCameraIds,registerShareHeritageSites,shareButtonMarkup,shareHomeButtonMarkup} from './share-site';
import {clearMapResume,getGalleryPreferences} from './memory';
import {bindMemoryControls} from './memory-controls';
import {bindReadingSize} from './reading-size';
import type {Catalog} from './catalog';
import {REGIONS} from './regions';
import {canonicalAtlasUrl,resolveAtlasRoute} from './place-route';
import {backToDirectory,directoryContext} from './directory-context';
import {icon} from './ui';

const app=document.getElementById('app')!;
// Map position, selection and filters are session-only. Do not resurrect a
// confusing view after an abnormal close or a later fresh visit.
clearMapResume();
const startupUrl=new URL(location.href);
const transientByPath:Record<string,string[]>={
  '/map/':['camera','q'],
  '/heritage/':['site','pref','county','place','kind','order'],
  '/mountains/':['mount','area','q','sort'],
  '/onsen/':['pref','q','tab','area'],
  '/prefecture-map/':[]
};
const transientKeys=Object.entries(transientByPath).find(([prefix])=>startupUrl.pathname.includes(prefix))?.[1]??[];
transientKeys.forEach(key=>startupUrl.searchParams.delete(key));
const state=history.state&&typeof history.state==='object'?{...history.state}:{};
for(const key of ['atlasCamera','heritageDialog','heritageMap','mountainDialog','mountainMap'])delete state[key];
history.replaceState(state,'',startupUrl.href);
const canonicalUrl=canonicalAtlasUrl(new URL(location.href));
if(canonicalUrl.href!==location.href)history.replaceState(history.state,'',canonicalUrl);
const params=new URLSearchParams(canonicalUrl.search);
const route=resolveAtlasRoute(location.pathname,params);
const historyPage=route.kind==='history';
const atlasPage=route.kind==='prefecture-map';
const mapPage=route.kind==='map'||atlasPage||historyPage;
const onsenPage=route.kind==='onsen';
const mountainPage=route.kind==='mountains';
const castlePage=route.kind==='castles';
const placePage=route.kind==='place';
const compactHeader=mapPage||placePage||mountainPage||castlePage||onsenPage;
const mapLabel=historyPage?'日本歷史疆界':onsenPage?'日本溫泉地圖':mountainPage?'日本百名山':castlePage?'日本名城':route.kind==='prefecture-map'?(route.pref?.zh??'都道府縣地圖'):route.kind==='map'?(route.pref?.zh??(REGIONS.find(r=>r.id===route.region)?.label||'全國地圖')):'';
const placeLabel=route.kind==='place'?route.pref.zh:'';
const indexHref=route.kind==='prefecture-map'?backToDirectory(route.pref,params):route.kind==='place'||(route.kind==='map'&&route.pref)?backToDirectory(route.pref!,params):'/';
const byline='資料整理：<bdi lang="en" dir="ltr">Wong wai</bdi>';
const siteFooter=`<footer class="site-foot edition-foot" aria-label="網站資訊"><div class="edition-foot-inner">
  <div class="edition-signature"><strong class="edition-name">日本在望 <span class="edition-version">V1.0</span></strong><p class="edition-byline">${byline}</p></div>
  <div class="edition-sources"><small>本站整理公開鏡頭，不儲存直播影像。</small><button type="button" class="sources-trigger" aria-haspopup="dialog">資料與出處</button></div>
</div></footer>`;
const readingButton=`<button type="button" class="reading-trigger" aria-label="字體大小"><span class="reading-glyph" aria-hidden="true">Aa</span> ${compactHeader?'字體大小':'<span class="reading-full-label">字體大小</span><span class="reading-short-label" aria-hidden="true">字級</span>'}</button>`;
// On the homepage, request the opening photograph alongside the camera catalogue.
if(route.kind==='home'&&getGalleryPreferences().season==='all'){
  const photo=document.createElement('link');
  photo.rel='preload';photo.as='image';photo.fetchPriority='high';
  const hero=window.matchMedia('(max-width: 640px)').matches?'hero-shinjuku-sm.webp':'hero-shinjuku.webp';
  photo.href=`${import.meta.env.BASE_URL}photos/${hero}`;
  document.head.append(photo);
}
app.innerHTML=`<header class="site-header ${compactHeader?'map-site-header':'home-site-header'}"><div class="header-inner">
  <a href="/" class="brand" aria-label="日本在望首頁"><img src="/icons/fuji-180.png" alt="" width="40" height="40"><b>日本在望</b></a>
  ${compactHeader?`<span class="map-header-place" aria-label="${mapPage?'目前地圖':(castlePage||mountainPage)?'目前專題':'目前地方'}：${mapLabel||placeLabel}">${mapLabel||placeLabel}</span>`:readingButton}
  ${shareButtonMarkup}
  <button type="button" class="${compactHeader?'map-menu-trigger':'home-menu-trigger'}" aria-expanded="false" aria-controls="${compactHeader?'map-navigation':'home-navigation'}">選單</button>
  <div class="nav-row" id="${compactHeader?'map-navigation':'home-navigation'}"><nav aria-label="主要導覽"><a href="/" class="${route.kind==='home'?'active':''}" ${route.kind==='home'?'aria-current="page"':''}>${icon('compass',20)} <span>地方探索</span></a><a href="/map/all" aria-label="LIVE CAM 全國鏡頭地圖" class="${route.kind==='map'?'active':''}" ${route.kind==='map'&&route.region==='all'?'aria-current="page"':''}>${icon('video',24)} <span><span lang="en">LIVE CAM</span> 鏡頭地圖</span></a><a href="/heritage/" class="${route.kind==='heritage'?'active':''}" ${route.kind==='heritage'?'aria-current="page"':''}>${icon('globe',20)} <span>世界遺產地圖</span></a><a href="${import.meta.env.BASE_URL}history/" class="${historyPage?'active':''}" ${historyPage?'aria-current="page"':''}>${icon('layers',20)} <span>日本歷史疆界</span></a><a href="${import.meta.env.BASE_URL}mountains/" class="${mountainPage?'active':''}" ${mountainPage?'aria-current="page"':''}>${icon('mountain',20)} <span>日本百名山</span></a><a href="${import.meta.env.BASE_URL}mascots/" class="${route.kind==='mascots'?'active':''}" ${route.kind==='mascots'?'aria-current="page"':''}>${icon('bear',20)} <span>吉祥物目錄</span></a><a href="${import.meta.env.BASE_URL}phrasebook/" class="${route.kind==='phrasebook'?'active':''}" ${route.kind==='phrasebook'?'aria-current="page"':''}>${icon('book',20)} <span>旅日一句通</span></a>${shareHomeButtonMarkup}<button type="button" class="trip-trigger" aria-haspopup="dialog">${icon('checklist',20)} <span>行前資料</span></button><button type="button" class="mobile-guide-trigger">${icon('book',20)} <span>指南</span></button><details class="holiday-folder"><summary>${icon('calendar',20)}<span>日本公眾假期</span></summary><a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" target="_blank" rel="noopener noreferrer">日本內閣府：國民祝日（按年更新）</a></details></nav>
  ${compactHeader?readingButton:''}
<button type="button" class="guide-trigger" aria-label="使用指南" aria-haspopup="dialog">${icon('book',20)} <span>指南</span></button></div>
</div></header>${route.kind==='home'?'':`<nav class="site-history-back" aria-label="頁面返回"><button type="button" class="site-history-back-button">← 返回上一頁</button></nav>`}<main id="main" class="${mapPage||mountainPage||onsenPage?'map-main':castlePage?'castle-main':placePage?'place-main':'home-main'}${route.kind==='phrasebook'?' phrasebook-main':''}" tabindex="-1"></main>
${mapPage||mountainPage?'':siteFooter}
<dialog class="guide" aria-labelledby="guide-title"><div class="guide-wrap"><div class="guide-top"><h2 id="guide-title">使用指南</h2><button type="button" class="print-trigger">儲存 PDF</button><button type="button" class="guide-close" aria-label="關閉使用指南">關閉</button></div>
<ol class="guide-steps"><li>想找地方，在首頁「選都道府縣」點縣名，或按「從地圖選」。</li><li>想看鏡頭，可開全國 LIVE CAM 地圖，或在地方介紹按 LIVE CAM 只看當地。</li><li>無法播放時，到原站觀看。</li></ol>
<details><summary>怎樣使用地圖？</summary><p>「從地圖選」以色塊區分都道府縣。在縣內頁按「看位置」，就只會標示該縣。LIVE CAM 鏡頭地圖上的數字是收錄鏡頭數，不代表目前在線。位置圖左上角可選 47 個都道府縣，在同一幅圖放大縣界。按「全圖」看它在日本的位置，按「全螢幕」可專注看圖。兩種地圖都可雙指縮放及拖動。</p></details>
<details><summary>YouTube 要求登入怎麼辦？</summary><p>在鏡頭卡選「在 YouTube 觀看並記住」，再到 YouTube 登入。同一瀏覽器或 YouTube App 可沿用仍有效的登入。</p><p>本站不儲存帳號或密碼。登出、清除 Cookie 或 Google 要求驗證時，可能要再次登入。</p></details>
<details><summary>哪些畫面不是即時？</summary><p>首頁相簿、地方照片與 YouTube 影片封面都不是即時畫面。360° 街景是 Google Maps 過往拍下的全景；部分地點沒有街景。</p></details>
<details class="guide-privacy"><summary>私隱與播放器載入</summary><p>本站整理公開鏡頭，不儲存直播影像。影片及相片由原站提供。</p><p>瀏覽 YouTube 鏡頭時，瀏覽器會向 YouTube 取得影片封面。只有按「開啟播放器」才載入站內播放器；沒有封面仍可到原站觀看。</p></details>
<details class="guide-memory"><summary>這部裝置的紀錄</summary></details>
<details class="guide-trip"><summary>行前資料</summary><p>出發前可查閱以下官方資料；大型活動及選舉的安排請再確認實際地區與日期。</p><ul><li><a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" target="_blank" rel="noopener noreferrer">日本內閣府：國民祝日（按年更新）</a></li><li><a href="https://www.japan.travel/en/events/" target="_blank" rel="noopener noreferrer">日本政府觀光局 JNTO：Japan Events（節慶與大型活動）</a></li><li><a href="https://www.soumu.go.jp/senkyo/senkyo_s/data/" target="_blank" rel="noopener noreferrer">日本總務省：選舉資料</a></li><li><a href="https://www.soumu.go.jp/senkyo/senkyo_s/links/senkan/index.html" target="_blank" rel="noopener noreferrer">日本總務省：47 都道府縣選舉管理委員會</a></li></ul></details>
<details class="guide-sources"><summary>鏡頭資料與攝影出處</summary><p><a href="/photo-credits.html">所有照片的來源與授權</a></p><p>本目錄沿用 Japan-live-camera 整理的<a href="https://github.com/w16y/opendata-livecamera-jp" target="_blank" rel="noopener noreferrer">日本公開鏡頭資料</a>。沒有座標的官方網站另列於各地方。數目來自目錄，非在線狀態。</p></details>
${mapPage?`<p class="edition-map-byline">${byline}</p>`:''}</div></dialog>`;

const primaryNav=app.querySelector<HTMLElement>('nav[aria-label="主要導覽"]')!;
const castlesLink=document.createElement('a');castlesLink.href=`${import.meta.env.BASE_URL}castles/`;castlesLink.innerHTML=`${icon('castle',20)} <span>日本名城</span>`;
if(castlePage){castlesLink.className='active';castlesLink.setAttribute('aria-current','page');}
const mascotsLink=Array.from(primaryNav.querySelectorAll('a')).find(link=>link.textContent?.includes('吉祥物目錄'));
primaryNav.insertBefore(castlesLink,mascotsLink??null);
const onsenLink=document.createElement('a');onsenLink.href=`${import.meta.env.BASE_URL}onsen/`;onsenLink.innerHTML=`<img class="onsen-feature-icon" src="${import.meta.env.BASE_URL}icons/onsen-nav-icon.jpg" alt="" aria-hidden="true" width="20" height="20"> <span>日本溫泉地圖</span>`;
if(onsenPage){onsenLink.className='active';onsenLink.setAttribute('aria-current','page');}
primaryNav.insertBefore(onsenLink,castlesLink);

const menu=document.querySelector<HTMLButtonElement>('.home-menu-trigger,.map-menu-trigger')!;
const header=document.querySelector<HTMLElement>('.site-header')!;
const navigation=document.getElementById(menu.getAttribute('aria-controls')!)!;
const restoreVisibleOpener=(target:HTMLElement)=>{
  (navigation.hidden&&navigation.contains(target)?menu:target).focus();
};
let closeMenu:((restoreFocus?:boolean)=>void)|undefined;
if(menu){
  const exploreLink=navigation.querySelector<HTMLAnchorElement>('a')!;
  const mobile=window.matchMedia(compactHeader?'(max-width: 768px)':'(max-width: 760px)');
  let expanded=false;
  const holidayFolder=navigation.querySelector<HTMLDetailsElement>('.holiday-folder');
  const setExpanded=(open:boolean,restoreFocus=false)=>{
    expanded=mobile.matches&&open;
    if(mobile.matches&&!expanded&&holidayFolder)holidayFolder.open=false;
    menu.setAttribute('aria-expanded',String(expanded));
    navigation.hidden=mobile.matches&&!expanded;
    exploreLink.setAttribute('href',route.kind==='home'&&mobile.matches?'#regions':indexHref);
    if(restoreFocus)menu.focus();
  };
  closeMenu=(restoreFocus=false)=>setExpanded(false,restoreFocus);
  setExpanded(false);
  menu.addEventListener('click',()=>setExpanded(!expanded));
  mobile.addEventListener('change',()=>{
    const focusWasInNavigation=navigation.contains(document.activeElement);
    const focusWasOnMenu=document.activeElement===menu;
    setExpanded(false,mobile.matches&&focusWasInNavigation);
    if(!mobile.matches&&focusWasOnMenu)exploreLink.focus();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&expanded){e.preventDefault();setExpanded(false,true);}
  });
  document.addEventListener('click',e=>{
    if(expanded&&e.target instanceof Node&&!header.contains(e.target))setExpanded(false);
  });
  navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setExpanded(false)));
  // A map dialog must not retain its now-hidden menu item as native return focus.
  header.querySelector('.reading-trigger')!.addEventListener('click',()=>{
    setExpanded(false,compactHeader&&mobile.matches);
  },{capture:true});
}

bindSiteShare(document.querySelector<HTMLButtonElement>('.share-trigger')!,()=>closeMenu?.());
bindSiteShare(document.querySelector<HTMLButtonElement>('.share-home-trigger')!,()=>closeMenu?.(menu.getAttribute('aria-expanded')==='true'),{
  url:homepageShareUrl,
  dialogTitle:'分享首頁',
  shareTitle:'日本在望',
  dialogId:'share-home',
});
const readingTrigger=document.querySelector<HTMLButtonElement>('.reading-trigger')!;
bindReadingSize(readingTrigger);
// Run after the existing reading dialog's own return-focus handler.
if(compactHeader)document.getElementById('reading-options')?.addEventListener('close',()=>restoreVisibleOpener(readingTrigger));
const modal=document.querySelector<HTMLDialogElement>('.guide')!;
const sources=modal.querySelector<HTMLDetailsElement>('.guide-sources')!;
let opener:HTMLElement|null=null;
document.querySelectorAll<HTMLButtonElement>('.guide-trigger,.mobile-guide-trigger,.sources-trigger,.trip-trigger').forEach(b=>b.addEventListener('click',()=>{
  const fromMobileMenu=(b.classList.contains('guide-trigger')||b.classList.contains('mobile-guide-trigger')||b.classList.contains('trip-trigger'))&&menu.getAttribute('aria-expanded')==='true';
  opener=b;
  closeMenu?.(fromMobileMenu);
  if(b.classList.contains('sources-trigger'))sources.open=true;
  const trip=modal.querySelector<HTMLDetailsElement>('.guide-trip')!;
  if(b.classList.contains('trip-trigger'))trip.open=true;
  modal.showModal();if(b.classList.contains('sources-trigger'))sources.querySelector('summary')?.focus();else if(b.classList.contains('trip-trigger'))trip.querySelector('summary')?.focus();
}));
document.querySelector<HTMLButtonElement>('.print-trigger')!.addEventListener('click',()=>{
  closeMenu?.();
  if(modal.open)modal.close();
  window.print();
});
modal.querySelector<HTMLButtonElement>('.guide-close')!.onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close();};
modal.onclose=()=>{if(opener)restoreVisibleOpener(opener);};
bindMemoryControls(modal);
const root=document.getElementById('main')!;
const historyBack=document.querySelector<HTMLButtonElement>('.site-history-back-button');
historyBack?.addEventListener('click',()=>{
  if(history.length>1)history.back();
  else location.assign(indexHref);
});
bindPhotoLightbox(root);
async function run(){
  try{
    if(route.kind==='missing'){
      document.title='找不到這個地方｜日本在望';
      root.innerHTML='<section class="error-block"><h1>找不到這個地方</h1><a href="/#regions">返回都道府縣目錄</a></section>';
      return;
    }
    if(route.kind==='mascots'){
      document.title='日本吉祥物目錄｜日本在望';
      const {mountMascotDirectory}=await import('./mascot-directory');
      mountMascotDirectory(root,params);
      return;
    }
    if(route.kind==='phrasebook'){
      document.title='旅日一句通｜日本在望';
      const {mountPhrasebook}=await import('./phrasebook');
      mountPhrasebook(root);
      return;
    }
    if(route.kind==='mountains'){
      document.title='日本百名山互動地圖｜日本在望';
      const {mountJapaneseMountains}=await import('./mountain-map');
      mountJapaneseMountains(root,params);
      return;
    }
    if(route.kind==='onsen'){
      document.title='日本溫泉地圖｜日本在望';
      const {mountOnsenMap}=await import('./onsen-map');
      mountOnsenMap(root,params);
      return;
    }
    if(route.kind==='castles'){
      document.title='日本名城｜天守、古城與居城人物｜日本在望';
      const {mountJapaneseCastles}=await import('./castles');
      mountJapaneseCastles(root);
      return;
    }
    if(route.kind==='heritage'){
      document.title='日本世界遺產地圖｜日本在望';
      const [{HERITAGE_DATA},{mountHeritage}]=await Promise.all([import('./heritage-data'),import('./heritage-map')]);
      registerShareHeritageSites(HERITAGE_DATA.sites);
      mountHeritage(root,params);
      return;
    }
    if(route.kind==='history'){
      document.title='日本歷史疆界互動地圖｜日本在望';
      const {mountHistory}=await import('./history-map');
      mountHistory(root);
      return;
    }
    if(route.kind==='prefecture-map'){
      document.title=route.pref?`${route.pref.zh}・都道府縣位置地圖｜日本在望`:'都道府縣位置地圖｜日本在望';
      const atlasParams=new URLSearchParams(route.pref?{pref:route.pref.code}:{});
      directoryContext(params).forEach((value,key)=>atlasParams.set(key,value));
      const {mountPrefectureAtlas}=await import('./prefecture-atlas');
      mountPrefectureAtlas(root,atlasParams);
      return;
    }
    if(route.kind==='map'){
      document.title=`${mapLabel==='全國地圖'?'全國':mapLabel}・LIVE CAM 鏡頭地圖｜日本在望`;
      const [catalog,{mountMap}]=await Promise.all([fetchCatalog(),import('./map-page')]);
      mountMap(root,catalog,route.region,params.get('camera'),route.pref);
    }else if(route.kind==='place'){
      document.title=`${route.pref.zh}・景點與鏡頭｜日本在望`;
      const [catalog,{mountPrefecture},,{HERITAGE_DATA},{attachPrefectureHeritage}]=await Promise.all([
        fetchCatalog(),
        import('./prefecture-page'),
        import('./prefecture-bundle-loader').then(mod=>mod.loadPrefectureBundle(route.pref.code)),
        import('./heritage-data'),
        import('./heritage-details'),
      ]);
      mountPrefecture(root,catalog,route.pref);
      // DOM-only reciprocal links preserve the article's own photo handling and lazy directory data.
      for(const article of Array.from(root.querySelectorAll<HTMLElement>('article[data-mascot-story]'))){
        if(!article.id.startsWith('travel-guide-')||article.querySelector('.lg-mascot-directory-link'))continue;
        const title=article.getAttribute('aria-label')??'';if(!title)continue;
        const link=document.createElement('a');link.className='lg-mascot-directory-link';
        link.textContent='全日本吉祥物目錄';
        link.href=`${import.meta.env.BASE_URL}mascots/?${new URLSearchParams({q:title.split(/[：:]/,1)[0],pref:route.pref.code})}`;
        link.setAttribute('aria-label',`${title}：返回全日本吉祥物目錄`);
        const paragraph=document.createElement('p');paragraph.append(link);article.append(paragraph);
      }
      registerShareHeritageSites(HERITAGE_DATA.sites);
      attachPrefectureHeritage(root,route.pref);
    }else{
      const catalogPromise=fetchCatalog();
      const hydratePromise=import('./home-hydrate');
      const {mountHomeShell}=await import('./home');
      const shell=mountHomeShell(root);
      if(location.hash==='#regions')document.getElementById('regions')?.scrollIntoView?.({block:'start',behavior:'instant'});
      const [catalog,{hydrateHome}]=await Promise.all([catalogPromise,hydratePromise]);
      hydrateHome(root,catalog,shell);
    }
  }catch(error){console.error(error);root.innerHTML='<section class="error-block"><h1>暫時未能載入</h1><p>請確認網絡連線後再試。</p><button onclick="location.reload()">重新載入</button></section>';}
}
async function fetchCatalog():Promise<Catalog>{
  const cacheKey=`${import.meta.env.BASE_URL}catalog-cache-v1`;
  const maxAge=10*60*1000;
  let cached:{savedAt:number;catalog:Catalog}|null=null;
  try{
    const raw=sessionStorage.getItem(cacheKey);
    if(raw)cached=JSON.parse(raw) as {savedAt:number;catalog:Catalog};
  }catch{}
  if(cached?.catalog&&Date.now()-cached.savedAt<maxAge){
    registerShareCameraIds(cached.catalog.cameras.map(camera=>camera.id));
    return cached.catalog;
  }
  try{
    const response=await fetch(`${import.meta.env.BASE_URL}catalog.json`);
    if(!response.ok)throw Error('catalog');
    const catalog=await response.json() as Catalog;
    try{sessionStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),catalog}));}catch{}
    registerShareCameraIds(catalog.cameras.map(camera=>camera.id));
    return catalog;
  }catch(error){
    if(cached?.catalog){
      registerShareCameraIds(cached.catalog.cameras.map(camera=>camera.id));
      return cached.catalog;
    }
    throw error;
  }
}
void run();
