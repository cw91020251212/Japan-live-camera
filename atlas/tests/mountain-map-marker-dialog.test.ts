import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const source=readFileSync(resolve(import.meta.dirname,'../src/mountain-map.ts'),'utf8');
const css=readFileSync(resolve(import.meta.dirname,'../src/mountain-map.css'),'utf8');

describe('mountain marker two-step details UX',()=>{
  it('keeps each marker independent and opens concise preview with an explicit full-details action',()=>{
    expect(source).toContain('mt-map-popup');
    expect(source).toContain('查看完整山峰資料');
    expect(source).toContain("marker.on('popupopen'");
    expect(source).toContain('L.layerGroup().addTo(map)');
    expect(source).toContain('mountainNumber(mountain.id)');
    expect(source).toContain('mt-marker-number');
    expect(source).not.toContain('markerClusterGroup');
    expect(source).not.toContain('mt-cluster');
    expect(source).toContain("{closeButton:true,autoPan:false}");
  });

  it('renders full details into an accessible dialog without replacing the list detail panel',()=>{
    expect(source).toContain('role="dialog" aria-modal="true"');
    expect(source).toContain('renderDetail(mountain,dialogDetail)');
    expect(source).toContain('在本頁地圖定位');
    expect(source).toContain("target.querySelector<HTMLButtonElement>('.mt-locate-mountain')?.addEventListener");
    expect(source).toContain('renderDetail(mountain);paintSelection();updateUrl()');
    expect(source).toContain("if(event.key==='Escape')");
    expect(source).toContain('dialogClose.addEventListener');
    expect(source).toContain("document.body.classList.add('mt-mountain-detail-open')");
    expect(source).toContain("document.body.classList.remove('mt-mountain-detail-open')");
    expect(css).toContain('.mt-detail-dialog-panel');
    expect(css).toContain('max-height:min(82dvh,900px)');
  });

  it('makes mobile mountain details an opaque, full-viewport screen with a reachable close control',()=>{
    expect(css).toContain('height:100dvh');
    expect(css).toContain('background:#f8f6ef');
    expect(css).toContain('border-radius:0');
    expect(css).toContain('min-height:48px;margin:max(8px,env(safe-area-inset-top))');
    expect(css).toContain('flex:1;min-height:0');
    expect(css).toContain('body.mt-mountain-detail-open{overflow:hidden!important');
  });

  it('restores the prior map center, zoom, page scroll and popup focus on close',()=>{
    expect(source).toContain('center:L.latLng(center.lat,center.lng)');
    expect(source).toContain('zoom:map.getZoom(),x:window.scrollX,y:window.scrollY');
    expect(source).toContain('map.setView(snapshot.center,snapshot.zoom,{animate:false})');
    expect(source).toContain('if(map.getZoom()!==snapshot.zoom||!center.equals(snapshot.center))');
    expect(source).toContain('previewMarker&&!previewMarker.isPopupOpen()');
    expect(source).toContain('previewMarker.openPopup()');
    expect(source).toContain('paintSelection();refreshMountainLabels()');
    expect(source).toContain('window.requestAnimationFrame(()=>window.requestAnimationFrame(');
    expect(source).toContain('if(!map.getContainer().isConnected)return');
    expect(source).toContain('window.scrollTo(snapshot.x,snapshot.y)');
    expect(source).toContain('(snapshot?.returnFocus||get<HTMLElement>(\'.mt-map\')).focus({preventScroll:true})');
  });
});
