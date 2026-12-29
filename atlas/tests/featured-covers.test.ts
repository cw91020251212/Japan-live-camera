// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountFeaturedCovers} from '../src/featured-covers';
import type {Catalog} from '../src/catalog';
const catalog=JSON.parse(readFileSync('public/catalog.json','utf8')) as Catalog;
it('removes Japan Now, keeps Hakodate third, and moves Tokyo Rainbow Bridge to second',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,catalog);
  const cards=Array.from(root.querySelectorAll<HTMLElement>('.featured-cover-grid > a, .featured-cover-grid > details'));
  expect(cards).toHaveLength(6);
  expect(root.querySelector('.regional')!.nextElementSibling).toBe(root.querySelector('.featured-covers'));
  const expectedTitles=['日本多鏡頭 Live Camera 合集','東京彩虹大橋','函館站前 JR 列車直播鏡頭','富士山','松山城','松本城'];
  cards.forEach((card,index)=>{
    expect(card.querySelector('.featured-caption strong')?.textContent).toBe(expectedTitles[index]);
  });
  expect(root.querySelector('a[href*="jLm26eRhrWg"]')).toBeNull();
  cards.filter((card): card is HTMLAnchorElement => card instanceof HTMLAnchorElement&&new URL(card.href).searchParams.has('camera')).forEach(a=>{
    const c=catalog.cameras.find(c=>c.id===new URL(a.href).searchParams.get('camera'))!;
    expect(c.hidden).toBe(false);
    const image=a.querySelector('img');
    if(image)expect(image.src).toContain(c.embedUrl!.split('/').pop());
  });
  const collection=cards[0] as HTMLAnchorElement;
  expect(collection.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
  expect(collection.getAttribute('aria-label')).toContain('YouTube 直播合集');
  expect(collection.querySelector('img')!.src).toContain('/vi/jL6x2Bfqdak/');
  const tokyo=cards[1] as HTMLAnchorElement;
  expect(tokyo.getAttribute('aria-label')).toContain('LIVE CAM');
  const tokyoCamera=catalog.cameras.find(c=>c.embedUrl?.split('/').pop()==='r74OyneNmg8')!;
  expect(new URL(tokyo.href).searchParams.get('camera')).toBe(tokyoCamera.id);
  expect(tokyo.querySelector('img')!.src).toContain('/vi/r74OyneNmg8/');
  const hakodate=cards[2] as HTMLAnchorElement;
  expect(hakodate.href).toBe('https://www.youtube.com/live/h-QmoNoLWws?si=w31vHXR3_AP4RKwv');
  expect(hakodate.getAttribute('aria-label')).toBe('函館站前 JR 列車直播鏡頭・開啟 YouTube 直播');
  expect(hakodate.querySelector('img')!.src).toContain('/vi/h-QmoNoLWws/');
  const fuji=cards[3]!;
  expect(fuji.tagName).toBe('DETAILS');
  expect(fuji.querySelector('summary img')?.getAttribute('src')).toContain('/photos/seasons/fuji-summer.webp');
  expect(fuji.querySelector('summary .featured-caption strong')?.textContent).toBe('富士山');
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
it('keeps the eleven user-excluded cameras out of the homepage while retaining their catalog data',()=>{
  const root=document.createElement('main');mountFeaturedCovers(root,catalog);
  const excluded=[
    ['PaV9QIXFcEQ','北海道釧路港'],['Iv2VUE_UhRQ','上高地河童橋'],['jqtsC5BYlIk','京都・渡月橋'],
    ['pgqwfZj9HPY','京都・伏見稲荷'],['u7Zib_9HbUU','鳥取砂丘'],['ofPnqExzc_I','桜島'],
    ['nOk4cd0kkp8','浅草寺'],['T6dbhXczcLg','東京スカイツリー'],['oX4lNWun6xU','江の島'],['kZVcsYcLm_A','宮島'],['tHwWcSdBjjY','錦帯橋'],
  ];
  const displayed=Array.from(root.querySelectorAll('.featured-cover-grid .featured-caption strong'),node=>node.textContent);
  for(const [id,title] of excluded){
    expect(displayed).not.toContain(title);
    expect(catalog.cameras.some(camera=>camera.embedUrl?.split('/').pop()===id),`${title} remains available outside the homepage list`).toBe(true);
  }
});
it('replaces an earlier featured section when the same root is hydrated again',()=>{
  const root=document.createElement('main');mountFeaturedCovers(root,catalog);mountFeaturedCovers(root,catalog);
  expect(root.querySelectorAll('.featured-covers')).toHaveLength(1);
  expect(root.querySelectorAll('.featured-cover-grid > a, .featured-cover-grid > details')).toHaveLength(6);
});
it('keeps the nationwide collection and Hakodate stream when featured location cameras are absent',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,{cameras:[],doors:[]});
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid > a'));
  expect(links).toHaveLength(2);
  expect(links[0]!.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
  expect(links[1]!.href).toBe('https://www.youtube.com/live/h-QmoNoLWws?si=w31vHXR3_AP4RKwv');
  expect(root.querySelectorAll('.fuji-video-list a')).toHaveLength(0);
});
