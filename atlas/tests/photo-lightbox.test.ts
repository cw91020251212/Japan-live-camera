// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {bindPhotoLightbox} from '../src/photo-lightbox';
import {createYouTubeVideoCard} from '../src/youtube-video-card';

let root:HTMLElement,dispose:()=>void;
const flushMutations=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
beforeEach(()=>{
  document.body.innerHTML='';
  root=document.createElement('main');root.id='main';document.body.append(root);
  dispose=bindPhotoLightbox(root);
});
afterEach(()=>{dispose();document.body.innerHTML='';});

describe('site-wide photo lightbox',()=>{
  it('opens a photograph at its source dimensions and preserves alt text and attribution',async()=>{
    root.innerHTML='<figure><a href="/photos/kyoto.jpg"><img src="/photos/kyoto.jpg" alt="清水寺木造舞台"></a><figcaption><p>清水寺舞台，春季景色。</p><a href="https://example.org/photographer">攝影者署名</a></figcaption></figure>';
    await flushMutations();
    const source=root.querySelector<HTMLImageElement>('img')!;
    const click=new MouseEvent('click',{bubbles:true,cancelable:true});source.dispatchEvent(click);
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(click.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.src).toBe(source.src);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe('清水寺木造舞台');
    expect(dialog.querySelector('figcaption')?.textContent).toContain('春季景色');
    expect(dialog.querySelector('a[href="https://example.org/photographer"]')?.textContent).toBe('攝影者署名');
    expect(dialog.querySelector('.photo-lightbox-close')?.getAttribute('aria-label')).toBe('關閉照片');
  });

  it('leaves a shared video thumbnail clickable as a YouTube link instead of opening the photo lightbox',async()=>{
    const card=createYouTubeVideoCard('Abcdefgh_-1','影片標題')!;
    root.append(card);
    await flushMutations();
    const image=card.querySelector<HTMLImageElement>('img')!;
    const click=new MouseEvent('click',{bubbles:true,cancelable:true});image.dispatchEvent(click);
    expect(card.href).toBe('https://www.youtube.com/watch?v=Abcdefgh_-1');
    expect(click.defaultPrevented).toBe(false);
    expect(document.querySelector<HTMLDialogElement>('.photo-lightbox')?.hasAttribute('open')).toBe(false);
  });

  it('zooms, pans, and resets the full-screen image while keeping the caption in its own row',async()=>{
    root.innerHTML='<figure><img src="/photos/panorama.webp" alt="山景全景"><figcaption>攝影者署名與照片來源</figcaption></figure>';
    await flushMutations();
    root.querySelector<HTMLImageElement>('img')!.click();
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    const image=dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')!;
    const stage=dialog.querySelector<HTMLElement>('.photo-lightbox-stage')!;
    const rect=(width:number,height:number)=>({x:0,y:0,left:0,top:0,right:width,bottom:height,width,height,toJSON:()=>({})}) as DOMRect;
    stage.getBoundingClientRect=()=>rect(800,600);
    image.getBoundingClientRect=()=>{
      const scale=Number(/scale\(([\d.]+)/.exec(image.style.transform)?.[1]??1);
      return rect(600*scale,400*scale);
    };
    const zoomIn=dialog.querySelector<HTMLButtonElement>('[aria-label="放大照片"]')!;
    zoomIn.click();
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('150%');
    const pointer=(type:string,x:number,y:number)=>{
      const event=new Event(type,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{pointerId:{value:1},clientX:{value:x},clientY:{value:y}});
      return event;
    };
    stage.dispatchEvent(pointer('pointerdown',400,300));
    stage.dispatchEvent(pointer('pointermove',500,300));
    stage.dispatchEvent(pointer('pointerup',500,300));
    expect(image.style.transform).toContain('translate3d(50px, 0px, 0)');
    const wheel=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-100,clientX:400,clientY:300});
    stage.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('173%');
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-fit')!.click();
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('100%');
    expect(image.style.transform).toContain('scale(1)');
    expect(dialog.querySelector('.photo-lightbox-caption')?.textContent).toContain('攝影者署名');
  });

  it('supports two-pointer pinch zoom without requiring mobile plus/minus controls',async()=>{
    root.innerHTML='<figure><img src="/photos/pinch.webp" alt="手機測試相片"><figcaption>手機相片</figcaption></figure>';
    await flushMutations();
    root.querySelector<HTMLImageElement>('img')!.click();
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    const stage=dialog.querySelector<HTMLElement>('.photo-lightbox-stage')!;
    const pointer=(type:string,id:number,x:number,y:number)=>{
      const event=new Event(type,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{pointerId:{value:id},clientX:{value:x},clientY:{value:y}});
      return event;
    };
    stage.dispatchEvent(pointer('pointerdown',1,100,200));
    stage.dispatchEvent(pointer('pointerdown',2,200,200));
    stage.dispatchEvent(pointer('pointermove',2,300,200));
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('200%');
    stage.dispatchEvent(pointer('pointerup',2,300,200));
    stage.dispatchEvent(pointer('pointerup',1,100,200));
  });

  it('uses a linked full-size image instead of the inline thumbnail when available',async()=>{
    root.innerHTML='<figure><a href="/photos/full.webp"><img src="/photos/thumb.webp" alt="高畫質相片"></a></figure>';
    await flushMutations();
    root.querySelector<HTMLImageElement>('img')!.click();
    expect(document.querySelector<HTMLImageElement>('.photo-lightbox-image')?.src).toBe(new URL('/photos/full.webp',location.href).href);
  });

  it('opens externally linked photographs while retaining the source link and modified-click behavior',async()=>{
    root.innerHTML='<figure><a href="https://commons.wikimedia.org/wiki/File:Example.jpg" aria-label="到來源頁"><img src="/photos/example.jpg" alt="城堡肖像"></a><figcaption>城堡肖像照片</figcaption></figure>';
    await flushMutations();
    const source=root.querySelector<HTMLImageElement>('img')!,anchor=source.closest('a')!;
    const click=new MouseEvent('click',{bubbles:true,cancelable:true,button:0});source.dispatchEvent(click);
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(click.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(anchor.getAttribute('aria-label')).toContain('放大照片：城堡肖像');
    expect(dialog.querySelector('a[href="https://commons.wikimedia.org/wiki/File:Example.jpg"]')?.textContent).toContain('原始來源');
    let preventedBeforeNativeLinkAction:boolean|null=null;
    const observeModified=(event:MouseEvent)=>{if(event.ctrlKey){preventedBeforeNativeLinkAction=event.defaultPrevented;event.preventDefault();}};
    root.addEventListener('click',observeModified);
    const modified=new MouseEvent('click',{bubbles:true,cancelable:true,button:0,ctrlKey:true});source.dispatchEvent(modified);
    root.removeEventListener('click',observeModified);
    expect(preventedBeforeNativeLinkAction).toBe(false);
  });

  it('closes by Escape, restores focus, and also supports a direct close tap',async()=>{
    root.innerHTML='<figure><img src="/photos/temple.webp" alt="寺院庭園"><figcaption>庭園景色</figcaption></figure>';
    await flushMutations();
    const source=root.querySelector<HTMLImageElement>('img')!;
    source.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    await flushMutations();
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(source);
    source.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('supports keyboard activation for dynamically rendered unlinked photographs',async()=>{
    const card=document.createElement('article');card.className='card image';
    card.innerHTML='<img src="/photos/live-camera.jpg" alt="東京街景"><h2>新宿</h2><p>即時畫面</p>';
    root.append(card);await flushMutations();
    const image=card.querySelector<HTMLImageElement>('img')!;
    expect(image.getAttribute('role')).toBe('button');
    expect(image.getAttribute('aria-label')).toBe('放大照片：東京街景');
    image.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    expect(document.querySelector<HTMLDialogElement>('.photo-lightbox')?.hasAttribute('open')).toBe(true);
    expect(document.querySelector('.photo-lightbox-caption')?.textContent).toContain('新宿');
  });
  it('opens a standalone large photograph outside a figure while keeping its alt text',async()=>{
    root.innerHTML='<img id="editorial-photo" src="/photos/editorial.webp" alt="山間湖泊與森林" width="1200" height="800">';
    await flushMutations();
    const source=root.querySelector<HTMLImageElement>('#editorial-photo')!;
    expect(source.getAttribute('role')).toBe('button');
    const event=new MouseEvent('click',{bubbles:true,cancelable:true});source.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe('山間湖泊與森林');
  });
  it('opens credited photographs in prefecture headers and alongside camera maps',async()=>{
    root.innerHTML='<header class="pf-hero"><figure><img id="hero" src="/photos/hero.webp" alt="地方景色"><figcaption>攝影者</figcaption></figure></header><section class="ma-map-page"><figure class="ma-camera-scene-photo"><img id="scene" src="/photos/scene.webp" alt="鏡頭場景"><figcaption>攝影來源</figcaption></figure></section>';
    await flushMutations();
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    for(const id of ['hero','scene']){
      const image=root.querySelector<HTMLImageElement>(`#${id}`)!;image.click();
      expect(dialog.hasAttribute('open'),id).toBe(true);
      expect(dialog.querySelector<HTMLImageElement>('img')?.alt).toBe(image.alt);
      dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    }
  });

  it('opens an inline sight-card photo with its attribution and processing note',async()=>{
    root.innerHTML=`<article class="pf-sight"><figure class="pf-extra-photo pf-sight-photo"><img src="/photos/shizuoka-sight-22-mount-fuji.webp" alt="富士山靜岡側實景"><figcaption><p>富士山（靜岡側）</p><details open><summary>攝影出處</summary><p class="pf-extra-provenance">攝影：Alpsdake · <a href="https://commons.wikimedia.org/wiki/File:Mount_Fuji_and_Fujinomiya.jpg">照片來源</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p><p class="pf-extra-attribution-note">已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。</p></details></figcaption></figure></article>`;
    await flushMutations();
    const source=root.querySelector<HTMLImageElement>('.pf-sight-photo img')!;
    expect(source.getAttribute('role')).toBe('button');
    const click=new MouseEvent('click',{bubbles:true,cancelable:true});source.dispatchEvent(click);
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(click.defaultPrevented).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe('富士山靜岡側實景');
    expect(dialog.querySelector('.photo-lightbox-caption .pf-extra-attribution-note')?.textContent).toBe('已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。');
    expect(dialog.querySelector('a[href="https://creativecommons.org/licenses/by-sa/4.0/"]')?.textContent).toBe('CC BY-SA 4.0');
  });

  it('zooms explicitly marked photos in floating map details by mouse and keyboard, without enabling map tiles',async()=>{
    root.innerHTML='<div class="leaflet-container"><div class="leaflet-popup"><div class="leaflet-popup-content"><img id="camera-photo" class="ma-pin-thumbnail" src="/photos/camera.webp" alt="福井市 YouTube 鏡頭位置參考相片"><img id="map-tile" src="/photos/tile.webp" alt="地圖底圖" width="800" height="600"></div></div></div>';
    await flushMutations();
    const photo=root.querySelector<HTMLImageElement>('#camera-photo')!;
    const tile=root.querySelector<HTMLImageElement>('#map-tile')!;
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(photo.getAttribute('role')).toBe('button');
    const click=new MouseEvent('click',{bubbles:true,cancelable:true,button:0});
    photo.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe('福井市 YouTube 鏡頭位置參考相片');
    expect(dialog.querySelector<HTMLElement>('.photo-lightbox-caption')?.hidden).toBe(true);
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    photo.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    expect(dialog.hasAttribute('open')).toBe(true);
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    const tileClick=new MouseEvent('click',{bubbles:true,cancelable:true});
    tile.dispatchEvent(tileClick);
    expect(tileClick.defaultPrevented).toBe(false);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('opens detailed camera posters and zooms them to 200% on double click',async()=>{
    root.innerHTML='<figure class="ma-map-poster-detail"><span class="yt-poster"><img id="detail-poster" src="https://i.ytimg.com/vi/example/hqdefault.jpg" alt="官方影片封面（非即時）" width="480" height="360"></span><span class="ma-map-poster-label">非即時封面</span></figure>';
    await flushMutations();
    const poster=root.querySelector<HTMLImageElement>('#detail-poster')!;
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(poster.getAttribute('role')).toBe('button');
    const doubleClick=new MouseEvent('dblclick',{bubbles:true,cancelable:true,button:0,clientX:240,clientY:180});
    poster.dispatchEvent(doubleClick);
    expect(doubleClick.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('200%');
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('opens photos inside the world-heritage detail dialog from a map frame',async()=>{
    root.innerHTML='<div class="wh-map-frame"><div class="wh-detail-dialog"><div class="wh-detail-dialog-panel"><div class="wh-dialog-detail"><article class="wh-detail"><figure class="wh-photo"><img id="heritage-photo" src="/photos/heritage.webp" alt="世界遺產相片" width="1200" height="800"><figcaption>相片來源</figcaption></figure></article></div></div></div></div>';
    await flushMutations();
    const photo=root.querySelector<HTMLImageElement>('#heritage-photo')!;
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(photo.getAttribute('role')).toBe('button');
    const doubleClick=new MouseEvent('dblclick',{bubbles:true,cancelable:true,button:0,clientX:400,clientY:300});
    photo.dispatchEvent(doubleClick);
    expect(doubleClick.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe('世界遺產相片');
    expect(dialog.querySelector('.photo-lightbox-zoom-status')?.textContent).toBe('200%');
  });

  it('leaves the Fuji album summary and all video posters as controls, even with a local photo',async()=>{
    root.innerHTML='<details><summary><span class="yt-poster"><img id="featured-photo" src="/photos/seasons/fuji-summer.webp" alt="山中湖夏季富士山倒影" width="640" height="360"></span>富士山專輯</summary></details><div class="yt-poster"><img id="video-poster" src="https://i.ytimg.com/vi/example/hqdefault.jpg" alt="影片封面（非即時）" width="320" height="180"></div>';
    await flushMutations();
    const photo=root.querySelector<HTMLImageElement>('#featured-photo')!;
    expect(photo.getAttribute('role')).toBeNull();
    const event=new MouseEvent('click',{bubbles:true,cancelable:true});photo.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(document.querySelector<HTMLDialogElement>('.photo-lightbox')?.hasAttribute('open')).toBe(false);
    const poster=root.querySelector<HTMLImageElement>('#video-poster')!;
    expect(poster.getAttribute('role')).toBeNull();
    expect(poster.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))).toBe(true);
  });

  it('zooms official story video covers by image tap or keyboard button without breaking playback',async()=>{
    root.innerHTML='<article class="lg-item"><button class="lg-official-media-load" type="button"><span class="yt-poster-detail"><img id="story-cover" src="/photos/story-cover.jpg" alt="官方影片封面" width="640" height="360"></span><span class="play-label">播放影片</span></button></article>';
    await flushMutations();
    const play=root.querySelector<HTMLButtonElement>('.lg-official-media-load')!;
    const cover=root.querySelector<HTMLImageElement>('#story-cover')!;
    const zoom=root.querySelector<HTMLButtonElement>('.photo-lightbox-thumbnail-zoom')!;
    let plays=0;play.addEventListener('click',()=>plays++);

    const tap=new MouseEvent('click',{bubbles:true,cancelable:true});cover.dispatchEvent(tap);
    const dialog=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(tap.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.photo-lightbox-image')?.src).toBe(cover.src);
    expect(plays).toBe(0);
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    expect(document.activeElement).toBe(play);

    zoom.focus();
    zoom.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(plays).toBe(0);
    dialog.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    expect(document.activeElement).toBe(zoom);

    const playbackClick=new MouseEvent('click',{bubbles:true,cancelable:true});
    play.querySelector<HTMLElement>('.play-label')!.dispatchEvent(playbackClick);
    expect(playbackClick.defaultPrevented).toBe(false);
    expect(plays).toBe(1);
  });

  it('leaves logos, maps, video previews, controls, and ordinary page links alone',()=>{
    root.innerHTML='<header class="site-header"><figure><img id="logo" src="/photos/logo.png" alt="標誌"></figure></header><a class="brand" href="/"><img id="brand-mark" src="/photos/brand.png" alt=""></a><img id="inline-icon" class="location-icon" width="800" height="600" src="/photos/icon.webp" alt="圖示"><div class="leaflet-container"><figure><img id="map" src="/photos/tile.jpg" alt="地圖"></figure></div><a class="video-preview" href="#youtube"><img id="video" src="/photos/video.jpg" alt="影片縮圖"></a><figure><a href="#places"><img id="navigation" src="/photos/shizuoka.jpg" alt="靜岡"></a></figure><button><figure><img id="control" src="/photos/control.png" alt="按鈕圖示"></figure></button>';
    for(const id of ['logo','brand-mark','inline-icon','map','video','navigation','control']){
      const image=root.querySelector<HTMLImageElement>(`#${id}`)!;
      const event=new MouseEvent('click',{bubbles:true,cancelable:true});image.dispatchEvent(event);
      expect(event.defaultPrevented,id).toBe(false);
    }
    expect(document.querySelector<HTMLDialogElement>('.photo-lightbox')?.hasAttribute('open')).toBe(false);
  });
});
