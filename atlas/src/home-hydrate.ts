import {mountFeaturedCovers} from './featured-covers';
import {PREFECTURES} from './regions';
import {lastMap,rememberedCameraKey} from './memory';
import {mountHomeSearch} from './home-search';
import type {Catalog} from './catalog';
import {regionCounts} from './select';
import {icon,escapeHtml as esc,displayName} from './ui';
import type {HomeShellHandle} from './home';

const mountedHydrate = new WeakMap<HTMLElement, () => void>();

export function hydrateHome(root:HTMLElement,catalog:Catalog,shell:HomeShellHandle){
  mountedHydrate.get(root)?.();
  const early=shell.consumeEarlySearch();
  const counts=regionCounts(catalog.cameras,catalog.doors);
  mountHomeSearch(root,catalog);
  const {resume}=shell;
  const refreshResume=()=>{
    const last=lastMap();resume.replaceChildren();resume.hidden=!last;if(!last)return;
    const prefecture=PREFECTURES.find(p=>p.code===last.prefCode&&(last.region==='all'||p.regionId===last.region));
    const camera=last.cameraId?catalog.cameras.find(c=>rememberedCameraKey(c.id)===last.cameraId&&!c.hidden&&(last.region==='all'||c.regionId===last.region)&&(!prefecture||c.prefectureJa===prefecture.ja)):null;
    const label=prefecture?.zh||counts.find(r=>r.id===last.region)?.label||'全國';
    const a=document.createElement('a');
    const params=new URLSearchParams();
    if(prefecture)params.set('pref',prefecture.code);
    if(camera)params.set('camera',camera.id);
    a.href='/map/'+last.region+(params.size?'?'+params:'');
    a.setAttribute('aria-label',`繼續上次・LIVE CAM ${camera?displayName(camera):label+'鏡頭地圖'}`);
    a.innerHTML=`<strong>繼續上次</strong><span>LIVE CAM · ${esc(camera?displayName(camera):label+'鏡頭地圖')}</span>${icon('right',18)}`;
    resume.append(a);
  };
  mountFeaturedCovers(root,catalog);
  refreshResume();
  const cleanup=()=>{
    window.removeEventListener('atlas-memory-change',onPrefs);
    window.removeEventListener('pageshow',onPrefs);
    window.removeEventListener('storage',onPrefs);
    if(mountedHydrate.get(root)===cleanup)mountedHydrate.delete(root);
  };
  const onPrefs=()=>{
    if(!root.isConnected){cleanup();return;}
    refreshResume();
  };
  window.addEventListener('atlas-memory-change',onPrefs);
  window.addEventListener('pageshow',onPrefs);
  window.addEventListener('storage',onPrefs);
  mountedHydrate.set(root,cleanup);

  if(early.submitted){
    root.querySelector<HTMLFormElement>('.spot-search')?.dispatchEvent(new Event('submit',{cancelable:true}));
  }else if(early.typed){
    root.querySelector<HTMLInputElement>('#spot')?.dispatchEvent(new Event('input'));
  }
}
