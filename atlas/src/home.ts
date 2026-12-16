import './home-reading.css';
import './home-secondary-type.css';
import {mountFeaturedCovers} from './featured-covers';
import {mountPrefectureDirectory} from './prefecture-directory';
import {PREFECTURES} from './regions';
import {lastMap,rememberedCameraKey} from './memory';
import {mountHomeSearch} from './home-search';
import type { Catalog } from './catalog';
import { regionCounts } from './select';
import { icon,escapeHtml as esc, displayName } from './ui';

import {mountStreetGallery} from './street-gallery';
import {seasonalPhotos} from './seasonal-photos';
import './home-edition.css';
import './home-search.css';
import './journal-home.css';
import './home-corners.css';

export function mountHome(root:HTMLElement,catalog:Catalog){
 const counts=regionCounts(catalog.cameras,catalog.doors);
 const total=String(seasonalPhotos.length).padStart(2,'0');
 root.innerHTML=`<section class="hero-wrap" aria-labelledby="hero-title"><div class="hero">
  <section class="hero-scene" aria-label="日本四季風景相簿" aria-roledescription="輪播相簿">
   <div class="hero-picture" aria-hidden="true"></div>
   <div class="hero-caption">
    <div class="photo-description">
     <span class="photo-place">${icon('pin',20)} <span>${esc(seasonalPhotos[0].label)}</span></span>
     <span class="gallery-season-caption" hidden aria-hidden="true"></span>
    </div>
    <span class="gallery-count-mobile" hidden aria-hidden="true"></span>
	    <div class="gallery-summary">
	     <button type="button" class="gallery-disclosure" aria-label="開啟相簿" title="開啟相簿" aria-expanded="false" aria-controls="home-gallery-tools"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7V5.75A1.75 1.75 0 0 1 5.25 4h4.1l2 2h7.4A1.75 1.75 0 0 1 20.5 7.75v10.5A1.75 1.75 0 0 1 18.75 20h-13.5A1.75 1.75 0 0 1 3.5 18.25V7Z"/></svg></button>
	     <button type="button" class="gallery-play-toggle" data-gallery-toggle aria-label="暫停輪播" title="暫停輪播" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="gallery-toggle-play" d="M8 5.5v13l10-6.5z"/><path class="gallery-toggle-pause" d="M7.5 5.5h3.5v13H7.5zM13 5.5h3.5v13H13z"/></svg></button>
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
   <nav class="home-start" aria-label="探索入口"><a class="home-map-entry" href="/map/all" aria-label="LIVE CAM 全國鏡頭地圖">${icon('video',24)}<span class="home-map-entry-label"><span class="live-cam-label" lang="en">LIVE CAM</span><span>全國鏡頭地圖</span></span></a></nav>
   </div><div class="home-camera-search"><label class="search-label" for="spot">搜尋鏡頭與旅遊內文</label>
   <form class="spot-search" role="search">${icon('search',24)}<input type="search" id="spot" aria-label="搜尋全國鏡頭與旅遊內文" aria-controls="home-search-results" aria-expanded="false" aria-describedby="search-hint" placeholder="搜地名或關鍵詞" autocomplete="off"><button type="submit">搜尋 ${icon('right',20)}</button></form>
   <p id="search-hint" class="search-hint">輸入地名、鏡頭名稱或旅遊關鍵字；也搜尋地方介紹的標題與內文。</p>
	   </div>
	   <div id="home-search-results" class="result-box" role="region" aria-label="搜尋結果" hidden></div>
	  </div></div></section>
	 <div class="directory-mount"></div>`;
	 mountPrefectureDirectory(root.querySelector<HTMLElement>('.directory-mount')!);
	 mountHomeSearch(root,catalog);
	 root.querySelector('.directory-mount')!.insertAdjacentHTML('afterend',`<section class="home-feature-links" aria-labelledby="home-feature-links-heading">
		  <h2 id="home-feature-links-heading">更多探索功能</h2>
		   <nav aria-label="更多探索功能">
		   <a href="${import.meta.env.BASE_URL}heritage/">${icon('globe',22)}<span>日本世界遺產地圖</span></a>
		   <a href="${import.meta.env.BASE_URL}history/">${icon('layers',22)}<span>日本歷史疆界地圖</span></a>
		   <a href="${import.meta.env.BASE_URL}mascots/">${icon('daruma',22)}<span>日本吉祥物目錄</span></a>
	   <a href="${import.meta.env.BASE_URL}mountains/">${icon('mountain',22)}<span>日本百名山</span></a>
	   <a href="${import.meta.env.BASE_URL}castles/">${icon('castle',22)}<span>日本名城</span></a>
	  </nav>
	 </section>`);
	 const resume=document.createElement('div');resume.className='resume-last';root.querySelector('.home-feature-links')!.after(resume);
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
	  const albumAction=expanded?'收合相簿':'開啟相簿';
	  disclosure.setAttribute('aria-label',albumAction);
	  disclosure.setAttribute('title',albumAction);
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
