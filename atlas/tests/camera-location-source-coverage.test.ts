// @vitest-environment jsdom
import records from '../data/camera-verified-locations.json';
import { sourcesFor, type VerifiedLocation } from '../src/camera-verified-locations';
import { describe, expect, it } from 'vitest';

const intentionallyUnlocatedIds = [
  ['34.351236,134.004286:愛染川カメラ'],
  ['34.364798,133.946503:亀水川カメラ'],
  ['34.3463588,134.028799:擂鉢谷川カメラ'],
  ['34.361222,134.109149:屋島東町カメラ'],
  ['34.377396,134.142566:庵治カメラ'],
  ['34.315284,133.966505:国分寺カメラ'],
  ['39.0635178,141.718954:【MITライブ配信】 - YouTube'],
  ['35.021279,135.755635:【LIVE】京都 伏見稲荷大社付近 裏参道ライブ中継カメラ（京都市観光協会公式）／Fushimi Inari Taisha Shrine, Kyoto Live camera - YouTube'],
  ['35.33894,139.491116:【江の島 ライブカメラ1】🌴海の家建設中 片瀬海岸東浜 ：Enoshima LiveCamera1 24Hours - YouTube', '35.33894,139.491116:【江の島 ライブカメラ2】🏖江ノ島ズーム 湘南港夏季サーフエリア：Enoshima LiveCamera2 24Hours - YouTube'],
  ['43.1907527,140.994605:北海道の絶景を詰め込んだ天空の贅沢「小樽天狗山」 - YouTube'],
  ['42.985255,141.563165:ライブカメラ 北広島市（STV札幌テレビ放送）北海道北広島市／Live Camera Kitahirosima City, Hokkaido - YouTube'],
  ['36.213368,133.311705:【LIVE】西郷港ライブカメラ　島根県隠岐の島町 - YouTube'],
  ['38.2702177,140.872678:[LIVE]仙台・愛宕上杉通ライブカメラ/Live streaming from Sendai-city,Japan - YouTube'],
  ['35.503704,134.238174:【LIVE】鳥取市街地カメラ - YouTube'],
  ['34.065728,134.559484:【美馬市】観光サイト(穴吹川（二又の瀬）)'],
];

describe('camera verified-location source coverage', () => {
  it('has a matching HTTPS evidence source for every verified site marker', () => {
    expect(records).toHaveLength(180);
    const markers = records.filter((record) => typeof record.latitude === 'number' && typeof record.longitude === 'number') as VerifiedLocation[];
    const noPoint = records.filter((record) => record.latitude === null && record.longitude === null);
    const stableIds = (rows: typeof noPoint) => rows.map((record) => JSON.stringify([...record.ids].sort())).sort();
    expect(markers).toHaveLength(165);
    expect(noPoint).toHaveLength(15);
    expect(stableIds(noPoint)).toEqual(stableIds(intentionallyUnlocatedIds.map(ids => ({ ids, latitude: null, longitude: null, label: '' }))));
    const missing = markers.filter((record: VerifiedLocation) => {
      const source = sourcesFor(record);
      return !source || !(source.coordinateSources ?? []).some(url => /^https:\/\//.test(url));
    });
    expect(missing).toEqual([]);
  });
  it('maps camera group #159 to the official branch-facility representative pin, not a camera mount', () => {
    const id = '34.758086,136.232617:I.C.T ライブカメラ（平田（大山田橋））';
    const record = records.find(item => item.ids.includes(id)) as VerifiedLocation;
    expect(record).toMatchObject({
      latitude: 34.7639708,
      longitude: 136.2189253,
      label: '安裝設施代表點：伊賀市役所大山田支所',
    });
    const source = sourcesFor(record);
    expect(source).toMatchObject({
      address: '〒518-1422 三重県伊賀市平田656番地の1',
      installationSource: 'https://livecam.asia/mie/iga/ict-hirata-oyamadabashi.html/',
      viewTarget: '服部川／大山田橋',
    });
    expect(source?.coordinateNote).toContain('不是已核實的攝影機實際裝設點');
    expect(source?.coordinateSources).toContain('https://www.city.iga.lg.jp/0000002700.html');
    expect(source?.coordinateSources).toContain('https://www.city.iga.lg.jp/cmsfiles/contents/0000002/2865/R6toukeisyo.pdf');
    expect(source?.coordinateSources?.some(url => url.includes('!4d136.2189253'))).toBe(true);
  });
});
