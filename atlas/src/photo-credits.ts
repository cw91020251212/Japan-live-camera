import './style.css';
import './reading.css';
import './explore-priority.css';
import './interface-corners.css';
import './photo-credits-corners.css';
import { bindReadingSize } from './reading-size';
import mountainPhotos from './mountain-photos.json';
import mountainEnrichment from './mountain-enrichment.json';
import { JAPAN_100_MOUNTAINS } from './mountain-data';

const control = document.querySelector<HTMLButtonElement>('.reading-trigger');
if (control) bindReadingSize(control);

function makeLink(label: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

type MountainCreditPhoto = { caption: string; author: string; originalTitle?: string; sourceUrl: string; license: string; licenseUrl?: string; modification?: string };
const mountainDisclosure = document.querySelector<HTMLDetailsElement>('#credit-mountains');
let mountainCreditsRendered = false;
mountainDisclosure?.addEventListener('toggle', () => {
  if (!mountainDisclosure.open || mountainCreditsRendered) return;
  const list = document.getElementById('mountain-photo-credits');
  if (!list) return;
  const items = document.createDocumentFragment();
  const photos = mountainPhotos as Record<string, MountainCreditPhoto>;
  const extras = mountainEnrichment as Record<string, { photos: MountainCreditPhoto[] }>;
  for (const mountain of JAPAN_100_MOUNTAINS) {
    const mountainPhotoList = [...(photos[mountain.id] ? [photos[mountain.id]] : []), ...(extras[mountain.id]?.photos || [])];
    mountainPhotoList.forEach((photo, index) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = index === 0 ? mountain.name : `${mountain.name}（補充相片 ${index}）`;
      row.append(name, ` — ${photo.caption} · 攝影：`, makeLink(photo.author, photo.sourceUrl), ' · 原作：', makeLink(photo.originalTitle || '來源頁作品', photo.sourceUrl), ' · 授權：');
      if (photo.licenseUrl) row.append(makeLink(photo.license, photo.licenseUrl));
      else row.append(photo.license);
      if (photo.license.startsWith('CC BY-SA')) row.append(` · 本站轉檔版本依 ${photo.license} 分享。`);
      if (photo.modification) row.append(` · 修改：${photo.modification}`);
      items.append(row);
    });
  }
  list.replaceChildren(items);
  mountainCreditsRendered = true;
});

const disclosure = document.querySelector<HTMLDetailsElement>('#credit-prefectures');
let rendered = false;
disclosure?.addEventListener('toggle', async () => {
  if (!disclosure.open || rendered) return;
  const list = document.getElementById('prefecture-photo-credits');
  if (!list) return;
  rendered = true;
  try {
    const [{ PREFECTURES }, { getPrefectureProfile }, { getExtraPhotos }, { getArticlePhotos, appendArticleRightsCredits }] = await Promise.all([
      import('./regions'), import('./prefecture-profiles'), import('./extra-photos'), import('./article-photos'),
    ]);
    const items = document.createDocumentFragment();
    function add(place: string, title: string, author: string, source: string, licenseText: string, license?: string, attributionNote?: string, originalTitle?: string) {
      const li = document.createElement('li');
      const location = document.createElement('strong');
      location.textContent = place;
      li.append(location, ` — ${title}，`, makeLink(author, source));
      if (originalTitle) li.append(` · 原作：${originalTitle}`);
      if (license) li.append(' · ', makeLink(licenseText, license));
      if (attributionNote) li.append(` · ${attributionNote}`);
      if (licenseText.startsWith('CC BY-SA')) li.append(` · 本站照片沿用 ${licenseText}，依相同條款分享。`);
      items.append(li);
      return li;
    }
    for (const pref of PREFECTURES) {
      const photo = getPrefectureProfile(pref.code).photo;
      if (photo) add(pref.zh, photo.alt, photo.credit, photo.creditUrl, '授權條款', photo.licenseUrl);
      for (const extra of getExtraPhotos(pref.code)) {
        add(pref.zh, extra.caption, extra.author, extra.sourceUrl, extra.license, extra.licenseUrl, extra.attributionNote, extra.originalTitle);
      }
      for (const article of getArticlePhotos(pref.code)) {
        const p = article.photo;
        const li = add(pref.zh, `${article.title}：${p.caption}`, p.author, p.sourceUrl, p.license, p.licenseUrl, p.attributionNote, p.originalTitle);
        appendArticleRightsCredits(li, article);
      }
    }
    list.replaceChildren(items);
  } catch {
    rendered = false;
    list.textContent = '未能載入出處。請重新展開，或使用各縣相片下方的出處連結。';
  }
});

// A directory link should reveal the credits, not just scroll to a closed heading.
function revealLinkedCredits() {
  if (window.location.hash === '#credit-prefectures' && disclosure) disclosure.open = true;
  if (window.location.hash === '#credit-mountains' && mountainDisclosure) mountainDisclosure.open = true;
}
window.addEventListener('hashchange', revealLinkedCredits);
revealLinkedCredits();
