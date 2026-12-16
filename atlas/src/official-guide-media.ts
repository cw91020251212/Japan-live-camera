import './official-guide-media.css';
import {createStaticYoutubeThumbnail} from './youtube-thumbnail';

/** Publisher-offered players only; this allowlist is independent of photo permissions.
 * Evidence and the camera-player policy distinction: docs/official-guide-media.md. */
export const OFFICIAL_GUIDE_MEDIA = Object.freeze([
  Object.freeze({
    code: '21',
    articleTitle: 'ミナモ：住在清流水面的妖精',
    category: 'mascot',
    publisher: '岐阜県広報',
    title: 'ミナモダンス',
    embedUrl: 'https://www.youtube.com/embed/KMuzvseGBBE?feature=oembed',
    watchUrl: 'https://www.youtube.com/watch?v=KMuzvseGBBE',
    previewVideoId: 'KMuzvseGBBE',
    caption: 'ミナモ與舞者示範「ミナモダンス」｜岐阜縣廣報',
  }),
  Object.freeze({
    code: '14',
    articleTitle: 'かながわキンタロウ：神奈川縣宣傳角色',
    category: 'mascot',
    publisher: 'かなチャンTV（神奈川県公式）',
    title: 'かながわキンタロウ誕生 Episode 0',
    embedUrl: 'https://www.youtube.com/embed/vuSk73SlCHc',
    watchUrl: 'https://www.youtube.com/embed/vuSk73SlCHc',
    previewVideoId: 'vuSk73SlCHc',
    caption: 'かながわキンタロウ的誕生故事｜神奈川縣官方頻道',
  }),
  Object.freeze({
    code: '22',
    articleTitle: 'ふじっぴー：富士山與駿河灣的藍色化身',
    category: 'mascot',
    publisher: 'しずおかメディアチャンネル（静岡県庁公式）',
    title: 'ふじっぴー 静岡県PR隊（見習い）就任式',
    embedUrl: 'https://www.youtube-nocookie.com/embed/La8ezR20xpA',
    watchUrl: 'https://www.youtube-nocookie.com/embed/La8ezR20xpA',
    previewVideoId: 'La8ezR20xpA',
    caption: 'ふじっぴー戴上耳機，加入靜岡縣PR隊｜靜岡縣廳官方頻道',
  }),
  Object.freeze({
    code: '26',
    articleTitle: 'まゆまろ：京都府的圓眼廣報監',
    category: 'mascot',
    publisher: '京都府広報監まゆまろ「まろtube」',
    title: 'まろtube（公式動画一覧）',
    embedUrl: 'https://www.youtube.com/embed/videoseries?list=PLnz1AebTMYulUNcckkWBAmuXb3n4j8OyA',
    watchUrl: 'https://www.youtube.com/embed/videoseries?list=PLnz1AebTMYulUNcckkWBAmuXb3n4j8OyA',
    previewVideoId: 'yYz_Ph5Uw6U',
    caption: 'まゆまろ的官方影片集，預覽會隨播放清單更新｜京都府廣報監',
  }),
  Object.freeze({
    code: '07',
    articleTitle: 'キビタン：福島復興的黃色小鳥',
    category: 'mascot',
    publisher: 'PrefFukushima（福島県）',
    title: 'Happy Birthdayキビタン',
    embedUrl: 'https://www.youtube.com/embed/4k47rQwfy0Y?si=YIDSIcL_RuU22rY3?rel=0&wmode=transparent',
    watchUrl: 'https://www.youtube.com/embed/4k47rQwfy0Y?si=YIDSIcL_RuU22rY3?rel=0&wmode=transparent',
    previewVideoId: '4k47rQwfy0Y',
    caption: 'キビタン張開黃色翅膀慶祝生日｜福島縣官方頻道',
  }),
  Object.freeze({
    code: '23',
    articleTitle: 'ひでっち：愛知觀光的換裝角色',
    category: 'mascot',
    publisher: 'こってり愛知de首都圏（愛知県）',
    title: 'ひでっち体操動画',
    embedUrl: 'https://www.youtube.com/embed/VLvb3PCJ61Y?ecver=1',
    watchUrl: 'https://www.youtube.com/embed/VLvb3PCJ61Y?ecver=1',
    previewVideoId: 'VLvb3PCJ61Y',
    caption: 'ひでっち穿紫色忍者裝示範體操｜愛知縣觀光官方專頁',
  }),
  Object.freeze({
    code: '39',
    articleTitle: 'くろしおくん：黑潮海浪化身',
    category: 'mascot',
    publisher: 'くろしおくんチャンネル【公式】（高知県）',
    title: 'くろしおくんと〇〇が行く！＃１【南国市編】',
    embedUrl: '//www.youtube.com/embed/FF1db42Bkts',
    watchUrl: '//www.youtube.com/embed/FF1db42Bkts',
    previewVideoId: 'FF1db42Bkts',
    caption: 'くろしおくん與南國市的シャモ番長一起出遊｜高知縣官方頻道',
  }),
]);
export type OfficialGuideMedia = typeof OFFICIAL_GUIDE_MEDIA[number];

