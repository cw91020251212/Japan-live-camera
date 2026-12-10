import type {Camera} from './classify';
import {officialWatchUrl} from './youtube-preference';
import './youtube-poster.css';

export function posterVideoId(camera: Pick<Camera,'hidden'|'kind'|'embedUrl'|'pageUrl'>):string|null {
  if(camera.hidden || camera.kind!=='video')return null;
  const watch=officialWatchUrl(camera.embedUrl)??officialWatchUrl(camera.pageUrl);
  return watch ? new URL(watch).searchParams.get('v') : null;
}

/** Static cover only, never a player; use inside the caller's link or button. */
export function createYoutubePoster(camera: Camera, size:'list'|'detail'):HTMLElement|null {
  const id=posterVideoId(camera);if(!id)return null;
  const frame=document.createElement('span');frame.className=`yt-poster yt-poster-${size}`;
  const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.width=320;img.height=180;
  const fallback=document.createElement('span');fallback.className='yt-poster-fallback';fallback.hidden=true;fallback.textContent='暫無封面';
  const candidates=size==='detail'?['hqdefault','mqdefault']:['mqdefault','hqdefault'];let index=0;
  const next=()=>{if(index<candidates.length){img.src=`https://i.ytimg.com/vi/${id}/${candidates[index++]}.jpg`;}else{img.remove();fallback.hidden=false;frame.classList.add('yt-poster-missing');frame.dispatchEvent(new Event('youtube-poster-unavailable'));}};
  img.addEventListener('error',next);img.addEventListener('load',()=>{if(img.naturalWidth>0&&img.naturalWidth<=120)next();});
  frame.append(img,fallback);next();return frame;
}
