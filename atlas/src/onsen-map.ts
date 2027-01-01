import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {ONSEN_DIRECTORY, filterOnsenDirectory, type OnsenDirectoryArea} from './onsen-directory-data';
import {ONSEN_LOCATIONS} from './onsen-location-data';
import {CONFIRMED_FREE_BATHS, BATH_LOCATIONS, type BathLocation} from './onsen-bath-data';
import {onsenPhotosForArea, onsenVisualForArea, type OnsenPhoto} from './onsen-photo-data';
import {youtubeVideoId} from './onsen-url';
import type {ConfirmedFreeBath, OnsenArea} from './onsen-data';
import {createRequestGeneration} from './request-generation';
import {PREFECTURES} from './regions';
import {escapeHtml as esc} from './ui';
import {mountCameraBasemap} from './camera-basemap';
import {liveBoundaryBounds} from './live-boundary';
import {bindPrefecturePicker} from './atlas-pref-picker';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {bindLeafletUserLocationWithHook, isJapanCoordinate} from './user-location';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh} from './atlas-map-refresh';
import {visibleMountainLabels as visiblePlaceLabels, type MountainLabelCandidate as PlaceLabelCandidate, type LabelRect} from './mountain-map-labels';
import {createStaticYoutubeThumbnail} from './youtube-thumbnail';
import {fitJapanOverview} from './japan-map-standards';
import {googleMapsStreetViewUrl} from './place-locations-ui';
import {getCachedMarkerLabel,measureMarkerAndLabel,primeLabelSizes,type LabelSizeCache} from './map-label-measure';
import './mountain-map.css';
import './onsen-map.css';
import './onsen-photo.css';
import './map-page.css';
import './user-location.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
const locationKey=(code:string,name:string)=>`${code}:${name}`;
const areaKey=(area:Pick<OnsenDirectoryArea,'prefecture_code'|'name_ja'>)=>locationKey(area.prefecture_code,area.name_ja);
const locationByArea=new Map(ONSEN_LOCATIONS.map(location=>[locationKey(location.prefecture_code,location.name_ja),location]));
const locationNumberByArea=new Map(Array.from(locationByArea.entries()).sort(([,a],[,b])=>a.lat-b.lat||a.lon-b.lon).map(([key],index)=>[key,String(index+1).padStart(3,'0')]));
const directoryNumberByArea=new Map(ONSEN_DIRECTORY.map((area,index)=>[areaKey(area),String(index+1).padStart(3,'0')]));
const areaByKey=new Map(ONSEN_DIRECTORY.map(area=>[areaKey(area),area]));
const safeExternalHref=(value:string)=>{
  try{const url=new URL(value);return url.protocol==='https:'?url.href:'';}catch{return '';}
};
const prefectureForBath=(bath:ConfirmedFreeBath)=>PREFECTURES.find(pref=>pref.zh.replace(/[縣府]$/u,'')===bath.prefecture_zh_hant.replace(/[縣府]$/u,''));
const bathById=new Map(CONFIRMED_FREE_BATHS.map(bath=>[bath.id,bath]));
const bathPrefById=new Map(CONFIRMED_FREE_BATHS.map(bath=>[bath.id,prefectureForBath(bath)?.code??'']));
const bathLocationsById=new Map<string,BathLocation[]>();
for(const location of BATH_LOCATIONS){
  const list=bathLocationsById.get(location.id)??[];
  list.push(location);
  bathLocationsById.set(location.id,list);
}
const bathCount=CONFIRMED_FREE_BATHS.length;
const bathLocations=BATH_LOCATIONS;
const bathLocationKey=(location:Pick<BathLocation,'id'|'name'>)=>`${location.id}:${location.name}`;
const bathLocationNumberByKey=new Map(bathLocations.map((location,index)=>[bathLocationKey(location),String(index+1).padStart(3,'0')]));

function addExternalLink(parent:HTMLElement,label:string,url:string):void{
  const href=safeExternalHref(url);
  if(!href){const text=document.createElement('span');text.textContent=label;parent.append(text);return;}
  const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label;parent.append(link);
}

function addPhotoFigure(parent:HTMLElement,photo:OnsenPhoto,detail=false):void{
  const figure=document.createElement('figure');figure.className=detail?'on-photo on-photo-detail':'on-photo on-photo-card';
  const path=photo.src.replace(/^\/+/, '');
  const src=`${import.meta.env.BASE_URL}${path}`;
  const thumbnail=/^photos\/.*\.webp$/u.test(path)?`${import.meta.env.BASE_URL}${path.replace(/^photos\//u,'photos/onsen-thumbnails/').replace(/\.webp$/u,'-320.webp')}`:src;
  const zoom=document.createElement('button');zoom.type='button';zoom.className='on-photo-zoom';zoom.setAttribute('aria-label',`放大相片：${photo.alt}`);
  const image=document.createElement('img');image.className='photo';image.src=detail?src:thumbnail;image.alt=photo.alt;image.loading='lazy';image.decoding='async';image.width=960;image.height=640;
  zoom.append(image);figure.append(zoom);
  const attachDialog=():HTMLDialogElement=>{
    const dialog=document.createElement('dialog');dialog.className='on-photo-dialog';dialog.setAttribute('aria-label',`放大相片：${photo.alt}`);
    const close=document.createElement('button');close.type='button';close.className='on-photo-dialog-close';close.textContent='關閉照片';close.addEventListener('click',()=>dialog.close());
    const enlarged=document.createElement('img');enlarged.alt=photo.alt;enlarged.decoding='async';dialog.append(close,enlarged);
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    figure.append(dialog);
    return dialog;
  };
  let photoDialog=detail?attachDialog():null;
  zoom.addEventListener('click',()=>{
    photoDialog??=attachDialog();
    const enlarged=photoDialog.querySelector('img')!;
    if(!enlarged.src)enlarged.src=src;
    photoDialog.showModal();
  });
  const caption=document.createElement('figcaption');
  const description=document.createElement('span');description.className='on-photo-caption';description.textContent=photo.caption;caption.append(description);
  const credit=document.createElement('span');credit.className='on-photo-credit';credit.append(document.createTextNode(`作者：${photo.author}；來源：`));
  addExternalLink(credit,'原始照片頁',photo.source_url);credit.append(document.createTextNode('；授權：'));addExternalLink(credit,photo.license,photo.license_url);
  if(photo.modification_note)credit.append(document.createTextNode(`；圖片處理：${photo.modification_note}`));
  caption.append(credit);figure.append(caption);parent.append(figure);
}

