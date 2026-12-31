import './prefecture-atlas.css';
import {PREFECTURES, REGIONS, prefectureByCode, type Prefecture} from './regions';
import {backToDirectory, backToPlace, directoryContext} from './directory-context';
import {PREF_GEOMETRY, MAP_FRAME, PREF_COASTLINE, PREF_INTERNAL_BOUNDARIES} from './prefecture-map-geometry';
import {PREFECTURE_ATLAS_LABELS} from './prefecture-atlas-labels';
import {PREFECTURE_LABEL_FONT,visibleMapLabels} from './map-label-layout';
import {bindAtlasViewport, type AtlasView} from './atlas-viewport';
import {bindPrefecturePicker} from './atlas-pref-picker';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh,resetAtlasMapToInitialState} from './atlas-map-refresh';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {atlasPointFromGeo, bindUserLocation} from './user-location-core';
import {escapeHtml as esc, icon} from './ui';
import './map-layout.css';
import './map-corners.css';

// Scope is 'all', 'free', a two-digit prefecture code, or a region ID.
type Bounds = [number,number,number,number];
const allBounds:Bounds=[0,0,MAP_FRAME.width,MAP_FRAME.height];
const palette=['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
const gradientColors=[...new Set(['#82b58e',...palette])];
const gradientId=(color:string)=>`pa-gradient-${color.slice(1)}`;
const gradientFill=(color:string)=>`url(#${gradientId(color)})`;
const tintColor=(color:string,lighten:boolean)=>{
  const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
  return `#${channels.map(value=>Math.round(value+(lighten?255-value:-value)*.22).toString(16).padStart(2,'0')).join('')}`;
};
const gradientDefinitions=()=>gradientColors.map(color=>`<linearGradient id="${gradientId(color)}" x1="0%" y1="100%" x2="100%" y2="0%" color-interpolation="sRGB"><stop offset="0%" stop-color="${tintColor(color,false)}"/><stop offset="100%" stop-color="${tintColor(color,true)}"/></linearGradient>`).join('');
const prefectureColor=(pref:Prefecture)=>pref.code==='01'?'#82b58e':palette[PREF_GEOMETRY[pref.code].color];
const areas=REGIONS.filter(r=>r.id!=='hokkaido'); // Single-prefecture views already live in the picker.
const mounted=new WeakMap<HTMLElement,()=>void>();
const rounded=(v:number)=>Number(v.toFixed(4));
const regionBounds=new Map(areas.map(r=>{
  const b=PREFECTURES.filter(p=>p.regionId===r.id&&p.code!=='47').map(p=>PREF_GEOMETRY[p.code].bounds);
  return [r.id as string,[Math.min(...b.map(a=>a[0])),Math.min(...b.map(a=>a[1])),Math.max(...b.map(a=>a[2])),Math.max(...b.map(a=>a[3]))] as Bounds] as const;
}));

export function mountPrefectureAtlas(root:HTMLElement,params:URLSearchParams):void {
  mounted.get(root)?.();
  // The arrival page owns the return link; the highlighted prefecture can change in place.
  const origin=prefectureByCode(params.get('pref'));
  const state=history.state?.atlasCamera;
  const restore=state&&state.code===(origin?.code??'')&&[state.zoom,state.cx,state.cy].every(Number.isFinite)&&state.zoom>=.99&&state.zoom<=250&&state.cx>=-680&&state.cx<=1360&&state.cy>=-700&&state.cy<=1400;
  const oldScope=state?.scope==='subject'?origin?.code:state?.scope==='okinawa'?'47':state?.scope==='hokkaido'?'01':state?.scope;
  let scope:string=restore&&(oldScope==='free'||oldScope==='all'||prefectureByCode(oldScope)||regionBounds.has(oldScope))?oldScope:'all';
  let selected=prefectureByCode(scope)??(restore?prefectureByCode(state.selected):undefined)??origin;
  const shape=(p:Prefecture)=>{
    const g=PREF_GEOMETRY[p.code],active=p===selected,l=PREFECTURE_ATLAS_LABELS[p.code],base=prefectureColor(p);
    return `<a class="pa-shape-link${active?' is-chosen':''}" href="${esc(backToPlace(p,params))}" data-map-code="${p.code}" aria-label="${esc(p.zh)}${active?'，目前查看':''}，開啟縣內頁"><title>${esc(p.zh)}</title><path class="pa-shape" fill="${gradientFill(base)}" d="${g.d}" vector-effect="non-scaling-stroke"/></a>`;
  };
  const [ix,iy,iw,ih]=MAP_FRAME.okinawa;
  root.innerHTML=`<section class="pa-atlas" aria-labelledby="pa-title">
    <div class="pa-heading"><h1 id="pa-title">都道府縣位置圖</h1><a class="pa-directory" href="${esc(backToDirectory(origin,params))}">${icon('list',17)}文字目錄</a></div>
    <div class="pa-sheet"><div class="atlas-map-scroll-rail atlas-map-scroll-rail-left" aria-hidden="true"></div><div class="atlas-map-scroll-rail atlas-map-scroll-rail-right" aria-hidden="true"></div><div class="pa-toolbar" role="group" aria-label="位置圖工具"><div class="pa-picker"></div><div class="pa-actions"><div class="pa-zoom" role="group" aria-label="地圖縮放"><button type="button" class="pa-out" aria-label="縮小地圖" title="縮小">−</button><button type="button" class="pa-in" aria-label="放大地圖" title="放大">+</button></div><button type="button" class="pa-reset" hidden aria-label="還原日本全圖">全圖</button>${atlasMapRefreshMarkup()}<button type="button" class="pa-user-location atlas-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><button type="button" class="pa-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="pa-svg" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0v-5h5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button></div></div>
      <svg id="pa-svg" class="pa-svg${selected?' pa-locator':''}" xmlns="http://www.w3.org/2000/svg" role="group" tabindex="0" aria-labelledby="pa-svg-title pa-svg-desc"><title id="pa-svg-title">日本都道府縣位置圖</title><desc id="pa-svg-desc">地圖標示都道府縣名稱，放大後可查看更多。選單可定位都道府縣。雙指或加減鍵縮放，方向鍵移動。點縣或縣名可開啟內頁。</desc><g class="pa-world"><rect class="pa-inset" x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="4" vector-effect="non-scaling-stroke"/><path class="pa-land-underlay" d="${PREF_COASTLINE}" fill="${selected?'#fff':'#a6cdb2'}" fill-rule="evenodd" stroke="none" pointer-events="none" aria-hidden="true"/>${PREFECTURES.filter(p=>p!==selected).map(shape).join('')}${selected?shape(selected):''}<g class="pa-boundary-layer" aria-hidden="true" pointer-events="none"><path class="pa-internal-boundaries" d="${PREF_INTERNAL_BOUNDARIES}" vector-effect="non-scaling-stroke"/><path class="pa-coastline" d="${PREF_COASTLINE}" vector-effect="non-scaling-stroke"/></g><g class="pa-label-layer" aria-hidden="true" pointer-events="none">${PREFECTURES.map(p=>{const l=PREFECTURE_ATLAS_LABELS[p.code];return `<a class="pa-label-link" data-map-code="${p.code}" href="${esc(backToPlace(p,params))}" tabindex="-1" aria-hidden="true"><text class="pa-name${p===selected?' is-chosen':''}" data-map-code="${p.code}" x="${l.x}" y="${l.y}" font-size="${PREFECTURE_LABEL_FONT}" vector-effect="non-scaling-stroke" text-anchor="middle" dominant-baseline="central">${esc(p.zh)}</text></a>`;}).join('')}</g></g></svg>
      <p class="pa-sr pa-status" role="status" aria-live="polite" aria-atomic="true"></p>
    </div><div class="pa-foot"><p class="pa-note atlas-map-note"><span class="pa-touch">雙指縮放，單指拖動。</span><span class="pa-mouse">滾輪縮放，拖動地圖。</span>點縣可看詳情。沖繩以小框另示。</p>
      <details class="pa-more"><summary>按地區查看</summary><label class="pa-view">地區 <select aria-label="選擇地區範圍"><option value="" disabled>選擇地區</option>${areas.map(r=>`<option value="${r.id}">${esc(r.id==='kyushu'?'九州':r.label)}</option>`).join('')}</select></label></details>
      ${origin?`<div class="pa-origin"><button class="pa-locate" type="button">定位${esc(origin.zh)}</button><a class="pa-back" href="${esc(backToPlace(origin,params))}">返回${esc(origin.zh)}內頁 ${icon('right',15)}</a></div>`:''}</div></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const sheet=get<HTMLElement>('.pa-sheet'),toolbar=get<HTMLElement>('.pa-toolbar');
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const svg=get<SVGSVGElement>('.pa-svg'),world=get<SVGGElement>('.pa-world');
  svg.insertAdjacentHTML('afterbegin',`<defs>${gradientDefinitions()}</defs>`);
  world.querySelector('.pa-land-underlay')!.setAttribute('fill',gradientFill('#a6cdb2'));
  const region=get<HTMLSelectElement>('.pa-view select'),inBtn=get<HTMLButtonElement>('.pa-in'),outBtn=get<HTMLButtonElement>('.pa-out'),reset=get<HTMLButtonElement>('.pa-reset'),userLocationButton=get<HTMLButtonElement>('.pa-user-location'),status=get<HTMLElement>('.pa-status');
  const resetParams=directoryContext(params);if(origin)resetParams.set('pref',origin.code);
  const unbindMapRefresh=bindAtlasMapRefresh(get<HTMLButtonElement>('.atlas-map-refresh'),()=>resetAtlasMapToInitialState(resetParams));
  const shapes=new Map(Array.from(world.querySelectorAll<SVGAElement>('.pa-shape-link')).map(a=>[a.dataset.mapCode!,a]));
  const texts=new Map(Array.from(world.querySelectorAll<SVGTextElement>('.pa-name')).map(t=>[t.dataset.mapCode!,t]));
  const picker=bindPrefecturePicker(get('.pa-picker'),go);
  function highlight(pref:Prefecture){
    if(pref===selected)return;
    selected=pref;svg.classList.add('pa-locator');
    for(const p of PREFECTURES){
      const a=shapes.get(p.code)!,active=p===pref;
      a.classList.toggle('is-chosen',active);texts.get(p.code)!.classList.toggle('is-chosen',active);
      a.setAttribute('aria-label',`${p.zh}${active?'，目前查看':''}，開啟縣內頁`);
    }
    // Keep the selected outline above the one-pass shared border network.
    world.insertBefore(shapes.get(pref.code)!,world.querySelector('.pa-boundary-layer'));
  }
  function syncCaption(){
    picker.setCurrent(selected?.code??null);region.value=regionBounds.has(scope)?scope:'';
    const header=document.querySelector('.map-header-place');
    if(header){const caption=selected?.zh??'都道府縣地圖';header.textContent=caption;header.setAttribute('aria-label',`目前地圖：${caption}`);}
    document.title=`${selected?selected.zh+'・':''}都道府縣位置地圖｜日本在望`;
  }
  let width=0,height=0,minK=0,maxK=0,ready=false,frame=0;
  let roof=0,floor=0,side=0;
  function fitted(id:string):AtlasView {
    const p=prefectureByCode(id),b=p?PREF_GEOMETRY[p.code].bounds:regionBounds.get(id)??allBounds;
    const extra=!p&&regionBounds.has(id)?Math.min(width,height)*.045:0;
    const k=Math.min(Math.max(1,width-2*(side+extra))/Math.max(1,b[2]-b[0]),Math.max(1,height-roof-floor-2*extra)/Math.max(1,b[3]-b[1]));
    // Fit the bounding box of EVERY drawn island. Shift the camera so the land
    // is centred in the unobstructed rectangle, not behind the floating buttons.
    return {k,cx:(b[0]+b[2])/2,cy:(b[1]+b[3])/2-(roof-floor)/(2*k)};
  }
  let national:AtlasView={k:1,cx:340,cy:350};
  const isGlobal=(v:AtlasView)=>Math.abs(v.k/minK-1)<.002&&Math.abs(v.cx-national.cx)<1&&Math.abs(v.cy-national.cy)<1;
  // Read static overlay boxes only on layout, never inside a drag/pinch frame.
  let lastK=NaN,lastTx=NaN,lastTy=NaN;
  let lastLabelK=NaN,lastLabelSelected:Prefecture|undefined;
  let paintFrame=0,latest:AtlasView|null=null;
  function measureFurniture(base:DOMRect){
    const rect=(el:Element)=>{const b=el.getBoundingClientRect();return {l:b.left-base.left,t:b.top-base.top,r:b.right-base.left,b:b.bottom-base.top};};
    const cs=getComputedStyle(toolbar);
    side=Math.max(7,parseFloat(cs.left)||0,parseFloat(cs.right)||0);floor=Math.max(7,parseFloat(getComputedStyle(sheet).getPropertyValue('--pa-floor'))||0);
    roof=Math.max(0,rect(toolbar).b||44)+6;
  }
  const labelWidths=new Map(PREFECTURES.map(p=>[p.code,Array.from(p.zh).length*PREFECTURE_LABEL_FONT*1.25]));
  function paint(v:AtlasView){
    const {k,cx,cy}=v,tx=width/2-cx*k,ty=height/2-cy*k;
    // One camera matrix for land and names; labels paint after every county
    // polygon and are collision-filtered in screen space.
    if(k!==lastK||tx!==lastTx||ty!==lastTy)world.setAttribute('transform',`matrix(${k} 0 0 ${k} ${tx} ${ty})`);
    if(k!==lastLabelK||selected!==lastLabelSelected){
      const labelBoxes=PREFECTURES.map(p=>{
        const {x,y}=PREFECTURE_ATLAS_LABELS[p.code],font=PREFECTURE_LABEL_FONT;
        // CJK glyph metrics vary by installed fallback font; use a generous
        // conservative box so painted labels do not touch across platforms.
        const cx=x*k+tx,cy=y*k+ty,w=labelWidths.get(p.code)!;
        return {code:p.code,left:cx-w/2,top:cy-font*.72,right:cx+w/2,bottom:cy+font*.72};
      });
      const visibleLabels=visibleMapLabels(labelBoxes,selected?.code??null);
      const scaleChanged=k!==lastLabelK;
      const fontSize=scaleChanged?`${PREFECTURE_LABEL_FONT/k}px`:'';
      for(const [code,label] of texts){
        const nextDisplay=visibleLabels.has(code)?'':'none';
        if(label.style.display!==nextDisplay)label.style.display=nextDisplay;
        if(scaleChanged)label.style.fontSize=fontSize;
      }
      lastLabelK=k;lastLabelSelected=selected;
    }
    lastK=k;lastTx=tx;lastTy=ty;
    for(const [key,value] of [['scale',k],['zoom',k/minK],['cx',cx],['cy',cy]] as const){const text=String(rounded(value));if(svg.dataset[key]!==text)svg.dataset[key]=text;}
    const global=isGlobal(v);inBtn.disabled=k>=maxK-.0001;outBtn.disabled=k<=minK+.0001;
    if(reset.hidden!==global)reset.hidden=global;
  }
  function discardPaint(){if(paintFrame)window.cancelAnimationFrame(paintFrame);paintFrame=0;latest=null;}
  function draw(v:AtlasView,continuous=false){
    if(!ready)return;
    if(!continuous){discardPaint();paint(v);return;}
    latest=v;if(!paintFrame)paintFrame=window.requestAnimationFrame(()=>{paintFrame=0;const next=latest;latest=null;if(next)paint(next);});
  }
  const announce=(v:AtlasView)=>{status.textContent=`${selected?'已標出'+selected.zh+'。':''}目前為日本全圖的 ${Number((v.k/minK).toFixed(1))} 倍。`;};
  const save=(v:AtlasView)=>history.replaceState({...history.state,atlasCamera:{code:origin?.code??'',selected:selected?.code??'',cx:v.cx,cy:v.cy,zoom:v.k/minK,scope}},'');
  const vp=bindAtlasViewport(svg,{onChange:draw,onCommit:v=>{
    if(!ready)return;if(latest)draw(v);scope=isGlobal(v)?'all':'free';region.value='';save(v);announce(v);
  }});
  const userLocationMarker=document.createElementNS('http://www.w3.org/2000/svg','circle');userLocationMarker.classList.add('pa-user-location-marker');userLocationMarker.setAttribute('r','7');userLocationMarker.setAttribute('fill','#1769aa');userLocationMarker.setAttribute('stroke','#fff');userLocationMarker.setAttribute('stroke-width','3');userLocationMarker.setAttribute('vector-effect','non-scaling-stroke');userLocationMarker.setAttribute('hidden','');world.append(userLocationMarker);
  const unbindUserLocation=bindUserLocation(userLocationButton,position=>{const [x,y]=atlasPointFromGeo(position.latitude,position.longitude),current=vp.getView();vp.setView({k:Math.max(current.k,minK*1.8),cx:x,cy:y},{allowCenterOutside:true});userLocationMarker.setAttribute('cx',String(x));userLocationMarker.setAttribute('cy',String(y));userLocationMarker.removeAttribute('hidden');});
  function go(id:string){
    const p=prefectureByCode(id);if(p)highlight(p);scope=id;syncCaption();
    measureFurniture(svg.getBoundingClientRect());vp.setView(fitted(id));const v=vp.getView();save(v);announce(v);
  }
  function layout(force=false){
    const box=svg.getBoundingClientRect(),w=Math.round(box.width)||375,h=Math.round(box.height)||455;
    if(!force&&w===width&&h===height)return;
    const first=!width,previous=first?null:vp.getView(),ratio=previous?previous.k/minK:1;
    width=w;height=h;sheet.style.setProperty('--pa-sheet-h',`${h}px`);measureFurniture(box);
    national=fitted('all');minK=national.k;
    // Every county must fit even on an ultrawide or large desktop display; keep pinch headroom.
    maxK=Math.max(40,minK*60,...PREFECTURES.map(p=>fitted(p.code).k*2));
    ready=false;vp.setFrame(w,h,minK,maxK);
    let next=fitted(scope);
    if(scope==='free'){
      if(previous)next={...previous,k:ratio*minK};else if(restore)next={cx:state.cx,cy:state.cy,k:state.zoom*minK};
    }
    vp.setView(next);ready=true;const v=vp.getView();draw(v);if(first)announce(v);
  }
  const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(()=>{frame=0;layout();});};
  const unbindFullscreen=bindAtlasFullscreen(sheet,get('.pa-fullscreen'),schedule,()=>picker.close());
  region.addEventListener('change',()=>{if(regionBounds.has(region.value))go(region.value);});
  root.querySelector('.pa-locate')?.addEventListener('click',()=>{if(origin)go(origin.code);});
  inBtn.addEventListener('click',()=>vp.zoomBy(1.35));outBtn.addEventListener('click',()=>vp.zoomBy(1/1.35));
  reset.addEventListener('click',()=>{go('all');svg.focus({preventScroll:true});});
  svg.addEventListener('focusin',e=>{
    const a=e.target instanceof Element?e.target.closest('a[data-map-code]'):null;if(!a||!a.matches(':focus-visible'))return;
    const g=PREF_GEOMETRY[a.getAttribute('data-map-code')!],v=vp.getView();
    if(Math.abs(g.center[0]-v.cx)*v.k>width/2-8||Math.abs(g.center[1]-v.cy)*v.k>height/2-8){vp.setView({...v,cx:g.center[0],cy:g.center[1]});scope='free';region.value='';save(vp.getView());}
  });
  const ro=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);ro?.observe(svg);
  const mo=new MutationObserver(()=>layout(true));mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-reading-size']});
  window.addEventListener('resize',schedule);
  mounted.set(root,()=>{ro?.disconnect();mo.disconnect();unbindMapOverlayDismissal();unbindUserLocation();unbindFullscreen();unbindMapRefresh();picker.destroy();discardPaint();vp.destroy();window.removeEventListener('resize',schedule);if(frame)window.cancelAnimationFrame(frame);});
  syncCaption();layout();
}
