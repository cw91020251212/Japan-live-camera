// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountFeaturedCovers} from '../src/featured-covers';
import type {Catalog} from '../src/catalog';
const catalog=JSON.parse(readFileSync('public/catalog.json','utf8')) as Catalog;
it('keeps the representative location cameras first and puts the nationwide YouTube collection last',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,catalog);
  const cards=Array.from(root.querySelectorAll<HTMLElement>('.featured-cover-grid > a, .featured-cover-grid > details'));
  expect(cards).toHaveLength(16);
  expect(root.querySelector('.regional')!.nextElementSibling).toBe(root.querySelector('.featured-covers'));
  const expectedTitles=['東京彩虹大橋','富士山','北海道釧路港','上高地河童橋','京都・渡月橋','京都・伏見稲荷','鳥取砂丘','錦帯橋','松山城','桜島','松本城','浅草寺','東京スカイツリー','江の島','宮島'];
  cards.slice(0,15).forEach((card,index)=>{
    expect(card.querySelector('.featured-caption strong')?.textContent).toBe(expectedTitles[index]);
  });
  cards.slice(0,15).filter((card): card is HTMLAnchorElement => card.tagName==='A').forEach(a=>{
    const c=catalog.cameras.find(c=>c.id===new URL(a.href).searchParams.get('camera'))!;
    expect(c.hidden).toBe(false);
    const image=a.querySelector('img');
    if(image)expect(image.src).toContain(c.embedUrl!.split('/').pop());
  });
  const fuji=cards[1]!;
  expect(fuji.tagName).toBe('DETAILS');
  expect(fuji.querySelector('summary img')?.getAttribute('src')).toContain('/photos/seasons/fuji-summer.webp');
  expect(fuji.querySelector('summary .featured-caption strong')?.textContent).toBe('富士山');
  const kamikochi=cards[3] as HTMLAnchorElement;
  expect(kamikochi.href).toContain('camera=36.246906%2C137.629889');
  expect(kamikochi.querySelector('.featured-caption strong')?.textContent).toBe('上高地河童橋');
  const collection=cards[15] as HTMLAnchorElement;
  expect(collection.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
  expect(collection.getAttribute('aria-label')).toContain('YouTube 直播合集');
  expect(collection.querySelector('img')!.src).toContain('/vi/jL6x2Bfqdak/');
  expect(collection.querySelector('.featured-caption strong')!.textContent).toBe('日本多鏡頭 Live Camera 合集');
  expect(root.querySelector('iframe')).toBeNull();
  const album=root.querySelector<HTMLElement>('.fuji-video-album')!;
  expect(album).not.toBeNull();
  expect(album.closest('.featured-fuji-card')).not.toBeNull();
  expect(root.querySelector('.fuji-video-album > img')).toBeNull();
  expect(album.closest('.featured-fuji-details')?.hasAttribute('open')).toBe(false);
  const details=album.closest<HTMLDetailsElement>('.featured-fuji-details')!;
  const close=album.querySelector<HTMLButtonElement>('.fuji-video-close')!;
  details.open=true;close.click();expect(details.open).toBe(false);
  expect(album.querySelectorAll('.fuji-video-list a')).toHaveLength(14);
  expect(album.querySelectorAll('.fuji-video-list a img')).toHaveLength(14);
  expect(album.querySelector('.fuji-video-list a img')?.getAttribute('src')).toContain('i.ytimg.com/vi/');
  expect(album.querySelector<HTMLAnchorElement>('.fuji-video-all')?.href).toContain('spotnow-net.translate.goog/theme/fuji');
  expect(album.querySelector<HTMLAnchorElement>('.fuji-video-all')?.href).toContain('_x_tr_tl=zh-TW');
  expect(album.querySelector<HTMLAnchorElement>('.fuji-video-list a')?.href).toContain('spotnow-net.translate.goog/live/');
  expect(album.querySelector<HTMLAnchorElement>('.fuji-video-list a')?.href).toContain('_x_tr_tl=zh-TW');
  expect(album.querySelector('.fuji-video-list a')?.getAttribute('target')).toBe('_blank');
}, 10000);
it('keeps the five camera scene photos out of the homepage directory when featured YouTube posters fail',()=>{
  const root=document.createElement('main');mountFeaturedCovers(root,catalog);
  const titles=['京都・渡月橋','京都・伏見稲荷','浅草寺','江の島','宮島'];
  for(const title of titles){
    const card=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid > a')).find(item=>item.querySelector('.featured-caption strong')?.textContent===title);
    const poster=card?.querySelector<HTMLElement>('.yt-poster');
    expect(poster, title).toBeTruthy();
    poster!.dispatchEvent(new Event('youtube-poster-unavailable'));
  }
  expect(root.querySelectorAll('.featured-covers .ma-camera-scene-photo')).toHaveLength(0);
});
it('replaces an earlier featured section when the same root is hydrated again',()=>{
  const root=document.createElement('main');mountFeaturedCovers(root,catalog);mountFeaturedCovers(root,catalog);
  expect(root.querySelectorAll('.featured-covers')).toHaveLength(1);
  expect(root.querySelectorAll('.featured-cover-grid > a, .featured-cover-grid > details')).toHaveLength(16);
});
it('keeps the nationwide collection visible when featured location cameras are absent',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,{cameras:[],doors:[]});
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid > a'));
  expect(links).toHaveLength(1);
  expect(links[0]!.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
  expect(root.querySelectorAll('.fuji-video-list a')).toHaveLength(0);
});