function addPhotoGallery(parent:HTMLElement,photos:OnsenPhoto[]):void{
  const gallery=document.createElement('section');gallery.className='on-photo-gallery';
  gallery.setAttribute('aria-label',photos.length>1?`溫泉相片集（${photos.length}張）`:'溫泉相片');
  if(photos.length>1){
    const heading=document.createElement('h3');heading.className='on-photo-gallery-heading';heading.textContent=`溫泉相片（${photos.length}張）`;gallery.append(heading);
  }
  for(const photo of photos)addPhotoFigure(gallery,photo,true);
  parent.append(gallery);
}

function addPendingPhoto(parent:HTMLElement,area:Pick<OnsenDirectoryArea,'name_zh_hant'>,detail=false):void{
  const slot=document.createElement('div');slot.className=detail?'on-photo-pending on-photo-pending-detail':'on-photo-pending on-photo-pending-card';
  slot.setAttribute('role','img');slot.setAttribute('aria-label',`${area.name_zh_hant}室外實景照片待補`);
  const heading=document.createElement('strong');heading.textContent='室外實景照片待補';slot.append(heading);
  parent.append(slot);
}

function addVideoCover(parent:HTMLElement,title:string,url:string,size:'list'|'detail'):void{
  const id=youtubeVideoId(url),href=safeExternalHref(url);if(!id||!href)return;
  const link=document.createElement('a');link.className=`on-video-cover on-video-cover-${size}`;link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  const poster=createStaticYoutubeThumbnail(id,title,size,true);if(poster)link.append(poster);
  const label=document.createElement('span');label.className='on-video-cover-label';label.textContent='YouTube 影片封面（非即時）· 開啟原片';link.append(label);parent.append(link);
}

function buildAreaCard(area:OnsenDirectoryArea,selected:OnsenDirectoryArea|null,onSelect:(area:OnsenDirectoryArea,trigger:HTMLButtonElement)=>void):HTMLElement{
  const card=document.createElement('article');card.className='on-area-card';
  const visual=onsenVisualForArea(area);
  if(visual?.kind==='photo')addPhotoFigure(card,visual.photo);
  else addPendingPhoto(card,area);
  const body=document.createElement('div');body.className='on-area-card-body';
  const place=document.createElement('p');place.className='on-area-card-place';place.textContent=`${area.prefecture_zh_hant} · ${area.region_zh_hant}`;body.append(place);
  const title=document.createElement('h3');const number=document.createElement('span');number.className='on-area-card-number';number.textContent=directoryNumberByArea.get(areaKey(area))||'--';title.append(number,document.createTextNode(` ${area.name_zh_hant}`));body.append(title);
  const japanese=document.createElement('p');japanese.className='on-area-card-japanese';japanese.lang='ja';japanese.textContent=area.name_ja;body.append(japanese);
  const location=document.createElement('p');location.className='on-area-card-location';location.textContent=locationByArea.has(areaKey(area))?'':'暫無地圖位置';body.append(location);
  const button=document.createElement('button');button.type='button';button.className='on-select-area';button.dataset.area=areaKey(area);button.textContent='查看溫泉資料';button.setAttribute('aria-pressed',String(selected===area));button.addEventListener('click',()=>onSelect(area,button));body.append(button);
  card.append(body);return card;
}

function addRanking(parent:HTMLElement,area:OnsenArea):void{
  const section=document.createElement('section');section.className='on-detail-section on-ranking-section';
  const heading=document.createElement('h3');heading.textContent=`排行榜與評分（${area.ranking_claims.length}項）`;section.append(heading);
  if(!area.ranking_claims.length){const note=document.createElement('p');note.textContent='暫無排名或評分';section.append(note);parent.append(section);return;}
  for(const claim of area.ranking_claims){
    const card=document.createElement('article');card.className='on-ranking-card';
    const title=document.createElement('h4');title.textContent=`${claim.ranking_name}${claim.year?`（${claim.year}）`:''}`;card.append(title);
    const result=document.createElement('p');result.className='on-ranking-result';result.textContent=claim.rank_or_score;card.append(result);
    const category=document.createElement('p');category.textContent=claim.category;card.append(category);
    const source=document.createElement('p');source.className='on-source-link';addExternalLink(source,'查看原始排名來源',claim.source_url);card.append(source);section.append(card);
  }
  parent.append(section);
}

function addAreaSources(parent:HTMLElement,area:OnsenArea):void{
  const section=document.createElement('details');section.className='on-detail-section on-area-sources';
  const summary=document.createElement('summary');summary.textContent='溫泉資料與來源';section.append(summary);
  const mainSource=document.createElement('p');mainSource.className='on-source-link';mainSource.append(document.createTextNode('溫泉區主要來源：'));addExternalLink(mainSource,area.name_ja,area.source_url);section.append(mainSource);
  if(area.characteristic_sources?.length){
    const list=document.createElement('ul');
    for(const item of area.characteristic_sources){const li=document.createElement('li');li.append(document.createTextNode(`${item.source_name}：`));if(item.source_url)addExternalLink(li,'來源頁',item.source_url);list.append(li);}
    section.append(list);
  }
  if(area.history_source_url){const history=document.createElement('p');history.append(document.createTextNode('歷史資料：'));addExternalLink(history,'查看來源',area.history_source_url);section.append(history);}
  parent.append(section);
}

