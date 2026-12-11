import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {JAPAN_100_MOUNTAINS} from '../src/mountain-data';
import {pagesRoutes,scopePagesSource} from '../scripts/pages-plugin';
import {resolveAtlasRoute} from '../src/place-route';
import {appPathname} from '../src/pages-path';

describe('日本百名山專區',()=>{
  it.each(['/','/repo/','/Japan-live-camera/atlas/'])('在 %s 子路徑可解析頁面並保留山峰查詢',base=>{
    const url=new URL(`${base}mountains/?mount=m021&q=${encodeURIComponent('富士')}`,'https://example.test');
    expect(resolveAtlasRoute(appPathname(url.pathname,base),url.searchParams)).toEqual({kind:'mountains'});
    expect(url.searchParams.get('mount')).toBe('m021');expect(url.searchParams.get('q')).toBe('富士');
    expect(pagesRoutes()).toContain('mountains');
    const main=scopePagesSource(readFileSync('src/main.ts','utf8'),'main.ts',base,readdirSync('public'));
    expect(main).toContain('href="${import.meta.env.BASE_URL}mountains/"');expect(main).toContain("await import('./mountain-map')");
    expect(scopePagesSource("const route='/mountains/';",'fixture.ts',base,readdirSync('public'))).toContain(`${base}mountains/`);
    expect(main).toContain('日本百名山互動地圖｜日本在望');
  });
  it('uses layered GSI terrain tiles and gives their source and processing credit',()=>{
    const source=readFileSync('src/mountain-map.ts','utf8');
    expect(source).toContain('https://cyberjapandata.gsi.go.jp/xyz/relief/{z}/{x}/{y}.png');
    expect(source).toContain('https://cyberjapandata.gsi.go.jp/xyz/hillshademap/{z}/{x}/{y}.png');
    expect(source).toContain('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png');
    expect(source).toContain('海上保安廳海洋情報部資料');
    expect(source).toContain('透明度疊加顯示');
    expect(source).not.toContain('tile.openstreetmap.org');
  });
  it('資料固定為100座，識別碼與座標均不重複，標高座標有效',()=>{
    expect(JAPAN_100_MOUNTAINS).toHaveLength(100);
    expect(new Set(JAPAN_100_MOUNTAINS.map(m=>m.id)).size).toBe(100);
    expect(new Set(JAPAN_100_MOUNTAINS.map(m=>`${m.latitude},${m.longitude}`)).size).toBe(100);
    for(const m of JAPAN_100_MOUNTAINS){
      expect(m.heightMeters).toBeGreaterThan(0);expect(m.latitude).toBeGreaterThan(24);expect(m.latitude).toBeLessThan(46);
      expect(m.longitude).toBeGreaterThan(122);expect(m.longitude).toBeLessThan(147);
    }
  });
  it(' uses the official summit rather than neighbouring candidate peaks for known mismatches',()=>{
    const byName=new Map(JAPAN_100_MOUNTAINS.map(m=>[m.name,m]));
    expect(byName.get('安達太良山')).toMatchObject({heightMeters:1700,latitude:37.621123,longitude:140.287891});
    expect(byName.get('越後駒ヶ岳')).toMatchObject({heightMeters:2003,latitude:37.12362,longitude:139.075249});
    expect(byName.get('美ヶ原（王ヶ頭）')).toMatchObject({heightMeters:2034,latitude:36.225796,longitude:138.107445});
    expect(byName.get('丹沢山')).toMatchObject({heightMeters:1567,latitude:35.474293,longitude:139.16268});
    expect(byName.get('天城山（万三郎岳）')).toMatchObject({heightMeters:1405,latitude:34.862844,longitude:139.001803});
  });
  it('only exposes valid YouTube video IDs and includes verified hiking references',()=>{
    const videos=JAPAN_100_MOUNTAINS.filter(m=>m.videoId);
    expect(videos.length).toBeGreaterThanOrEqual(50);
    for(const m of videos){expect(m.videoId).toMatch(/^[\w-]{11}$/);expect(m.videoTitle).toBeTruthy();}
    expect(JAPAN_100_MOUNTAINS.find(m=>m.name==='富士山')?.videoId).toBe('wlvH7Y_-ETU');
    const kahoVideos=JAPAN_100_MOUNTAINS.flatMap(m=>m.additionalVideos||[]);
    expect(kahoVideos.map(video=>video.videoId).sort()).toEqual(['38Ktn3ZwMMU','3mET8e2FPOU','GaAvbe55VrA','J1LIl8P8Si4','NH4fIOUqqbY','O1BnevEfUWs','vbtOyCejmMQ'].sort());
    for(const video of kahoVideos){expect(video.videoId).toMatch(/^[\w-]{11}$/);expect(video.videoTitle).toBeTruthy();expect(video.channelName).toBe('かほの登山日記');expect(video.channelUrl).toBe('https://www.youtube.com/@kaho_tozan');}
    for(const [id,videoId] of [['m015','0_8gXuFd-Bc'],['m036','q416hiSHEiM'],['m040','-AGUZM5HVVI'],['m077','3ZHshczV-YA'],['m091','ZhzH_MGLt2I'],['m097','PiWI1qzGpzM']] as const){expect(JAPAN_100_MOUNTAINS.find(m=>m.id===id)?.videoId).toBe(videoId);}
    expect(JAPAN_100_MOUNTAINS.find(m=>m.id==='m047')?.videoId).toBeUndefined();
    const source=readFileSync('src/mountain-map.ts','utf8');
    for(const text of ['登山口','山屋','纜車','yamap.com/magazine/13715','kikakuchousei40182'])expect(source).toContain(text);
  });
});
