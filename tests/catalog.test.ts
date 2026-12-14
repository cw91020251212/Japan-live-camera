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
const curatedCameras = JSON.parse(
  readFileSync(new URL("../data/curated-cameras.json", import.meta.url), "utf8"),
) as Parameters<typeof withCuratedCameras>[1];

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
  "https://www.youtube.com/watch?v=i5ZEjaFK-II", // 金澤站
  "https://www.youtube.com/watch?v=D67XXD7Wj7M", // 十勝帶廣機場
  "https://www.hbc.co.jp/info-cam/iwamizawa.html", // 第十批確認無誤
  "https://www.youtube.com/watch?v=v46k_f4bz_s", // 酒田市下安町／鳥海山，非河口湖站前
  // 福井市及福井站周邊的不同 ID；多筆沿用同一舊 pin，不能按座標批次改
  "https://www.youtube.com/watch?v=Y1tPPc61i2Q",
  "https://www.youtube.com/watch?v=k3lKNrqtSyE", // 足羽川・木田橋
  "https://www.youtube.com/watch?v=IrXQ8JID0Gs", // 福井站西口
  "https://www.youtube.com/watch?v=tHMEnSTnFd4",
  "https://www.youtube.com/watch?v=kOKevC8ajFg",
  "https://www.youtube.com/watch?v=kdTzzqRh4LQ",
  // 與第八批目標共享舊座標；西山公園已改到鯖江，其餘保持原樣
  "https://www.youtube.com/watch?v=acLJEotPVJc",
  "https://www.youtube.com/watch?v=ejnUvdMmcbk",
  // 其他第八批證據不足記錄
  "https://www.youtube.com/watch?v=r74OyneNmg8",
  // 第九批證據不足項目保持原樣；八幡浜港渡輪碼頭已另案改正
  "https://www.youtube.com/watch?v=9eFB6hE72Ro",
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
  // 用户明确指定的其他 holdout
  "https://www.youtube.com/watch?v=MPVW-vMigkI",
  "https://www.youtube.com/watch?v=8i9ltzhq80s",
  // 湯原溫泉與鶴山公園已改；いぶきの里仍留在舊 pin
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
  "https://www.youtube.com/watch?v=65mMpFTsYz0", // 攝津市府道19號
  "https://www.youtube.com/watch?v=VYTMxlcvEAM", // 向瀧
  "https://www.youtube.com/watch?v=sofT3B4sn2E", // 浜名大橋另一支
  "https://www.youtube.com/watch?v=6h1wjt49tYk", // 瀬戸大橋另一支
  "https://www.youtube.com/watch?v=aqXQI-SRigk", // 利尻前浜
  "https://www.youtube.com/watch?v=hEQioVpPGms", // 高山航空公園
  "https://www.youtube.com/watch?v=c2yEmi36pAc", // 高山航空公園２
];