function renderAreaDetail(target:HTMLElement,area:OnsenArea|null):void{
  target.replaceChildren();
  target.hidden=!area;
  if(!area)return;
  const prefecture=PREFECTURES.find(item=>item.code===area.prefecture_code);
  const kicker=document.createElement('p');kicker.className='on-detail-kicker';kicker.textContent=`${area.region_zh_hant} · ${area.prefecture_zh_hant}`;target.append(kicker);
  const title=document.createElement('h2');title.className='on-detail-title';
  const chineseTitle=document.createElement('span');chineseTitle.className='on-detail-title-zh';chineseTitle.textContent=area.name_zh_hant;
  const japaneseTitle=document.createElement('span');japaneseTitle.className='on-detail-title-ja';japaneseTitle.lang='ja';japaneseTitle.textContent=` · ${area.name_ja}`;
  title.append(chineseTitle,japaneseTitle);target.append(title);
  const summary=document.createElement('p');summary.className='on-detail-summary';summary.textContent=area.summary_zh_hant;target.append(summary);
  const photos=onsenPhotosForArea(area);
  if(photos.length)addPhotoGallery(target,photos);
  else addPendingPhoto(target,area,true);
  const location=locationByArea.get(areaKey(area));
  const position=document.createElement('section');position.className='on-detail-section on-location-detail';
  const locationHeading=document.createElement('h3');locationHeading.textContent='地圖位置';position.append(locationHeading);
  const note=document.createElement('p');
  if(location){note.textContent='溫泉區參考位置';position.append(note);const source=document.createElement('p');addExternalLink(source,'位置來源',location.source_url);position.append(source);}
  else{note.textContent='暫無地圖位置';position.append(note);}
  if(prefecture){const query=`${area.name_ja}, ${prefecture.ja}, Japan`;const mapUrl=new URL('https://www.google.com/maps/search/');mapUrl.searchParams.set('api','1');mapUrl.searchParams.set('query',query);addExternalLink(position,'在 Google 地圖搜尋此溫泉區',mapUrl.href);}
  target.append(position);
  addRanking(target,area);
  if(area.youtube_videos.length){
    const videos=document.createElement('section');videos.className='on-detail-section on-area-videos';const heading=document.createElement('h3');heading.textContent=`旅人 YouTube 影片（${area.youtube_videos.length}條）`;videos.append(heading);
    for(const video of area.youtube_videos){const card=document.createElement('article');card.className='on-video-card';const videoTitle=document.createElement('h4');videoTitle.textContent=video.title;card.append(videoTitle);addVideoCover(card,video.title,video.url,'detail');videos.append(card);}target.append(videos);
  }
  addAreaSources(target,area);
}

function buildBathCard(bath:ConfirmedFreeBath):HTMLElement{
  const card=document.createElement('article');card.className='on-bath-card';
  const place=document.createElement('p');place.className='on-bath-place';place.textContent=`${bath.prefecture_zh_hant} · ${bath.onsen_zh_hant}`;card.append(place);
  const title=document.createElement('h3');title.textContent=`${bath.name_zh_hant} · ${bath.name_ja}`;card.append(title);
  const tag=document.createElement('span');tag.className='on-free-tag';tag.textContent='已核實免費';card.append(tag);
  const hours=document.createElement('p');hours.className='on-bath-hours';hours.textContent=`開放時間：${bath.hours_zh_hant}`;card.append(hours);
  const note=document.createElement('p');note.textContent=bath.notes_zh_hant;card.append(note);
  const locations=bathLocationsById.get(bath.id)??[];
  if(locations.length){
    const locationSection=document.createElement('div');locationSection.className='on-bath-location';
    for(const location of locations){
      const section=document.createElement('section');section.className='on-bath-location-item';
      const name=document.createElement('h4');const number=document.createElement('span');number.className='on-bath-location-number';number.textContent=bathLocationNumberByKey.get(bathLocationKey(location))||'--';name.append(number,document.createTextNode(location.name));section.append(name);
      if(location.address){const address=document.createElement('p');address.textContent=`地址：${location.address}`;section.append(address);}
      if(location.position_note){const note=document.createElement('p');note.textContent=location.position_note;section.append(note);}
      const query=location.google_query||(location.lat!==null&&location.lon!==null?`${location.lat},${location.lon}`:`${location.name} ${location.address}`);
      const mapContainer=document.createElement('div');mapContainer.className='on-bath-map-container';mapContainer.hidden=true;
      const mapButton=document.createElement('button');mapButton.type='button';mapButton.className='on-bath-show-map';mapButton.textContent='查看地圖位置';mapButton.setAttribute('aria-expanded','false');
      mapButton.addEventListener('click',()=>{
        mapContainer.hidden=!mapContainer.hidden;mapButton.setAttribute('aria-expanded',String(!mapContainer.hidden));
        mapButton.textContent=mapContainer.hidden?'查看地圖位置':'收起地圖';
        if(!mapContainer.hidden&&!mapContainer.querySelector('iframe')){
          const embed=new URL('https://maps.google.com/maps');embed.searchParams.set('q',query);embed.searchParams.set('z','16');embed.searchParams.set('output','embed');
          const frame=document.createElement('iframe');frame.className='on-bath-map';frame.title=`${location.name} 地圖`;frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';frame.src=embed.href;mapContainer.append(frame);
        }
      });
      section.append(mapButton,mapContainer);
      const mapUrl=new URL('https://www.google.com/maps/dir/');mapUrl.searchParams.set('api','1');mapUrl.searchParams.set('destination',query);
      const mapLink=document.createElement('a');mapLink.className='on-bath-map-link';mapLink.href=mapUrl.href;mapLink.target='_blank';mapLink.rel='noopener noreferrer';mapLink.textContent='使用 Google 地圖前往';section.append(mapLink);
      const source=document.createElement('p');addExternalLink(source,'位置來源',location.source_url);source.querySelector('a')?.classList.add('on-bath-location-source');section.append(source);
      locationSection.append(section);
    }
    card.append(locationSection);
  }else{const missing=document.createElement('p');missing.className='on-bath-location-missing';missing.textContent='暫未核實足湯位置，無法顯示地圖。';card.append(missing);}
  const source=document.createElement('p');source.className='on-source-link';source.append(document.createTextNode(`核實來源：${bath.source_name}（${bath.verified_on}）· `));addExternalLink(source,'官方／觀光資料',bath.source_url);card.append(source);return card;
}

