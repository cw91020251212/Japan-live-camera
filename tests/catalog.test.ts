import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applyLinkChecks,
  buildCatalog,
  parseCsv,
  withCameraLocationOverrides,
  withCuratedCameras,
  type CameraLocationOverride,
  type Catalog,
} from "../src/catalog";
import type { OfficialDoor } from "../src/select";

const csv = [
  "stream_title,stream_url,stream_status,stream_type,category,poi,provider,provider_url,address,latitude,longitude",
  "浪岡IC,https://example.jp/a.jpg,TRUE,image,道路,浪岡IC,公開目錄,https://example.jp,青森県青森市,40.71,140.57",
  "壞鏡頭,https://example.jp/dead.jpg,FALSE,image,道路,壞,公開目錄,https://example.jp,青森県青森市,40.72,140.58",
].join("\n");

const locationOverrides = JSON.parse(
  readFileSync(new URL("../data/camera-location-overrides.json", import.meta.url), "utf8"),
) as CameraLocationOverride[];

const doors: OfficialDoor[] = [
  {
    id: "tohoku-road",
    name: "ドラぷら東北",
    regionId: "tohoku",
    category: "road",
    provider: "NEXCO東日本",
    pageUrl: "https://www.driveplaza.com/traffic/camera/tohoku.html",
    note: "東北高速道路",
    hidden: false,
  },
];

const holdoutPageUrls = [
  // 既有證據不足項目
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000169",
  "https://www.hbc.co.jp/info-cam/otaru.html",
  "https://www.stv.jp/webcam/kitahiroshima/index.html",
  "https://www.terrace.co.jp/busena/livecam/",
  "https://www.youtube.com/watch?v=i5ZEjaFK-II", // 金澤站
  "https://www.youtube.com/watch?v=D67XXD7Wj7M", // 十勝帶廣機場
  "https://www.youtube.com/watch?v=a49pXas0L4M", // 三春瀧櫻：未找到可確認的替代現行 ID
  "https://www.hbc.co.jp/info-cam/iwamizawa.html", // 第十批確認無誤
  "https://www.youtube.com/watch?v=v46k_f4bz_s", // 酒田市下安町／鳥海山，非河口湖站前
  // 福井市及福井站周邊的不同 ID；多筆沿用同一舊 pin，不能按座標批次改
  "https://www.youtube.com/watch?v=Y1tPPc61i2Q",
  "https://www.youtube.com/watch?v=k3lKNrqtSyE", // 足羽川・木田橋
  "https://www.youtube.com/watch?v=IrXQ8JID0Gs", // 福井站西口
  "https://www.youtube.com/watch?v=tHMEnSTnFd4",
  "https://www.youtube.com/watch?v=kOKevC8ajFg",
  "https://www.youtube.com/watch?v=kdTzzqRh4LQ",
  // 與第八批三個目標共享舊座標的其他 YouTube ID
  "https://www.youtube.com/watch?v=Vsoox52rygw",
  "https://www.youtube.com/watch?v=acLJEotPVJc",
  "https://www.youtube.com/watch?v=ejnUvdMmcbk",
  // 其他第八批證據不足記錄
  "https://www.youtube.com/watch?v=r74OyneNmg8",
  // 第九批七條證據不足項目，以及可能同地區重複的其他 ID，全部保持原樣
  "https://www.youtube.com/watch?v=9eFB6hE72Ro",
  "https://www.youtube.com/watch?v=XJ-o3WNR6Fk",
  "https://www.youtube.com/watch?v=WAb_fXdeQMs",
  "https://www.youtube.com/watch?v=QMDsbbG3RTE",
  "https://www.youtube.com/watch?v=CBQVtT67y9s",
  "https://www.youtube.com/watch?v=oYVvQKqd_L4",
  "https://www.youtube.com/watch?v=MrZqaRKs7NY",
  "https://www.youtube.com/watch?v=Vj7Wk8up4aI",
  "https://www.youtube.com/watch?v=q8CKL80CHsk",
  // 與 JAL 羽田 1 共用舊座標；只改 camid 410000160
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000161",
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000151",
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000150",
  "https://www.youtube.com/watch?v=mYhkthVZUhY",
  "https://www.youtube.com/watch?v=CUGaNl8iOWQ",
  // 第十五批：來源未能確認精確影片 ID，保持原樣。與關西機場、伊丹格納庫、大阪站共用大阪市中心舊座標，本批不改。
  "https://www.youtube.com/watch?v=0C2EK3VUdLw",
  // 與森信三郎商舗東本願寺直播共用舊 pin；只改 aT3saBHTTyE
  "https://www.youtube.com/watch?v=HxXavkLizWM",
  // 用户明确指定的其他 holdout
  "https://www.youtube.com/watch?v=MPVW-vMigkI",
  "https://www.youtube.com/watch?v=8i9ltzhq80s",
  // 與湯原菊之湯共用舊 pin；目錄備考引用 x_QaChqiMjk 的精確標題後只改該網址
  "https://www.youtube.com/watch?v=PbqxYObjHms",
  "https://www.youtube.com/watch?v=G61diEmt1_A",
  "https://www.ibukinosato.co.jp/gelande/index.php",
  // 與堀江マリンハウス共用舊 pin；左右海面與可操作鏡頭已改，えひめの道保持原樣
  "https://www.pref.ehime.jp/dkanri/details.html?3_2",
  "https://www.pref.ehime.jp/dkanri/details.html?4_1",
  "https://www.pref.ehime.jp/dkanri/details.html?4_24",
  "https://www.pref.ehime.jp/dkanri/details.html?4_26",
  "https://www.pref.ehime.jp/dkanri/details.html?4_25",
  // 與四万温泉柏屋カフェ共用舊 pin；只改咖啡廳直播，旅館是另一處設施
  "https://www.kashiwaya.org/live/",
  "https://www.igaportal.co.jp/livecamera/shinai/02.html",
  "https://www.igaportal.co.jp/livecamera/shinai/03.html",
  "https://www.igaportal.co.jp/livecamera/shinai/04.html",
  // 本批只改列出的記錄；下列同 pin 或指定記錄保持原樣
  "https://www.youtube.com/watch?v=Kdvg84_mL8Q", // 南丹紅葉峠
  "https://www.youtube.com/watch?v=MKMk5UqVLcc", // RBC 石垣
  "https://www.youtube.com/watch?v=-0wTh5KKSoE", // ヨナーズ
  "https://www.youtube.com/watch?v=vALZRyqT_Jg", // 宮古島 OTV
  "http://cam3.city.mima.lg.jp/#view", // 美馬穴吹川
];

