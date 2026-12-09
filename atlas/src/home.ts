import './home-reading.css';
import './home-secondary-type.css';
import {mountFeaturedCovers} from './featured-covers';
import {mountPrefectureDirectory} from './prefecture-directory';
import {PREFECTURES} from './regions';
import {lastMap,rememberedCameraKey} from './memory';
import {officialWatchUrl,prefersOfficialYoutube} from './youtube-preference';
import {createYoutubePoster} from './youtube-poster';
import type { Catalog } from './catalog';
import { regionCounts } from './select';
import { icon,escapeHtml as esc, mapHref, search, displayName, kindLabel } from './ui';

import {mountStreetGallery} from './street-gallery';
import {seasonalPhotos} from './seasonal-photos';
import './home-edition.css';

export function mountHome(root:HTMLElement,catalog:Catalog){
 const counts=regionCounts(catalog.cameras,catalog.doors);
 const total=String(seasonalPhotos.length).padStart(2,'0');
 root.innerHTML=`<section class="hero-wrap" aria-labelledby="hero-title"><div class="hero">
  <section class="hero-scene" aria-label="日本四季風景相簿" aria-roledescription="輪播相簿">
   <div class="hero-picture" aria-hidden="true"></div>
   <div class="hero-caption">
	    <div class="photo-description">
	     <span class="photo-place">${icon('pin',20)} <span>${esc(seasonalPhotos[0].label)}</span></span>
	     <span class="photo-note"><span class="gallery-season-caption"></span><span class="photo-note-wide">參考攝影・非即時影像</span><span class="photo-note-small">非即時</span></span>
	    </div>
	    <div class="gallery-summary">
	     <button type="button" class="gallery-disclosure" aria-expanded="false" aria-controls="home-gallery-tools">相簿</button>
	     <button type="button" data-gallery-toggle aria-label="暫停輪播"><span data-gallery-state>暫停</span></button>
	    </div>
	    <div class="gallery-tools" id="home-gallery-tools">
	     <div class="season-picker"><select data-gallery-season aria-label="選擇季節或富士山相簿">
	      <option value="all">四季相簿</option><option value="spring">春季</option><option value="summer">夏季</option><option value="autumn">秋季</option><option value="winter">冬季</option><option value="fuji">富士四季</option>
	     </select>${icon('next',15)}</div>
	     <div class="photo-switch" role="group" aria-label="切換風景攝影">
	      <button type="button" title="上一張街景攝影" aria-label="上一張街景攝影" data-shift="-1">${icon('prev',19)}</button>
	      <span class="gallery-counter"><b>01</b> / <span class="photo-total">${total}</span></span>
	      <button type="button" title="下一張街景攝影" aria-label="下一張街景攝影" data-shift="1">${icon('next',19)}</button>
     </div>
    </div>
   </div>
  </section>
  <div class="hero-inner"><div class="home-editorial-intro"><div class="hero-kicker">日本街景圖鑑</div>
   <div class="search-title-row"><h1 id="hero-title"><span class="wide-title">探索日本街景<span>。</span></span><span class="compact-title">想看哪裡？</span></h1></div>
   <p class="hero-intro">從北海道到沖繩，看看今天的日本街頭。</p>
   <nav class="home-start" aria-label="從地圖找鏡頭"><a class="home-map-entry" href="/map/all" aria-label="LIVE CAM 全國鏡頭地圖">${icon('video',24)}<span class="live-cam-label" lang="en">LIVE CAM</span><span>全國鏡頭地圖</span></a></nav>
   </div><div class="home-camera-search"><label class="search-label" for="spot">搜尋鏡頭</label>
   <form class="spot-search" role="search">${icon('search',24)}<input type="search" id="spot" aria-label="搜尋全國鏡頭" aria-controls="home-search-results" aria-expanded="false" aria-describedby="search-hint" placeholder="搜尋地名或鏡頭" autocomplete="off"><button type="submit">搜尋 ${icon('right',20)}</button></form>
   <p id="search-hint" class="search-hint">可輸入地名、都道府縣或鏡頭名稱。</p>
   </div>
   <div id="home-search-results" class="result-box" role="region" aria-label="搜尋結果" hidden></div>
  </div></div></section>
 <div class="directory-mount"></div>`;
 mountPrefectureDirectory(root.querySelector<HTMLElement>('.directory-mount')!);
 const input=root.querySelector<HTMLInputElement>('#spot')!, results=root.querySelector<HTMLElement>('.result-box')!;
 let shown=8;
 const closeResults=(focus=false)=>{results.hidden=true;input.setAttribute('aria-expanded','false');if(focus)input.focus();};
 function drawResults(showAll=false){const query=input.value.trim(); if(!query&&!showAll){closeResults();return;}const matches=search(catalog.cameras,query);results.hidden=false;input.setAttribute('aria-expanded','true');
 const visible=matches.slice(0,shown);
 results.innerHTML=`<div class="result-head"><strong>${query?'搜尋結果':'全國鏡頭'}</strong><span role="status">${matches.length} 個鏡頭</span><button type="button" aria-label="關閉搜尋結果" class="close-result">${icon('x',22)}<span>關閉</span></button></div>${matches.length?`<div class="match-list">${visible.map(c=>{const watch=c.kind==='video'&&prefersOfficialYoutube()?(officialWatchUrl(c.embedUrl)??officialWatchUrl(c.pageUrl)):null;return `<div class="match-row"><a href="${esc(mapHref(c))}"><span class="match-icon">${icon('pin',22)}</span><div class="match-label"><strong>${esc(displayName(c))}</strong><small>${esc(c.prefectureZh)} · ${kindLabel(c)}</small></div>${icon('right',20)}</a>${watch?`<a class="match-youtube" target="_blank" rel="noopener noreferrer" aria-label="在 YouTube 觀看 ${esc(displayName(c))}" href="${esc(watch)}">YouTube ↗</a>`:''}</div>`}).join('')}</div>${matches.length>shown?'<button type="button" class="more-matches">顯示更多結果</button>':''}`:'<div class="no-result" role="status">找不到相符鏡頭。可改用縣名或較短的地名，例如「東京」。</div>'}`;
 results.querySelectorAll<HTMLElement>('.match-row').forEach((row,index)=>{
  const camera=visible[index];
  if(camera.kind!=='video')return;
  const poster=createYoutubePoster(camera,'list');
  if(!poster)return;
  poster.classList.add('match-poster');
  row.querySelector('.match-icon')!.replaceWith(poster);
  row.querySelector('a')!.classList.add('has-poster');
 });
 results.querySelector('.close-result')?.addEventListener('click',()=>closeResults(true));results.querySelector('.more-matches')?.addEventListener('click',()=>{const previous=shown;shown+=10;drawResults(true);results.querySelectorAll<HTMLElement>('.match-row > a:first-child')[previous]?.focus();});
 }
 input.addEventListener('input',()=>{shown=8;drawResults()});root.querySelector('form')!.addEventListener('submit',e=>{e.preventDefault();drawResults(true);(results.querySelector<HTMLElement>('.match-list a')??results.querySelector<HTMLElement>('.close-result'))?.focus()});
 input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&!results.hidden){e.preventDefault();results.querySelector<HTMLElement>('.match-list a')?.focus()}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!results.hidden)closeResults(true)});
 document.addEventListener('pointerdown',e=>{if(!results.hidden&&!(e.target as Element).closest('.hero-wrap'))closeResults();});
 const resume=document.createElement('div');resume.className='resume-last';root.querySelector('.directory-mount')!.after(resume);
 const refreshResume=()=>{const last=lastMap();resume.replaceChildren();resume.hidden=!last;if(!last)return;
 const prefecture=PREFECTURES.find(p=>p.code===last.prefCode&&(last.region==='all'||p.regionId===last.region));
 const camera=last.cameraId?catalog.cameras.find(c=>rememberedCameraKey(c.id)===last.cameraId&&!c.hidden&&(last.region==='all'||c.regionId===last.region)&&(!prefecture||c.prefectureJa===prefecture.ja)):null;
 const label=prefecture?.zh||counts.find(r=>r.id===last.region)?.label||'全國';const a=document.createElement('a');const params=new URLSearchParams();if(prefecture)params.set('pref',prefecture.code);if(camera)params.set('camera',camera.id);a.href='/map/'+last.region+(params.size?'?'+params:'');a.setAttribute('aria-label',`繼續上次・LIVE CAM ${camera?displayName(camera):label+'鏡頭地圖'}`);a.innerHTML=`<strong>繼續上次</strong><span>LIVE CAM · ${esc(camera?displayName(camera):label+'鏡頭地圖')}</span>${icon('right',18)}`;resume.append(a);};
		 mountFeaturedCovers(root,catalog);
		 refreshResume();const onPrefs=()=>{refreshResume();};window.addEventListener('atlas-memory-change',onPrefs);window.addEventListener('pageshow',onPrefs);window.addEventListener('storage',onPrefs);
		 const scene=root.querySelector<HTMLElement>('.hero-scene')!;
		 const disclosure=scene.querySelector<HTMLButtonElement>('.gallery-disclosure')!;
		 const tools=scene.querySelector<HTMLElement>('.gallery-tools')!;
	 const narrow=window.matchMedia?.('(max-width: 929.98px)');
	 let expanded=false;
	 const isNarrow=()=>narrow?.matches??window.innerWidth<930;
	 const syncGalleryDisclosure=()=>{
	  tools.hidden=isNarrow()&&!expanded;
	  disclosure.setAttribute('aria-expanded',String(expanded));
	  scene.dataset.galleryExpanded=String(expanded);
	 };
	 disclosure.addEventListener('click',()=>{
	  expanded=!expanded;syncGalleryDisclosure();
	  if(expanded)tools.querySelector<HTMLSelectElement>('select')?.focus();
	 });
	 scene.addEventListener('keydown',event=>{
	  if(event.key==='Escape'&&isNarrow()&&expanded){
	   event.preventDefault();event.stopPropagation();expanded=false;syncGalleryDisclosure();disclosure.focus();
	  }
	 });
	 narrow?.addEventListener('change',()=>{
	  // Do not leave keyboard focus in controls hidden by a breakpoint change.
	  const restoreFocus=isNarrow()&&!expanded&&tools.contains(document.activeElement);
	  syncGalleryDisclosure();if(restoreFocus)disclosure.focus();
	 });
	 syncGalleryDisclosure();
	 mountStreetGallery(root.querySelector<HTMLElement>('.hero-scene')!);
}