export function mountOnsenMap(root:HTMLElement,params:URLSearchParams):void{
  mounted.get(root)?.();
  let prefectureCode=PREFECTURES.some(pref=>pref.code===params.get('pref'))?(params.get('pref')||''):'';
  let query=(params.get('q')||'').trim().slice(0,80);
  let tab:'baths'|'areas'=params.get('tab')==='baths'?'baths':'areas';
  let selected=ONSEN_DIRECTORY.find(area=>areaKey(area)===params.get('area'))||null;
  let detailModulePromise:Promise<typeof import('./onsen-details')>|null=null;
  const detailRequest=createRequestGeneration(),dialogDetailRequest=createRequestGeneration();
  let disposed=false;
  root.innerHTML=`<section class="on-page" aria-labelledby="on-title">
    <header class="on-heading"><div><p class="on-eyebrow">JAPAN · ONSEN ATLAS</p><h1 id="on-title">日本溫泉地圖</h1></div><div class="on-count"><strong>79</strong><img class="on-count-icon" src="${import.meta.env.BASE_URL}icons/onsen-picker-icon.png" alt="溫泉區" width="26" height="26"></div></header>
    <form class="on-controls"><div class="on-search-row"><input class="on-search" type="search" aria-label="搜尋溫泉區" maxlength="80" placeholder="輸入溫泉名、地區或關鍵字" autocomplete="off"><button type="button" class="on-search-toggle" aria-label="顯示所有溫泉區" aria-controls="on-search-options" aria-expanded="false" title="顯示所有溫泉區"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="on-search-options" id="on-search-options" role="group" aria-label="所有溫泉區" hidden></div></div></form>
    <nav class="on-tabs" aria-label="溫泉資料分類"><button type="button" class="on-tab" data-tab="areas" aria-pressed="true">溫泉區地圖</button><button type="button" class="on-tab" data-tab="baths" aria-pressed="false">免費足湯（${bathCount}）</button></nav>
    <section class="on-areas-panel"><p class="on-status on-status-sr-only" role="status" aria-live="polite"></p><div class="on-workspace"><section class="on-map-column" aria-label="溫泉位置地圖"><div class="on-map-frame pa-sheet ma-map-stage ma-map-page">${atlasMapRefreshMarkup()}<div class="on-map mt-map ma-map-canvas" role="region" aria-label="日本溫泉互動地圖" tabindex="0"></div><svg class="mt-shared-defs" aria-hidden="true" width="0" height="0" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"><defs><linearGradient id="mt-pin-gradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#893626"/><stop offset="100%" stop-color="#c66f5c"/></linearGradient><linearGradient id="mt-pin-active-gradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#1c3d31"/><stop offset="100%" stop-color="#4f7163"/></linearGradient></defs></svg><div class="on-pref-picker-slot"></div><label class="ma-map-basemap-control" title="選擇地圖底圖"><select class="ma-map-basemap-select" aria-label="選擇地圖底圖"><option value="streets">道路地圖</option><option value="minimal">OpenFreeMap Positron（道路／地名）</option><option value="prefectures">都道府縣色塊</option></select></label><button type="button" class="atlas-user-location ma-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><button type="button" class="ma-map-fullscreen" data-icon-only="true" aria-label="全螢幕" aria-pressed="false" title="全螢幕"><svg class="ma-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0v-5h5"/></svg><svg class="ma-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0v5h5M21 21l-6-6m0 5v-5h5"/></svg></button></div><p class="on-map-note atlas-map-note">標記為溫泉區參考位置。</p></section><div class="on-side"><section class="on-detail" aria-label="所選溫泉資料" hidden></section><section class="on-directory" aria-labelledby="on-directory-title"><div class="on-list-heading"><h2 id="on-directory-title">全日本溫泉區名錄</h2><span class="on-list-count"></span></div><div class="on-area-list"></div></section></div></div></section>
    <section class="on-baths-panel" hidden><div class="on-list-heading"><div><p class="on-eyebrow">FREE FOOTBATHS</p><h2>免費足湯</h2></div><span class="on-bath-count"></span></div><div class="on-bath-list"></div></section>
    <div class="mt-detail-dialog on-detail-dialog" hidden role="dialog" aria-modal="true" aria-label="溫泉詳細資料"><div class="mt-detail-dialog-panel"><button type="button" class="mt-dialog-close" aria-label="關閉溫泉詳細資料">關閉</button><section class="mt-dialog-detail" aria-label="溫泉詳細資料內容"></section></div></div>
  </section>`;

  const get=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!;
  const mapNode=get<HTMLElement>('.on-map'),mapFrame=get<HTMLElement>('.on-map-frame');
  const unbindMapRefresh=bindAtlasMapRefresh(get<HTMLButtonElement>('.atlas-map-refresh'));
  const workspace=get<HTMLElement>('.on-workspace'),side=get<HTMLElement>('.on-side'),mapNote=get<HTMLElement>('.on-map-note'),mapColumn=get<HTMLElement>('.on-map-column');
  mapNode.style.zIndex='auto';
  for(const side of ['left','right']){const rail=document.createElement('div');rail.className=`ma-map-scroll-rail ma-map-scroll-rail-${side}`;rail.setAttribute('aria-hidden','true');mapFrame.append(rail);}
  const search=get<HTMLInputElement>('.on-search'),searchRow=get<HTMLElement>('.on-search-row'),searchToggle=get<HTMLButtonElement>('.on-search-toggle'),searchOptions=get<HTMLElement>('.on-search-options');
  const controls=get<HTMLFormElement>('.on-controls');
  const status=get<HTMLElement>('.on-status'),list=get<HTMLElement>('.on-area-list'),listCount=get<HTMLElement>('.on-list-count');
  const detail=get<HTMLElement>('.on-detail'),areasPanel=get<HTMLElement>('.on-areas-panel'),bathsPanel=get<HTMLElement>('.on-baths-panel');
  const detailDialog=get<HTMLElement>('.on-detail-dialog'),dialogDetail=get<HTMLElement>('.mt-dialog-detail'),dialogClose=get<HTMLButtonElement>('.mt-dialog-close');
  const bathsList=get<HTMLElement>('.on-bath-list'),bathStatus=get<HTMLElement>('.on-bath-count');
  mapFrame.append(detailDialog);
  const areaTab=get<HTMLButtonElement>('.on-tab[data-tab="areas"]'),bathTab=get<HTMLButtonElement>('.on-tab[data-tab="baths"]');
  const pickerHost=get<HTMLElement>('.on-pref-picker-slot'),fullscreenButton=get<HTMLButtonElement>('.ma-map-fullscreen'),locationButton=get<HTMLButtonElement>('.ma-user-location');
  const mapBasemapSelect=get<HTMLSelectElement>('.ma-map-basemap-select');
  search.value=query;
  const setSearchOptionsOpen=(open:boolean)=>{
    searchOptions.hidden=!open;searchToggle.setAttribute('aria-expanded',String(open));
    if(!open){searchOptions.replaceChildren();return;}
    const fragment=document.createDocumentFragment();
    for(const area of ONSEN_DIRECTORY){const option=document.createElement('button');option.type='button';option.className='on-search-option';option.dataset.area=areaKey(area);option.textContent=`${area.name_zh_hant} · ${area.prefecture_zh_hant}`;fragment.append(option);}
    searchOptions.append(fragment);
  };
  const onSearchOptionsClick=(event:MouseEvent)=>{
    const target=event.target;if(!(target instanceof Element))return;
    const option=target.closest<HTMLButtonElement>('.on-search-option');if(!option)return;
    const area=areaByKey.get(option.dataset.area||'');if(!area)return;
    query=area.name_zh_hant;search.value=query;setSearchOptionsOpen(false);render();fitFiltered();search.focus();
  };
  const onSearchOptionsKeyDown=(event:KeyboardEvent)=>{
    if(event.key==='Escape'&&!searchOptions.hidden){event.preventDefault();setSearchOptionsOpen(false);searchToggle.focus();}
  };
  const onSearchOutsideClick=(event:MouseEvent)=>{if(event.target instanceof Node&&!searchRow.contains(event.target))setSearchOptionsOpen(false);};
  searchOptions.addEventListener('click',onSearchOptionsClick);
  searchRow.addEventListener('keydown',onSearchOptionsKeyDown);
  searchToggle.addEventListener('click',()=>setSearchOptionsOpen(searchOptions.hidden));
  document.addEventListener('click',onSearchOutsideClick);
  const map=L.map(mapNode,{zoomControl:false,minZoom:3,maxZoom:18,zoomSnap:0.25,zoomDelta:0.25,scrollWheelZoom:true,touchZoom:true,doubleClickZoom:true,dragging:true,keyboard:true});
  map.setView([36,138],5,{animate:false});
  map.attributionControl.setPrefix(false);
  L.control.zoom({position:'topleft',zoomInTitle:'放大地圖',zoomOutTitle:'縮小地圖'}).addTo(map);
  const markerLayer=L.layerGroup().addTo(map);
  const bathMarkerLayer=L.layerGroup();
  const markers=new Map<string,L.Marker>();
  const listButtons=new Map<string,HTMLButtonElement>();
  let labelFrame=0;
  let activeLabels:HTMLElement[]=[];
  let labelSizeCache:LabelSizeCache=new WeakMap();
  let activeMarker:L.Marker|undefined;
  let activeListButton:HTMLButtonElement|undefined;
  const onReadingChange=()=>{labelSizeCache=new WeakMap();refreshPlaceLabels();};
  window.addEventListener('atlas-reading-change',onReadingChange);
  const refreshPlaceLabels=()=>{
    if(labelFrame)cancelAnimationFrame(labelFrame);
    labelFrame=requestAnimationFrame(()=>{
      labelFrame=0;
      const container=map.getContainer();if(!container?.isConnected)return;
      const showAll=map.getZoom()>=8,selectedId=selected?areaKey(selected):null;
      if(!showAll&&!selectedId){for(const label of activeLabels)label.classList.remove('is-visible','is-top','is-right','is-left');activeLabels=[];return;}
      const bounds=container.getBoundingClientRect(),viewBounds=showAll?map.getBounds().pad(0.15):null;
      const candidates:PlaceLabelCandidate[]=[],labels=new Map<string,HTMLElement>();
      const entriesToMeasure:Array<{key:string;isSelected:boolean;element:HTMLElement;label:HTMLElement}>=[];
      const rect=(box:DOMRect):LabelRect=>({left:box.left,top:box.top,right:box.right,bottom:box.bottom});
      for(const [key,marker] of markers){
        const isSelected=key===selectedId;
        if(!showAll&&!isSelected)continue;
        if(!isSelected&&viewBounds&&!viewBounds.contains(marker.getLatLng()))continue;
        const element=marker.getElement(),label=element?getCachedMarkerLabel(element,'.mt-mountain-label'):null;
        if(!element||!label)continue;
        entriesToMeasure.push({key,isSelected,element,label});
      }
      primeLabelSizes(entriesToMeasure.map(item=>item.label),labelSizeCache);
      for(const {key,isSelected,element,label} of entriesToMeasure){
        labels.set(key,label);
        const measured=measureMarkerAndLabel(map,bounds,element,label,labelSizeCache,32,40,16,39);
        candidates.push({id:key,label:measured.label,pin:measured.pin,selected:isSelected});
      }
      const obstacles=candidates.length?Array.from(mapFrame.querySelectorAll<HTMLElement>('.on-pref-picker-slot,.ma-map-basemap-control,.ma-user-location,.ma-map-fullscreen,.leaflet-control-zoom,.leaflet-control-attribution')).map(element=>rect(element.getBoundingClientRect())):[];
      const placements=visiblePlaceLabels(candidates,rect(bounds),obstacles);
      for(const label of activeLabels)label.classList.remove('is-visible','is-top','is-right','is-left');
      const next:HTMLElement[]=[];
      for(const [key,side] of placements){const label=labels.get(key);if(!label)continue;label.classList.add('is-visible');if(side!=='bottom')label.classList.add(`is-${side}`);next.push(label);}
      activeLabels=next;
    });
  };
  const filteredAreas=()=>filterOnsenDirectory(prefectureCode,query);
  const filteredBathLocations=()=>bathLocations.filter((location):location is BathLocation&{lat:number;lon:number}=>{
    if(location.lat===null||location.lon===null)return false;
    if(!prefectureCode)return true;
    const bath=bathById.get(location.id);
    return Boolean(bath&&bathPrefById.get(bath.id)===prefectureCode);
  });
  const fitBathLocations=()=>{
    const points=filteredBathLocations();
    if(points.length===1)map.setView([points[0].lat,points[0].lon],12,{animate:false});
    else if(points.length>1)map.fitBounds(L.latLngBounds(points.map(point=>L.latLng(point.lat,point.lon))),{padding:[24,24],maxZoom:6,animate:false});
  };
  const fitFiltered=()=>{
    if(tab==='baths'){fitBathLocations();return;}
    const points=filteredAreas().map(area=>locationByArea.get(areaKey(area))).filter((item):item is NonNullable<typeof item>=>Boolean(item));
    if(points.length===1)map.setView([points[0].lat,points[0].lon],8,{animate:false});
    else if(points.length>1)map.fitBounds(L.latLngBounds(points.map(point=>L.latLng(point.lat,point.lon))),{padding:[24,24],maxZoom:6,animate:false});
    else if(prefectureCode)map.fitBounds(liveBoundaryBounds(prefectureCode),{padding:[24,24],maxZoom:8,animate:false});
  };
  const selectPrefecture=(code:string)=>{prefectureCode=code;render();fitFiltered();};
  const pickerIcon=document.createElement('img');pickerIcon.className='on-pref-picker-icon';pickerIcon.src=`${import.meta.env.BASE_URL}icons/onsen-picker-icon.png`;pickerIcon.alt='';pickerIcon.width=20;pickerIcon.height=20;pickerIcon.decoding='async';pickerIcon.setAttribute('aria-hidden','true');
  const prefecturePicker=bindPrefecturePicker(pickerHost,selectPrefecture,pickerIcon,true);
  const pickerToggle=pickerHost.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;pickerToggle.title='選都道府縣';
  prefecturePicker.setCurrent(prefectureCode||null);
  const basemap=mountCameraBasemap(map,undefined,true,{streetTiles:true,onPrefectureClick:code=>{prefecturePicker.setCurrent(code);selectPrefecture(code);}});
  mapBasemapSelect.addEventListener('change',()=>basemap.setMapStyle(mapBasemapSelect.value as 'streets'|'minimal'|'prefectures'));
  const unbindUserLocation=bindLeafletUserLocationWithHook(locationButton,map,position=>{if(!isJapanCoordinate(position))basemap.setMapStyle('streets');});
  const unbindFullscreen=bindAtlasFullscreen(mapFrame,fullscreenButton,()=>{map.invalidateSize({pan:false});refreshPlaceLabels();},()=>prefecturePicker.close());
  map.on('zoomend moveend resize',refreshPlaceLabels);
  const updateUrl=()=>{
    const url=new URL(location.href);
    const values:Record<string,string>={pref:prefectureCode,q:query,tab:tab==='areas'?'':'baths',area:selected?areaKey(selected):''};
    for(const [key,value] of Object.entries(values)){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);}
    history.replaceState(history.state,'',url);
  };
  const setTab=(next:'baths'|'areas')=>{
    tab=next;areasPanel.hidden=false;bathsPanel.hidden=tab!=='baths';side.hidden=tab==='baths';workspace.classList.toggle('on-workspace-baths',tab==='baths');
    controls.hidden=tab==='baths';if(controls.hidden)setSearchOptionsOpen(false);
    mapColumn.setAttribute('aria-label',tab==='baths'?'足湯位置地圖':'溫泉位置地圖');
    areaTab.setAttribute('aria-pressed',String(tab==='areas'));bathTab.setAttribute('aria-pressed',String(tab==='baths'));
    if(tab==='areas'){
      const areas=filteredAreas();
      renderMarkers(areas);mapNode.setAttribute('aria-label','日本溫泉互動地圖');mapNote.textContent='標記為溫泉區參考位置。';status.textContent=`顯示 ${areas.length} 個溫泉區`;
      requestAnimationFrame(()=>{map.invalidateSize({pan:false});if(selected){const location=locationByArea.get(areaKey(selected));if(location)map.setView([location.lat,location.lon],Math.max(map.getZoom(),8),{animate:false});}else if(prefectureCode||query)fitFiltered();else fitJapanOverview(map);refreshPlaceLabels();});
    }else{
      renderBaths();
      renderBathMarkers();mapNode.setAttribute('aria-label','日本免費足湯位置地圖');mapNote.textContent='標記編號對照下方足湯清單；位置為地圖標點。';status.textContent=`足湯地圖有 ${filteredBathLocations().length} 個可定位標記`;
      requestAnimationFrame(()=>{map.invalidateSize({pan:false});if(prefectureCode||query)fitBathLocations();else fitJapanOverview(map);});
    }
    updateUrl();
  };
  const loadAreaDetails=(area:OnsenDirectoryArea,target:HTMLElement,requests:ReturnType<typeof createRequestGeneration>)=>{
    const token=requests.next();target.replaceChildren();target.hidden=false;
    const loading=document.createElement('p');loading.className='on-detail-loading';loading.setAttribute('role','status');loading.textContent='正在載入溫泉詳細資料…';target.append(loading);
    void (async()=>{
      try{
        const detailModule=await (detailModulePromise??=import('./onsen-details').catch(error=>{detailModulePromise=null;throw error;}));
        if(disposed||!requests.isCurrent(token.generation))return;
        const fullArea=detailModule.findOnsenDetails(area.prefecture_code,area.name_ja);
        if(!fullArea)throw new Error(`Onsen details not found: ${area.prefecture_code}:${area.name_ja}`);
        renderAreaDetail(target,fullArea);
      }catch{
        if(disposed||!requests.isCurrent(token.generation))return;
        target.replaceChildren();
        const message=document.createElement('p');message.className='on-detail-error';message.setAttribute('role','alert');message.textContent='溫泉詳細資料載入失敗。';
        const retry=document.createElement('button');retry.type='button';retry.className='on-detail-retry';retry.textContent='重試載入';retry.addEventListener('click',()=>loadAreaDetails(area,target,requests),{once:true});
        target.append(message,retry);
      }
    })();
  };
  let bathsRenderedPref:string|null=null;
  const renderBaths=()=>{
    if(bathsRenderedPref===prefectureCode)return;
    bathsRenderedPref=prefectureCode;
    const baths=CONFIRMED_FREE_BATHS.filter(bath=>!prefectureCode||bathPrefById.get(bath.id)===prefectureCode);
    bathStatus.textContent=`${baths.length} / ${prefectureCode?baths.length:bathCount}處`;
    bathsList.replaceChildren();
    if(!baths.length){const empty=document.createElement('p');empty.className='on-empty';empty.textContent='暫無免費足湯資料';bathsList.append(empty);return;}
    const fragment=document.createDocumentFragment();for(const bath of baths)fragment.append(buildBathCard(bath));bathsList.append(fragment);
  };
  const paintSelection=()=>{
    const key=selected?areaKey(selected):null;
    const nextMarker=key?markers.get(key):undefined;
    if(activeMarker&&activeMarker!==nextMarker)activeMarker.getElement()?.classList.remove('mt-active');
    activeMarker=nextMarker;
    if(nextMarker)nextMarker.getElement()?.classList.add('mt-active');
  };
  const selectArea=(area:OnsenDirectoryArea,moveMap=false)=>{
    selected=area;loadAreaDetails(area,detail,detailRequest);
    const key=areaKey(area);
    if(activeListButton&&activeListButton.dataset.area!==key)activeListButton.setAttribute('aria-pressed','false');
    const nextButton=listButtons.get(key);
    activeListButton=nextButton;
    if(nextButton)nextButton.setAttribute('aria-pressed','true');
    if(moveMap){const location=locationByArea.get(key);if(location)map.setView([location.lat,location.lon],Math.max(map.getZoom(),8),{animate:false});}
    paintSelection();refreshPlaceLabels();updateUrl();
  };
  let dialogTrigger:HTMLElement|null=null;
  const openDetail=(area:OnsenDirectoryArea,trigger:HTMLElement,moveMap=false)=>{
    selectArea(area,moveMap);dialogTrigger=trigger;loadAreaDetails(area,dialogDetail,dialogDetailRequest);
    dialogDetail.scrollTop=0;detailDialog.hidden=false;document.body.classList.add('mt-mountain-detail-open');dialogClose.focus({preventScroll:true});
  };
  const closeDetail=()=>{
    if(detailDialog.hidden)return;
    detailDialog.hidden=true;dialogDetailRequest.cancel();dialogDetail.replaceChildren();document.body.classList.remove('mt-mountain-detail-open');
    if(dialogTrigger?.isConnected)dialogTrigger.focus({preventScroll:true});dialogTrigger=null;
  };
  dialogClose.addEventListener('click',closeDetail);
  detailDialog.addEventListener('click',event=>{if(event.target===detailDialog)closeDetail();});
  const onDialogKey=(event:KeyboardEvent)=>{
    if(detailDialog.hidden||event.defaultPrevented||detailDialog.querySelector('dialog[open]'))return;
    if(event.key==='Escape'){event.preventDefault();closeDetail();}
    else if(event.key==='Tab'){
      const focusables=Array.from(detailDialog.querySelectorAll<HTMLElement>('button,a[href],summary,[tabindex]:not([tabindex="-1"])')).filter(el=>!el.hasAttribute('disabled')&&!el.closest('dialog:not([open])')&&(!el.closest('details')||el.tagName==='SUMMARY'||el.closest('details')?.open));
      const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
  };
  document.addEventListener('keydown',onDialogKey);
  const areaMarkerCache=new Map<string,L.Marker>();
  const activeAreaMarkers=new Set<L.Marker>();
  const renderMarkers=(areas:OnsenDirectoryArea[])=>{
    bathMarkerLayer.remove();if(!map.hasLayer(markerLayer))markerLayer.addTo(map);
    markers.clear();
    const nextMarkers=new Set<L.Marker>();
    for(const area of areas){
      const key=areaKey(area),location=locationByArea.get(key);if(!location)continue;
      let marker=areaMarkerCache.get(key);
      if(!marker){
        const number=locationNumberByArea.get(key)||'--';
        marker=L.marker([location.lat,location.lon],{keyboard:true,title:`#${number} · ${area.name_zh_hant} · ${area.name_ja}`,alt:`#${number} · ${area.name_zh_hant}溫泉區代表位置`,icon:L.divIcon({className:'mt-marker',html:`<span class="mt-pin-wrap" aria-hidden="true"><svg viewBox="0 0 32 40" focusable="false"><path class="mt-pin-path" d="M16 39S3 22.7 3 14a13 13 0 1 1 26 0c0 8.7-13 25-13 25Z"/><circle cx="16" cy="14" r="10.5"/><text class="mt-marker-number" x="16" y="17.5">${esc(number)}</text></svg></span><span class="mt-mountain-label" aria-hidden="true">${esc(area.name_zh_hant)}</span>`,iconSize:[32,40],iconAnchor:[16,39]})});
        marker.bindPopup(`<div class="mt-map-popup"><strong>#${number} · ${esc(area.name_zh_hant)}</strong><span>${esc(area.prefecture_zh_hant)} · 溫泉區代表位置</span><button type="button" class="mt-popup-detail" data-onsen-key="${esc(key)}">查看溫泉資料</button><a class="mt-popup-street-view" href="${googleMapsStreetViewUrl(location.lat,location.lon)}" target="_blank" rel="noopener noreferrer">附近 360° 街景 ↗</a></div>`,{closeButton:true,autoPan:true,keepInView:true,autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
        marker.on('click',()=>selectArea(area,false));marker.on('add',()=>marker!.getElement()?.classList.toggle('mt-active',selected===area));
        areaMarkerCache.set(key,marker);
      }
      markers.set(key,marker);nextMarkers.add(marker);
    }
    if(typeof markerLayer.removeLayer==='function'){
      for(const previous of activeAreaMarkers){
        if(!nextMarkers.has(previous)){markerLayer.removeLayer(previous);activeAreaMarkers.delete(previous);}
      }
      for(const next of nextMarkers){
        if(!activeAreaMarkers.has(next)){markerLayer.addLayer(next);activeAreaMarkers.add(next);}
      }
    }else{
      markerLayer.clearLayers();
      activeAreaMarkers.clear();
      for(const next of nextMarkers){
        markerLayer.addLayer(next);
        activeAreaMarkers.add(next);
      }
    }
    paintSelection();refreshPlaceLabels();
  };
  const renderBathMarkers=()=>{
    markerLayer.remove();markers.clear();bathMarkerLayer.clearLayers();
    for(const location of filteredBathLocations()){
      const number=bathLocationNumberByKey.get(bathLocationKey(location))||'--';
      const marker=L.marker([location.lat,location.lon],{keyboard:true,title:`#${number} · ${location.name}`,alt:`#${number} · ${location.name}足湯位置`,icon:L.divIcon({className:'on-bath-map-marker',html:`<span class="on-bath-map-marker-number" aria-hidden="true">${esc(number)}</span>`,iconSize:[34,34],iconAnchor:[17,17]})});
      marker.bindPopup(`<div class="mt-map-popup"><strong>#${esc(number)} · ${esc(location.name)}</strong><span>${esc(location.address)}${location.position_note?` · ${esc(location.position_note)}`:''}</span><a class="mt-popup-street-view" href="${googleMapsStreetViewUrl(location.lat,location.lon)}" target="_blank" rel="noopener noreferrer">附近 360° 街景 ↗</a></div>`,{autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
      bathMarkerLayer.addLayer(marker);
    }
    bathMarkerLayer.addTo(map);refreshPlaceLabels();
  };
  const areaCardCache=new Map<string,{card:HTMLElement;button:HTMLButtonElement|null}>();
  const renderDirectory=(areas:OnsenDirectoryArea[])=>{
    listButtons.clear();activeListButton=undefined;const fragment=document.createDocumentFragment();
    for(const area of areas){
      const key=areaKey(area);
      let cached=areaCardCache.get(key);
      if(!cached){
        const card=buildAreaCard(area,selected,(choice,trigger)=>openDetail(choice,trigger,true));
        cached={card,button:card.querySelector<HTMLButtonElement>('.on-select-area')};
        areaCardCache.set(key,cached);
      }
      if(cached.button){
        cached.button.setAttribute('aria-pressed',String(selected===area));
        listButtons.set(key,cached.button);
        if(selected===area)activeListButton=cached.button;
      }
      fragment.append(cached.card);
    }
    list.replaceChildren(fragment);listCount.textContent=`${areas.length} / ${ONSEN_DIRECTORY.length}個`;
  };
  const render=()=>{
    const areas=filteredAreas();
    renderDirectory(areas);if(tab==='areas')renderMarkers(areas);else{renderBathMarkers();renderBaths();}
    status.textContent=tab==='baths'?`足湯地圖有 ${filteredBathLocations().length} 個可定位標記`:`顯示 ${areas.length} 個溫泉區`;
    if(!areas.length){const empty=document.createElement('p');empty.className='on-empty';empty.textContent='沒有符合條件的溫泉區，請改用其他名稱或都道府縣。';list.append(empty);}
    updateUrl();
  };
  controls.addEventListener('submit',event=>event.preventDefault());
  search.addEventListener('input',()=>{query=search.value.trim().slice(0,80);setSearchOptionsOpen(false);render();fitFiltered();});
  areaTab.addEventListener('click',()=>setTab('areas'));bathTab.addEventListener('click',()=>setTab('baths'));
  const onPopupDetailClick=(event:MouseEvent)=>{
    const target=event.target;if(!(target instanceof Element))return;
    const button=target.closest<HTMLButtonElement>('[data-onsen-key]');if(!button)return;
    const area=areaByKey.get(button.dataset.onsenKey||'');if(area)openDetail(area,button);
  };
  const onPopupCloseClick=(event:MouseEvent)=>{
    const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;
    event.preventDefault();event.stopPropagation();map.closePopup();
  };
  mapFrame.addEventListener('click',onPopupCloseClick,true);
  mapFrame.addEventListener('click',onPopupDetailClick,true);
  renderAreaDetail(detail,null);render();
  if(selected)loadAreaDetails(selected,detail,detailRequest);
  setTab(tab);
  let initialResize=true;
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(initialResize){initialResize=false;return;}map.invalidateSize({pan:false});refreshPlaceLabels();}):undefined;
  resize?.observe(mapNode);
  mounted.set(root,()=>{disposed=true;bathsList.querySelectorAll('.on-bath-map').forEach(frame=>frame.remove());detailRequest.dispose();dialogDetailRequest.dispose();window.removeEventListener('atlas-reading-change',onReadingChange);document.removeEventListener('click',onSearchOutsideClick);searchOptions.removeEventListener('click',onSearchOptionsClick);searchRow.removeEventListener('keydown',onSearchOptionsKeyDown);resize?.disconnect();if(labelFrame)cancelAnimationFrame(labelFrame);map.off('zoomend moveend resize',refreshPlaceLabels);mapFrame.removeEventListener('click',onPopupCloseClick,true);mapFrame.removeEventListener('click',onPopupDetailClick,true);document.removeEventListener('keydown',onDialogKey);document.body.classList.remove('mt-mountain-detail-open');unbindFullscreen();unbindMapRefresh();unbindUserLocation();prefecturePicker.destroy();basemap.destroy();map.remove();});
}