const sharedOldCoordinates = new Map<string, [number, number]>([
  ["https://www.youtube.com/watch?v=Y1tPPc61i2Q", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=k3lKNrqtSyE", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=IrXQ8JID0Gs", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=tHMEnSTnFd4", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=kOKevC8ajFg", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=kdTzzqRh4LQ", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=Vsoox52rygw", [36.065244, 136.221791]],
  ["https://www.youtube.com/watch?v=acLJEotPVJc", [36.065244, 136.221791]],
  ["https://www.youtube.com/watch?v=ejnUvdMmcbk", [36.065244, 136.221791]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000161", [35.56126, 139.715987]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000151", [35.56126, 139.715987]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000150", [35.56126, 139.715987]],
  ["https://www.youtube.com/watch?v=mYhkthVZUhY", [35.56126, 139.715987]],
  ["https://www.youtube.com/watch?v=CUGaNl8iOWQ", [35.56126, 139.715987]],
  ["https://www.youtube.com/watch?v=HxXavkLizWM", [35.021279, 135.755635]],
  ["https://www.youtube.com/watch?v=PbqxYObjHms", [34.661759, 133.934894]],
  ["https://www.youtube.com/watch?v=G61diEmt1_A", [34.661759, 133.934894]],
  ["https://www.ibukinosato.co.jp/gelande/index.php", [34.661759, 133.934894]],
  ["https://www.pref.ehime.jp/dkanri/details.html?3_2", [33.839157, 132.765556]],
  ["https://www.pref.ehime.jp/dkanri/details.html?4_1", [33.839157, 132.765556]],
  ["https://www.pref.ehime.jp/dkanri/details.html?4_24", [33.839157, 132.765556]],
  ["https://www.pref.ehime.jp/dkanri/details.html?4_26", [33.839157, 132.765556]],
  ["https://www.pref.ehime.jp/dkanri/details.html?4_25", [33.839157, 132.765556]],
  ["https://www.kashiwaya.org/live/", [36.589843, 138.841075]],
  ["https://www.youtube.com/watch?v=Kdvg84_mL8Q", [35.021279, 135.755635]],
  ["https://www.youtube.com/watch?v=MKMk5UqVLcc", [26.212365, 127.680975]],
  ["https://www.youtube.com/watch?v=-0wTh5KKSoE", [26.212365, 127.680975]],
  ["https://www.youtube.com/watch?v=vALZRyqT_Jg", [24.8055, 125.2812]],
  ["http://cam3.city.mima.lg.jp/#view", [34.065728, 134.559484]],
]);

const approvedBatchOriginalLocations: Record<string, { latitude: number; longitude: number; place: string }> = {
  "https://www.youtube.com/watch?v=HRPuSpah5Sw": {
    latitude: 34.4901521,
    longitude: 136.8354437,
    place: "鳥羽マリンターミナル",
  },
  "https://www.youtube.com/watch?v=jLZ_T91paAU": {
    latitude: 36.06412,
    longitude: 136.219452,
    place: "国道８号線　大和田方面",
  },
  "https://www.youtube.com/watch?v=-2E9g8flQNM": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "東京・板橋仲宿交差点下り",
  },
  "https://www.youtube.com/watch?v=6S4qvf97cbQ": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "静岡市さった峠「交通の要衝」",
  },
  "https://www.youtube.com/watch?v=GsD9QQEKSzQ": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "静岡市さった峠の「広重の富士山」",
  },
  "https://www.okadama-airport.co.jp/camera_img/webcam.jpg": {
    latitude: 43.076242,
    longitude: 141.363662,
    place: "札幌丘珠空港",
  },
  "https://www.youtube.com/watch?v=THy9p2xJSek": {
    latitude: 37.230874,
    longitude: 136.912479,
    place: "能登鹿島駅",
  },
  "https://www.youtube.com/watch?v=8x2ugNQVZNo": {
    latitude: 33.839157,
    longitude: 132.765556,
    place: "堀江海水浴場",
  },
  "https://www.youtube.com/watch?v=YonXVFE9C3g": {
    latitude: 34.4815825,
    longitude: 136.8431177,
    place: "鳥羽水族館 ラッコ水槽",
  },
  "https://www.youtube.com/watch?v=ogfzNJJlEHo": {
    latitude: 36.06412,
    longitude: 136.219452,
    place: "新九頭竜橋",
  },
  "https://www.youtube.com/watch?v=htp23noMgRo": {
    latitude: 36.065244,
    longitude: 136.221791,
    place: "北陸自動車道南条ＳＡ付近",
  },
  "https://www.youtube.com/watch?v=CIjhFpsN-3k": {
    latitude: 36.065244,
    longitude: 136.221791,
    place: "三国・サンセットビーチ",
  },
  "https://www.youtube.com/watch?v=cG_-7ItG0Mk": {
    latitude: 36.065244,
    longitude: 136.221791,
    place: "南越前町河野地区の海",
  },
  "https://www.hbc.co.jp/info-cam/shinchitose.html": {
    latitude: 42.783915,
    longitude: 141.695934,
    place: "新千歳空港",
  },
  "https://www.youtube.com/watch?v=IQKJPxjnjUw": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "京都タワー",
  },
  "https://www.hbc.co.jp/info-cam/sekihoku.html": {
    latitude: 43.847128,
    longitude: 142.770459,
    place: "石北峠",
  },
  "https://www.hbc.co.jp/info-cam/nissyo.html": {
    latitude: 42.795439,
    longitude: 140.934532,
    place: "日勝峠9合目",
  },
  "https://www.youtube.com/watch?v=_AzhRg67CCk": {
    latitude: 43.061972,
    longitude: 141.354374,
    place: "藻岩山",
  },
  "https://www.youtube.com/watch?v=kYK9J6KNz0M": {
    latitude: 35.663935,
    longitude: 138.568379,
    place: "河口湖駅",
  },
  "https://www.youtube.com/watch?v=6yBclgTId0w": {
    latitude: 34.7752055,
    longitude: 138.0113284,
    place: "掛川城 天守閣",
  },
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000160": {
    latitude: 35.56126,
    longitude: 139.715987,
    place: "東京国際空港（羽田）1",
  },
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000153": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "大阪国際空港（伊丹）",
  },
  "https://www.youtube.com/watch?v=apog1DBabJg": {
    latitude: 34.784295,
    longitude: 135.400933,
    place: "大阪国際空港 (伊丹空港)",
  },
  "https://www.youtube.com/watch?v=0KMeH_vh0Bk": {
    latitude: 35.487499,
    longitude: 138.807857,
    place: "富士山",
  },
  "https://www.hrr.mlit.go.jp/kanazawa/bousai-info-ishikawa/bousai/camera/camera_jpeg/camera_frame.html?id=419": {
    latitude: 36.302669,
    longitude: 136.314685,
    place: "片山津海岸塩浜地区",
  },
  "https://www.youtube.com/watch?v=_a8mtGByV5M": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "大阪空港",
  },
  "https://www.madarao.jp/ski/live-camera": {
    latitude: 37.025265,
    longitude: 138.253485,
    place: "Madarrao mountain resort",
  },
  "https://www.pref.ehime.jp/dkanri/details.html?1_15": {
    latitude: 33.841646,
    longitude: 132.766103,
    place: "（国）319号（四国中央市新宮町馬立）",
  },
  "https://www.pref.ehime.jp/dkanri/details.html?1_13": {
    latitude: 33.841646,
    longitude: 132.766103,
    place: "法皇トンネル（金砂町平野山側）",
  },
  "https://www.youtube.com/watch?v=aT3saBHTTyE": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "東本願寺",
  },
  "https://www.youtube.com/watch?v=x_QaChqiMjk": {
    latitude: 34.661759,
    longitude: 133.934894,
    place: "湯原温泉",
  },
  "https://www.youtube.com/watch?v=KSMtPlNaoMM": {
    latitude: 35.4652514,
    longitude: 135.3332283,
    place: "舞鶴市 五老ヶ岳",
  },
  "https://www.youtube.com/watch?v=lTRrvWkNfEc": {
    latitude: 33.839157,
    longitude: 132.765556,
    place: "堀江海水浴場",
  },
  "https://www.youtube.com/watch?v=z3TH-h6UtsE": {
    latitude: 35.152211,
    longitude: 140.320868,
    place: "部原海岸",
  },
  "https://www.youtube.com/watch?v=02nSutIrF5w": {
    latitude: 35.9838448,
    longitude: 140.5193893,
    place: "鹿島灘",
  },
  "https://www.onsen-cafe.com/camera": {
    latitude: 36.589843,
    longitude: 138.841075,
    place: "四万ブルーの四万川",
  },
  "https://www.youtube.com/watch?v=4zuNIkJFlvU": {
    latitude: 33.839157,
    longitude: 132.765556,
    place: "堀江海水浴場",
  },
  "https://www.youtube.com/watch?v=jqtsC5BYlIk": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "嵯峨嵐山",
  },
  "https://www.youtube.com/watch?v=S6IkZhhwG4A": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "哲学の道",
  },
  "https://www.youtube.com/watch?v=pgqwfZj9HPY": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "伏見稲荷大社裏参道",
  },
  "https://www.youtube.com/watch?v=KHglGodzQ9g": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "北野天満宮前",
  },
  "https://www.youtube.com/watch?v=fi5ysei0Bv4": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "京都東山",
  },
  "https://www.youtube.com/watch?v=nOk4cd0kkp8": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "浅草寺の境内（本堂側）",
  },
  "https://www.youtube.com/watch?v=hBiBadOukZA": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "浅草寺の境内（雷門側）",
  },
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000158": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "関西国際空港",
  },
  "https://www.youtube.com/watch?v=Tjr2tG_Wg70": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "大阪国際空港（伊丹空港）",
  },
  "https://www.youtube.com/watch?v=jDCCynfjX9I": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "JR大阪駅 桜橋口タクシー乗場",
  },
  "https://www.youtube.com/watch?v=briBfx5IZbg": {
    latitude: 26.212365,
    longitude: 127.680975,
    place: "美浜タウンリゾート・アメリカンビレッジ",
  },
  "https://www.youtube.com/watch?v=WXtpkBMD9SI": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "目黒川",
  },
};

