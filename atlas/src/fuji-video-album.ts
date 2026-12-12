export type FujiVideo = { region: string; title: string; href: string; thumbnail: string };

/** Curated live-camera links from spotnow's Fuji theme; the source page remains the full catalogue. */
export const fujiVideos: FujiVideo[] = [
  { region: '河口湖', title: '河口湖・富士山直播', href: 'https://spotnow.net/live/b299dcbf5baf', thumbnail: 'https://i.ytimg.com/vi/1cnReFAU04k/maxresdefault.jpg' },
  { region: '河口湖', title: '河口湖大石公園・富士山直播', href: 'https://spotnow.net/live/e09a9f799b56', thumbnail: 'https://i.ytimg.com/vi/bdUbACCWmoY/maxresdefault.jpg' },
  { region: '新倉山・富士吉田', title: '新倉山淺間公園・忠靈塔展望台', href: 'https://spotnow.net/live/9eb19dee6605', thumbnail: 'https://i.ytimg.com/vi/ZWiRpUCPH8k/maxresdefault.jpg' },
  { region: '新倉山・富士吉田', title: '富士山站屋頂展望台', href: 'https://spotnow.net/live/b64d46c4de26', thumbnail: 'https://i.ytimg.com/vi/0KMeH_vh0Bk/maxresdefault.jpg' },
  { region: '山中湖・忍野', title: '山中湖・富士山直播', href: 'https://spotnow.net/live/33e8f0ad1e39', thumbnail: 'https://i.ytimg.com/vi/F2NbYrc-gBU/maxresdefault.jpg' },
  { region: '山中湖・忍野', title: '忍野八海・世界遺產富士山 4K', href: 'https://spotnow.net/live/3789e51a95e0', thumbnail: 'https://i.ytimg.com/vi/PxzwnWh1dKk/maxresdefault.jpg' },
  { region: '精進湖・本栖湖', title: '精進湖・富士山直播', href: 'https://spotnow.net/live/229177da1cd9', thumbnail: 'https://i.ytimg.com/vi/so_3HK9HIdg/maxresdefault.jpg' },
  { region: '精進湖・本栖湖', title: '本栖湖富士芝櫻祭會場直播', href: 'https://spotnow.net/live/3ff059cf046b', thumbnail: 'https://i.ytimg.com/vi/JGyGoXlKZmw/maxresdefault.jpg' },
  { region: '富士宮・富士市', title: '富士宮・富士山直播', href: 'https://spotnow.net/live/c089b54e1d45', thumbnail: 'https://i.ytimg.com/vi/3eTLqFLNqZE/maxresdefault.jpg' },
  { region: '富士宮・富士市', title: '富士市・富士山 4K 直播', href: 'https://spotnow.net/live/a6b83af78087', thumbnail: 'https://i.ytimg.com/vi/ViHMZfmURiw/maxresdefault.jpg' },
  { region: '遠眺富士山', title: '三保半島・富士山直播', href: 'https://spotnow.net/live/2dc87b40c60c', thumbnail: 'https://i.ytimg.com/vi/0gaazAMH-_I/maxresdefault.jpg' },
  { region: '遠眺富士山', title: '日本平夢露台・富士山直播', href: 'https://spotnow.net/live/72e2a74d3f4b', thumbnail: 'https://i.ytimg.com/vi/VQB6sYDXQpo/maxresdefault.jpg' },
  { region: '遠眺富士山', title: '箱根大觀山・蘆之湖富士山直播', href: 'https://spotnow.net/live/4ccb5303af15', thumbnail: 'https://i.ytimg.com/vi/maMMEh-2Bsk/maxresdefault.jpg' },
  { region: '遠眺富士山', title: '東京遠望富士山直播', href: 'https://spotnow.net/live/2155c17ecdcb', thumbnail: 'https://i.ytimg.com/vi/rHbVqrM_pZs/maxresdefault.jpg' },
];

export function spotnowChineseHref(href: string): string {
  const url = new URL(href);
  return `https://spotnow-net.translate.goog${url.pathname}?_x_tr_sl=ja&_x_tr_tl=zh-TW&_x_tr_hl=zh-TW`;
}

export const fujiThemeHref = spotnowChineseHref('https://spotnow.net/theme/fuji');
