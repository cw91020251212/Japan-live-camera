import type {Catalog} from './catalog';
import {createYoutubePoster,posterVideoId} from './youtube-poster';
import {createCameraScenePhoto} from './camera-scene-photos';
import {mapHref} from './ui';
const featured=[['r74OyneNmg8','東京彩虹大橋'],['54NpKx_efis','富士山'],['PaV9QIXFcEQ','北海道釧路港']] as const;

export function mountFeaturedCovers(root:HTMLElement,catalog:Catalog){
  const section=document.createElement('section');section.className='featured-covers';section.setAttribute('aria-labelledby','cover-heading');
  const h=document.createElement('h2');h.id='cover-heading';h.textContent='幾個街頭片刻';
  const help=document.createElement('p');help.id='cover-note';help.textContent='精選鏡頭 · 影片封面非即時';
  const grid=document.createElement('div');grid.className='featured-cover-grid';
  const cameras=new Map(catalog.cameras.filter(c=>!c.hidden&&c.kind==='video').map(c=>[posterVideoId(c),c]));
  for(const [id,title] of featured){
    const c=cameras.get(id);if(!c)continue;const poster=createYoutubePoster(c,'list');if(!poster)continue;
    const a=document.createElement('a');a.href=mapHref(c);a.setAttribute('aria-describedby','cover-note');a.setAttribute('aria-label',`${title}・LIVE CAM 鏡頭地圖，選取鏡頭`);
    const caption=document.createElement('span');caption.className='featured-caption';
    const label=document.createElement('strong');label.textContent=title;
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';
    caption.append(label,arrow);a.append(poster,caption);grid.append(a);
    poster.addEventListener('youtube-poster-unavailable',()=>{
      const scene=createCameraScenePhoto(c);if(!scene)return;
      const item=document.createElement('div');item.className='featured-local-cover';
      // Keep source/license links outside the camera's navigation link.
      a.replaceWith(item);poster.remove();item.append(scene,a);
    },{once:true});
  }
  if(!grid.childElementCount)return;section.append(h,help,grid);root.append(section);
}
