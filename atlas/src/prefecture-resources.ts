export type PrefectureResource = { name: string; provider: string; url: string; note: string };

// First-party viewing resources, not camera geocodes or representations of live status.
const resources: Readonly<Record<string, PrefectureResource>> = {
  '02': {name:'岩木川與馬淵川相片',provider:'國土交通省・青森河川國道事務所',url:'https://www.thr.mlit.go.jp/aomori/river/camera/camera.html',note:'在原站選河段及鏡頭；官方標示約每十分鐘更新。'},
  '11': {name:'埼玉河川鏡頭',provider:'埼玉縣・埼玉縣土整備事務所',url:'https://suibo-river.pref.saitama.lg.jp/mainTableCamera.html?scd=100',note:'可選青木水門等觀測點相片；拍攝時間見原站。'},
  '35': {name:'錦川・臥龍橋',provider:'山口縣土木防災情報系統',url:'https://y-bousai.pref.yamaguchi.lg.jp/citizen/water/kwl_camera.aspx?stncd=001&obsdt=',note:'查看岩國市臥龍橋河面相片及拍攝時間。'},
  '39': {name:'高知燈台鏡頭',provider:'海上保安廳・高知海上保安部',url:'https://camera.mics.kaiho.mlit.go.jp/camstream/kochi_lt/',note:'在燈台官方頁開啟畫面。觀看有時限，繁忙時或需稍候。'},
  '41': {name:'佐賀地區道路鏡頭',provider:'佐賀縣・縣土整備部道路課',url:'https://www.sagacat.or.jp/roadinfo/camimage/list/saga.html',note:'從原站選單可看古賀宿交叉口等地的道路相片。'},
  '45': {name:'大淀川與小丸川鏡頭',provider:'國土交通省・宮崎河川國道事務所',url:'https://www.qsr.mlit.go.jp/miyazaki/bousai/top.html?gmn=mapSC1',note:'在官方河川地圖選柏田、樋渡等觀測點。'},
};
export const getPrefectureResource = (code:string): PrefectureResource | undefined => Object.hasOwn(resources,code)?resources[code]:undefined;
