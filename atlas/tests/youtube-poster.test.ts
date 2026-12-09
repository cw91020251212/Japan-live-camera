// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import type {Camera} from '../src/classify';
import {createYoutubePoster,posterVideoId} from '../src/youtube-poster';
const camera={hidden:false,kind:'video',place:'東京',embedUrl:'https://www.youtube.com/embed/r74OyneNmg8',pageUrl:'https://youtu.be/r74OyneNmg8'} as Camera;
describe('original YouTube thumbnail',()=>{
  it('uses the validated video, and never uses input as an image hostname',()=>{expect(posterVideoId(camera)).toBe('r74OyneNmg8');for(const bad of ['https://somewhere.example/embed/r74OyneNmg8','https://www.youtube.com@untrusted.example/watch?v=r74OyneNmg8','https://www.youtube.com/watch?v=bad'])expect(createYoutubePoster({...camera,pageUrl:bad,embedUrl:bad},'list')).toBeNull();});
  it('does not invent thumbnails for non-YouTube and unpublished entries',()=>{expect(createYoutubePoster({...camera,hidden:true},'detail')).toBeNull();expect(createYoutubePoster({...camera,kind:'image'},'list')).toBeNull();});
  it('uses a lazy static CDN image and no player or extra focus target',()=>{const e=createYoutubePoster(camera,'list')!;const img=e.querySelector('img')!;expect(img.src).toBe('https://i.ytimg.com/vi/r74OyneNmg8/mqdefault.jpg');expect(img.loading).toBe('lazy');expect(img.referrerPolicy).toBe('no-referrer');expect(e.querySelector('iframe,a,button')).toBeNull();});
  it('tries another size for the same video, then gives a truthful fallback without repeat requests',()=>{const e=createYoutubePoster(camera,'detail')!,img=e.querySelector('img')!;expect(img.src).toContain('/hqdefault.jpg');img.dispatchEvent(new Event('error'));expect(img.src).toContain('/r74OyneNmg8/mqdefault.jpg');img.dispatchEvent(new Event('error'));expect(e.querySelector('img')).toBeNull();expect(e.querySelector<HTMLElement>('.yt-poster-fallback')!.hidden).toBe(false);});
  it('rejects the small placeholder returned by some missing-cover endpoints',()=>{const e=createYoutubePoster(camera,'list')!,img=e.querySelector('img')!;Object.defineProperty(img,'naturalWidth',{value:120});img.dispatchEvent(new Event('load'));img.dispatchEvent(new Event('load'));expect(e.querySelector('img')).toBeNull();});
});
