import { writeFileSync } from "node:fs";
import vm from "node:vm";
import { normalizeLiveCamJapanCamera } from "../src/livecam-japan";

type RawCamera = { name?: string; sub?: string; videoId: string; lat?: number; lon?: number };

type RawCatalog = Record<string, Record<string, RawCamera[]>>;

const prefectures: Record<string, { ja: string; zh: string; regionId: string }> = {
  北海道: { ja: "北海道", zh: "北海道", regionId: "hokkaido" }, 青森: { ja: "青森県", zh: "青森縣", regionId: "tohoku" }, 岩手: { ja: "岩手県", zh: "岩手縣", regionId: "tohoku" }, 宮城: { ja: "宮城県", zh: "宮城縣", regionId: "tohoku" }, 秋田: { ja: "秋田県", zh: "秋田縣", regionId: "tohoku" }, 山形: { ja: "山形県", zh: "山形縣", regionId: "tohoku" }, 福島: { ja: "福島県", zh: "福島縣", regionId: "tohoku" },
  茨城: { ja: "茨城県", zh: "茨城縣", regionId: "kanto" }, 栃木: { ja: "栃木県", zh: "栃木縣", regionId: "kanto" }, 群馬: { ja: "群馬県", zh: "群馬縣", regionId: "kanto" }, 埼玉: { ja: "埼玉県", zh: "埼玉縣", regionId: "kanto" }, 千葉: { ja: "千葉県", zh: "千葉縣", regionId: "kanto" }, 東京: { ja: "東京都", zh: "東京都", regionId: "kanto" }, 神奈川: { ja: "神奈川県", zh: "神奈川縣", regionId: "kanto" },
  新潟: { ja: "新潟県", zh: "新潟縣", regionId: "chubu" }, 富山: { ja: "富山県", zh: "富山縣", regionId: "chubu" }, 石川: { ja: "石川県", zh: "石川縣", regionId: "chubu" }, 福井: { ja: "福井県", zh: "福井縣", regionId: "chubu" }, 山梨: { ja: "山梨県", zh: "山梨縣", regionId: "chubu" }, 長野: { ja: "長野県", zh: "長野縣", regionId: "chubu" }, 岐阜: { ja: "岐阜県", zh: "岐阜縣", regionId: "chubu" }, 静岡: { ja: "静岡県", zh: "靜岡縣", regionId: "chubu" }, 愛知: { ja: "愛知県", zh: "愛知縣", regionId: "chubu" },
  三重: { ja: "三重県", zh: "三重縣", regionId: "kansai" }, 滋賀: { ja: "滋賀県", zh: "滋賀縣", regionId: "kansai" }, 京都: { ja: "京都府", zh: "京都府", regionId: "kansai" }, 大阪: { ja: "大阪府", zh: "大阪府", regionId: "kansai" }, 兵庫: { ja: "兵庫県", zh: "兵庫縣", regionId: "kansai" }, 奈良: { ja: "奈良県", zh: "奈良縣", regionId: "kansai" }, 和歌山: { ja: "和歌山県", zh: "和歌山縣", regionId: "kansai" },
  鳥取: { ja: "鳥取県", zh: "鳥取縣", regionId: "chugoku" }, 島根: { ja: "島根県", zh: "島根縣", regionId: "chugoku" }, 岡山: { ja: "岡山県", zh: "岡山縣", regionId: "chugoku" }, 広島: { ja: "広島県", zh: "廣島縣", regionId: "chugoku" }, 山口: { ja: "山口県", zh: "山口縣", regionId: "chugoku" },
  徳島: { ja: "徳島県", zh: "德島縣", regionId: "shikoku" }, 香川: { ja: "香川県", zh: "香川縣", regionId: "shikoku" }, 愛媛: { ja: "愛媛県", zh: "愛媛縣", regionId: "shikoku" }, 高知: { ja: "高知県", zh: "高知縣", regionId: "shikoku" },
  福岡: { ja: "福岡県", zh: "福岡縣", regionId: "kyushu" }, 佐賀: { ja: "佐賀県", zh: "佐賀縣", regionId: "kyushu" }, 長崎: { ja: "長崎県", zh: "長崎縣", regionId: "kyushu" }, 熊本: { ja: "熊本県", zh: "熊本縣", regionId: "kyushu" }, 大分: { ja: "大分県", zh: "大分縣", regionId: "kyushu" }, 宮崎: { ja: "宮崎県", zh: "宮崎縣", regionId: "kyushu" }, 鹿児島: { ja: "鹿児島県", zh: "鹿兒島縣", regionId: "kyushu" }, 沖縄: { ja: "沖縄県", zh: "沖繩縣", regionId: "kyushu" },
};

function categoryOf(text: string): "road" | "tourism" | "weather" {
  if (/道路|highway|route|交通|交差点/i.test(text)) return "road";
  if (/station|駅|airport|空港|ski|スキー|mountain|山|富士|寺|神社|城|観光|park|公園|bridge|橋/i.test(text)) return "tourism";
  return "weather";
}

const response = await fetch("https://livecam-japan.com/cameras.js", { headers: { "User-Agent": "Mozilla/5.0", Referer: "https://livecam-japan.com/" } });
if (!response.ok) throw new Error(`LiveCam Japan request failed: ${response.status}`);
const context: { window: { CAMERAS?: RawCatalog } } = { window: {} };
vm.createContext(context);
vm.runInContext(await response.text(), context);
const output: unknown[] = [];
for (const [pref, cities] of Object.entries(context.window.CAMERAS ?? {})) {
  const info = prefectures[pref];
  if (!info) continue;
  for (const [city, cameras] of Object.entries(cities)) {
    for (const camera of cameras) {
      if (!Number.isFinite(camera.lat) || !Number.isFinite(camera.lon) || camera.lat! < 20 || camera.lat! > 50 || camera.lon! < 122 || camera.lon! > 154) continue;
      const name = (camera.name || city).trim();
      const provider = (camera.sub || "LiveCam Japan").trim();
      output.push(normalizeLiveCamJapanCamera({
        id: `curated:livecam-japan:${camera.videoId}`, name, place: city, prefectureJa: info.ja, prefectureZh: info.zh, regionId: info.regionId,
        category: categoryOf(`${name} ${provider}`), kind: "video", latitude: camera.lat, longitude: camera.lon,
        pageUrl: `https://www.youtube.com/watch?v=${camera.videoId}`, mediaUrl: null, embedUrl: `https://www.youtube.com/embed/${camera.videoId}`,
        provider: `LiveCam Japan · ${provider}`, refreshSeconds: null, hidden: false,
      }));
    }
  }
}
writeFileSync(new URL("../data/livecam-japan-cameras.json", import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
console.log(`LiveCam Japan: ${output.length} records with Japan-range coordinates`);