/** Exact publisher/title/article/URL allowlist; no arbitrary iframe origin or query. */
export function isAllowedOfficialGuideMedia(value: unknown): value is OfficialGuideMedia {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return OFFICIAL_GUIDE_MEDIA.some(known =>
    (Object.keys(known) as (keyof OfficialGuideMedia)[]).every(key => candidate[key] === known[key]));
}

export function appendOfficialGuideMedia(entry: HTMLElement, code: string, title: string, category: string): void {
  const media = OFFICIAL_GUIDE_MEDIA.find(value => value.code === code && value.articleTitle === title && value.category === category);
  if (!media || !isAllowedOfficialGuideMedia(media) || entry.querySelector('.lg-official-media')) return;
  const doc = entry.ownerDocument;
  const supplement = doc.createElement('details');
  supplement.className = 'lg-official-media-supplement';
  const summary = doc.createElement('summary');
  summary.textContent = '補充：官方影片（非照片）';
  const block = doc.createElement('div');
  block.className = 'lg-official-media';
  const previewButton = doc.createElement('button');
  previewButton.type = 'button';
  previewButton.className = 'lg-official-media-load';
  previewButton.setAttribute('aria-label', `載入並播放${media.title}｜${media.publisher}官方影片`);
  const poster = createStaticYoutubeThumbnail(media.previewVideoId, media.title);
  if (poster) previewButton.append(poster);
  const loadLabel = doc.createElement('span');
  loadLabel.textContent = '點擊封面載入播放';
  previewButton.append(loadLabel);
  previewButton.addEventListener('click', () => {
    if (block.querySelector('iframe')) return;
    const player = doc.createElement('iframe');
    player.className = 'lg-official-media-player';
    // Preserve the publisher-provided URL; optional videos never stand in for photos.
    // Create and navigate the frame only after this explicit user action.
    player.src = media.embedUrl;
    player.title = `${media.title}｜${media.publisher}（官方影片）`;
    player.loading = 'lazy';
    player.width = '560';
    player.height = '315';
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    player.allowFullscreen = true;
    block.replaceChild(player, previewButton);
  });
  const caption = doc.createElement('p');
  caption.className = 'lg-official-media-caption';
  caption.textContent = media.caption;
  const credit = doc.createElement('p');
  credit.className = 'lg-official-media-credit';
  const publisher = doc.createElement('span');
  publisher.lang = 'ja';
  publisher.textContent = `影片：${media.publisher}（YouTube）`;
  const fallback = doc.createElement('a');
  fallback.className = 'lg-source lg-official-media-watch';
  fallback.href = media.watchUrl;
  fallback.target = '_blank';
  fallback.rel = 'noopener noreferrer external';
  fallback.textContent = '在 YouTube 觀看官方影片 ↗';
  fallback.setAttribute('aria-label', `在 YouTube 觀看${media.publisher}官方影片《${media.title}》（新分頁）`);
  credit.append(publisher, ' · ', fallback);
  block.append(previewButton, caption, credit);
  supplement.append(summary, block);
  entry.append(supplement);
}
