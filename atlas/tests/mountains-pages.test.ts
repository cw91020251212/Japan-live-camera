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
  it('以收合設定面板呈現精簡介紹並保留中性作品與來源文案',()=>{
    const source=readFileSync('src/mountain-map.ts','utf8');
    expect(source).toContain('<details class="mt-settings"><summary>${icon(\'filter\',18)}<span>搜尋、篩選與排序</span></summary>');
    expect(source).toContain('<button type="submit" class="mt-search-submit">搜尋</button>');
    expect(source).toContain('YAMAP「日本百名山一覧」');
    expect(source).toContain('日本國土地理院 2026年3月31日版山岳資料');
    expect(source).toContain('登山者作品來源');
    expect(source).not.toContain('不是即時排行榜');
    expect(source).not.toContain('其他登山影片不代表已完登');
    expect(source).not.toContain('沒有足夠來源證明她已完成百名山');
    expect(source).not.toContain('沒有宣稱她已完登百名山');
    expect(source).not.toContain('不代表已核實對應影片');
    expect(source).not.toContain('使用左上角「選百名山」或下方目錄選山');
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
  it('keeps the symmetric summit pin unchanged and adds a soft translucent ground shadow',()=>{
    const source=readFileSync('src/mountain-map.ts','utf8');
    const style=readFileSync('src/mountain-map.css','utf8');
    expect(source).toContain('viewBox="0 0 32 40"');
    expect(source).toContain('iconSize:[32,40],iconAnchor:[16,39]');
    expect(style).toContain('.mt-pin-wrap::before');
    expect(style).toContain('bottom:-10px;width:26px;height:8px');
    expect(style).toContain('border-radius:50%;background:radial-gradient(ellipse at center');
    expect(style).toContain('rgb(76 81 80 / 42%)');
    expect(style).toContain('rgb(76 81 80 / 0%)');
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
    const expectedNewKahoIds=['-2Y4ODzYWx0','0cKINdSg9vc','18GNvcu59yg','1kd_cYgqUDM','2EFz2QvcKEs','40skMHYA1KA','5-X08E8MFrw','56t0VPKbibQ','5VaTlmAGSHc','6WZ-iRQnSUw','6t1DHcHAKtQ','7Rxu6QHWpUs','9qItETp-TfA','B3FSwxCxmJ0','BS6gFy0BWdc','CJpaVEZC6os','C_VREOI_L9I','DKq_Q-9pzoA','EF-MRa6K3Dw','EN-weKtaePE','G9v2JXpqAaU','H4RIc3NQBnU','HbjRfbJsRp0','I_N8Do9I018','IvRlnuG9pt4','M18i_TjixUc','MKHv5F_BCh4','MSl0ulqRFLA','MreEc-8oSWw','N0IYlrLBGp8','N3KOFdCV-co','NoXqYQ2EVMk','ONV7cJ3gCNY','OPU5d6-uXAI','OoI9A_0YPAw','P0-rTYn4wjw','Rm25vaI-cp4','Udto-z5KgF4','V6xGFByWXrQ','WdM5pxz7yYw','Wi4L4JvXuYA','X9Pzc6HnpLc','_TpDg_ntn9o','aG5NvhDb3T0','bhaJ6PXdDyM','dCZxkm_MlYQ','dirK6RjXSOc','f1uiSQbk4VM','f6fStfyFpSo','fnsZnV6-G_g','gavSNhY7xoc','iEkcK-m_u0E','l_GbGSCkFHA','o44_CqZmzkg','ohffmRjJ87c','pUYwpicH1Kw','pY-SAq8GoVQ','pxvw7E8JFyM','q6v0o-l0yFI','r_nnvztcaYc','t6O0qY6F-po','u1T9nDJxdhw','u_tbrKEaZUA','ucMLduKL-yE','uzchDv31RVw','vSwbcLS8IVE','xy9s03rJ1pY','ya7uPb055wQ','ymQJtFzS_PA','z9Zt_WN0MFw','zR9fH1HEQX0'];
    const existingKahoIds=['38Ktn3ZwMMU','3mET8e2FPOU','GaAvbe55VrA','J1LIl8P8Si4','NH4fIOUqqbY','O1BnevEfUWs','vbtOyCejmMQ'];
    expect([...new Set(kahoVideos.map(video=>video.videoId))].sort()).toEqual([...existingKahoIds,...expectedNewKahoIds].sort());
    expect(kahoVideos).toHaveLength(79);
    for(const video of kahoVideos){expect(video.videoId).toMatch(/^[\w-]{11}$/);expect(video.videoTitle).toBeTruthy();expect(video.channelName).toBe('かほの登山日記');expect(video.channelUrl).toBe('https://www.youtube.com/@kaho_tozan');}
    for(const [id,videoId] of [['m015','0_8gXuFd-Bc'],['m036','q416hiSHEiM'],['m040','-AGUZM5HVVI'],['m077','3ZHshczV-YA'],['m091','ZhzH_MGLt2I'],['m097','PiWI1qzGpzM']] as const){expect(JAPAN_100_MOUNTAINS.find(m=>m.id===id)?.videoId).toBe(videoId);}
    expect(JAPAN_100_MOUNTAINS.find(m=>m.id==='m047')?.videoId).toBeUndefined();
    const source=readFileSync('src/mountain-map.ts','utf8');
    for(const text of ['登山口','山屋','纜車','yamap.com/magazine/13715','kikakuchousei40182'])expect(source).toContain(text);
  });
  it('maps verified multi-summit hikes to each peak without carrying over the next episode',()=>{
    const mountainsForVideo=(videoId:string)=>JAPAN_100_MOUNTAINS.filter(m=>m.additionalVideos?.some(video=>video.videoId===videoId)).map(m=>m.id).sort();
    expect(mountainsForVideo('u1T9nDJxdhw')).toEqual(['m080','m081']);
    expect(mountainsForVideo('M18i_TjixUc')).toEqual(['m034']);
    expect(mountainsForVideo('G9v2JXpqAaU')).toEqual(['m047']);
    expect(mountainsForVideo('18GNvcu59yg')).toEqual(['m079']);
  });
});
