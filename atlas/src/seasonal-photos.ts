export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type GalleryPhoto = { label: string; desktop: string; mobile: string; position: string; season: Season | null; fuji?: true };

function scene(label: string, name: string, season: Season, position = 'center 50%'): GalleryPhoto {
  const path = `/photos/${name}.webp`;
  return { label, desktop: path, mobile: path, position, season };
}

export const seasonalPhotos: GalleryPhoto[] = [
  { label: '東京都・新宿歌舞伎町', desktop: '/photos/hero-shinjuku.webp', mobile: '/photos/hero-shinjuku-sm.webp', position: 'center 56%', season: null },
  { label: '山梨縣・富士吉田本町通', desktop: '/photos/hero-honcho.webp', mobile: '/photos/hero-honcho-sm.webp', position: 'center 54%', season: null },
  { ...scene("富士吉田・富士山與櫻花", "seasons/fuji-spring", "spring"), fuji: true },
  scene("美瑛・四季彩之丘", "seasons/furano", "summer"),
  { ...scene("山中湖・夏季富士山倒影", "seasons/fuji-summer", "summer"), fuji: true },
  { ...scene("河口湖・富士山紅葉", "seasons/fuji-autumn", "autumn"), fuji: true },
  scene("北海道・小樽運河", "seasons/otaru", "winter"),
  scene("青森・弘前城春櫻", "tohoku", "spring"),
  scene("北海道・北竜町向日葵之里", "seasons/sunflower", "summer"),
  scene("宮城・鳴子峽紅葉", "seasons/onsen-autumn", "autumn"),
  { ...scene("河口湖・冬日富士山", "chubu", "winter"), fuji: true },
  scene("山形・銀山溫泉雪夜", "seasons/onsen", "winter"),
  scene("德島・夏日祖谷溪", "shikoku", "summer"),
  scene("北海道・美瑛雪原", "hokkaido", "winter"),
];