const sharedOldCoordinates = new Map<string, [number, number]>([
  ["https://www.youtube.com/watch?v=Y1tPPc61i2Q", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=k3lKNrqtSyE", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=IrXQ8JID0Gs", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=tHMEnSTnFd4", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=kOKevC8ajFg", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=kdTzzqRh4LQ", [36.06412, 136.219452]],
  ["https://www.youtube.com/watch?v=acLJEotPVJc", [36.065244, 136.221791]],
  ["https://www.youtube.com/watch?v=ejnUvdMmcbk", [36.065244, 136.221791]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000161", [35.56126, 139.715987]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000151", [35.56126, 139.715987]],
  ["https://weather.jal.co.jp/livecam/spot.html?camid=410000150", [35.56126, 139.715987]],
  ["https://www.youtube.com/watch?v=mYhkthVZUhY", [35.56126, 139.715987]],
  ["https://www.youtube.com/watch?v=CUGaNl8iOWQ", [35.56126, 139.715987]],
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
  ["https://www.youtube.com/watch?v=65mMpFTsYz0", [34.686394, 135.519994]],
  ["https://www.youtube.com/watch?v=VYTMxlcvEAM", [38.22399, 139.48004]],
  ["https://www.youtube.com/watch?v=sofT3B4sn2E", [34.6820668, 137.6072804]],
  ["https://www.youtube.com/watch?v=6h1wjt49tYk", [34.3851381, 133.8139442]],
  ["https://www.youtube.com/watch?v=aqXQI-SRigk", [45.303062, 141.047717]],
  ["https://www.youtube.com/watch?v=hEQioVpPGms", [34.34016, 134.04339]],
  ["https://www.youtube.com/watch?v=c2yEmi36pAc", [34.34016, 134.04339]],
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
  "https://www.youtube.com/watch?v=wuC8wRvXock": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "錦市場",
  },
  "https://www.youtube.com/watch?v=Gxt3YCa2Phc": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "ねねの道",
  },
  "https://www.youtube.com/watch?v=D30itjKa2go": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "京都駅",
  },
  "https://www.youtube.com/watch?v=v9rQqa_VTEY": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "京都駅烏丸口タクシー乗り場",
  },
  "https://www.youtube.com/watch?v=CO_ZjH6N7RE": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "京都駅八条口タクシー乗り場",
  },
  "https://www.youtube.com/watch?v=HxXavkLizWM": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "東本願寺",
  },
  "https://www.youtube.com/watch?v=jp8YydpqWJA": {
    latitude: 35.021279,
    longitude: 135.755635,
    place: "笠置大橋",
  },
  "https://www.youtube.com/watch?v=slCbm8J9ngk": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "千鳥ケ淵",
  },
  "https://www.youtube.com/watch?v=Tz8NEpxF6zY": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "東京タワーと鉄道各線",
  },
  "https://www.youtube.com/watch?v=x_fHq3B_UP4": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "羽田空港 第2ターミナル",
  },
  "https://www.youtube.com/watch?v=bKVGdsMVuMA": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "築地",
  },
  "https://www.youtube.com/watch?v=kmo17mb5LvI": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "汐留",
  },
  "https://www.youtube.com/watch?v=gohVImssDo0": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "24/7 LIVE配信　東京 浅草 隅田川ライブカメラ - YouTube",
  },
  "https://www.youtube.com/watch?v=LVj4Pt1_q9I": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "神田川",
  },
  "https://www.youtube.com/watch?v=HkEzkeijlew": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "石神井川",
  },
  "https://www.youtube.com/watch?v=93DsB7VeJ-w": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "白子川",
  },
  "https://www.youtube.com/watch?v=ec8nY1JZ6zA": {
    latitude: 35.689568,
    longitude: 139.691717,
    place: "新河岸川",
  },
  "https://www.youtube.com/watch?v=Xtf16Aa2n3o": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "北新地本通　ダーリンビル",
  },
  "https://www.youtube.com/watch?v=Kuqke5LvI2Y": {
    latitude: 34.686394,
    longitude: 135.519994,
    place: "土佐堀川",
  },
  "https://www.youtube.com/watch?v=R9b_G-aE1Ns": {
    latitude: 26.212365,
    longitude: 127.680975,
    place: "ムーンビーチ",
  },
  "https://www.youtube.com/watch?v=prFHxkdE3GY": {
    latitude: 26.212365,
    longitude: 127.680975,
    place: "沖縄かりゆしビーチリゾート・オーシャンスパ",
  },
  "https://www.youtube.com/watch?v=2RUChKtPxaY": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "JR浜松駅　南口　(新幹線口）",
  },
  "https://www.youtube.com/watch?v=ZpeR0ra_YMY": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "鍛冶町通りスクランブル交差点",
  },
  "https://www.youtube.com/watch?v=ubM5PnMsacc": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "浜名湖",
  },
  "https://www.youtube.com/watch?v=CSJ-pbEj69o": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "はままつフラワーパーク",
  },
  "https://www.youtube.com/watch?v=ZCssl60VdY0": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "浜名湖ガーデンパーク",
  },
  "https://www.youtube.com/watch?v=uJChZdBiID8": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "熱海みのやホテルライブカメラ - YouTube",
  },
  "https://www.youtube.com/watch?v=boAL2Q_GXTg": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "天城高原ゴルフコース　ライブカメラ - YouTube",
  },
  "https://www.youtube.com/watch?v=CGShW4uABuQ": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "天城高原サービスセンター　公式ライブ配信 - YouTube",
  },
  "https://www.youtube.com/watch?v=BpEsd-iMRlw": {
    latitude: 34.976906,
    longitude: 138.383023,
    place: "あまぎスカイアドベンチャー　公式ライブ配信 - YouTube",
  },
  "https://www.youtube.com/watch?v=ElrK4VHP1V0": {
    latitude: 35.663935,
    longitude: 138.568379,
    place: "身延山",
  },
  "https://www.youtube.com/watch?v=EjAS_uzVXaI": {
    latitude: 35.663935,
    longitude: 138.568379,
    place: "身延山久遠寺",
  },
  "https://www.youtube.com/watch?v=_6nLps25Kws": {
    latitude: 35.663935,
    longitude: 138.568379,
    place: "富士山",
  },
  "https://www.fuefuki-kanko.jp/livecam/": {
    latitude: 35.663935,
    longitude: 138.568379,
    place: "富士山",
  },
  "https://www.youtube.com/watch?v=ipbHUjTeUIw": {
    latitude: 35.4982362,
    longitude: 138.6164056,
    place: "富士急行線 河口湖駅前",
  },
  "http://cam6.city.mima.lg.jp/live/index.html?Language=1&ViewMode=pull": {
    latitude: 34.065728,
    longitude: 134.559484,
    place: "うだつの町並み",
  },
  "https://www.city.mima.lg.jp/kanko/livecamera/": {
    latitude: 34.065728,
    longitude: 134.559484,
    place: "うだつの町並み",
  },
  "https://edelsnow.com/live_camera.php": {
    latitude: 36.719861,
    longitude: 139.698204,
    place: "エーデルワイススキーリゾート",
  },
  "https://weather.jal.co.jp/livecam/spot.html?camid=410000175": {
    latitude: 32.790374,
    longitude: 130.741134,
    place: "阿蘇くまもと空港",
  },
  "https://www.youtube.com/watch?v=Vsoox52rygw": {
    latitude: 36.065244,
    longitude: 136.221791,
    place: "西山公園",
  },
  "https://www.youtube.com/watch?v=X5Ew8btlVbQ": {
    latitude: 43.1907527,
    longitude: 140.994605,
    place: "小樽天狗山",
  },
  "https://www.youtube.com/watch?v=g-90E4BogV4": {
    latitude: 34.685231,
    longitude: 135.832883,
    place: "安倍文殊院",
  },
  "https://www.youtube.com/watch?v=0WMFElixNQ0": {
    latitude: 39.719929,
    longitude: 140.102512,
    place: "秋田空港",
  },
  "https://www.youtube.com/watch?v=Q6xrfvPbYkk": {
    latitude: 32.749601,
    longitude: 129.867969,
    place: "長崎空港",
  },
  "https://www.youtube.com/watch?v=ZYVfZpXO2_8": {
    latitude: 43.0639406,
    longitude: 141.347907,
    place: "ニセコビレッジ　(ザ・グリーンリーフ隣接コース)",
  },
  "https://www.youtube.com/watch?v=vaKOG2K-MVc": {
    latitude: 31.560185,
    longitude: 130.558141,
    place: "【４K LIVE】鹿児島より Ocean Hotel Iwato（屋上４Kカメラ) - YouTube",
  },
  "https://www.youtube.com/watch?v=LcTF-evTuZ0": {
    latitude: 31.560185,
    longitude: 130.558141,
    place: "大隅湖",
  },
  "https://www.youtube.com/watch?v=GgJ76QDmGEU": {
    latitude: 31.560185,
    longitude: 130.558141,
    place: "鹿屋体育大学 海洋スポーツセンター",
  },
  "https://www.youtube.com/watch?v=G61diEmt1_A": {
    latitude: 34.661759,
    longitude: 133.934894,
    place: "鶴山公園",
  },
  "https://www.youtube.com/watch?v=PbqxYObjHms": {
    latitude: 34.661759,
    longitude: 133.934894,
    place: "湯原温泉",
  },
  "https://www.youtube.com/watch?v=Roba3d8E1HM": {
    latitude: 35.431451,
    longitude: 133.250851,
    place: "足立美術館",
  },
  "https://www.youtube.com/watch?v=q4KnvTlsO7Y": {
    latitude: 39.886721,
    longitude: 139.8475,
    place: "寒風山回転展望台",
  },
  "https://www.youtube.com/watch?v=ak23Y7YxtEg": {
    latitude: 35.428136,
    longitude: 133.330939,
    place: "米子水鳥公園",
  },
  "https://www.youtube.com/watch?v=pzmULgVLlQo": {
    latitude: 36.862759,
    longitude: 136.797557,
    place: "今浜海岸",
  },
  "https://www.youtube.com/watch?v=2Hl_YCgM0g8": {
    latitude: 35.728959,
    longitude: 139.294046,
    place: "養沢川",
  },
  "https://www.youtube.com/watch?v=_tx5tWvV1EQ": {
    latitude: 37.01977,
    longitude: 140.121008,
    place: "ホテル森の風那須",
  },
  "https://www.youtube.com/watch?v=bAWueJBFcT0": {
    latitude: 45.303062,
    longitude: 141.047717,
    place: "利尻島",
  },
  "https://www.youtube.com/watch?v=XJ-o3WNR6Fk": {
    latitude: 33.841646,
    longitude: 132.766103,
    place: "八幡浜港フェリーターミナル",
  },
  "https://www.youtube.com/watch?v=TGxd6RJTLck": {
    latitude: 34.34016,
    longitude: 134.04339,
    place: "瀬戸大橋",
  },
  "https://www.terrace.co.jp/busena/livecam/": {
    latitude: 26.212365,
    longitude: 127.680975,
    place: "ザ･ブセナテラス | 沖縄リゾートホテル",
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

  it("replaces the stale CSV Takizakura stream by its stable record ID", () => {
    const id = "37.4076991,140.500067:三春滝桜 ライブカメラ 【2024.3.27～配信開始　4月10日満開】 - YouTube";
    const replacement = curatedCameras.find((camera) => camera.id === id);
    if (!replacement) throw new Error("Missing curated Takizakura replacement");
    const base = buildCatalog(csv, doors);
    const stale = {
      ...base.cameras[0],
      id,
      name: "三春滝桜 ライブカメラ 【2024.3.27～配信開始　4月10日満開】 - YouTube",
      place: "三春滝桜",
      pageUrl: "https://www.youtube.com/watch?v=a49pXas0L4M",
      embedUrl: "https://www.youtube.com/embed/a49pXas0L4M",
    };
    const next = withCuratedCameras({ ...base, cameras: [stale] }, [replacement]);

    expect(next.cameras).toHaveLength(1);
    expect(next.cameras[0]).toMatchObject({
      id,
      pageUrl: "https://www.youtube.com/watch?v=3iPNZyMhKv8",
      embedUrl: "https://www.youtube.com/embed/3iPNZyMhKv8",
      place: "三春滝桜",
      latitude: 37.4076991,
      longitude: 140.500067,
    });
  });

  it("records source-backed representative locations for Mima and OTV", () => {
    const mimaUrl = "http://cam3.city.mima.lg.jp/#view";
    const otvUrl = "https://www.youtube.com/watch?v=vALZRyqT_Jg";
    const mimaOverride = locationOverrides.find((override) => override.pageUrl === mimaUrl);
    const otvOverride = locationOverrides.find((override) => override.pageUrl === otvUrl);
    expect(mimaOverride).toBeDefined();
    expect(otvOverride).toBeDefined();
    if (!mimaOverride || !otvOverride) return;

    expect(mimaOverride).toMatchObject({
      latitude: 34.0245242,
      longitude: 134.1517232,
      place: "穴吹川（二又の瀬）観光駐車場（設施代表點；非精確相機安裝點）",
      pointType: "facility-representative",
    });
    expect(mimaOverride.sources).toContain("https://www.city.mima.lg.jp/kanko/map/list/11539.html");
    expect(mimaOverride.sources).toContain("https://mapfan.com/spots/SCAQQ,F66K,3PK");
    expect(otvOverride).toMatchObject({
      latitude: 24.805616,
      longitude: 125.274512,
      place: "ホテルアトールエメラルド宮古島（設施代表點；非精確相機安裝點）",
      pointType: "facility-representative",
    });
    expect(otvOverride.sources).toContain("https://hotelmiyakojima.jp/ライブカメラ/");
    expect(otvOverride.sources).toContain("https://www.navitime.co.jp/poi?spot=01140-RK8728");

    const base = buildCatalog(csv, doors);
    const mima = {
      ...base.cameras[0],
      id: "34.065728,134.559484:【美馬市】観光サイト(穴吹川（二又の瀬）)",
      pageUrl: mimaUrl,
    };
    const otv = curatedCameras.find((camera) => camera.pageUrl === otvUrl);
    if (!otv) throw new Error("Missing curated OTV camera");
    const next = withCameraLocationOverrides({ ...base, cameras: [mima, otv] }, [mimaOverride, otvOverride]);
    expect(next.cameras.find((camera) => camera.pageUrl === mimaUrl)).toMatchObject({
      latitude: 34.0245242,
      longitude: 134.1517232,
      place: mimaOverride.place,
    });
    expect(next.cameras.find((camera) => camera.pageUrl === otvUrl)).toMatchObject({
      latitude: 24.805616,
      longitude: 125.274512,
      place: otvOverride.place,
    });
  });

  it("maps the Busena Terrace camera to the hotel representative location", () => {
    const pageUrl = "https://www.terrace.co.jp/busena/livecam/";
    const override = locationOverrides.find((item) => item.pageUrl === pageUrl);
    expect(override).toBeDefined();
    if (!override) return;

    expect(override).toMatchObject({
      latitude: 26.540494,
      longitude: 127.935623,
      place: "ザ・ブセナテラス（設施代表點；非精確相機安裝點）",
      pointType: "facility-representative",
    });
    expect(override.sources).toContain("https://www.terrace.co.jp/busena/livecam/");
    expect(override.sources).toContain("https://livecam.asia/okinawa/nago/the-busena-terrace.html");
    expect(override.sources).toContain("https://www.navitime.co.jp/poi?spot=01140-RK5665");

    const base = buildCatalog(csv, doors);
    const camera = {
      ...base.cameras[0],
      id: "26.212365,127.680975:ライブカメラ | 【公式】ザ･ブセナテラス | 沖縄リゾートホテル",
      pageUrl,
      latitude: 26.212365,
      longitude: 127.680975,
    };
    const next = withCameraLocationOverrides({ ...base, cameras: [camera] }, [override]);
    expect(next.cameras[0]).toMatchObject({
      latitude: 26.540494,
      longitude: 127.935623,
      place: override.place,
    });
  });

  it("keeps the Niseko King Gondola curated ID aligned with its linked video", () => {
    const king = curatedCameras.find((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=taDZzy8yMTw");
    expect(king).toMatchObject({
      id: "curated:youtube:taDZzy8yMTw",
      pageUrl: "https://www.youtube.com/watch?v=taDZzy8yMTw",
      embedUrl: "https://www.youtube.com/embed/taDZzy8yMTw",
      latitude: 42.8642039,
      longitude: 140.7013423,
    });
  });

  it("publishes corrected locations and streams in both catalogs", () => {
    for (const catalogUrl of [
      new URL("../public/catalog.json", import.meta.url),
      new URL("../atlas/public/catalog.json", import.meta.url),
    ]) {
      const published = JSON.parse(readFileSync(catalogUrl, "utf8")) as Catalog;
      expect(published.cameras.find((camera) => camera.pageUrl === "http://cam3.city.mima.lg.jp/#view")).toMatchObject({
        id: "34.065728,134.559484:【美馬市】観光サイト(穴吹川（二又の瀬）)",
        latitude: 34.0245242,
        longitude: 134.1517232,
        place: "穴吹川（二又の瀬）観光駐車場（設施代表點；非精確相機安裝點）",
      });
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=vALZRyqT_Jg")).toMatchObject({
        id: "curated:youtube:vALZRyqT_Jg",
        latitude: 24.805616,
        longitude: 125.274512,
        place: "ホテルアトールエメラルド宮古島（設施代表點；非精確相機安裝點）",
      });
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.terrace.co.jp/busena/livecam/")).toMatchObject({
        latitude: 26.540494,
        longitude: 127.935623,
        place: "ザ・ブセナテラス（設施代表點；非精確相機安裝點）",
      });
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=taDZzy8yMTw")).toMatchObject({
        id: "curated:youtube:taDZzy8yMTw",
        latitude: 42.8642039,
        longitude: 140.7013423,
      });
      expect(published.cameras.find((camera) => camera.id === "37.4076991,140.500067:三春滝桜 ライブカメラ 【2024.3.27～配信開始　4月10日満開】 - YouTube")).toMatchObject({
        pageUrl: "https://www.youtube.com/watch?v=3iPNZyMhKv8",
        embedUrl: "https://www.youtube.com/embed/3iPNZyMhKv8",
        latitude: 37.4076991,
        longitude: 140.500067,
        place: "三春滝桜",
      });
      expect(published.cameras.filter((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=3iPNZyMhKv8")).toHaveLength(1);
      expect(published.cameras.some((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=a49pXas0L4M")).toBe(false);
    }
  });

  it("contains the sourced overrides and maps the eighth-, tenth-, eleventh-, twelfth-, thirteenth-, fifteenth-, and sixteenth-batch records by full page URL", () => {
    expect(locationOverrides).toHaveLength(118);
    expect(new Set(locationOverrides.map((override) => override.pageUrl)).size).toBe(118);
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

  it("applies the Morishin Saburo override only to its exact URL", () => {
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
        latitude: 34.99101667,
        longitude: 135.75845556,
        place: "東本願寺（設施代表點；寺院主題，非精確相機安裝點）",
        embedUrl: samePin.embedUrl,
      });
    }
  });

  it("applies the Kikunoyu override only to its exact URL", () => {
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
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.ibukinosato.co.jp/gelande/index.php")).toMatchObject({
        id: "34.661759,133.934894:いぶきの里スキー場 | 本日のゲレンデ",
        latitude: 34.661759,
        longitude: 133.934894,
        place: "いぶきの里スキー場",
      });
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=PbqxYObjHms")).toMatchObject({
        id: "34.661759,133.934894:湯原温泉お天気ライブカメラ　青空・雨　岡山県真庭市 - YouTube",
        latitude: 35.20111111,
        longitude: 133.73236111,
        place: "湯原温泉（地區代表點；溫泉區，非菊之湯飯店點）",
      });
      expect(published.cameras.find((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=G61diEmt1_A")).toMatchObject({
        id: "34.661759,133.934894:鶴山公園 - YouTube",
        latitude: 35.0628118,
        longitude: 134.005402,
        place: "津山城（鶴山公園）（設施代表點；非岡山城附近的舊 pin）",
      });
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
      { pageUrl: "https://www.kashiwaya.org/live/", id: "36.589843,138.841075:ライブカメラ | 群馬 四万温泉柏屋旅館【公式サイト】", latitude: 36.589843, longitude: 138.841075, place: "四万温泉柏屋旅館" },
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
      expect(at(35.021279, 135.755635)).toHaveLength(23);
      expect(at(35.689568, 139.691717)).toHaveLength(16);
      expect(at(34.686394, 135.519994)).toHaveLength(8);
      expect(at(26.212365, 127.680975)).toHaveLength(2);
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

  it("moves the confirmed mismatched cameras onto representative points and leaves shared-pin neighbors", () => {
    const expected = [
      {
        pageUrl: "https://www.youtube.com/watch?v=wuC8wRvXock",
        id: "35.021279,135.755635:【LIVE】京都 錦市場ライブ中継カメラ（京都市観光協会公式）／Nishiki Market, Kyoto Live camera - YouTube",
        latitude: 35.005,
        longitude: 135.765,
        place: "錦市場（地區代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E9%8C%A6%E5%B8%82%E5%A0%B4",
        embedUrl: "https://www.youtube.com/embed/wuC8wRvXock",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Gxt3YCa2Phc",
        id: "35.021279,135.755635:【LIVE】ねねの道ライブ中継カメラ（京都市観光協会公式）／Nene no michi(Nene Street), Kyoto Live camera - YouTube",
        latitude: 35.0005286,
        longitude: 135.77995,
        place: "ねねの道（東山區下河原町；地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E3%81%AD%E3%81%AD%E3%81%AE%E9%81%93%20%E6%9D%B1%E5%B1%B1%E5%8C%BA%E4%B8%8B%E6%B2%B3%E5%8E%9F%E7%94%BA",
        embedUrl: "https://www.youtube.com/embed/Gxt3YCa2Phc",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=D30itjKa2go",
        id: "35.021279,135.755635:【LIVE】🚅🇯🇵 京都駅 鉄道ライブカメラ JR東海 東海道新幹線カメラ 京都ライブカメラ ドクターイエローライブカメラ - YouTube",
        latitude: 34.98545833,
        longitude: 135.75775556,
        place: "京都駅（車站代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E4%BA%AC%E9%83%BD%E9%A7%85",
        embedUrl: "https://www.youtube.com/embed/D30itjKa2go",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=v9rQqa_VTEY",
        id: "35.021279,135.755635:【LIVE】京都駅前バス乗り場ライブカメラ（京都市観光協会公式）／Kyoto Station Bus Terminal, Kyoto Live camera - YouTube",
        latitude: 34.98545833,
        longitude: 135.75775556,
        place: "京都駅（車站代表點；標題為巴士乘車處、地點欄為烏丸口計程車乘車處，非該乘車處）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E4%BA%AC%E9%83%BD%E9%A7%85",
        embedUrl: "https://www.youtube.com/embed/v9rQqa_VTEY",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=CO_ZjH6N7RE",
        id: "35.021279,135.755635:【LIVE】京都駅八条口タクシー乗り場ライブ中継カメラ（京都市観光協会公式）／Kyoto Station Hachijo Taxi Staiotn, Kyoto Live camera - YouTube",
        latitude: 34.98545833,
        longitude: 135.75775556,
        place: "京都駅（車站代表點；非八條口計程車乘車處）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E4%BA%AC%E9%83%BD%E9%A7%85",
        embedUrl: "https://www.youtube.com/embed/CO_ZjH6N7RE",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=HxXavkLizWM",
        id: "35.021279,135.755635:4K Live Cam お天気カメラ 京都駅周辺　西の空　東本願寺 - YouTube",
        latitude: 34.99101667,
        longitude: 135.75845556,
        place: "東本願寺（設施代表點；寺院主題，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%9D%B1%E6%9C%AC%E9%A1%98%E5%AF%BA",
        embedUrl: "https://www.youtube.com/embed/HxXavkLizWM",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=jp8YydpqWJA",
        id: "35.021279,135.755635:【LIVE】笠置キャンプ場ライブカメラ／Kasagi campsite livecam - YouTube",
        latitude: 34.7590176,
        longitude: 135.9357301,
        place: "笠置キャンプ場（設施代表點；地點欄為笠置大橋，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E7%AC%A0%E7%BD%AE%E3%82%AD%E3%83%A3%E3%83%B3%E3%83%97%E5%A0%B4%20%E7%AC%A0%E7%BD%AE%E7%94%BA",
        embedUrl: "https://www.youtube.com/embed/jp8YydpqWJA",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=slCbm8J9ngk",
        id: "35.689568,139.691717:東京千鳥ヶ淵ライブカメラ - YouTube",
        latitude: 35.68979,
        longitude: 139.74871,
        place: "千鳥ヶ淵（地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q4204321",
        embedUrl: "https://www.youtube.com/embed/slCbm8J9ngk",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Tz8NEpxF6zY",
        id: "35.689568,139.691717:【東京タワー&鉄道ライブカメラ】東京 夜景 港区 六本木 Tokyo Tower & Railway Livecam | Live Camera | Japan |H.View Camera - YouTube",
        latitude: 35.65861111,
        longitude: 139.74555556,
        place: "東京タワー（設施代表點；塔體主題，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q183536",
        embedUrl: "https://www.youtube.com/embed/Tz8NEpxF6zY",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=x_fHq3B_UP4",
        id: "35.689568,139.691717:【ライブカメラ】羽田空港 \"T2\" HANEDA,Tokyo International Airport（日テレNEWS LIVE） - YouTube",
        latitude: 35.553333,
        longitude: 139.781111,
        place: "東京国際空港（設施代表點；與已發布羽田機場代表點相同，非第2航廈相機位置）",
        pointType: "facility-representative" as const,
        source: "https://tokyo-geo.or.jp/technical_note/bv/No49/4.html",
        embedUrl: "https://www.youtube.com/embed/x_fHq3B_UP4",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=bKVGdsMVuMA",
        id: "35.689568,139.691717:【LIVE】東京・築地ライブカメラ　湾岸やレインボーブリッジのある風景　 at Tsukiji, view of Tokyo waterfront and Rainbow bridge - YouTube",
        latitude: 35.664644,
        longitude: 139.770294,
        place: "築地（地區代表點；畫面朝向濱海，非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.wikidata.org/wiki/Q1201337",
        embedUrl: "https://www.youtube.com/embed/bKVGdsMVuMA",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=kmo17mb5LvI",
        id: "35.689568,139.691717:Tokyo Live Camera Ch1 [4K] 東京 汐留 鉄道 ライブカメラ - YouTube",
        latitude: 35.662778,
        longitude: 139.759847,
        place: "汐留（地區代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.wikidata.org/wiki/Q1185910",
        embedUrl: "https://www.youtube.com/embed/kmo17mb5LvI",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=gohVImssDo0",
        id: "35.689568,139.691717:24/7 LIVE配信　東京 浅草 隅田川ライブカメラ - YouTube",
        latitude: 35.7110975,
        longitude: 139.7990765,
        place: "浅草・隅田川テラス（花川戸一丁目；地址代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E9%9A%85%E7%94%B0%E5%B7%9D%E3%83%86%E3%83%A9%E3%82%B9%20%E6%B5%85%E8%8D%89%20%E8%8A%B1%E5%B7%9D%E6%88%B8",
        embedUrl: "https://www.youtube.com/embed/gohVImssDo0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=LVj4Pt1_q9I",
        id: "35.689568,139.691717:(13) 【神田川】番屋橋映像監視局［杉並区和泉4］ - YouTube",
        latitude: 35.680042,
        longitude: 139.653351,
        place: "杉並区和泉四丁目（地址代表點；非番屋橋設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%9D%89%E4%B8%A6%E5%8C%BA%E5%92%8C%E6%B3%89%E5%9B%9B%E4%B8%81%E7%9B%AE",
        embedUrl: "https://www.youtube.com/embed/LVj4Pt1_q9I",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=HkEzkeijlew",
        id: "35.689568,139.691717:【石神井川】加賀橋映像監視局［板橋区加賀1］ - YouTube",
        latitude: 35.755238,
        longitude: 139.718094,
        place: "板橋区加賀一丁目（地址代表點；非加賀橋設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%9D%BF%E6%A9%8B%E5%8C%BA%E5%8A%A0%E8%B3%80%E4%B8%80%E4%B8%81%E7%9B%AE",
        embedUrl: "https://www.youtube.com/embed/HkEzkeijlew",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=93DsB7VeJ-w",
        id: "35.689568,139.691717:【白子川】子安橋映像監視局［練馬区旭町3］ - YouTube",
        latitude: 35.775669,
        longitude: 139.626648,
        place: "練馬区旭町三丁目（地址代表點；非子安橋設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E7%B7%B4%E9%A6%AC%E5%8C%BA%E6%97%AD%E7%94%BA%E4%B8%89%E4%B8%81%E7%9B%AE",
        embedUrl: "https://www.youtube.com/embed/93DsB7VeJ-w",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ec8nY1JZ6zA",
        id: "35.689568,139.691717:【新河岸川】浮間橋映像監視局［北区浮間1］ - YouTube",
        latitude: 35.791016,
        longitude: 139.706329,
        place: "北区浮間一丁目（地址代表點；非浮間橋設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8C%97%E5%8C%BA%E6%B5%AE%E9%96%93%E4%B8%80%E4%B8%81%E7%9B%AE",
        embedUrl: "https://www.youtube.com/embed/ec8nY1JZ6zA",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Xtf16Aa2n3o",
        id: "34.686394,135.519994:【LIVE】 大阪　ライブカメラ　北新地本通　ダーリンビル - YouTube",
        latitude: 34.697067,
        longitude: 135.499649,
        place: "曽根崎新地一丁目7番12号（地址代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.kitashinchiyuki.com/",
        embedUrl: "https://www.youtube.com/embed/Xtf16Aa2n3o",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Kuqke5LvI2Y",
        id: "34.686394,135.519994:【LIVE】大阪・中之島ライブカメラ＠朝日新聞大阪本社 - YouTube",
        latitude: 34.691722,
        longitude: 135.491021,
        place: "中之島（地區代表點；島嶼範圍，非朝日大樓）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.wikidata.org/wiki/Q852067",
        embedUrl: "https://www.youtube.com/embed/Kuqke5LvI2Y",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=R9b_G-aE1Ns",
        id: "26.212365,127.680975:8131okichan　恩納村 ムーンビーチ 前兼久漁港 真栄田岬 ライブカメラ　Okinawa onna MoonBeach Live Camera - YouTube",
        latitude: 26.45111111,
        longitude: 127.803,
        place: "ムーンビーチ（地圖代表點；標題涵蓋三個視點，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E3%83%A0%E3%83%BC%E3%83%B3%E3%83%93%E3%83%BC%E3%83%81",
        embedUrl: "https://www.youtube.com/embed/R9b_G-aE1Ns",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=prFHxkdE3GY",
        id: "26.212365,127.680975:沖縄かりゆしビーチリゾート・オーシャンスパ ライブカメラ - YouTube",
        latitude: 26.515274,
        longitude: 127.924507,
        place: "恩納村名嘉真（地址代表點；名嘉真ヤーシ原2591-1一帶，非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%B2%96%E7%B8%84%E7%9C%8C%E5%9B%BD%E9%A0%AD%E9%83%A1%E6%81%A9%E7%B4%8D%E6%9D%91%E5%90%8D%E5%98%89%E7%9C%9F",
        embedUrl: "https://www.youtube.com/embed/prFHxkdE3GY",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=2RUChKtPxaY",
        id: "34.976906,138.383023:JR浜松駅南口（新幹線口）24時間ライブカメラ - YouTube",
        latitude: 34.703425,
        longitude: 137.73440278,
        place: "浜松駅（車站代表點；非南口精確機位）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B5%9C%E6%9D%BE%E9%A7%85",
        embedUrl: "https://www.youtube.com/embed/2RUChKtPxaY",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ZpeR0ra_YMY",
        id: "34.976906,138.383023:ザザシティ浜松　24時間ライブカメラ　（ワイド固定） - YouTube",
        latitude: 34.70480556,
        longitude: 137.72908333,
        place: "ザザシティ浜松（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E3%82%B6%E3%82%B6%E3%82%B7%E3%83%86%E3%82%A3%E6%B5%9C%E6%9D%BE",
        embedUrl: "https://www.youtube.com/embed/ZpeR0ra_YMY",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ubM5PnMsacc",
        id: "34.976906,138.383023:浜名湖 舞阪漁港 浜名大橋24hライブカメラ「魚あら」より配信 - YouTube",
        latitude: 34.67891667,
        longitude: 137.59752778,
        place: "浜名大橋（地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B5%9C%E5%90%8D%E5%A4%A7%E6%A9%8B",
        embedUrl: "https://www.youtube.com/embed/ubM5PnMsacc",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=CSJ-pbEj69o",
        id: "34.976906,138.383023:はままつフラワーパーク　ライブカメラ 24h配信中 - YouTube",
        latitude: 34.76305556,
        longitude: 137.63333333,
        place: "浜松市フラワーパーク（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B5%9C%E6%9D%BE%E5%B8%82%E3%83%95%E3%83%A9%E3%83%AF%E3%83%BC%E3%83%91%E3%83%BC%E3%82%AF",
        embedUrl: "https://www.youtube.com/embed/CSJ-pbEj69o",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ZCssl60VdY0",
        id: "34.976906,138.383023:浜名湖ガーデンパーク　ライブ24h配信　PTZカメラ - YouTube",
        latitude: 34.71341667,
        longitude: 137.59927778,
        place: "浜名湖ガーデンパーク（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B5%9C%E5%90%8D%E6%B9%96%E3%82%AC%E3%83%BC%E3%83%87%E3%83%B3%E3%83%91%E3%83%BC%E3%82%AF",
        embedUrl: "https://www.youtube.com/embed/ZCssl60VdY0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=uJChZdBiID8",
        id: "34.976906,138.383023:熱海みのやホテルライブカメラ - YouTube",
        latitude: 35.089844,
        longitude: 139.079437,
        place: "熱海市和田浜南町（地址代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E9%9D%99%E5%B2%A1%E7%9C%8C%E7%86%B1%E6%B5%B7%E5%B8%82%E5%92%8C%E7%94%B0%E6%B5%9C%E5%8D%97%E7%94%BA",
        embedUrl: "https://www.youtube.com/embed/uJChZdBiID8",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=boAL2Q_GXTg",
        id: "34.976906,138.383023:天城高原ゴルフコース　ライブカメラ - YouTube",
        latitude: 34.8716595,
        longitude: 139.0239347,
        place: "天城高原ゴルフコース（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E5%A4%A9%E5%9F%8E%E9%AB%98%E5%8E%9F%E3%82%B4%E3%83%AB%E3%83%95%E3%82%B3%E3%83%BC%E3%82%B9",
        embedUrl: "https://www.youtube.com/embed/boAL2Q_GXTg",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=CGShW4uABuQ",
        id: "34.976906,138.383023:天城高原サービスセンター　公式ライブ配信 - YouTube",
        latitude: 34.8925339,
        longitude: 139.0403397,
        place: "天城高原サービスセンター（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E5%A4%A9%E5%9F%8E%E9%AB%98%E5%8E%9F%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC",
        embedUrl: "https://www.youtube.com/embed/CGShW4uABuQ",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=BpEsd-iMRlw",
        id: "34.976906,138.383023:あまぎスカイアドベンチャー　公式ライブ配信 - YouTube",
        latitude: 34.8904493,
        longitude: 139.0301359,
        place: "あまぎスカイアドベンチャー（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E3%81%82%E3%81%BE%E3%81%8E%E3%82%B9%E3%82%AB%E3%82%A4%E3%82%A2%E3%83%89%E3%83%99%E3%83%B3%E3%83%81%E3%83%A3%E3%83%BC",
        embedUrl: "https://www.youtube.com/embed/BpEsd-iMRlw",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ElrK4VHP1V0",
        id: "35.663935,138.568379:ライブカメラ　身延山　三門前広場 - YouTube",
        latitude: 35.381921,
        longitude: 138.424843,
        place: "久遠寺（設施代表點；三門前廣場畫面，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q1516881",
        embedUrl: "https://www.youtube.com/embed/ElrK4VHP1V0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=EjAS_uzVXaI",
        id: "35.663935,138.568379:身延山久遠寺境内ライブカメラ LIVE Camera #身延山 #久遠寺 #ライブカメラ #livecam - YouTube",
        latitude: 35.381921,
        longitude: 138.424843,
        place: "久遠寺（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q1516881",
        embedUrl: "https://www.youtube.com/embed/EjAS_uzVXaI",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=_6nLps25Kws",
        id: "35.663935,138.568379:FUJIYAMAタワーライブカメラ／Live stream of Mt.Fuji from \"FUJIYAMA TOWER\" , Fuji-Q Highland - YouTube",
        latitude: 35.48763889,
        longitude: 138.77916944,
        place: "富士急ハイランド（設施代表點；FUJIYAMAタワー主題，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E5%AF%8C%E5%A3%AB%E6%80%A5%E3%83%8F%E3%82%A4%E3%83%A9%E3%83%B3%E3%83%89",
        embedUrl: "https://www.youtube.com/embed/_6nLps25Kws",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.fuefuki-kanko.jp/livecam/",
        id: "35.663935,138.568379:hujiyamaツインテラス・富士山ライブカメラ",
        latitude: 35.546605,
        longitude: 138.7318336,
        place: "FUJIYAMAツインテラス（ファースト）（設施代表點；觀景點，非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=FUJIYAMA%E3%83%84%E3%82%A4%E3%83%B3%E3%83%86%E3%83%A9%E3%82%B9",
        embedUrl: null,
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ipbHUjTeUIw",
        id: "curated:youtube:ipbHUjTeUIw",
        latitude: 35.49821667,
        longitude: 138.76863333,
        place: "河口湖駅（車站代表點；非精進的舊 pin）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B2%B3%E5%8F%A3%E6%B9%96%E9%A7%85",
        embedUrl: "https://www.youtube.com/embed/ipbHUjTeUIw",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "http://cam6.city.mima.lg.jp/live/index.html?Language=1&ViewMode=pull",
        id: "34.065728,134.559484:【美馬市】観光サイト(うだつの町並み①)",
        latitude: 34.06805278,
        longitude: 134.14659167,
        place: "脇町南町（地區代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.wikidata.org/wiki/Q11612173",
        embedUrl: null,
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.city.mima.lg.jp/kanko/livecamera/",
        id: "34.065728,134.559484:【美馬市】観光サイト(うだつの町並み②)",
        latitude: 34.06805278,
        longitude: 134.14659167,
        place: "脇町南町（地區代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://www.wikidata.org/wiki/Q11612173",
        embedUrl: null,
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://edelsnow.com/live_camera.php",
        id: "36.719861,139.698204:エーデルワイススキーリゾート",
        latitude: 36.92222222,
        longitude: 139.75,
        place: "エーデルワイススキーリゾート（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E3%82%A8%E3%83%BC%E3%83%87%E3%83%AB%E3%83%AF%E3%82%A4%E3%82%B9_%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%AA%E3%82%BE%E3%83%BC%E3%83%88",
        embedUrl: null,
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://weather.jal.co.jp/livecam/spot.html?camid=410000175",
        id: "32.790374,130.741134:JAL-天気情報(阿蘇くまもと空港)",
        latitude: 32.83722222,
        longitude: 130.855,
        place: "熊本空港（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E7%86%8A%E6%9C%AC%E7%A9%BA%E6%B8%AF",
        embedUrl: null,
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Vsoox52rygw",
        id: "36.065244,136.221791:日本の歴史公園100選　西山公園（福井県鯖江市） - YouTube",
        latitude: 35.95058333,
        longitude: 136.18227778,
        place: "西山公園（鯖江市）（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q11627810",
        embedUrl: "https://www.youtube.com/embed/Vsoox52rygw",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=X5Ew8btlVbQ",
        id: "43.1907527,140.994605:北海道の絶景を詰め込んだ天空の贅沢「小樽天狗山」 - YouTube",
        latitude: 43.16838889,
        longitude: 140.96980556,
        place: "天狗山（地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q17176894",
        embedUrl: "https://www.youtube.com/embed/X5Ew8btlVbQ",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=g-90E4BogV4",
        id: "34.685231,135.832883:安倍文殊院【公式】　境内ライブカメラ　2024.4.13~ - YouTube",
        latitude: 34.50361111,
        longitude: 135.84186111,
        place: "安倍文殊院（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E5%AE%89%E5%80%8D%E6%96%87%E6%AE%8A%E9%99%A2",
        embedUrl: "https://www.youtube.com/embed/g-90E4BogV4",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=0WMFElixNQ0",
        id: "39.719929,140.102512:ABS秋田放送　お天気カメラ　秋田空港 （ABS's Weather Live Camera in Akita Airport） - YouTube",
        latitude: 39.61555556,
        longitude: 140.21861111,
        place: "秋田空港（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E7%A7%8B%E7%94%B0%E7%A9%BA%E6%B8%AF",
        embedUrl: "https://www.youtube.com/embed/0WMFElixNQ0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Q6xrfvPbYkk",
        id: "32.749601,129.867969:【NCC】長崎空港 - YouTube",
        latitude: 32.9169,
        longitude: 129.9136,
        place: "長崎空港（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E9%95%B7%E5%B4%8E%E7%A9%BA%E6%B8%AF",
        embedUrl: "https://www.youtube.com/embed/Q6xrfvPbYkk",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ZYVfZpXO2_8",
        id: "43.0639406,141.347907:ニセコビレッジ　(ザ・グリーンリーフ隣接コース)Niseko Village (Adjacent to The Green Leaf Course) - YouTube",
        latitude: 42.84658333,
        longitude: 140.67613889,
        place: "ニセコビレッジ（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E3%83%8B%E3%82%BB%E3%82%B3%E3%83%93%E3%83%AC%E3%83%83%E3%82%B8",
        embedUrl: "https://www.youtube.com/embed/ZYVfZpXO2_8",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=vaKOG2K-MVc",
        id: "31.560185,130.558141:【４K LIVE】鹿児島より Ocean Hotel Iwato（屋上４Kカメラ) - YouTube",
        latitude: 31.263393,
        longitude: 130.313919,
        place: "枕崎市岩戸町（地址代表點；非屋頂精確測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E9%B9%BF%E5%85%90%E5%B3%B6%E7%9C%8C%E6%9E%95%E5%B4%8E%E5%B8%82%E5%B2%A9%E6%88%B8%E7%94%BA",
        embedUrl: "https://www.youtube.com/embed/vaKOG2K-MVc",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=LcTF-evTuZ0",
        id: "31.560185,130.558141:鹿屋体育大学ライブカメラ　大隅湖 - YouTube",
        latitude: 31.5163887,
        longitude: 130.8552106,
        place: "大隅湖（地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E5%A4%A7%E9%9A%85%E6%B9%96",
        embedUrl: "https://www.youtube.com/embed/LcTF-evTuZ0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=GgJ76QDmGEU",
        id: "31.560185,130.558141:鹿屋体育大学ライブカメラ　海洋スポーツセンター（高須海岸） - YouTube",
        latitude: 31.3565622,
        longitude: 130.7916688,
        place: "海洋スポーツセンター（鹿屋市高須町；設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E6%B5%B7%E6%B4%8B%E3%82%B9%E3%83%9D%E3%83%BC%E3%83%84%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC%20%E9%B9%BF%E5%B1%8B%E5%B8%82%E9%AB%98%E9%A0%88%E7%94%BA",
        embedUrl: "https://www.youtube.com/embed/GgJ76QDmGEU",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=G61diEmt1_A",
        id: "34.661759,133.934894:鶴山公園 - YouTube",
        latitude: 35.0628118,
        longitude: 134.005402,
        place: "津山城（鶴山公園）（設施代表點；非岡山城附近的舊 pin）",
        pointType: "facility-representative" as const,
        source: "https://www.okayama-kanko.jp/spot/detail_10439.html",
        embedUrl: "https://www.youtube.com/embed/G61diEmt1_A",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=PbqxYObjHms",
        id: "34.661759,133.934894:湯原温泉お天気ライブカメラ　青空・雨　岡山県真庭市 - YouTube",
        latitude: 35.20111111,
        longitude: 133.73236111,
        place: "湯原温泉（地區代表點；溫泉區，非菊之湯飯店點）",
        pointType: "neighborhood-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E6%B9%AF%E5%8E%9F%E6%B8%A9%E6%B3%89",
        embedUrl: "https://www.youtube.com/embed/PbqxYObjHms",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=Roba3d8E1HM",
        id: "35.431451,133.250851:足立美術館庭園ライブカメラ(Live: The Gardens of Adachi Museum) - YouTube",
        latitude: 35.38002778,
        longitude: 133.19413889,
        place: "足立美術館（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E8%B6%B3%E7%AB%8B%E7%BE%8E%E8%A1%93%E9%A4%A8",
        embedUrl: "https://www.youtube.com/embed/Roba3d8E1HM",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=q4KnvTlsO7Y",
        id: "39.886721,139.8475:寒風山回転展望台のライブ配信 - YouTube",
        latitude: 39.93361111,
        longitude: 139.87527778,
        place: "寒風山（地圖代表點；非旋轉展望台精確機位）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E5%AF%92%E9%A2%A8%E5%B1%B1_(%E7%A7%8B%E7%94%B0%E7%9C%8C)",
        embedUrl: "https://www.youtube.com/embed/q4KnvTlsO7Y",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ak23Y7YxtEg",
        id: "35.428136,133.330939:【LIVE】野鳥たちで賑わう 米子水鳥公園 - YouTube",
        latitude: 35.44139,
        longitude: 133.2875,
        place: "米子水鳥公園（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://www.wikidata.org/wiki/Q11604109",
        embedUrl: "https://www.youtube.com/embed/ak23Y7YxtEg",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=pzmULgVLlQo",
        id: "36.862759,136.797557:〈石川県宝達志水町〉今浜海岸ライブカメラ - YouTube",
        latitude: 36.826488,
        longitude: 136.753082,
        place: "宝達志水町今浜（地址代表點；非精確相機安裝點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%9F%B3%E5%B7%9D%E7%9C%8C%E7%BE%BD%E5%92%8B%E9%83%A1%E5%AE%9D%E9%81%94%E5%BF%97%E6%B0%B4%E7%94%BA%E4%BB%8A%E6%B5%9C",
        embedUrl: "https://www.youtube.com/embed/pzmULgVLlQo",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=2Hl_YCgM0g8",
        id: "35.728959,139.294046:【養沢川】小宮ふるさと自然学校映像監視局［あきる野乙津］ - YouTube",
        latitude: 35.727253,
        longitude: 139.17746,
        place: "あきる野市乙津（地址代表點；非監視局設備測點）",
        pointType: "neighborhood-representative" as const,
        source: "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E3%81%82%E3%81%8D%E3%82%8B%E9%87%8E%E5%B8%82%E4%B9%99%E6%B4%A5",
        embedUrl: "https://www.youtube.com/embed/2Hl_YCgM0g8",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=_tx5tWvV1EQ",
        id: "37.01977,140.121008:ホテル森の風那須　ライブカメラHOTEL MORI NO KAZE NASU Live Camera - YouTube",
        latitude: 37.0500077,
        longitude: 140.0421764,
        place: "ホテル森の風那須（設施代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E3%83%9B%E3%83%86%E3%83%AB%E6%A3%AE%E3%81%AE%E9%A2%A8%E9%82%A3%E9%A0%88",
        embedUrl: "https://www.youtube.com/embed/_tx5tWvV1EQ",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=bAWueJBFcT0",
        id: "45.303062,141.047717:利尻島ライブカメラ 前浜２ - YouTube",
        latitude: 45.2561444,
        longitude: 141.1996364,
        place: "利尻島鴛泊・富士岬（地區代表點；非前浜另一支鏡頭）",
        pointType: "neighborhood-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E5%AF%8C%E5%A3%AB%E5%B2%AC%20%E9%B4%9B%E6%B3%8A%20%E5%88%A9%E5%B0%BB",
        embedUrl: "https://www.youtube.com/embed/bAWueJBFcT0",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=XJ-o3WNR6Fk",
        id: "33.841646,132.766103:八幡浜港フェリーターミナル ライブカメラ 海 4K　Yawatahama Port Ferry Terminal Live camera Sea side - YouTube",
        latitude: 33.4585041,
        longitude: 132.4152624,
        place: "八幡浜港フェリーターミナル（設施代表點；非えひめの道記錄）",
        pointType: "facility-representative" as const,
        source: "https://nominatim.openstreetmap.org/search?format=jsonv2&q=%E5%85%AB%E5%B9%A1%E6%B5%9C%E6%B8%AF%E3%83%95%E3%82%A7%E3%83%AA%E3%83%BC%E3%82%BF%E3%83%BC%E3%83%9F%E3%83%8A%E3%83%AB",
        embedUrl: "https://www.youtube.com/embed/XJ-o3WNR6Fk",
        mediaUrl: null,
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=TGxd6RJTLck",
        id: "34.34016,134.04339:【LIVEカメラ】瀬戸大橋ライブカメラ Seto Ohashi Bridge Livecamera - YouTube",
        latitude: 34.39833333,
        longitude: 133.81,
        place: "瀬戸大橋（地圖代表點；非精確相機安裝點）",
        pointType: "facility-representative" as const,
        source: "https://ja.wikipedia.org/wiki/%E7%80%AC%E6%88%B8%E5%A4%A7%E6%A9%8B",
        embedUrl: "https://www.youtube.com/embed/TGxd6RJTLck",
        mediaUrl: null,
        hidden: false,
      },
    ];
    const labels = ["地圖代表點", "設施代表點", "車站代表點", "地區代表點", "地址代表點"];
    const overrides = expected.map((item) => locationOverrides.find((candidate) => candidate.pageUrl === item.pageUrl)!);
    const haneda = locationOverrides.find((override) => override.pageUrl === "https://weather.jal.co.jp/livecam/spot.html?camid=410000160")!;
    const t2 = overrides.find((override) => override.pageUrl === "https://www.youtube.com/watch?v=x_fHq3B_UP4")!;
    expect([t2.latitude, t2.longitude]).toEqual([haneda.latitude, haneda.longitude]);
    const yubara = overrides.find((override) => override.pageUrl === "https://www.youtube.com/watch?v=PbqxYObjHms")!;
    const kikunoyu = locationOverrides.find((override) => override.pageUrl === "https://www.youtube.com/watch?v=x_QaChqiMjk")!;
    expect([yubara.latitude, yubara.longitude]).not.toEqual([kikunoyu.latitude, kikunoyu.longitude]);
    expect(overrides.some((override) => override.latitude === 35.5462906 && override.longitude === 138.7311491)).toBe(false);
    const station = overrides.filter((override) =>
      ["https://www.youtube.com/watch?v=D30itjKa2go", "https://www.youtube.com/watch?v=v9rQqa_VTEY", "https://www.youtube.com/watch?v=CO_ZjH6N7RE"].includes(override.pageUrl),
    );
    expect(station.map((override) => [override.latitude, override.longitude])).toEqual([
      [34.98545833, 135.75775556],
      [34.98545833, 135.75775556],
      [34.98545833, 135.75775556],
    ]);
    for (const [item, override] of expected.map((item, index) => [item, overrides[index]] as const)) {
      expect(override).toMatchObject({
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        pointType: item.pointType,
      });
      const matched = labels.filter((label) => override.place.includes(label));
      expect(matched).toHaveLength(1);
      expect(override.place).toMatch(/非/);
      expect(override.sources).toContain(item.source);
      expect(override.pointType).toBe(
        matched[0] === "地區代表點" || matched[0] === "地址代表點" ? "neighborhood-representative" : "facility-representative",
      );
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
      mediaUrl: item.mediaUrl,
      hidden: item.hidden,
    }));
    const next = withCameraLocationOverrides(withCuratedCameras(base, originals), overrides);
    for (const [item, original] of expected.map((item, index) => [item, originals[index]] as const)) {
      expect(next.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject({
        id: original.id,
        latitude: item.latitude,
        longitude: item.longitude,
        place: item.place,
        embedUrl: original.embedUrl,
        mediaUrl: original.mediaUrl,
        hidden: original.hidden,
      });
    }
    const unchanged = [
      {
        pageUrl: "https://www.youtube.com/watch?v=Kdvg84_mL8Q",
        id: "35.021279,135.755635:【LIVE CAMERA】#南丹 #紅葉峠展望台 #ライブカメラ #livecamera #nantan #momijitougetenboudai - YouTube",
        latitude: 35.021279,
        longitude: 135.755635,
        place: "【LIVE CAMERA】#南丹 #紅葉峠展望台 #ライブカメラ #livecamera #nantan #momijitougetenboudai - YouTube",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=MKMk5UqVLcc",
        id: "26.212365,127.680975:【LIVE】沖縄・石垣島（Ishigaki Island) Okinawa JAPAN｜RBC News - YouTube",
        latitude: 26.212365,
        longitude: 127.680975,
        place: "石垣島",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=-0wTh5KKSoE",
        id: "26.212365,127.680975:🔴【LIVE】那覇空港・瀬長島・沖縄ライブカメラ【海と飛行機の見えるステーキ専門店 ヨナーズガーデン】Okinawa Naha Airport Yonars Garden - YouTube",
        latitude: 26.212365,
        longitude: 127.680975,
        place: "瀬長島",
        hidden: false,
      },
      {
        pageUrl: "https://www.kashiwaya.org/live/",
        id: "36.589843,138.841075:ライブカメラ | 群馬 四万温泉柏屋旅館【公式サイト】",
        latitude: 36.589843,
        longitude: 138.841075,
        place: "四万温泉柏屋旅館",
        hidden: true,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=0C2EK3VUdLw",
        id: "34.686394,135.519994:大阪空港ライブカメラ - YouTube",
        latitude: 34.686394,
        longitude: 135.519994,
        place: "大阪空港",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=65mMpFTsYz0",
        id: "34.686394,135.519994:大阪府摂津市　府道19号線　リアルタイム ライブ配信　渋滞情報 - YouTube",
        latitude: 34.686394,
        longitude: 135.519994,
        place: "大阪府摂津市　府道19号線　リアルタイム ライブ配信　渋滞情報 - YouTube",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=VYTMxlcvEAM",
        id: "38.22399,139.48004:【Live】会津 東山温泉 向瀧 中庭 ライブカメラ/Aizu Higashiyama Spa MUKAITAKI Live Camera - YouTube",
        latitude: 38.22399,
        longitude: 139.48004,
        place: "会津若松",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=sofT3B4sn2E",
        id: "curated:youtube:sofT3B4sn2E",
        latitude: 34.6820668,
        longitude: 137.6072804,
        place: "浜名湖 舞阪漁港 浜名大橋",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=6h1wjt49tYk",
        id: "curated:youtube:6h1wjt49tYk",
        latitude: 34.3851381,
        longitude: 133.8139442,
        place: "瀬戸大橋",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=aqXQI-SRigk",
        id: "45.303062,141.047717:利尻島ライブカメラ（前浜） - YouTube",
        latitude: 45.303062,
        longitude: 141.047717,
        place: "利尻島",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=hEQioVpPGms",
        id: "34.34016,134.04339:綾川町高山航空公園のライブ配信 - YouTube",
        latitude: 34.34016,
        longitude: 134.04339,
        place: "高山航空公園",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=c2yEmi36pAc",
        id: "34.34016,134.04339:綾川町高山航空公園のライブ配信２ - YouTube",
        latitude: 34.34016,
        longitude: 134.04339,
        place: "高山航空公園",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=0lvLYEbuK8A",
        id: "34.976906,138.383023:気田川（けたがわ）24hライブカメラ｜気田川漁業協同組合より配信（音声付）春野町・鮎の故郷・すみれの花咲く頃　　（防災カメラとしてもお役立て下さい） - YouTube",
        latitude: 34.976906,
        longitude: 138.383023,
        place: "気田川",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=54NpKx_efis",
        id: "35.663935,138.568379:身延七面山ライブカメラ配信 - YouTube",
        latitude: 35.663935,
        longitude: 138.568379,
        place: "富士山",
        hidden: false,
      },
      {
        pageUrl: "https://www.ibukinosato.co.jp/gelande/index.php",
        id: "34.661759,133.934894:いぶきの里スキー場 | 本日のゲレンデ",
        latitude: 34.661759,
        longitude: 133.934894,
        place: "いぶきの里スキー場",
        hidden: true,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=x_QaChqiMjk",
        id: "34.661759,133.934894:湯原温泉ライブカメラ　砂湯手前・湯原国際観光ホテル菊之湯の対岸にある毘沙門天・伏見稲荷の桜並木　岡山県真庭市 - YouTube",
        latitude: 35.2031926,
        longitude: 133.7310836,
        place: "湯原国際観光ホテル菊之湯（設施代表點；獨立目錄指為機位設施，非精確相機安裝點）",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=acLJEotPVJc",
        id: "36.065244,136.221791:【ライブカメラ】FBC情報カメラ　福井県小浜市 - YouTube",
        latitude: 36.065244,
        longitude: 136.221791,
        place: "小浜市",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=ejnUvdMmcbk",
        id: "36.065244,136.221791:【ライブカメラ】FBC情報カメラ　福井県越前町 - YouTube",
        latitude: 36.065244,
        longitude: 136.221791,
        place: "越前町",
        hidden: false,
      },
      {
        pageUrl: "https://www.aso.vgs.kyoto-u.ac.jp/camera/avl/index.html",
        id: "32.790374,130.741134:火山研究センターカメラ",
        latitude: 32.790374,
        longitude: 130.741134,
        place: "火山研究センターカメラ",
        hidden: false,
      },
      {
        pageUrl: "https://www.aso.vgs.kyoto-u.ac.jp/camera/hondo/index.html",
        id: "32.790374,130.741134:本堂カメラ",
        latitude: 32.790374,
        longitude: 130.741134,
        place: "本堂カメラ",
        hidden: false,
      },
      {
        pageUrl: "https://www.youtube.com/watch?v=JggH-oqueck",
        id: "39.719929,140.102512:AABブレイキングニュース＆情報カメラライブ（AAB本社） - YouTube",
        latitude: 39.719929,
        longitude: 140.102512,
        place: "AABブレイキングニュース＆情報カメラライブ（AAB本社） - YouTube",
        hidden: false,
      },
      {
        pageUrl: "https://www.stv.jp/webcam/rebun/index.html",
        id: "45.303062,141.047717:STV札幌テレビ(礼文)",
        latitude: 45.303062,
        longitude: 141.047717,
        place: "利尻富士",
        hidden: false,
      },
      {
        pageUrl: "https://www.hbc.co.jp/info-cam/otaru.html",
        id: "43.1907527,140.994605:HBC情報カメラ・いまの小樽",
        latitude: 43.1907527,
        longitude: 140.994605,
        place: "小樽運河",
        hidden: false,
      },
      {
        pageUrl: "https://www.stv.jp/webcam/otaru/index.html",
        id: "43.1907527,140.994605:STV札幌テレビ(小樽)",
        latitude: 43.1907527,
        longitude: 140.994605,
        place: "STV札幌テレビ(小樽)",
        hidden: false,
      },
      {
        pageUrl: "http://www.bussanshokai.com/camera/index.shtml",
        id: "36.719861,139.698204:頭部日光駅前ライブカメラ",
        latitude: 36.719861,
        longitude: 139.698204,
        place: "東武日光駅",
        hidden: true,
      },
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
          mediaUrl: item.mediaUrl,
          hidden: item.hidden,
        });
      }
      for (const item of unchanged) {
        expect(published.cameras.find((camera) => camera.pageUrl === item.pageUrl)).toMatchObject(item);
        expect(locationOverrides.some((override) => override.pageUrl === item.pageUrl)).toBe(
          item.pageUrl === "https://www.youtube.com/watch?v=x_QaChqiMjk",
        );
      }
      const at = (latitude: number, longitude: number) =>
        published.cameras.filter((camera) => camera.latitude === latitude && camera.longitude === longitude);
      expect(at(35.021279, 135.755635)).toHaveLength(23);
      expect(at(35.689568, 139.691717)).toHaveLength(16);
      expect(at(34.686394, 135.519994)).toHaveLength(8);
      expect(at(26.212365, 127.680975)).toHaveLength(2);
      expect(at(34.976906, 138.383023)).toHaveLength(1);
      expect(at(35.663935, 138.568379)).toHaveLength(1);
      expect(at(35.4982362, 138.6164056)).toHaveLength(0);
      expect(at(34.065728, 134.559484)).toHaveLength(0);
      expect(at(36.719861, 139.698204)).toHaveLength(1);
      expect(at(32.790374, 130.741134)).toHaveLength(2);
      expect(at(36.065244, 136.221791)).toHaveLength(2);
      expect(at(43.1907527, 140.994605)).toHaveLength(2);
      expect(at(34.685231, 135.832883)).toHaveLength(1);
      expect(at(39.719929, 140.102512)).toHaveLength(1);
      expect(at(31.560185, 130.558141)).toHaveLength(1);
      expect(at(34.661759, 133.934894)).toHaveLength(1);
      expect(at(37.01977, 140.121008)).toHaveLength(3);
      expect(at(45.303062, 141.047717)).toHaveLength(2);
      expect(at(33.841646, 132.766103)).toHaveLength(45);
      expect(at(34.34016, 134.04339)).toHaveLength(2);
      expect(at(34.976906, 138.383023).map((camera) => camera.pageUrl)).toEqual(["https://www.youtube.com/watch?v=0lvLYEbuK8A"]);
      expect(at(35.663935, 138.568379).map((camera) => camera.pageUrl)).toEqual(["https://www.youtube.com/watch?v=54NpKx_efis"]);
      expect(at(34.065728, 134.559484).map((camera) => camera.pageUrl)).toEqual([]);
      expect(at(34.34016, 134.04339).map((camera) => camera.pageUrl)).toEqual([
        "https://www.youtube.com/watch?v=hEQioVpPGms",
        "https://www.youtube.com/watch?v=c2yEmi36pAc",
      ]);
      const ehime = published.cameras.filter((camera) => camera.id.includes("えひめの道") || camera.name.includes("えひめの道"));
      const movedEhime = new Set([
        "https://www.pref.ehime.jp/dkanri/details.html?1_15",
        "https://www.pref.ehime.jp/dkanri/details.html?1_13",
      ]);
      expect(ehime.filter((camera) => !movedEhime.has(camera.pageUrl)).every((camera) => !locationOverrides.some((override) => override.pageUrl === camera.pageUrl))).toBe(true);
      expect(ehime.some((camera) => camera.pageUrl === "https://www.youtube.com/watch?v=XJ-o3WNR6Fk")).toBe(false);
    }
  });

  it("reproduces both checked-in catalogs by changing only the 109 approved location corrections", () => {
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
