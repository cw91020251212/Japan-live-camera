import type {Catalog} from './catalog';
import {createYoutubePoster,createStaticYoutubeThumbnail,posterVideoId} from './youtube-poster';
import {mapHref} from './ui';
import {fujiThemeHref,fujiVideos,spotnowChineseHref} from './fuji-video-album';
import './fuji-video-album.css';

const featured=[
  ['r74OyneNmg8','東京彩虹大橋'],['54NpKx_efis','富士山'],
  ['ZsoV_eLAngM','松山城'],['w1x2kIMp5OQ','松本城'],
] as const;
const nationwideCollection={
  videoId:'jL6x2Bfqdak',
  title:'日本多鏡頭 Live Camera 合集',
  href:'https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL',
} as const;
const featuredCollections=[nationwideCollection] as const;
const hakodateStationCamera={
  videoId:'h-QmoNoLWws',
  title:'函館站前 JR 列車直播鏡頭',
  href:'https://www.youtube.com/live/h-QmoNoLWws?si=w31vHXR3_AP4RKwv',
} as const;
const mountedFeatured=new WeakMap<HTMLElement,HTMLElement>();

export function mountFeaturedCovers(root:HTMLElement,catalog:Catalog){
  mountedFeatured.get(root)?.remove();
  mountedFeatured.delete(root);
  const section=document.createElement('section');section.className='featured-covers';section.setAttribute('aria-labelledby','cover-heading');
  const h=document.createElement('h2');h.id='cover-heading';h.textContent='幾個街頭片刻';
  const help=document.createElement('p');help.id='cover-note';help.textContent='精選鏡頭 · 影片封面非即時';
  const grid=document.createElement('div');grid.className='featured-cover-grid';
  const cameras=new Map(catalog.cameras.filter(c=>!c.hidden&&c.kind==='video').map(c=>[posterVideoId(c),c]));
  for(const collection of featuredCollections){
    const poster=createStaticYoutubeThumbnail(collection.videoId,collection.title,'list',true);
    if(!poster)continue;
    const a=document.createElement('a');a.href=collection.href;a.target='_blank';a.rel='noopener noreferrer';
    a.setAttribute('aria-describedby','cover-note');a.setAttribute('aria-label',`${collection.title}・開啟 YouTube 直播合集`);
    const caption=document.createElement('span');caption.className='featured-caption';
    const label=document.createElement('strong');label.textContent=collection.title;
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';
    caption.append(label,arrow);a.append(poster,caption);grid.append(a);
  }
  const appendFeaturedCamera=([id,title]:typeof featured[number])=>{
    const c=cameras.get(id);if(!c)return;const poster=createYoutubePoster(c,'list',true);if(!poster)return;
    const a=document.createElement('a');a.href=mapHref(c);a.setAttribute('aria-describedby','cover-note');a.setAttribute('aria-label',`${title}・LIVE CAM 鏡頭地圖，選取鏡頭`);
    const caption=document.createElement('span');caption.className='featured-caption';
    const label=document.createElement('strong');label.textContent=title;
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';
    caption.append(label,arrow);
    if(id==='54NpKx_efis'){
      const coverImage=poster.querySelector('img');
      if(coverImage){coverImage.src=`${import.meta.env.BASE_URL}photos/seasons/fuji-summer.webp`;coverImage.alt='山中湖夏季富士山倒影';}
      const details=document.createElement('details');details.className='featured-fuji-card featured-fuji-details';
      const summary=document.createElement('summary');summary.append(poster,caption);details.append(summary);buildFujiAlbum(details);grid.append(details);
    }else{
      a.append(poster,caption);grid.append(a);
    }
  };
  appendFeaturedCamera(featured[0]);
  const stationPoster=createStaticYoutubeThumbnail(hakodateStationCamera.videoId,hakodateStationCamera.title,'list',true);
  if(stationPoster){
    const a=document.createElement('a');a.href=hakodateStationCamera.href;a.target='_blank';a.rel='noopener noreferrer';
    a.setAttribute('aria-describedby','cover-note');a.setAttribute('aria-label',`${hakodateStationCamera.title}・開啟 YouTube 直播`);
    const caption=document.createElement('span');caption.className='featured-caption';
    const label=document.createElement('strong');label.textContent=hakodateStationCamera.title;
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';
    caption.append(label,arrow);a.append(stationPoster,caption);grid.append(a);
  }
  for(const camera of featured.slice(1))appendFeaturedCamera(camera);
  if(!grid.childElementCount)return;section.append(h,help,grid);root.append(section);mountedFeatured.set(root,section);
}

function buildFujiAlbum(details:HTMLDetailsElement){
  const fuji=document.createElement('div');fuji.className='fuji-video-album';fuji.setAttribute('aria-labelledby','fuji-video-title');
  const intro=document.createElement('div');intro.className='fuji-video-intro';
  const title=document.createElement('h2');title.id='fuji-video-title';title.textContent=`富士山直播（${fujiVideos.length} 個觀景入口）`;
  const note=document.createElement('p');note.textContent='按觀景地區整理；選取下方縮圖即可開啟香港繁體中文直播頁面。';
  const all=document.createElement('a');all.className='fuji-video-all';all.href=fujiThemeHref;all.target='_blank';all.rel='noopener noreferrer';all.textContent='查看 spotnow 全部富士山直播 ↗';
  const close=document.createElement('button');close.type='button';close.className='fuji-video-close';close.textContent='關閉富士山專輯';
  close.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();details.open=false;details.querySelector('summary')?.focus();});
  intro.append(title,note,all,close);fuji.append(intro);
  const list=document.createElement('div');list.className='fuji-video-list';
  for(const video of fujiVideos){
    const a=document.createElement('a');a.href=spotnowChineseHref(video.href);a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',`${video.region}・${video.title}（開啟繁體中文 spotnow）`);
    const thumbnail=document.createElement('img');thumbnail.dataset.src=video.thumbnail;thumbnail.alt=`${video.title}影片縮圖`;thumbnail.loading='lazy';thumbnail.decoding='async';thumbnail.width=320;thumbnail.height=180;
    const region=document.createElement('span');region.className='fuji-video-region';region.textContent=video.region;
    const label=document.createElement('strong');label.textContent=video.title;
    const source=document.createElement('span');source.className='fuji-video-source';source.textContent='spotnow 直播 ↗';
    a.append(thumbnail,region,label,source);list.append(a);
  }
  fuji.append(list);details.append(fuji);
  const loadThumbnails=()=>{
    list.querySelectorAll<HTMLImageElement>('img[data-src]').forEach(image=>{
      image.src=image.dataset.src!;delete image.dataset.src;
    });
    details.removeEventListener('toggle',onToggle);
  };
  const onToggle=()=>{if(details.open)loadThumbnails();};
  details.addEventListener('toggle',onToggle);
  details.querySelector<HTMLButtonElement>('.fuji-video-close')?.addEventListener('click',loadThumbnails,{once:true});
  return details;
}
