export type PrefecturePhoto = { url: string; alt: string; credit: string; creditUrl: string; licenseUrl?: string };

// Verified Commons photo provenance and modifications: /prefecture-photo-sources.json
const PHOTOS: Record<string, PrefecturePhoto> = {
  "11": {
    "url": "/photos/prefectures/11.webp",
    "alt": "埼玉縣・長瀞溪谷岩疊",
    "credit": "hiyang.on.flickr · CC BY 2.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Nagatorokeikoku2.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
  },
  "12": {
    "url": "/photos/prefectures/12.webp",
    "alt": "千葉縣・佐原秋祭夜景",
    "credit": "katorisi · CC BY-SA 3.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Sawara_festival_in_Autumn,Katori-city,Japan.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "18": {
    "url": "/photos/prefectures/18.webp",
    "alt": "福井縣・夜叉池與周圍山林",
    "credit": "Alpsdake · CC BY-SA 3.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Pond_Yasyagaike_2013-06-17.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "21": {
    "url": "/photos/prefectures/21.webp",
    "alt": "岐阜縣・高山新穗高纜車站眺望西穗高岳",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Hotakadake_Takayama02j3872.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "25": {
    "url": "/photos/prefectures/25.webp",
    "alt": "滋賀縣・彥根玄宮園湖景",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Genkyuen09s3200.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "27": {
    "url": "/photos/prefectures/27.webp",
    "alt": "大阪府・大阪城與大阪商務園區",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Osaka_Castle_03bs3200.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "28": {
    "url": "/photos/prefectures/28.webp",
    "alt": "兵庫縣・砥峰高原芒草步道",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Tonomine_highland_Kamikawa_Hyogo_pref_Japan18n.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "29": {
    "url": "/photos/prefectures/29.webp",
    "alt": "奈良縣・興福寺東金堂與五重塔",
    "credit": "663highland · CC BY-SA 4.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Kofukuji12st5s3200.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "30": {
    "url": "/photos/prefectures/30.webp",
    "alt": "和歌山縣・串本橋杭岩海岸",
    "credit": "Takuji Matsubara · CC BY-SA 3.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:HashiGuiIwa.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "32": {
    "url": "/photos/prefectures/32.webp",
    "alt": "島根縣・松江玉造溫泉街",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Tamatsukuri_onsen01st3200.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "37": {
    "url": "/photos/prefectures/37.webp",
    "alt": "香川縣・小豆島寒霞溪",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:201211Kankakei_Shodoshima_Kagawa_pref_Japan21s3.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "38": {
    "url": "/photos/prefectures/38.webp",
    "alt": "愛媛縣・從今治眺望來島海峽大橋",
    "credit": "mukarin · CC BY-SA 2.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Kurushima_Kaikyo_Bridge_-%E6%9D%A5%E5%B3%B6%E6%B5%B7%E5%B3%A1%E5%A4%A7%E6%A9%8B-.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/"
  },
  "39": {
    "url": "/photos/prefectures/39.webp",
    "alt": "高知縣・柏島海景",
    "credit": "Reggaeman · CC BY-SA 3.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Kashiwajima_02.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "40": {
    "url": "/photos/prefectures/40.webp",
    "alt": "福岡縣・糸島野北海岸",
    "credit": "yk · CC BY-SA 3.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:%E9%87%8E%E5%8C%97%E6%B5%B7%E5%B2%B8.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "44": {
    "url": "/photos/prefectures/44.webp",
    "alt": "大分縣・別府白池地獄溫泉池",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Beppu_Shiraike-jigoku02n4272.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  },
  "45": {
    "url": "/photos/prefectures/45.webp",
    "alt": "宮崎縣・高千穗峽與河上小舟",
    "credit": "TANAKA Juuyoh (田中十洋) · CC BY 2.0",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Takachiho-kyo(Gorge)_-_River_-_%E5%B7%9D.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
  },
  "46": {
    "url": "/photos/prefectures/46.webp",
    "alt": "鹿兒島縣・霧島神宮",
    "credit": "663highland · CC BY 2.5",
    "creditUrl": "https://commons.wikimedia.org/wiki/File:Kirishima-jingu03n4592.jpg",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.5/"
  }
};

export function getPrefecturePhoto(code: string): PrefecturePhoto | undefined {
  return Object.prototype.hasOwnProperty.call(PHOTOS, code) ? PHOTOS[code] : undefined;
}
