import './prefecture-atlas.css';
import {PREFECTURES, REGIONS, prefectureByCode, type Prefecture} from './regions';
import {backToDirectory, backToPlace} from './directory-context';
import {PREF_GEOMETRY, MAP_FRAME} from './prefecture-geometry';
import {prepareAtlasLabels} from './atlas-labels';
import {bindAtlasViewport, type AtlasView} from './atlas-viewport';
import {bindPrefecturePicker} from './atlas-pref-picker';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {escapeHtml as esc, icon} from './ui';
import './map-corners.css';

// Scope is 'all', 'free', a two-digit prefecture code, or a region ID.
type Bounds = [number,number,number,number];
const allBounds:Bounds=[0,0,MAP_FRAME.width,MAP_FRAME.height];
const palette=['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
const areas=REGIONS.filter(r=>r.id!=='hokkaido'); // Single-prefecture views already live in the picker.
const names=PREFECTURES.map(p=>({code:p.code,name:p.code==='01'?p.zh:p.zh.replace(/[都府縣]$/,'')}));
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
    const g=PREF_GEOMETRY[p.code],active=p===selected;
    return `<a class="pa-shape-link${active?' is-chosen':''}" href="${esc(backToPlace(p,params))}" data-map-code="${p.code}" aria-label="${esc(p.zh)}${active?'，目前查看':''}，開啟縣內頁"><title>${esc(p.zh)}</title><path class="pa-shape" fill="${selected?(active?'#df9656':'#fff'):palette[g.color]}" d="${g.d}" vector-effect="non-scaling-stroke"/></a>`;
  };
  const [ix,iy,iw,ih]=MAP_FRAME.okinawa;
  root.innerHTML=`<section class="pa-atlas" aria-labelledby="pa-title">
    <div class="pa-heading"><h1 id="pa-title">都道府縣位置圖</h1><a class="pa-directory" href="${esc(backToDirectory(origin,params))}">${icon('list',17)}文字目錄</a></div>
    <div class="pa-sheet"><div class="pa-toolbar" role="group" aria-label="位置圖工具"><div class="pa-picker"></div><div class="pa-actions"><div class="pa-zoom" role="group" aria-label="地圖縮放"><button type="button" class="pa-out" aria-label="縮小地圖" title="縮小">−</button><button type="button" class="pa-in" aria-label="放大地圖" title="放大">+</button></div><button type="button" class="pa-reset" hidden aria-label="還原日本全圖">全圖</button><button type="button" class="pa-fullscreen">全螢幕</button></div></div>
      <svg class="pa-svg${selected?' pa-locator':''}" xmlns="http://www.w3.org/2000/svg" role="group" tabindex="0" aria-labelledby="pa-svg-title pa-svg-desc"><title id="pa-svg-title">日本都道府縣位置圖</title><desc id="pa-svg-desc">選單可定位都道府縣。雙指或加減鍵縮放，方向鍵移動。縣名只在縣界內夠位時出現。點縣可開啟內頁。</desc><g class="pa-world"><rect class="pa-inset" x="${ix}" y="${iy}" width="${iw}" height="${ih}" rx="4" vector-effect="non-scaling-stroke"/>${PREFECTURES.filter(p=>p!==selected).map(shape).join('')}${selected?shape(selected):''}</g><g class="pa-names" aria-hidden="true" pointer-events="none"></g></svg>
      <p class="pa-sr pa-status" role="status" aria-live="polite" aria-atomic="true"></p>
    </div><div class="pa-foot"><p class="pa-note"><span class="pa-touch">雙指縮放，單指拖動。</span><span class="pa-mouse">滾輪縮放，拖動地圖。</span>點縣可看詳情。沖繩以小框另示。</p>
      <details class="pa-more"><summary>按地區查看</summary><label class="pa-view">地區 <select aria-label="選擇地區範圍"><option value="" disabled>選擇地區</option>${areas.map(r=>`<option value="${r.id}">${esc(r.id==='kyushu'?'九州':r.label)}</option>`).join('')}</select></label></details>
      ${origin?`<div class="pa-origin"><button class="pa-locate" type="button">定位${esc(origin.zh)}</button><a class="pa-back" href="${esc(backToPlace(origin,params))}">返回${esc(origin.zh)}內頁 ${icon('right',15)}</a></div>`:''}</div></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const sheet=get<HTMLElement>('.pa-sheet'),toolbar=get<HTMLElement>('.pa-toolbar');
  const svg=get<SVGSVGElement>('.pa-svg'),world=get<SVGGElement>('.pa-world'),layer=get<SVGGElement>('.pa-names');
  const region=get<HTMLSelectElement>('.pa-view select'),inBtn=get<HTMLButtonElement>('.pa-in'),outBtn=get<HTMLButtonElement>('.pa-out'),reset=get<HTMLButtonElement>('.pa-reset'),status=get<HTMLElement>('.pa-status');
  const shapes=new Map(Array.from(world.querySelectorAll<SVGAElement>('.pa-shape-link')).map(a=>[a.dataset.mapCode!,a]));
  const texts=new Map(names.map(p=>{
    const t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('class','pa-name'+(p.code===selected?.code?' is-chosen':''));t.dataset.mapCode=p.code;t.textContent=p.name;t.setAttribute('text-anchor','middle');t.setAttribute('dominant-baseline','central');t.style.display='none';layer.append(t);return [p.code,t] as const;
  }));
  const picker=bindPrefecturePicker(get('.pa-picker'),go);
  function highlight(pref:Prefecture){
    if(pref===selected)return;
    selected=pref;svg.classList.add('pa-locator');
    for(const p of PREFECTURES){
      const a=shapes.get(p.code)!,active=p===pref;
      a.classList.toggle('is-chosen',active);texts.get(p.code)!.classList.toggle('is-chosen',active);
      a.setAttribute('aria-label',`${p.zh}${active?'，目前查看':''}，開啟縣內頁`);
      a.querySelector('path')!.setAttribute('fill',active?'#df9656':'#fff');
    }
    // Stroke shared with a neighbouring polygon must remain visible.
    world.append(shapes.get(pref.code)!);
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
  type ScreenBox={l:number,t:number,r:number,b:number};
  let overlays:ScreenBox[]=[];
  let font=0,placeNames:ReturnType<typeof prepareAtlasLabels>;
  const visible=new Set<string>();let lastK=NaN,lastTx=NaN,lastTy=NaN;
  let paintFrame=0,latest:AtlasView|null=null;
  function measureFurniture(base:DOMRect){
    const rect=(el:Element)=>{const b=el.getBoundingClientRect();return {l:b.left-base.left,t:b.top-base.top,r:b.right-base.left,b:b.bottom-base.top};};
    overlays=[get('.pa-picker-toggle'),get('.pa-actions')].map(rect);
    const cs=getComputedStyle(toolbar);
    side=Math.max(7,parseFloat(cs.left)||0,parseFloat(cs.right)||0);floor=Math.max(7,parseFloat(getComputedStyle(sheet).getPropertyValue('--pa-floor'))||0);
    roof=Math.max(0,rect(toolbar).b||44)+6;
    const level=document.documentElement.dataset.readingSize;
    const normalFont=width>=650?17:15;
    const nextFont=level==='xl'?19:level==='small'?normalFont-2:normalFont;
    if(nextFont!==font){font=nextFont;placeNames=prepareAtlasLabels(names,font);layer.style.fontSize=`${font}px`;}
  }
  function paint(v:AtlasView){
    const {k,cx,cy}=v,tx=width/2-cx*k,ty=height/2-cy*k,scaleChanged=k!==lastK;
    if(scaleChanged||tx!==lastTx||ty!==lastTy){world.setAttribute('transform',`matrix(${k} 0 0 ${k} ${tx} ${ty})`);layer.setAttribute('transform',`translate(${tx} ${ty})`);}
    lastK=k;lastTx=tx;lastTy=ty;
    for(const [key,value] of [['scale',k],['zoom',k/minK],['cx',cx],['cy',cy]] as const){const text=String(rounded(value));if(svg.dataset[key]!==text)svg.dataset[key]=text;}
    const global=isGlobal(v);inBtn.disabled=k>=maxK-.0001;outBtn.disabled=k<=minK+.0001;
    if(reset.hidden!==global)reset.hidden=global;
    const shown=new Set<string>();
    for(const l of placeNames({x:-tx/k,y:-ty/k,width:width/k,height:height/k,scale:k})){
      const x=tx+l.x*k,y=ty+l.y*k,hw=l.width*k/2,hh=l.height*k/2;
      if(overlays.some(c=>x+hw>c.l&&x-hw<c.r&&y+hh>c.t&&y-hh<c.b))continue;
      shown.add(l.code);const t=texts.get(l.code)!,wasVisible=visible.has(l.code);
      if(!wasVisible||scaleChanged){t.setAttribute('x',String(l.x*k));t.setAttribute('y',String(l.y*k));}if(!wasVisible)t.style.display='';
    }
    for(const code of visible)if(!shown.has(code))texts.get(code)!.style.display='none';
    visible.clear();for(const code of shown)visible.add(code);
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
  mounted.set(root,()=>{ro?.disconnect();mo.disconnect();unbindFullscreen();picker.destroy();discardPaint();vp.destroy();window.removeEventListener('resize',schedule);if(frame)window.cancelAnimationFrame(frame);});
  syncCaption();layout();
}
