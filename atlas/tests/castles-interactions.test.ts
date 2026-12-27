// @vitest-environment jsdom
import L from 'leaflet';
import {readFileSync} from 'node:fs';
import {afterEach, beforeEach, describe, expect, it, vi, type MockInstance} from 'vitest';
import {CASTLES} from '../src/castle-data';
import {CASTLE_FIGURE_SUBJECTS, CASTLE_HISTORY_SUPPLEMENTS} from '../src/castle-research';
import {mountJapaneseCastles} from '../src/castles';
import {castlePopupPhotoSrc, mountCastleMap} from '../src/castle-map';
import {getPlaceLocation, locationCoordinates} from '../src/place-locations';

vi.hoisted(() => Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', {configurable:true, value:()=>({})}));
let root:HTMLElement;
let maps:MockInstance<typeof L.map>;
let layerGroups:MockInstance<typeof L.layerGroup>;
let scrollToDescriptor:PropertyDescriptor|undefined;
beforeEach(()=>{
  scrollToDescriptor=Object.getOwnPropertyDescriptor(window,'scrollTo');Object.defineProperty(window,'scrollTo',{configurable:true,value:vi.fn()});
  root=document.createElement('main');document.body.append(root);
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(500);
  Object.defineProperty(HTMLElement.prototype,'scrollIntoView',{configurable:true,value:vi.fn()});
  maps=vi.spyOn(L,'map');layerGroups=vi.spyOn(L,'layerGroup');
});
afterEach(()=>{root.remove();vi.restoreAllMocks();if(scrollToDescriptor)Object.defineProperty(window,'scrollTo',scrollToDescriptor);document.body.classList.remove('castle-portrait-open');});
const map=()=>maps.mock.results.at(-1)!.value;
const markerLayer=()=>layerGroups.mock.results.at(-1)!.value;

describe('名城互動地圖與人物',()=>{
  it('列出全部名城並各自建立正確坐標的標記；直接選取後定位與開啟摘要',()=>{
    const tileLayer=vi.spyOn(L,'tileLayer');
    mountJapaneseCastles(root);
    expect(root.querySelector('.castle-heading,.castle-eyebrow,.castle-lead,.castle-back')).toBeNull();
    expect(root.textContent).not.toContain('返回日本在望');
    expect(document.getElementById(root.querySelector('.castle-page')!.getAttribute('aria-labelledby')!)).toBeTruthy();
    expect(map().getZoom()).toBeGreaterThanOrEqual(4);
    expect(markerLayer().getLayers().every((layer:L.Layer)=>map().getBounds().contains((layer as L.Marker).getLatLng()))).toBe(true);
    expect(tileLayer).not.toHaveBeenCalled();
    const boundaries=Array.from(root.querySelectorAll<SVGPathElement>('.castle-map .ma-camera-land'));
    expect(boundaries).toHaveLength(47);
    expect(boundaries.every(path=>path.getAttribute('stroke')==='#000000')).toBe(true);
    expect(boundaries.every(path=>path.getAttribute('stroke-width')==='0.4')).toBe(true);
    expect(root.querySelector('.castle-map .leaflet-tile')).toBeNull();
    expect(root.querySelector('.castle-map-help')).toBeNull();
    expect(root.querySelector('.castle-map-credit')?.textContent).toContain('國土交通省');
    const readingNote=root.querySelector<HTMLDetailsElement>('.castle-reading-note')!;
    expect(readingNote.open).toBe(false);
    expect(readingNote.querySelector('summary')?.textContent).toContain('城主不一定等於住過');
    expect(readingNote.textContent).toContain('只有來源記載居城或實際居住');
    readingNote.querySelector('summary')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    expect(readingNote.open).toBe(true);
    expect(markerLayer().getLayers()).toHaveLength(16);
    expect(markerLayer().getLayers().every((layer:L.Layer)=>{const icon=(layer as L.Marker).options.icon;return icon instanceof L.DivIcon&&typeof icon.options.html==='string'&&icon.options.html.includes('cm-marker-dot');})).toBe(true);
    expect(root.querySelectorAll('.castle-picker-option')).toHaveLength(16);
    expect(root.querySelectorAll('.castle-map-scroll-rail')).toHaveLength(2);
    expect(root.querySelectorAll('.castle-map-scroll-rail[aria-hidden="true"]')).toHaveLength(2);
    for(const castle of CASTLES){
      const number=String(CASTLES.indexOf(castle)+1).padStart(2,'0');
      const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title===`#${number} · ${castle.name}`) as L.Marker;
      expect(marker).toBeTruthy();expect(marker.options.alt).toBe(`#${number} · ${castle.name}位置`);
      expect(marker.options.icon).toBeInstanceOf(L.DivIcon);
      expect((marker.options.icon as L.DivIcon).options.html).toContain(`<span>${number}</span>`);
      expect(root.querySelector(`[data-castle-id="${castle.id}"]`)?.textContent).toContain(`#${number} · ${castle.name}`);
      expect([marker.getLatLng().lat,marker.getLatLng().lng]).toEqual(locationCoordinates(getPlaceLocation(`castle:${castle.id}`,castle.name),castle.coordinates));
    }
    root.querySelector<HTMLButtonElement>('.castle-picker-toggle')!.click();
    const panel=root.querySelector<HTMLElement>('.castle-picker-panel')!;
    expect(panel.querySelector('input,.castle-picker-search-label')).toBeNull();
    expect(panel.textContent).not.toContain('搜尋城名');
    const visible=Array.from(root.querySelectorAll<HTMLButtonElement>('.castle-picker-option')).filter(b=>!b.hidden);
    expect(visible).toHaveLength(16);
    const himejiOption=visible.find(button=>button.dataset.castleId==='himeji')!;
    expect(himejiOption.textContent).toContain('姬路城');himejiOption.click();
    expect(map().getZoom()).toBeGreaterThanOrEqual(11);
    const himeji=CASTLES[0];
    expect(map().getCenter().distanceTo(L.latLng(...locationCoordinates(getPlaceLocation(`castle:${himeji.id}`,himeji.name),himeji.coordinates)))).toBeLessThan(10);
    expect(root.querySelector('.castle-map-popup h3')?.textContent).toBe('姬路城');
    expect(root.querySelector<HTMLElement>('.castle-picker-panel')!.hidden).toBe(true);
    expect(root.querySelector('.castle-map-status')?.textContent).toContain('姬路城');
    root.querySelector<HTMLButtonElement>('[data-castle-filter="ruins"]')!.click();
    expect(root.querySelector<HTMLElement>('#castle-himeji')!.hidden).toBe(true);
    root.querySelector<HTMLButtonElement>('.castle-map-open-card')!.click();
    expect(root.querySelector<HTMLElement>('#castle-himeji')!.hidden).toBe(false);
    expect(document.activeElement?.id).toBe('castle-title-himeji');
    expect(root.querySelector('.castle-page')?.classList.contains('is-castle-detail')).toBe(true);
    expect(document.body.classList.contains('castle-detail-open')).toBe(true);
    expect(Array.from(root.querySelectorAll('.castle-card')).filter(card=>card.classList.contains('is-castle-detail-active'))).toHaveLength(1);
  });
  it('直接點選地圖標記會放大、定位並開啟摘要',()=>{
    mountJapaneseCastles(root);
    const castle=CASTLES.find(item=>item.id==='matsumoto')!;
    const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title?.includes(castle.name)) as L.Marker;
    marker.fire('click');
    expect(map().getZoom()).toBeGreaterThanOrEqual(11);
    expect(map().getCenter().distanceTo(marker.getLatLng())).toBeLessThan(10);
    expect(root.querySelector('.castle-map-popup h3')?.textContent).toBe(castle.name);
    expect(root.querySelector('.castle-map-status')?.textContent).toContain(castle.name);
  });
  it('按名城地圖背景會立即收起城堡選單',()=>{
    mountJapaneseCastles(root);
    const toggle=root.querySelector<HTMLButtonElement>('.castle-picker-toggle')!;
    const panel=root.querySelector<HTMLElement>('.castle-picker-panel')!;
    toggle.click();
    expect(panel.hidden).toBe(false);
    root.querySelector<HTMLElement>('.castle-map')!.dispatchEvent(new Event('pointerdown',{bubbles:true}));
    expect(panel.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
  it.each(['blank map','summary close button'] as const)('%s 關閉名城摘要後將原城址居中，且不重新開啟摘要',async closeVia=>{
    mountJapaneseCastles(root);
    const castle=CASTLES.find(item=>item.id==='matsumoto')!;
    const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title?.includes(castle.name)) as L.Marker;
    marker.fire('click');
    map().setView([36.5,138.5],8,{animate:false});
    if(closeVia==='blank map')map().fire('click',{latlng:map().getCenter()});
    else{
      root.querySelector<HTMLAnchorElement>('.leaflet-popup-close-button')!.click();
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
    }
    const center=map().getSize().divideBy(2),markerPoint=map().latLngToContainerPoint(marker.getLatLng());
    expect(markerPoint.distanceTo(center)).toBeLessThan(2);
    expect(root.querySelector('.leaflet-popup')).toBeNull();
  });
  it('無論詳情卡是否由地圖開啟，返回按鈕都能定位並聚焦地圖',async()=>{
    mountJapaneseCastles(root);
    const castle=CASTLES.find(item=>item.id==='matsumoto')!;
    const button=root.querySelector<HTMLButtonElement>(`#castle-${castle.id} [data-castle-return]`)!;
    expect(button.textContent).toContain('返回地圖上的');
    button.click();
    await new Promise<void>(resolve=>window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>resolve())));
    const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title?.includes(castle.name)) as L.Marker;
    expect(map().getZoom()).toBeGreaterThanOrEqual(11);
    expect(map().getCenter().distanceTo(marker.getLatLng())).toBeLessThan(10);
    expect(root.querySelector('.leaflet-popup')).toBeNull();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(root.querySelector('.castle-map'));
  });
  it('摘要採有限行數並保留完整資料按鈕及外部地圖連結',()=>{
    mountJapaneseCastles(root);
    const marker=markerLayer().getLayers()[0] as L.Marker;marker.fire('click');
    const popup=root.querySelector<HTMLElement>('.castle-map-popup')!;
    const photo=popup.querySelector<HTMLImageElement>('.cm-popup-thumbnail')!;
    expect(photo.getAttribute('src')).toContain('photos/castles/himeji.jpg');
    expect(photo.alt).toBe(CASTLES[0].photo.alt);expect(photo.getAttribute('loading')).toBe('lazy');
    expect(popup.querySelector('.cm-popup-heading')?.classList.contains('has-thumbnail')).toBe(true);
    expect(marker.getPopup()?.options).toMatchObject({autoPan:true,autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
    expect(popup.querySelector('.cm-popup-introduction')?.textContent).toBeTruthy();
    expect(popup.querySelector('.castle-map-open-card')?.textContent).toContain('查看完整沿革');
    expect(popup.querySelector('.cm-popup-external')?.getAttribute('href')).toContain('google.com/maps');
    const streetView=popup.querySelector<HTMLAnchorElement>('.cm-popup-street-view')!;
    expect(new URL(streetView.href).searchParams.get('map_action')).toBe('pano');
    expect(new URL(streetView.href).searchParams.get('viewpoint')).toBe(`${marker.getLatLng().lat},${marker.getLatLng().lng}`);
    expect(streetView.target).toBe('_blank');expect(streetView.rel).toContain('noopener');
    const css=readFileSync('src/castle-map.css','utf8');
    expect(css).toContain('-webkit-line-clamp: 3');
    expect(css).toContain('.cm-popup-actions { position: sticky');
    expect(css).toContain('width: 44px !important');
    expect(css).toContain('width: 56px;');expect(css).toContain('height: 42px;');
  });
  it('支援本地和已按 GitHub Pages 子目錄改寫的照片路徑，不重複加入前綴',()=>{
    const base='/Japan-live-camera/atlas/',alt='姬路城';
    expect(castlePopupPhotoSrc('/photos/castles/himeji.jpg',alt,base)).toBe(`${base}photos/castles/himeji.jpg`);
    expect(castlePopupPhotoSrc(`${base}photos/castles/himeji.jpg`,alt,base)).toBe(`${base}photos/castles/himeji.jpg`);
    expect(castlePopupPhotoSrc(`${base}photos/../outside.jpg`,alt,base)).toBe('');
    expect(castlePopupPhotoSrc('https://example.com/photos/a.jpg',alt,base)).toBe('');
    expect(castlePopupPhotoSrc(`${base}photos/castles/himeji.jpg`,' ',base)).toBe('');
  });
  it('沒有可用本地城址照片時保留無空欄的標題',()=>{
    const castle={...CASTLES[0],photo:{...CASTLES[0].photo,src:'/photos/../outside.jpg'}};
    mountCastleMap(root,[castle],()=>{});
    (markerLayer().getLayers()[0] as L.Marker).fire('click');
    const heading=root.querySelector<HTMLElement>('.cm-popup-heading')!;
    expect(heading.querySelector('img')).toBeNull();expect(heading.classList.contains('has-thumbnail')).toBe(false);
    expect(heading.querySelector('h3')?.textContent).toBe(castle.name);
  });
  it('重複開啟重建後的地圖彈窗仍可開啟同一城堡的完整資料',()=>{
    mountJapaneseCastles(root);
    const castle=CASTLES[0],marker=markerLayer().getLayers()[0] as L.Marker;
    for(let attempt=0;attempt<2;attempt++){
      marker.fire('click');
      const button=root.querySelector<HTMLButtonElement>('.castle-map-open-card')!;
      expect(button.dataset.castle).toBe(castle.id);
      button.click();
      expect(document.activeElement?.id).toBe(`castle-title-${castle.id}`);
      expect(root.querySelector<HTMLElement>(`#castle-${castle.id}`)?.hidden).toBe(false);
    }
  });
  it('犬山城完整詳情只顯示單城並將滾動限制在詳情卡；返回地圖恢復目錄',()=>{
    mountJapaneseCastles(root);
    const castle=CASTLES.find(item=>item.id==='inuyama')!;
    const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title?.includes(castle.name)) as L.Marker;
    marker.fire('click');
    root.querySelector<HTMLButtonElement>('.castle-map-open-card')!.click();

    const page=root.querySelector<HTMLElement>('.castle-page')!,card=root.querySelector<HTMLElement>('#castle-inuyama')!;
    expect(page.classList.contains('is-castle-detail')).toBe(true);
    expect(card.classList.contains('is-castle-detail-active')).toBe(true);
    expect(Array.from(root.querySelectorAll<HTMLElement>('.castle-card')).filter(item=>item!==card).every(item=>!item.classList.contains('is-castle-detail-active'))).toBe(true);
    expect(root.querySelector('.castle-page-note')).not.toBeNull();
    const css=readFileSync('src/castle-map.css','utf8');
    expect(css).toContain('.castle-page.is-castle-detail > :not(.castle-grid):not(.castle-portrait-dialog):not(.castle-image-dialog) { display: none; }');
    expect(css).toContain('.castle-page.is-castle-detail .castle-card:not(.is-castle-detail-active) { display: none; }');
    expect(css).toContain('overflow-y: auto;\n  overscroll-behavior: contain;');

    card.querySelector<HTMLButtonElement>('[data-castle-return]')!.click();
    expect(page.classList.contains('is-castle-detail')).toBe(false);
    expect(card.classList.contains('is-castle-detail-active')).toBe(false);
    expect(root.querySelector('.castle-page-note')).not.toBeNull();
    expect(root.querySelectorAll('.castle-card')).toHaveLength(CASTLES.length);
  });
  it('從全螢幕摘要開啟完整資料前先退出原生全螢幕',async()=>{
    mountJapaneseCastles(root);
    const frame=root.querySelector<HTMLElement>('.castle-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.castle-map-expand')!;
    const fullscreenDescriptor=Object.getOwnPropertyDescriptor(document,'fullscreenElement'),exitDescriptor=Object.getOwnPropertyDescriptor(document,'exitFullscreen');
    let native:Element|null=null;
    Object.defineProperty(document,'fullscreenElement',{get:()=>native,configurable:true});
    let resolveExit!:()=>void;
    Object.defineProperty(document,'exitFullscreen',{value:vi.fn(()=>new Promise<void>(resolve=>{resolveExit=()=>{native=null;resolve();document.dispatchEvent(new Event('fullscreenchange'));};})),configurable:true});
    const castle=CASTLES[0],marker=markerLayer().getLayers()[0] as L.Marker;
    try{
      native=frame;
      toggle.click();
      document.dispatchEvent(new Event('fullscreenchange'));
      marker.fire('click');
      root.querySelector<HTMLButtonElement>('.castle-map-open-card')!.click();
      expect(frame.classList.contains('is-fullscreen')).toBe(false);
      // The current fallback exits the CSS fullscreen state synchronously;
      // native fullscreen completion still gates the card reveal itself.
      expect(document.activeElement?.id).toBe(`castle-title-${castle.id}`);
      resolveExit();
      await Promise.resolve();
      expect(document.activeElement?.id).toBe(`castle-title-${castle.id}`);
      expect(root.querySelector<HTMLElement>(`#castle-${castle.id}`)?.hidden).toBe(false);
    }finally{
      native=null;
      if(fullscreenDescriptor)Object.defineProperty(document,'fullscreenElement',fullscreenDescriptor);else Reflect.deleteProperty(document,'fullscreenElement');
      if(exitDescriptor)Object.defineProperty(document,'exitFullscreen',exitDescriptor);else Reflect.deleteProperty(document,'exitFullscreen');
    }
  });
  it('320px 行動版側邊留有原生垂直頁面滑動區，地圖內仍維持 Leaflet 拖移與觸控縮放',()=>{
    const css=readFileSync('src/castle-map.css','utf8');
    expect(css).toContain('width: clamp(36px, 12vw, 48px)');
    expect(css).toContain('touch-action: pan-y');
    expect(css).toContain('.castle-map-frame.is-fullscreen .castle-map-scroll-rail { display: none; }');
    expect(css).not.toContain('touch-action: none');
  });
  it('名城地圖不顯示說明文字或額外的全圖按鈕',()=>{
    mountJapaneseCastles(root);
    expect(root.querySelector('.castle-map-heading p:not(.castle-map-eyebrow)')).toBeNull();
    expect(root.querySelector('.castle-map-reset')).toBeNull();
  });
  it('全日本總覽不擠滿城名，地區縮放時顯示城堡標籤',async()=>{
    mountJapaneseCastles(root);
    const nextFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    map().setZoom(3,{animate:false});await nextFrame();
    expect(root.querySelectorAll('.cm-marker-label.is-visible')).toHaveLength(0);
    map().setZoom(6,{animate:false});await nextFrame();
    const labels=Array.from(root.querySelectorAll<HTMLElement>('.cm-marker-label.is-visible'));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every(label=>label.textContent?.trim())).toBe(true);
  });
  it('地圖展開至全螢幕並可用 Escape 還原',()=>{
    mountJapaneseCastles(root);
    const frame=root.querySelector<HTMLElement>('.castle-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.castle-map-expand')!;
    expect(toggle.textContent?.trim()).toBe('');
    expect(toggle.getAttribute('aria-label')).toBe('全螢幕');
    expect(toggle.querySelector('.castle-expand-icon path')).not.toBeNull();
    expect(toggle.querySelector('.castle-collapse-icon path')).not.toBeNull();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.textContent?.trim()).toBe('');
    expect(toggle.getAttribute('aria-label')).toBe('退出全螢幕');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    expect(frame.classList.contains('is-fullscreen')).toBe(false);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('全螢幕');
  });
  it('人物縮圖及姓名開啟肖像和授權，關閉後返回按鈕；無圖人物說明原因',()=>{
    mountJapaneseCastles(root);
    const btn=root.querySelector<HTMLButtonElement>('#castle-himeji .castle-person-open')!;
    expect(btn.querySelector('img')).not.toBeNull();btn.click();
    const dialog=root.querySelector<HTMLElement>('.castle-portrait-dialog')!;
    expect(dialog.hidden).toBe(false);expect(dialog.textContent).toContain('池田輝政');
    expect(dialog.querySelector('img')?.getAttribute('src')).toContain('Terumasa_Ikeda');
    expect(dialog.textContent).toContain('授權');expect(dialog.textContent).toContain('肖像原頁');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    expect(dialog.hidden).toBe(true);expect(document.activeElement).toBe(btn);
    root.querySelector<HTMLButtonElement>('#castle-matsumoto .castle-person-open')!.click();
    expect(dialog.hidden).toBe(false);expect(dialog.textContent).toContain('小笠原貞慶');
    expect(dialog.textContent).toContain('沒有找到');expect(dialog.querySelector('img')).toBeNull();
    root.querySelector<HTMLButtonElement>('.castle-portrait-close')!.click();expect(dialog.hidden).toBe(true);
  });
  it('點擊人物肖像縮圖會直接開啟原始圖片放大查看器',()=>{
    mountJapaneseCastles(root);
    const thumbnail=root.querySelector<HTMLImageElement>('#castle-himeji .castle-person-open img')!;
    const viewer=root.querySelector<HTMLElement>('.castle-image-dialog')!,view=root.querySelector<HTMLImageElement>('.castle-image-view')!;
    expect(thumbnail.dataset.imageSrc).toContain('Terumasa_Ikeda');
    thumbnail.click();
    expect(viewer.hidden).toBe(false);
    expect(view.src).toContain('Terumasa_Ikeda');
    expect(document.body.classList.contains('castle-image-open')).toBe(true);
    root.querySelector<HTMLButtonElement>('.castle-image-close')!.click();
    expect(viewer.hidden).toBe(true);
    expect(document.activeElement).toBe(thumbnail.closest('.castle-person-open'));
  });
  it('從地圖浮動視窗進入完整資料後人物肖像仍可放大',()=>{
    mountJapaneseCastles(root);
    const castle=CASTLES.find(item=>item.id==='himeji')!,marker=markerLayer().getLayers()[0] as L.Marker;
    marker.fire('click');
    root.querySelector<HTMLButtonElement>('.castle-map-open-card')!.click();
    const thumbnail=root.querySelector<HTMLImageElement>('#castle-himeji .castle-person-open img')!;
    const viewer=root.querySelector<HTMLElement>('.castle-image-dialog')!;
    thumbnail.click();
    expect(viewer.hidden).toBe(false);
    expect(root.querySelector<HTMLImageElement>('.castle-image-view')?.src).toContain('Terumasa_Ikeda');
  });
  it('全部名城浮動視窗照片及詳情內人物肖像都可放大',()=>{
    mountJapaneseCastles(root);
    const viewer=root.querySelector<HTMLElement>('.castle-image-dialog')!,view=root.querySelector<HTMLImageElement>('.castle-image-view')!;
    for(const castle of CASTLES){
      const marker=markerLayer().getLayers().find((layer:L.Layer)=>(layer as L.Marker).options.title?.includes(castle.name)) as L.Marker;
      marker.fire('click');
      const popup=root.querySelector<HTMLElement>('.castle-map-popup')!,popupImage=popup.querySelector<HTMLImageElement>('.cm-popup-thumbnail')!;
      popupImage.click();
      expect(viewer.hidden,castle.name).toBe(false);
      expect(view.src,castle.name).toContain(castle.photo.src.split('/').pop()!);
      root.querySelector<HTMLButtonElement>('.castle-image-close')!.click();
      popup.querySelector<HTMLButtonElement>('.castle-map-open-card')!.click();
      const card=root.querySelector<HTMLElement>(`#castle-${castle.id}`)!;
      const portraits=Array.from(card.querySelectorAll<HTMLImageElement>('.castle-person-open img'));
      for(const portrait of portraits){
        portrait.click();
        expect(viewer.hidden,`${castle.name}: ${portrait.alt}`).toBe(false);
        expect(view.src,`${castle.name}: ${portrait.alt}`).toBe(portrait.dataset.imageSrc);
        root.querySelector<HTMLButtonElement>('.castle-image-close')!.click();
      }
      card.querySelector<HTMLButtonElement>('[data-castle-return]')!.click();
    }
  });
  it('所有人物有來源或缺圖說明，所有城堡有補充史料',()=>{
    for(const castle of CASTLES){
      expect(CASTLE_HISTORY_SUPPLEMENTS[castle.id]?.length,castle.name).toBeGreaterThan(0);
      for(const figure of castle.figures){
        const subjects=CASTLE_FIGURE_SUBJECTS[castle.id]?.[figure.name];expect(subjects?.length,figure.name).toBeGreaterThan(0);
        for(const s of subjects!){if(s.portrait){expect(s.portrait.src).toMatch(/^https:\/\//);expect(s.portrait.sourceUrl).toMatch(/^https:\/\//);expect(s.portrait.license).toBeTruthy();expect(s.portrait.identitySourceUrl).toMatch(/^https?:\/\//);}else{expect(s.note).toBeTruthy();expect(s.identitySourceUrl).toMatch(/^https?:\/\//);}}
      }
    }
  });
});