describe("catalog", () => {
  it("parses quotes and builds only viewable cameras", () => {
    expect(parseCsv('"a,b",c\n"1,2",3')).toEqual([{ "a,b": "1,2", c: "3" }]);
    const catalog = buildCatalog(csv, doors);
    expect(catalog.cameras).toHaveLength(1);
    expect(catalog.cameras[0].name).toBe("浪岡IC");
    expect(catalog.doors).toHaveLength(1);
  });

  it("hides a door when its page does not open and keeps the record", () => {
    const catalog = buildCatalog(csv, doors);
    const next = applyLinkChecks(catalog, [{ url: doors[0].pageUrl, status: 404 }]);
    expect(next.doors[0].hidden).toBe(true);
    expect(next.doors[0].name).toBe("ドラぷら東北");
  });

  it("shows a previously hidden record again when the page opens", () => {
    const hiddenDoor = { ...doors[0], hidden: true };
    const catalog = buildCatalog(csv, [hiddenDoor]);
    const next = applyLinkChecks(catalog, [{ url: hiddenDoor.pageUrl, status: 200 }]);
    expect(next.doors[0].hidden).toBe(false);
  });

  it("merges curated cameras without duplicating page URLs", () => {
    const catalog = buildCatalog(csv, doors);
    const existing = catalog.cameras[0];
    const extra = { ...existing, id: "curated:extra", name: "額外鏡頭", pageUrl: "https://example.jp/extra" };
    const duplicateFeed = { ...extra, id: "curated:duplicate", pageUrl: existing.pageUrl };
    const duplicateCurated = { ...extra, id: "curated:duplicate-again" };
    const next = withCuratedCameras(catalog, [duplicateFeed, extra, duplicateCurated]);

    expect(next.cameras.map((camera) => camera.pageUrl)).toEqual([existing.pageUrl, extra.pageUrl]);
  });

  it("contains the sourced overrides and maps the eighth-, tenth-, eleventh-, twelfth-, thirteenth-, fifteenth-, and sixteenth-batch records by full page URL", () => {
    expect(locationOverrides).toHaveLength(56);
    expect(new Set(locationOverrides.map((override) => override.pageUrl)).size).toBe(56);
    expect(locationOverrides.every((override) => {
      const pointLabelMatches = override.pointType === "official-camera-location"
        ? override.place.includes("國交省登錄相機點")
        : override.pointType === "official-observation-station-marker"
          ? override.place.includes("官方觀測站地圖標點")
          : override.place.includes("代表點");
      return pointLabelMatches && override.sources.length > 0;
    })).toBe(true);

    const eighthBatchExpected = [
      {
        pageUrl: "https://www.youtube.com/watch?v=ogfzNJJlEHo",
        latitude: 36.10922,
        longitude: 136.24478,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=htp23noMgRo",
        latitude: 35.825695,
        longitude: 136.202107,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=CIjhFpsN-3k",
        latitude: 36.2209117,
        longitude: 136.1358355,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=cG_-7ItG0Mk",
        latitude: 35.8261347,
        longitude: 136.0682191,
      },
    ];
    for (const expected of eighthBatchExpected) {
      expect(locationOverrides).toContainEqual(expect.objectContaining(expected));
    }
    const tenthBatchExpected = [
      { pageUrl: "https://www.hbc.co.jp/info-cam/shinchitose.html", latitude: 42.790486, longitude: 141.69934 },
      { pageUrl: "https://www.youtube.com/watch?v=IQKJPxjnjUw", latitude: 34.990208, longitude: 135.760712 },
      { pageUrl: "https://www.hbc.co.jp/info-cam/sekihoku.html", latitude: 43.65472, longitude: 143.16417 },
      { pageUrl: "https://www.hbc.co.jp/info-cam/nissyo.html", latitude: 42.970038, longitude: 142.755004 },
      { pageUrl: "https://www.youtube.com/watch?v=_AzhRg67CCk", latitude: 43.0222338, longitude: 141.3222712 },
    ];
    for (const expected of tenthBatchExpected) {
      expect(locationOverrides).toContainEqual(expect.objectContaining(expected));
    }
    expect(locationOverrides).toContainEqual(
      expect.objectContaining({
        pageUrl: "https://www.youtube.com/watch?v=kYK9J6KNz0M",
        latitude: 35.4988736,
        longitude: 138.768518,
        place: expect.stringContaining("富士観光開発本社ビル"),
        pointType: "facility-representative",
      }),
    );
    expect(locationOverrides).toContainEqual(
      expect.objectContaining({
        pageUrl: "https://www.youtube.com/watch?v=6yBclgTId0w",
        latitude: 34.7751871,
        longitude: 138.0139371,
        place: expect.stringContaining("掛川城天守閣"),
        pointType: "facility-representative",
      }),
    );
    expect(locationOverrides).toContainEqual(
      expect.objectContaining({
        pageUrl: "https://www.youtube.com/watch?v=HRPuSpah5Sw",
        latitude: 34.490033,
        longitude: 136.844942,
        place: expect.stringContaining("設施代表點"),
        pointType: "facility-representative",
      }),
    );
    for (const pageUrl of holdoutPageUrls) {
      expect(locationOverrides.map((override) => override.pageUrl)).not.toContain(pageUrl);
    }
  });

  it("applies only exact-URL overrides and preserves same-coordinate holdouts and every unrelated field", () => {
    const template = buildCatalog(csv, doors).cameras[0];
    const changed = locationOverrides.map((override, index) => ({
      ...template,
      id: `sourced:${index}`,
      pageUrl: override.pageUrl,
      latitude: 40.5,
      longitude: 130.5,
      place: "舊目錄位置",
    }));
    const untouched = holdoutPageUrls.map((pageUrl, index) => {
      const sharedPoint = sharedOldCoordinates.get(pageUrl);
      return {
        ...template,
        id: `holdout:${index}`,
        pageUrl,
        latitude: sharedPoint?.[0] ?? 42 + index,
        longitude: sharedPoint?.[1] ?? 132 + index,
        place: `待保留項目 ${index}`,
      };
    });
    const cameras = [...changed, ...untouched];
    const before = cameras.map((camera) => ({ ...camera }));
    const base = { ...buildCatalog(csv, doors), cameras };
    const next = withCameraLocationOverrides(base, locationOverrides);

    locationOverrides.forEach((override, index) => {
      expect(next.cameras[index]).toEqual({
        ...before[index],
        latitude: override.latitude,
        longitude: override.longitude,
        place: override.place,
      });
    });
    expect(next.cameras.slice(locationOverrides.length)).toEqual(before.slice(locationOverrides.length));
    expect(cameras).toEqual(before);
  });

  it("applies sourced locations after curated cameras are merged", () => {
    const override = locationOverrides.find(
      (candidate) => candidate.pageUrl === "https://www.youtube.com/watch?v=ogfzNJJlEHo",
    )!;
    const catalog = buildCatalog(csv, doors);
    const curatedCamera = {
      ...catalog.cameras[0],
      id: "curated:new-kuzuryu",
      name: "curated bridge feed",
      pageUrl: override.pageUrl,
      latitude: 36.06412,
      longitude: 136.219452,
      place: "舊 curated 標籤",
    };
    const merged = withCuratedCameras(catalog, [curatedCamera]);
    const next = withCameraLocationOverrides(merged, [override]);
    const updated = next.cameras.find((camera) => camera.pageUrl === override.pageUrl);

    expect(updated).toMatchObject({
      id: "curated:new-kuzuryu",
      name: "curated bridge feed",
      latitude: override.latitude,
      longitude: override.longitude,
      place: override.place,
    });
    expect(next.cameras.filter((camera) => camera.pageUrl === override.pageUrl)).toHaveLength(1);
    expect(next.doors).toEqual(catalog.doors);
  });

  it("applies the Toba Marine Terminal override to its exact curated YouTube record", () => {
    const override = locationOverrides.find(
      (candidate) => candidate.pageUrl === "https://www.youtube.com/watch?v=HRPuSpah5Sw",
    )!;
    const base = buildCatalog(csv, doors);
    const curatedTerminal = {
      ...base.cameras[0],
      id: "curated:youtube:HRPuSpah5Sw",
      name: "鳥羽マリンターミナル",
      pageUrl: override.pageUrl,
      latitude: 34.4901521,
      longitude: 136.8354437,
      place: "鳥羽マリンターミナル",
    };
    const merged = withCuratedCameras(base, [curatedTerminal]);
    const next = withCameraLocationOverrides(merged, [override]);
    const updated = next.cameras.find((camera) => camera.id === "curated:youtube:HRPuSpah5Sw");

    expect(updated).toMatchObject({
      pageUrl: override.pageUrl,
      latitude: 34.490033,
      longitude: 136.844942,
      place: override.place,
    });
    expect(next.cameras.filter((camera) => camera.id === "curated:youtube:HRPuSpah5Sw")).toHaveLength(1);
  });

  it("applies tenth-batch overrides to their exact feed and curated URLs", () => {
    const expected = [
      { pageUrl: "https://www.hbc.co.jp/info-cam/shinchitose.html", latitude: 42.790486, longitude: 141.69934 },
      { pageUrl: "https://www.youtube.com/watch?v=IQKJPxjnjUw", latitude: 34.990208, longitude: 135.760712 },
      { pageUrl: "https://www.hbc.co.jp/info-cam/sekihoku.html", latitude: 43.65472, longitude: 143.16417 },
      { pageUrl: "https://www.hbc.co.jp/info-cam/nissyo.html", latitude: 42.970038, longitude: 142.755004 },
      { pageUrl: "https://www.youtube.com/watch?v=_AzhRg67CCk", latitude: 43.0222338, longitude: 141.3222712 },
    ];
    const base = buildCatalog(csv, doors);
    const curated = expected.map((item, index) => ({
      ...base.cameras[0],
      id: `curated:tenth-batch:${index}`,
      name: `tenth batch ${index}`,
      pageUrl: item.pageUrl,
      latitude: 40.5,
      longitude: 130.5,
      place: "舊 pin",
    }));
    const merged = withCuratedCameras(base, curated);
    const selectedOverrides = locationOverrides.filter((override) => expected.some((item) => item.pageUrl === override.pageUrl));
    const next = withCameraLocationOverrides(merged, selectedOverrides);

    for (const item of expected) {
      const matches = next.cameras.filter((camera) => camera.pageUrl === item.pageUrl);
      expect(matches).toHaveLength(1);
      expect(matches[0]).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        place: expect.stringContaining("代表點"),
      });
    }
  });

  it("applies the twelfth-batch override to its exact curated camera ID", () => {
    const pageUrl = "https://www.youtube.com/watch?v=6yBclgTId0w";
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    const base = buildCatalog(csv, doors);
    const curatedCamera = {
      ...base.cameras[0],
      id: "curated:youtube:6yBclgTId0w",
      name: "掛川城 天守閣",
      pageUrl,
      latitude: 34.7752055,
      longitude: 138.0113284,
      place: "掛川城 天守閣",
    };
    const merged = withCuratedCameras(base, [curatedCamera]);
    const next = withCameraLocationOverrides(merged, [override]);
    const updated = next.cameras.find((camera) => camera.id === "curated:youtube:6yBclgTId0w");

    expect(updated).toMatchObject({
      id: "curated:youtube:6yBclgTId0w",
      pageUrl,
      latitude: 34.7751871,
      longitude: 138.0139371,
      place: override.place,
    });
    expect(next.cameras.filter((camera) => camera.id === "curated:youtube:6yBclgTId0w")).toHaveLength(1);
  });

  it("applies the thirteenth-batch official camera point to only the exact ID 419 page URL", () => {
    const pageUrl = "https://www.hrr.mlit.go.jp/kanazawa/bousai-info-ishikawa/bousai/camera/camera_jpeg/camera_frame.html?id=419";
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    const base = buildCatalog(csv, doors);
    const original = {
      ...base.cameras[0],
      id: "36.302669,136.314685:国土交通省　片山津海岸塩浜地区",
      name: "国土交通省　片山津海岸塩浜地区",
      pageUrl,
      latitude: 36.302669,
      longitude: 136.314685,
      place: "片山津海岸塩浜地区",
    };
    const sameNameDifferentUrl = { ...original, id: "other-record", pageUrl: `${pageUrl}&variant=other` };
    const merged = withCuratedCameras(base, [original, sameNameDifferentUrl]);
    const next = withCameraLocationOverrides(merged, [override]);
    const updated = next.cameras.find((camera) => camera.id === original.id);
    const untouched = next.cameras.find((camera) => camera.id === "other-record");

    expect(override).toMatchObject({
      latitude: 36.3588889,
      longitude: 136.3341667,
      place: expect.stringContaining("國交省登錄相機點"),
      pointType: "official-camera-location",
    });
    expect(updated).toMatchObject({ pageUrl, latitude: 36.3588889, longitude: 136.3341667, place: override.place });
    expect(untouched).toMatchObject({ latitude: 36.302669, longitude: 136.314685, place: "片山津海岸塩浜地区" });
  });

  it("updates only the exact 元祖 Itami video URL and preserves same-pin private videos", () => {
    const pageUrl = "https://www.youtube.com/watch?v=_a8mtGByV5M";
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    const base = buildCatalog(csv, doors);
    const original = {
      ...base.cameras[0],
      id: "34.686394,135.519994:元祖 大阪空港ライブカメラ - YouTube",
      name: "元祖 大阪空港ライブカメラ - YouTube",
      pageUrl,
      latitude: 34.686394,
      longitude: 135.519994,
      place: "大阪空港",
    };
    const held = [
      {
        id: "34.686394,135.519994:大阪空港ライブカメラ - YouTube",
        name: "大阪空港ライブカメラ - YouTube",
        pageUrl: "https://www.youtube.com/watch?v=0C2EK3VUdLw",
      },
      {
        id: "34.686394,135.519994:大阪空港ライブカメラ裏 - YouTube",
        name: "大阪空港ライブカメラ裏 - YouTube",
        pageUrl: "https://www.youtube.com/watch?v=MPVW-vMigkI",
      },
    ].map((record) => ({ ...original, ...record }));
    const merged = withCuratedCameras(base, [original, ...held]);
    const next = withCameraLocationOverrides(merged, [override]);
    const updated = next.cameras.find((camera) => camera.id === original.id);

    expect(override).toMatchObject({
      latitude: 34.784444,
      longitude: 135.439167,
      place: expect.stringContaining("設施代表點"),
      pointType: "facility-representative",
    });
    expect(updated).toMatchObject({ pageUrl, latitude: 34.784444, longitude: 135.439167, place: override.place });
    for (const record of held) {
      expect(next.cameras.find((camera) => camera.id === record.id)).toMatchObject({
        pageUrl: record.pageUrl,
        latitude: 34.686394,
        longitude: 135.519994,
        place: "大阪空港",
      });
    }
  });

  it("uses only the exact Madarao official live-camera URL for its resort representative point", () => {
    const pageUrl = "https://www.madarao.jp/ski/live-camera";
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    const base = buildCatalog(csv, doors);
    const original = {
      ...base.cameras[0],
      id: "37.025265,138.253485:Madarao mountain resort ライブカメラ",
      name: "Madarao mountain resort ライブカメラ",
      pageUrl,
      latitude: 37.025265,
      longitude: 138.253485,
      place: "Madarrao mountain resort",
    };
    const otherUrl = { ...original, id: "other-madarao-record", pageUrl: `${pageUrl}?variant=other` };
    const merged = withCuratedCameras(base, [original, otherUrl]);
    const next = withCameraLocationOverrides(merged, [override]);

    expect(override).toMatchObject({
      latitude: 36.8525311,
      longitude: 138.2895684,
      place: expect.stringContaining("設施代表點"),
      pointType: "facility-representative",
    });
    expect(next.cameras.find((camera) => camera.id === original.id)).toMatchObject({
      pageUrl,
      latitude: 36.8525311,
      longitude: 138.2895684,
      place: override.place,
    });
    expect(next.cameras.find((camera) => camera.id === "other-madarao-record")).toMatchObject({
      latitude: 37.025265,
      longitude: 138.253485,
      place: "Madarrao mountain resort",
    });
  });

  it("maps Ehime official station markers independently by the exact 1_15 and 1_13 detail URLs", () => {
    const expected = [
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?1_15",
        latitude: 33.96428,
        longitude: 133.62307,
      },
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?1_13",
        latitude: 33.93636,
        longitude: 133.53059,
      },
    ];
    const base = buildCatalog(csv, doors);
    const records = expected.map((item, index) => ({
      ...base.cameras[0],
      id: `ehime:${index}`,
      name: `Ehime station ${index}`,
      pageUrl: item.pageUrl,
      latitude: 33.841646,
      longitude: 132.766103,
      place: "舊共用 pin",
    }));
    const otherVariant = {
      ...records[1],
      id: "ehime:1_13-other-variant",
      pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?1_13&variant=other",
    };
    const merged = withCuratedCameras(base, [...records, otherVariant]);
    const selectedOverrides = locationOverrides.filter((override) =>
      expected.some((item) => item.pageUrl === override.pageUrl),
    );
    const next = withCameraLocationOverrides(merged, selectedOverrides);

    for (const item of expected) {
      const override = selectedOverrides.find((candidate) => candidate.pageUrl === item.pageUrl)!;
      expect(override).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        pointType: "official-observation-station-marker",
        place: expect.stringContaining("官方觀測站地圖標點"),
      });
      expect(next.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        place: override.place,
      });
    }
    expect(next.cameras.find((camera) => camera.pageUrl === otherVariant.pageUrl)).toMatchObject({
      latitude: 33.841646,
      longitude: 132.766103,
      place: "舊共用 pin",
    });
  });

  it("moves only the Morishin Saburo Higashi Honganji rooftop URL and leaves the same-pin weather camera", () => {
    const pageUrl = "https://www.youtube.com/watch?v=aT3saBHTTyE";
    const samePinUrl = "https://www.youtube.com/watch?v=HxXavkLizWM";
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    const base = buildCatalog(csv, doors);
    const original = {
      ...base.cameras[0],
      id: "35.021279,135.755635:🔴🎥【LIVE】京都ライブカメラ 東本願寺 (KYOTO JAPAN LIVE CAMERA) 森信三郎商舗から生中継 即時影像 livecam　#nhk紅白歌合戦 #Ado #聖地 - YouTube",
      name: "🔴🎥【LIVE】京都ライブカメラ 東本願寺 (KYOTO JAPAN LIVE CAMERA) 森信三郎商舗から生中継 即時影像 livecam　#nhk紅白歌合戦 #Ado #聖地 - YouTube",
      pageUrl,
      latitude: 35.021279,
      longitude: 135.755635,
      place: "東本願寺",
      embedUrl: "https://www.youtube.com/embed/aT3saBHTTyE",
    };
    const samePin = {
      ...original,
      id: "35.021279,135.755635:4K Live Cam お天気カメラ 京都駅周辺　西の空　東本願寺 - YouTube",
      name: "4K Live Cam お天気カメラ 京都駅周辺　西の空　東本願寺 - YouTube",
      pageUrl: samePinUrl,
      embedUrl: "https://www.youtube.com/embed/HxXavkLizWM",
    };
    expect(override).toMatchObject({
      latitude: 34.990208,
      longitude: 135.760712,
      place: "森信三郎商舗（京都市下京区橘町78；店鋪地址代表點，非精確相機機位）",
      pointType: "facility-representative",
    });
    const next = withCameraLocationOverrides(withCuratedCameras(base, [original, samePin]), [override]);
    expect(next.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
      id: original.id,
      latitude: 34.990208,
      longitude: 135.760712,
      place: override.place,
      embedUrl: original.embedUrl,
    });
    expect(next.cameras.find((camera) => camera.pageUrl === samePinUrl)).toEqual(samePin);
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      expect(published.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
        id: original.id,
        latitude: 34.990208,
        longitude: 135.760712,
        place: override.place,
        embedUrl: original.embedUrl,
        mediaUrl: null,
      });
      expect(published.cameras.find((camera) => camera.pageUrl === samePinUrl)).toMatchObject({
        id: samePin.id,
        latitude: 35.021279,
        longitude: 135.755635,
        place: "東本願寺",
        embedUrl: samePin.embedUrl,
      });
    }
  });

  it("moves only the Kikunoyu Yubara hotel camera and leaves the same-pin neighbors", () => {
    const pageUrl = "https://www.youtube.com/watch?v=x_QaChqiMjk";
    const neighbors = [
      {
        pageUrl: "https://www.youtube.com/watch?v=PbqxYObjHms",
        id: "34.661759,133.934894:湯原温泉お天気ライブカメラ　青空・雨　岡山県真庭市 - YouTube",
        place: "湯原温泉",
        embedUrl: "https://www.youtube.com/embed/PbqxYObjHms",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=G61diEmt1_A",
        id: "34.661759,133.934894:鶴山公園 - YouTube",
        place: "鶴山公園",
        embedUrl: "https://www.youtube.com/embed/G61diEmt1_A",
      },
      {
        pageUrl: "https://www.ibukinosato.co.jp/gelande/index.php",
        id: "34.661759,133.934894:いぶきの里スキー場 | 本日のゲレンデ",
        place: "いぶきの里スキー場",
        embedUrl: null,
      },
    ];
    const override = locationOverrides.find((candidate) => candidate.pageUrl === pageUrl)!;
    expect(override).toMatchObject({
      latitude: 35.2031926,
      longitude: 133.7310836,
      place: "湯原国際観光ホテル菊之湯（設施代表點；獨立目錄指為機位設施，非精確相機安裝點）",
      pointType: "facility-representative",
    });
    const base = buildCatalog(csv, doors);
    const original = {
      ...base.cameras[0],
      id: "34.661759,133.934894:湯原温泉ライブカメラ　砂湯手前・湯原国際観光ホテル菊之湯の対岸にある毘沙門天・伏見稲荷の桜並木　岡山県真庭市 - YouTube",
      pageUrl,
      latitude: 34.661759,
      longitude: 133.934894,
      place: "湯原温泉",
      embedUrl: "https://www.youtube.com/embed/x_QaChqiMjk",
      mediaUrl: null,
    };
    const held = neighbors.map((neighbor) => ({ ...original, ...neighbor, latitude: 34.661759, longitude: 133.934894 }));
    const next = withCameraLocationOverrides(withCuratedCameras(base, [original, ...held]), [override]);
    expect(next.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
      id: original.id,
      latitude: 35.2031926,
      longitude: 133.7310836,
      place: override.place,
      embedUrl: original.embedUrl,
      mediaUrl: null,
    });
    for (const neighbor of held) {
      expect(next.cameras.find((camera) => camera.pageUrl === neighbor.pageUrl)).toEqual(neighbor);
    }
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      expect(published.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
        id: original.id,
        latitude: 35.2031926,
        longitude: 133.7310836,
        place: override.place,
        embedUrl: original.embedUrl,
        mediaUrl: null,
      });
      for (const neighbor of neighbors) {
        expect(published.cameras.find((camera) => camera.pageUrl === neighbor.pageUrl)).toMatchObject({
          id: neighbor.id,
          latitude: 34.661759,
          longitude: 133.934894,
          place: neighbor.place,
        });
      }
    }
  });

  it("moves the Goro Sky Tower and Horie right-side cameras onto facility representative points and leaves the shared pin", () => {
    const goroUrl = "https://www.youtube.com/watch?v=KSMtPlNaoMM";
    const rightUrl = "https://www.youtube.com/watch?v=lTRrvWkNfEc";
    const leftUrl = "https://www.youtube.com/watch?v=8x2ugNQVZNo";
    const goroPlace = "五老スカイタワー（塔樓／咖啡廳設施代表點；非精確相機 GPS）";
    const horiePlace = "堀江 Marine House（設施代表點；非精確相機安裝點）";
    const neighbors = [
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?3_2",
        id: "33.839157,132.765556:えひめの道ライブカメラ(水ヶ峠トンネル(今治市側))",
        place: "水ヶ峠トンネル(今治市側)",
        embedUrl: null,
      },
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?4_1",
        id: "33.839157,132.765556:えひめの道ライブカメラ(水ヶ峠トンネル(松山市側))",
        place: "水ヶ峠トンネル(松山市側)",
        embedUrl: null,
      },
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?4_24",
        id: "33.839157,132.765556:えひめの道ライブカメラ(（国）440号（松山市久谷町）)",
        place: "（国）440号（松山市久谷町）",
        embedUrl: null,
      },
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?4_26",
        id: "33.839157,132.765556:えひめの道ライブカメラ(（一）湯山北条線JRアンダー東側)",
        place: "（一）湯山北条線JRアンダー東側",
        embedUrl: null,
      },
      {
        pageUrl: "https://www.pref.ehime.jp/dkanri/details.html?4_25",
        id: "33.839157,132.765556:えひめの道ライブカメラ(（一）湯山北条線JRアンダー西側)",
        place: "（一）湯山北条線JRアンダー西側",
        embedUrl: null,
      },
    ];
    const goro = locationOverrides.find((candidate) => candidate.pageUrl === goroUrl)!;
    const right = locationOverrides.find((candidate) => candidate.pageUrl === rightUrl)!;
    const left = locationOverrides.find((candidate) => candidate.pageUrl === leftUrl)!;
    expect(goro).toMatchObject({
      latitude: 35.464806,
      longitude: 135.343583,
      place: goroPlace,
      pointType: "facility-representative",
      sources: expect.arrayContaining(["https://ja.wikipedia.org/wiki/五老スカイタワー", "https://goro-sky.jp/"]),
    });
    expect(right).toMatchObject({
      latitude: 33.90337,
      longitude: 132.74099,
      place: horiePlace,
      pointType: "facility-representative",
    });
    expect(left).toMatchObject({ latitude: 33.90337, longitude: 132.74099, place: horiePlace });
    const base = buildCatalog(csv, doors);
    const goroCamera = {
      ...base.cameras[0],
      id: "curated:youtube:KSMtPlNaoMM",
      name: "舞鶴市 五老ヶ岳",
      pageUrl: goroUrl,
      latitude: 35.4652514,
      longitude: 135.3332283,
      place: "舞鶴市 五老ヶ岳",
      embedUrl: "https://www.youtube.com/embed/KSMtPlNaoMM",
      mediaUrl: null,
    };
    const rightCamera = {
      ...base.cameras[0],
      id: "33.839157,132.765556:堀江マリンハウス　右海面2Kライブカメラ Live Camera - YouTube",
      name: "堀江マリンハウス　右海面2Kライブカメラ Live Camera - YouTube",
      pageUrl: rightUrl,
      latitude: 33.839157,
      longitude: 132.765556,
      place: "堀江海水浴場",
      embedUrl: "https://www.youtube.com/embed/lTRrvWkNfEc",
      mediaUrl: null,
    };
    const held = neighbors.map((neighbor) => ({
      ...rightCamera,
      ...neighbor,
      latitude: 33.839157,
      longitude: 132.765556,
    }));
    const next = withCameraLocationOverrides(withCuratedCameras(base, [goroCamera, rightCamera, ...held]), [goro, right]);
    expect(next.cameras.find((camera) => camera.pageUrl === goroUrl)).toMatchObject({
      id: goroCamera.id,
      name: goroCamera.name,
      latitude: 35.464806,
      longitude: 135.343583,
      place: goroPlace,
      embedUrl: goroCamera.embedUrl,
      mediaUrl: null,
    });
    expect(next.cameras.find((camera) => camera.pageUrl === rightUrl)).toMatchObject({
      id: rightCamera.id,
      latitude: 33.90337,
      longitude: 132.74099,
      place: horiePlace,
      embedUrl: rightCamera.embedUrl,
      mediaUrl: null,
    });
    for (const neighbor of held) {
      expect(next.cameras.find((camera) => camera.pageUrl === neighbor.pageUrl)).toEqual(neighbor);
    }
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      expect(published.cameras.find((camera) => camera.pageUrl === goroUrl)).toMatchObject({
        id: goroCamera.id,
        name: goroCamera.name,
        latitude: 35.464806,
        longitude: 135.343583,
        place: goroPlace,
        embedUrl: goroCamera.embedUrl,
        mediaUrl: null,
      });
      expect(published.cameras.find((camera) => camera.pageUrl === rightUrl)).toMatchObject({
        id: rightCamera.id,
        latitude: 33.90337,
        longitude: 132.74099,
        place: horiePlace,
        embedUrl: rightCamera.embedUrl,
        mediaUrl: null,
      });
      expect(published.cameras.find((camera) => camera.pageUrl === leftUrl)).toMatchObject({
        id: "33.839157,132.765556:堀江マリンハウス　左海面2Kライブカメラ Live Camera - YouTube",
        latitude: 33.90337,
        longitude: 132.74099,
        place: horiePlace,
      });
      for (const neighbor of neighbors) {
        expect(published.cameras.find((camera) => camera.pageUrl === neighbor.pageUrl)).toMatchObject({
          id: neighbor.id,
          latitude: 33.839157,
          longitude: 132.765556,
          place: neighbor.place,
        });
      }
    }
  });

  it("moves Sunset Town, Hasaki, Kashiwaya Cafe, and the third Horie camera without touching their neighbors", () => {
    const expected = [
      {
        pageUrl: "https://www.youtube.com/watch?v=z3TH-h6UtsE",
        id: "35.152211,140.320868:部原海岸ライブカメラ（千葉県勝浦市部原） - YouTube",
        latitude: 35.1686509,
        longitude: 140.3367054,
        place: "サンセットタウン（部原；設施代表點；非精確相機安裝點）",
        oldLatitude: 35.152211,
        oldLongitude: 140.320868,
        oldPlace: "部原海岸",
        embedUrl: "https://www.youtube.com/embed/z3TH-h6UtsE",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=02nSutIrF5w",
        id: "curated:youtube:02nSutIrF5w",
        name: "鹿島灘",
        latitude: 35.840165,
        longitude: 140.760979,
        place: "波崎海洋研究施設（設施代表點；非精確相機安裝點）",
        oldLatitude: 35.9838448,
        oldLongitude: 140.5193893,
        oldPlace: "鹿島灘",
        embedUrl: "https://www.youtube.com/embed/02nSutIrF5w",
        hidden: false,
      },
      {
        pageUrl: "https://www.onsen-cafe.com/camera",
        id: "36.589843,138.841075:四万温泉 柏屋カフェ周辺（新湯地区、桐木平商店街）のライブ映像",
        latitude: 36.6839134,
        longitude: 138.7763197,
        place: "四万温泉柏屋カフェ（設施代表點；非精確相機安裝點）",
        oldLatitude: 36.589843,
        oldLongitude: 138.841075,
        oldPlace: "四万ブルーの四万川",
        embedUrl: null,
        hidden: true,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=4zuNIkJFlvU",
        id: "33.839157,132.765556:カメラ操作ができます、 夕日3月～10月 が見える堀江マリンハウスライブカメラ You can operate the camera Japan Beach Live Cam - YouTube",
        latitude: 33.90337,
        longitude: 132.74099,
        place: "堀江 Marine House（設施代表點；非精確相機安裝點）",
        oldLatitude: 33.839157,
        oldLongitude: 132.765556,
        oldPlace: "堀江海水浴場",
        embedUrl: "https://www.youtube.com/embed/4zuNIkJFlvU",
        hidden: false,
      },
    ];
    const ryokan = {
      pageUrl: "https://www.kashiwaya.org/live/",
      id: "36.589843,138.841075:ライブカメラ | 群馬 四万温泉柏屋旅館【公式サイト】",
      place: "四万温泉柏屋旅館",
      latitude: 36.589843,
      longitude: 138.841075,
      hidden: true,
    };
    const ehimeRoads = [
      ["https://www.pref.ehime.jp/dkanri/details.html?3_2", "33.839157,132.765556:えひめの道ライブカメラ(水ヶ峠トンネル(今治市側))", "水ヶ峠トンネル(今治市側)"],
      ["https://www.pref.ehime.jp/dkanri/details.html?4_1", "33.839157,132.765556:えひめの道ライブカメラ(水ヶ峠トンネル(松山市側))", "水ヶ峠トンネル(松山市側)"],
      ["https://www.pref.ehime.jp/dkanri/details.html?4_24", "33.839157,132.765556:えひめの道ライブカメラ(（国）440号（松山市久谷町）)", "（国）440号（松山市久谷町）"],
      ["https://www.pref.ehime.jp/dkanri/details.html?4_26", "33.839157,132.765556:えひめの道ライブカメラ(（一）湯山北条線JRアンダー東側)", "（一）湯山北条線JRアンダー東側"],
      ["https://www.pref.ehime.jp/dkanri/details.html?4_25", "33.839157,132.765556:えひめの道ライブカメラ(（一）湯山北条線JRアンダー西側)", "（一）湯山北条線JRアンダー西側"],
    ] as const;
    const overrides = expected.map((item) => locationOverrides.find((candidate) => candidate.pageUrl === item.pageUrl)!);
    for (const [item, override] of expected.map((item, index) => [item, overrides[index]] as const)) {
      expect(override).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        pointType: "facility-representative",
      });
    }
    expect([overrides[0].latitude, overrides[0].longitude]).not.toEqual([35.165243, 140.332695]);
    expect([overrides[1].latitude, overrides[1].longitude]).not.toEqual([35.8401312, 140.7609667]);
    expect(locationOverrides.map((override) => override.pageUrl)).not.toContain(ryokan.pageUrl);
    const base = buildCatalog(csv, doors);
    const originals = expected.map((item) => ({
      ...base.cameras[0],
      id: item.id,
      name: item.name ?? item.oldPlace,
      pageUrl: item.pageUrl,
      latitude: item.oldLatitude,
      longitude: item.oldLongitude,
      place: item.oldPlace,
      embedUrl: item.embedUrl,
      mediaUrl: null,
      hidden: item.hidden,
    }));
    const ryokanCamera = {
      ...originals[2],
      id: ryokan.id,
      name: ryokan.place,
      pageUrl: ryokan.pageUrl,
      place: ryokan.place,
      hidden: true,
    };
    const next = withCameraLocationOverrides(withCuratedCameras(base, [...originals, ryokanCamera]), overrides);
    for (const [item, original] of expected.map((item, index) => [item, originals[index]] as const)) {
      expect(next.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
        id: original.id,
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        embedUrl: original.embedUrl,
        mediaUrl: null,
        hidden: item.hidden,
      });
    }
    expect(next.cameras.find((camera) => camera.pageUrl === ryokan.pageUrl)).toEqual(ryokanCamera);
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      for (const item of expected) {
        expect(published.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
          id: item.id,
          latitude: item.latitude,
          longitude: item.longitude,
          place: item.place,
          embedUrl: item.embedUrl,
          mediaUrl: null,
          hidden: item.hidden,
        });
      }
      expect(published.cameras.find((camera) => camera.pageUrl === ryokan.pageUrl)).toMatchObject(ryokan);
      for (const [pageUrl, id, place] of ehimeRoads) {
        expect(published.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
          id,
          latitude: 33.839157,
          longitude: 132.765556,
          place,
        });
      }
      for (const pageUrl of [
        "https://www.youtube.com/watch?v=8x2ugNQVZNo",
        "https://www.youtube.com/watch?v=lTRrvWkNfEc",
      ]) {
        expect(published.cameras.find((camera) => camera.pageUrl === pageUrl)).toMatchObject({
          latitude: 33.90337,
          longitude: 132.74099,
          place: "堀江 Marine House（設施代表點；非精確相機安裝點）",
        });
      }
    }
  });

  it("moves twelve shared-pin cameras onto subject representative points and leaves the other cameras on those pins", () => {
    const expected = [
      {
        pageUrl: "https://www.youtube.com/watch?v=jqtsC5BYlIk",
        id: "35.021279,135.755635:【LIVE】京都 嵯峨嵐山 渡月橋北詰ライブ中継カメラ（京都市観光協会公式）／Saga Arashiyama, Kyoto Live camera - YouTube",
        latitude: 35.012806,
        longitude: 135.677722,
        place: "渡月橋（橋梁主題代表點；非北詰相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q11561923",
        embedUrl: "https://www.youtube.com/embed/jqtsC5BYlIk",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=S6IkZhhwG4A",
        id: "35.021279,135.755635:【LIVE】京都 哲学の道ライブカメラ（京都市観光協会公式）／The Philosopher’s Path, Kyoto Live camera - YouTube",
        latitude: 35.02512778,
        longitude: 135.79616667,
        place: "哲学の道（步道主題代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/哲学の道",
        embedUrl: "https://www.youtube.com/embed/S6IkZhhwG4A",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=pgqwfZj9HPY",
        id: "35.021279,135.755635:【LIVE】京都 伏見稲荷大社付近 裏参道ライブ中継カメラ（京都市観光協会公式）／Fushimi Inari Taisha Shrine, Kyoto Live camera - YouTube",
        latitude: 34.96694444,
        longitude: 135.77305556,
        place: "伏見稲荷大社（神社代表點；標題為裏參道付近，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/伏見稲荷大社",
        embedUrl: "https://www.youtube.com/embed/pgqwfZj9HPY",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=KHglGodzQ9g",
        id: "35.021279,135.755635:【LIVE】京都 北野天満宮前付近ライブ中継カメラ（京都市観光協会公式）／Kitano Tenmangu Shrine, Kyoto Live camera - YouTube",
        latitude: 35.02919444,
        longitude: 135.735,
        place: "北野天満宮（神社代表點；標題為宮前付近，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/北野天満宮",
        embedUrl: "https://www.youtube.com/embed/KHglGodzQ9g",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=fi5ysei0Bv4",
        id: "35.021279,135.755635:【LIVE】 京都ライブカメラ 🍁 東山 清水寺ライブカメラ お天気 / Kiyomizu-dera Temple, Kyoto Live camera 24/7 - YouTube",
        latitude: 34.99483056,
        longitude: 135.78500278,
        place: "清水寺（寺院主題代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/清水寺",
        embedUrl: "https://www.youtube.com/embed/fi5ysei0Bv4",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=nOk4cd0kkp8",
        id: "35.689568,139.691717:浅草寺の境内（本堂側）Precincts of Sensoji Temple (to Main Hall) - YouTube",
        latitude: 35.71472222,
        longitude: 139.79675,
        place: "浅草寺（寺院代表點；本堂側畫面，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/浅草寺",
        embedUrl: "https://www.youtube.com/embed/nOk4cd0kkp8",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=hBiBadOukZA",
        id: "35.689568,139.691717:浅草寺の境内（雷門側）Precincts of Sensoji Temple (to Kaminarimon) - YouTube",
        latitude: 35.71472222,
        longitude: 139.79675,
        place: "浅草寺（寺院代表點；雷門側畫面，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/浅草寺",
        embedUrl: "https://www.youtube.com/embed/hBiBadOukZA",
      },
      {
        pageUrl: "https://weather.jal.co.jp/livecam/spot.html?camid=410000158",
        id: "34.686394,135.519994:JAL-天気情報（関西国際空港）",
        latitude: 34.43416667,
        longitude: 135.23277778,
        place: "関西国際空港（機場設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/関西国際空港",
        embedUrl: null,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Tjr2tG_Wg70",
        id: "34.686394,135.519994:【LIVE】大阪国際空港（伊丹空港）ライブカメラ　＠朝日新聞社格納庫 - YouTube",
        latitude: 34.784444,
        longitude: 135.439167,
        place: "大阪国際空港（既有伊丹機場代表點；非朝日新聞社格納庫屋頂 GPS）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/大阪国際空港",
        embedUrl: "https://www.youtube.com/embed/Tjr2tG_Wg70",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=jDCCynfjX9I",
        id: "34.686394,135.519994:〔LIVE〕JR大阪駅 桜橋口タクシー乗場ライブ中継カメラ（大阪タクシーセンター公式) /OsakaStation SakurabashiGate TaxiStation LiveCamera - YouTube",
        latitude: 34.70188889,
        longitude: 135.49497222,
        place: "大阪駅（車站代表點；非櫻橋口計程車乘車處柱位）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/大阪駅",
        embedUrl: "https://www.youtube.com/embed/jDCCynfjX9I",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=briBfx5IZbg",
        id: "26.212365,127.680975:【HD LIVE STREAM】 AMERICAN VILLAGE in Okinawa　沖縄ライブカメラ - YouTube",
        latitude: 26.31618278,
        longitude: 127.75666778,
        place: "美浜タウンリゾート・アメリカンビレッジ（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/美浜タウンリゾート・アメリカンビレッジ",
        embedUrl: "https://www.youtube.com/embed/briBfx5IZbg",
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=WXtpkBMD9SI",
        id: "35.689568,139.691717:(13) 【目黒川】船入場映像監視局[目黒区中目黒 1-8 (船入場調節池)] - YouTube",
        latitude: 35.642696,
        longitude: 139.702438,
        place: "目黒区中目黒一丁目８番（地址街區代表點；非監視局設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%9B%AE%E9%BB%92%E5%8C%BA%E4%B8%AD%E7%9B%AE%E9%BB%92%E4%B8%80%E4%B8%81%E7%9B%AE%EF%BC%98%E7%95%AA",
        embedUrl: "https://www.youtube.com/embed/WXtpkBMD9SI",
      },
    ];
    const itami = locationOverrides.find((override) => override.pageUrl === "https://weather.jal.co.jp/livecam/spot.html?camid=410000153")!;
    const ganso = locationOverrides.find((override) => override.pageUrl === "https://www.youtube.com/watch?v=_a8mtGByV5M")!;
    const hangar = expected.find((item) => item.pageUrl === "https://www.youtube.com/watch?v=Tjr2tG_Wg70")!;
    expect([hangar.latitude, hangar.longitude]).toEqual([itami.latitude, itami.longitude]);
    expect([hangar.latitude, hangar.longitude]).toEqual([ganso.latitude, ganso.longitude]);
    const overrides = expected.map((item) => locationOverrides.find((candidate) => candidate.pageUrl === item.pageUrl)!);
    for (const [item, override] of expected.map((item, index) => [item, overrides[index]] as const)) {
      expect(override).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        pointType: item.pointType,
      });
      expect(override.place).toContain("代表點");
      expect(override.place).toMatch(/非/);
      expect(override.sources).toContain(item.source);
    }
    const base = buildCatalog(csv, doors);
    const originals = expected.map((item) => ({
      ...base.cameras[0],
      id: item.id,
      pageUrl: item.pageUrl,
      latitude: approvedBatchOriginalLocations[item.pageUrl].latitude,
      longitude: approvedBatchOriginalLocations[item.pageUrl].longitude,
      place: approvedBatchOriginalLocations[item.pageUrl].place,
      embedUrl: item.embedUrl,
      mediaUrl: null,
    }));
    const next = withCameraLocationOverrides(withCuratedCameras(base, originals), overrides);
    for (const [item, original] of expected.map((item, index) => [item, originals[index]] as const)) {
      expect(next.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
        id: original.id,
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        embedUrl: original.embedUrl,
        mediaUrl: null,
      });
    }
    const unchanged = [
      { pageUrl: "https://www.youtube.com/watch?v=Kdvg84_mL8Q", id: "35.021279,135.755635:【LIVE CAMERA】#南丹 #紅葉峠展望台 #ライブカメラ #livecamera #nantan #momijitougetenboudai - YouTube", latitude: 35.021279, longitude: 135.755635, place: "【LIVE CAMERA】#南丹 #紅葉峠展望台 #ライブカメラ #livecamera #nantan #momijitougetenboudai - YouTube" },
      { pageUrl: "https://www.youtube.com/watch?v=MKMk5UqVLcc", id: "26.212365,127.680975:【LIVE】沖縄・石垣島（Ishigaki Island) Okinawa JAPAN｜RBC News - YouTube", latitude: 26.212365, longitude: 127.680975, place: "石垣島" },
      { pageUrl: "https://www.youtube.com/watch?v=-0wTh5KKSoE", id: "26.212365,127.680975:🔴【LIVE】那覇空港・瀬長島・沖縄ライブカメラ【海と飛行機の見えるステーキ専門店 ヨナーズガーデン】Okinawa Naha Airport Yonars Garden - YouTube", latitude: 26.212365, longitude: 127.680975, place: "瀬長島" },
      { pageUrl: "https://www.youtube.com/watch?v=0C2EK3VUdLw", id: "34.686394,135.519994:大阪空港ライブカメラ - YouTube", latitude: 34.686394, longitude: 135.519994, place: "大阪空港" },
      { pageUrl: "https://www.youtube.com/watch?v=MPVW-vMigkI", id: "34.686394,135.519994:大阪空港ライブカメラ裏 - YouTube", latitude: 34.686394, longitude: 135.519994, place: "大阪空港" },
      { pageUrl: "https://www.terrace.co.jp/busena/livecam/", id: "26.212365,127.680975:ライブカメラ | 【公式】ザ･ブセナテラス | 沖縄リゾートホテル", latitude: 26.212365, longitude: 127.680975, place: "ザ･ブセナテラス | 沖縄リゾートホテル" },
      { pageUrl: "https://www.kashiwaya.org/live/", id: "36.589843,138.841075:ライブカメラ | 群馬 四万温泉柏屋旅館【公式サイト】", latitude: 36.589843, longitude: 138.841075, place: "四万温泉柏屋旅館" },
      { pageUrl: "http://cam3.city.mima.lg.jp/#view", id: "34.065728,134.559484:【美馬市】観光サイト(穴吹川（二又の瀬）)", latitude: 34.065728, longitude: 134.559484, place: "穴吹川（二又の瀬）" },
      { pageUrl: "https://www.youtube.com/watch?v=vALZRyqT_Jg", id: "curated:youtube:vALZRyqT_Jg", latitude: 24.8055, longitude: 125.2812, place: "宮古島（島內概略位置）" },
      { pageUrl: "https://www.youtube.com/watch?v=a49pXas0L4M", id: "37.4076991,140.500067:三春滝桜 ライブカメラ 【2024.3.27～配信開始　4月10日満開】 - YouTube", latitude: 37.4076991, longitude: 140.500067, place: "三春滝桜" },
    ];
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      for (const item of expected) {
        expect(published.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
          id: item.id,
          latitude: item.latitude,
          longitude: item.longitude,
          place: item.place,
          embedUrl: item.embedUrl,
          mediaUrl: null,
          hidden: false,
        });
      }
      for (const item of unchanged) {
        expect(published.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject(item);
      }
      const at = (latitude: number, longitude: number) =>
        published.cameras.filter((camera) => camera.latitude === latitude && camera.longitude === longitude);
      expect(at(35.021279, 135.755635)).toHaveLength(30);
      expect(at(35.689568, 139.691717)).toHaveLength(26);
      expect(at(34.686394, 135.519994)).toHaveLength(10);
      expect(at(26.212365, 127.680975)).toHaveLength(5);
      const ehime = published.cameras.filter((camera) => camera.id.includes("えひめの道") || camera.name.includes("えひめの道"));
      const movedEhime = new Set([
        "https://www.pref.ehime.jp/dkanri/details.html?1_15",
        "https://www.pref.ehime.jp/dkanri/details.html?1_13",
      ]);
      const sharedEhime = ehime.filter((camera) => !movedEhime.has(camera.pageUrl));
      expect(sharedEhime.filter((camera) => camera.latitude === 33.841646 && camera.longitude === 132.766103)).toHaveLength(45);
      expect(sharedEhime.filter((camera) => camera.latitude === 33.839157 && camera.longitude === 132.765556)).toHaveLength(5);
      expect(sharedEhime.every((camera) => !locationOverrides.some((override) => override.pageUrl === camera.pageUrl))).toBe(true);
    }
  });

  it("reproduces both checked-in catalogs by changing only the 49 approved location corrections", () => {
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      const terminal = published.cameras.find((camera) => camera.id === "curated:youtube:HRPuSpah5Sw");
      expect(terminal?.pageUrl).toBe("https://www.youtube.com/watch?v=HRPuSpah5Sw");
      const prior = {
        ...published,
        cameras: published.cameras.map((camera) => {
          const oldLocation = approvedBatchOriginalLocations[camera.pageUrl];
          return oldLocation ? { ...camera, ...oldLocation } : camera;
        }),
      };
      const rebuilt = withCameraLocationOverrides(prior, locationOverrides);

      expect(rebuilt).toEqual(published);
      for (const pageUrl of holdoutPageUrls) {
        const beforeCamera = prior.cameras.find((camera) => camera.pageUrl === pageUrl);
        const afterCamera = rebuilt.cameras.find((camera) => camera.pageUrl === pageUrl);
        expect(beforeCamera).toBeDefined();
        expect(afterCamera).toEqual(beforeCamera);
      }
    }
  });

  it("rejects duplicate, missing, ambiguous, or invalid location overrides", () => {
    const override = locationOverrides[0];
    const template = buildCatalog(csv, doors).cameras[0];
    const matched = { ...template, pageUrl: override.pageUrl };
    const catalog = { ...buildCatalog(csv, doors), cameras: [matched] };

    expect(() => withCameraLocationOverrides(catalog, [override, override])).toThrow("Duplicate camera location override");
    expect(() => withCameraLocationOverrides(buildCatalog(csv, doors), [override])).toThrow("matched 0 catalog records");
    expect(() =>
      withCameraLocationOverrides({ ...catalog, cameras: [matched, { ...matched, id: "duplicate" }] }, [override]),
    ).toThrow("matched 2 catalog records");
    expect(() => withCameraLocationOverrides(catalog, [{ ...override, latitude: 51 }])).toThrow(
      "Invalid camera location override",
    );
  });
});
