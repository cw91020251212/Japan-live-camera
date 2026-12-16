import type { Catalog } from './catalog';
import type { Camera } from './classify';
import type { Prefecture } from './regions';
import { backToDirectory, chapterOf, directoryContext, prefectureAtlasHref } from './directory-context';
import { getPrefectureProfile } from './prefecture-profiles';
import { getPrefectureResource } from './prefecture-resources';
import { getPrefectureSights } from './prefecture-sights';
import { getLocalTourism } from './prefecture-tourism';
import { PREFECTURE_PROFILES } from './prefecture-profiles.generated';
import { createExtraPhoto, getExtraPhotos } from './extra-photos';
import { appendMascotStoryShortcuts, createLocalGuide } from './local-guide';
import { getGuideHeroTitle } from './guide-hero-links';
import { travelAnchor } from './travel-anchor';
import { bindTravelTargets, findTravelTarget, markTravelTarget } from './travel-target';
import { bindGuideInlinePhotos } from './guide-inline-photos';
import { bindHistoryArticles } from './history-articles';
import { createSightPhoto } from './sight-photos';
import { appendPlaceLocation, getPlaceLocation } from './place-locations';
import { createJapaneseReading, createPronunciationPlayer, createTermPronunciationLine, getPrefecturePronunciation } from './pronunciation-player';
import { getTermPronunciations } from './pronunciation-terms';
import './prefecture-page.css';
import './place-location.css';
import './place-edition.css';
import './place-corners.css';
import './journal-place.css';

const CHAPTER_NAMES: Record<string, string> = { north: '北海道・東北', kanto: '關東', chubu: '中部', kansai: '關西', chugoku: '中國', shikoku: '四國', kyushu: '九州・沖繩' };

const TOKYO_CORE = [
  { name: '皇居與皇居東御苑', description: '皇居自 1868 年起是歷代天皇的居所，亦是天皇履行公務及舉行儀式的地方；東御苑位於皇居東側並對外開放。', url: 'https://sankan.kunaicho.go.jp/english/guide/koukyo.html' },
  { name: '國會與首都政府核心', description: '東京的首都核心不等同東京都廳：國會及中央政府機構集中於永田町、霞關一帶；國會參議院官方網站亦提供國會議事堂參觀資訊。', url: 'https://www.sangiin.go.jp/eng/index.htm' },
  { name: '東京都廳・西新宿', description: '東京都政府總部位於新宿區西新宿 2-8-1。第一本廳舍地上 48 層、第二本廳舍地上 34 層，另有東京都議會議事堂；這是東京都政府，不是日本中央政府總部。', url: 'https://www.english.metro.tokyo.lg.jp/w/000-101-000543' },
  { name: '新宿站與 Busta Shinjuku', description: '新宿是東京大型鐵路及跨區交通樞紐；Busta Shinjuku 提供高速巴士路線搜尋、班次、樓層圖及交通圖。由此可乘高速巴士前往河口湖／富士五湖方向，亦有往長野的路線。', url: 'https://shinjuku-busterminal.co.jp/en/' },
  { name: '富士五湖與長野方向巴士', description: '富士急官方列出新宿往河口湖約 1 小時 45 分鐘；ALPICO 官方列出新宿往長野的高速巴士。實際時間、班次及票價須以最新預約頁及路況為準。', url: 'https://bus.fujikyu.co.jp/en/highway/fujisan/shinjuku-kawaguchiko/' },
  { name: '羽田與成田航空門戶', description: '羽田是東京國際機場，較接近市中心；成田機場位於千葉縣，距離東京較遠，但有鐵路、巴士及的士等交通連接，是東京的重要國際航空門戶。', url: 'https://www.gotokyo.org/en/plan/airport-access/index.html' },
] as const;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function externalUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function photoUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/^\/(?!\/)/.test(value) && !/[\\\u0000-\u001f\u007f]/.test(value) && !value.split('/').includes('..')) return value;
  const url = externalUrl(value);
  return url?.startsWith('https:') ? url : null;
}

function externalLink(text: string, href: string, className = 'pf-external'): HTMLAnchorElement {
  const link = element('a', className, `${text} ↗`);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer external';
  link.setAttribute('aria-label', `${text}（新分頁）`);
  return link;
}

function isLocated(camera: Camera): boolean {
  return Number.isFinite(camera.latitude) && Number.isFinite(camera.longitude)
    && camera.latitude >= 20 && camera.latitude <= 50 && camera.longitude >= 122 && camera.longitude <= 154;
}

/** A locality page: source data owns all tourism prose, photography and verified resource links. */
export function mountPrefecture(root: HTMLElement, catalog: Catalog, pref: Prefecture): void {
  const query = new URLSearchParams(window.location.search);
  const context = directoryContext(query);
  const fallback = chapterOf(pref);
  const chapter = context.get('area') || fallback;
  const backHref = backToDirectory(pref, query);
  const mapQuery = new URLSearchParams({ pref: pref.code });
  context.forEach((value, key) => mapQuery.set(key, value));
  const mapHref = `/map/${pref.regionId}?${mapQuery}`;
  const cameras = catalog.cameras.filter(camera => !camera.hidden && camera.prefectureJa === pref.ja && camera.regionId === pref.regionId);
  const located = cameras.filter(isLocated);
  const originalOnly = cameras.filter(camera => !isLocated(camera) && externalUrl(camera.pageUrl));
  const profile = getPrefectureProfile(pref.code);
  const resource = getPrefectureResource(pref.code);
  // Enrich only the matching built-in locality profile. Custom or malformed
  // profile inputs retain their own photography semantics and never inherit
  // unrelated catalogue imagery (including isolated mock-profile views).
  const canonicalProfile = PREFECTURE_PROFILES[pref.code];
  const canonicalSource = externalUrl(canonicalProfile?.sourceUrl);
  const isCanonicalProfile = Boolean(canonicalProfile && canonicalSource
    && profile?.sourceName === canonicalProfile.sourceName
    && externalUrl(profile.sourceUrl) === canonicalSource);
  const allExtraPhotos = isCanonicalProfile ? getExtraPhotos(pref.code) : [];
  const extraPhotos = allExtraPhotos.slice();
  const suppliedSights = getPrefectureSights(pref.code);
  const sights = (Array.isArray(suppliedSights) ? suppliedSights : []).filter(sight => sight && externalUrl(sight.url) && text(sight.name) && text(sight.description) && text(sight.sourceName)).slice(0, 2);
  const localTourism = getLocalTourism(pref.code);
  const languages = { 'zh-Hant': '繁體中文', ja: '日文', en: '英文' };
  const localUrl = externalUrl(localTourism?.url);
  const language = localTourism && Object.hasOwn(languages, localTourism.language) ? languages[localTourism.language] : null;
  const source = externalUrl(profile?.sourceUrl);
  const guides: { label: string; url: string }[] = [];
  if (localUrl && language) guides.push({ label: `${pref.zh}觀光官網（${language}）`, url: localUrl });
  if (source && !guides.some(guide => guide.url === source)) guides.push({ label: '日本政府觀光局指南', url: source });
  // Reserve guide destinations so repeated sight/credit/resource URLs remain text,
  // rather than adding another link to the same external page.
  const linkedUrls = new Set(guides.map(guide => guide.url));
  const uniqueExternalLink = (label: string, href: string, className: string): HTMLAnchorElement | null => {
    if (linkedUrls.has(href)) return null;
    linkedUrls.add(href);
    return externalLink(label, href, className);
  };
  const page = element('article', 'pf-page');
  page.setAttribute('aria-labelledby', 'pf-title');

  const nav = element('nav', 'pf-return');
  nav.setAttribute('aria-label', '返回地方目錄');
  const back = element('a', 'pf-back', context.has('find') ? '← 返回縣名搜尋' : `← 返回${CHAPTER_NAMES[chapter]}目錄`);
  back.href = backHref;
  nav.append(back);
  page.append(nav);

  const hero = element('header', 'pf-hero pf-hero-text');
  const copy = element('div', 'pf-hero-copy');
  const title = element('h1', 'pf-title', pref.zh);
  markTravelTarget(title, 'pf-title');
  const titleRow = element('div', 'pf-title-row');
  titleRow.append(title);
  const countySample = getPrefecturePronunciation(pref.code);
  if (countySample) {
    const player = createPronunciationPlayer(countySample);
    if (player) { player.classList.add('pronunciation-compact'); titleRow.append(player); }
    const reading = createJapaneseReading(countySample, pref.zh);
    reading.classList.add('pf-title-reading');
    titleRow.append(reading);
  }
  copy.append(titleRow);
  const shortcuts = element('nav', 'pf-shortcuts');
  shortcuts.setAttribute('aria-label', '本縣頁面內容');
  const locationLink = element('a', 'pf-jump pf-location-link', '看位置');
  locationLink.href = prefectureAtlasHref(pref, query);
  locationLink.setAttribute('aria-label', `看位置：${pref.zh}在日本地圖的位置`);
  shortcuts.append(locationLink);
  if (sights.length || guides.length) {
    const jumpSights = element('a', 'pf-jump', '景點與旅遊');
    jumpSights.href = '#pf-sights-title';
    shortcuts.append(jumpSights);
  }
  // Both old fragments land on the same, sole camera-map action.
  const cameraShortcut = element('span', 'pf-camera-shortcut');
  cameraShortcut.id = 'pf-map-title';
  const jumpCameras = element('a', 'pf-jump pf-map-link', `LIVE CAM · 鏡頭 ${located.length}`);
  jumpCameras.id = 'pf-cameras-title';
  jumpCameras.href = mapHref;
  jumpCameras.setAttribute('aria-label', `LIVE CAM・${pref.zh}：${located.length} 個可定位鏡頭，開啟本縣篩選的鏡頭地圖`);
  cameraShortcut.append(jumpCameras);
  shortcuts.append(cameraShortcut);
  copy.append(shortcuts);
  if (source && text(profile?.intro)) {
    const intro = element('p', 'pf-intro', text(profile.intro));
    markTravelTarget(intro, 'travel-intro');
    copy.append(intro);
  }
  hero.append(copy);
  function keepPhotoText(caption: HTMLElement | null, insert: (note: HTMLElement) => void) {
    if (!caption) return;
    const hadFocus = caption === document.activeElement;
    const note = element('figure', 'pf-photo-text-only');
    caption.prepend(element('small', 'pf-photo-status', '相片未能顯示 · '));
    note.append(caption);
    insert(note);
    if (hadFocus) caption.focus({ preventScroll: true });
  }
  const photo = profile?.photo;
  const imageUrl = photo && text(photo.alt) && text(photo.credit) && externalUrl(photo.creditUrl) ? photoUrl(photo.url) : null;
  if (photo && imageUrl) {
    hero.classList.remove('pf-hero-text');
    const figure = element('figure', 'pf-photo');
    const image = element('img', 'pf-photo-image');
    image.src = imageUrl;
    image.alt = photo.alt;
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    const caption = element('figcaption', 'pf-photo-credit');
    markTravelTarget(caption, 'travel-photo-main');
    const credits = element('details', 'pf-attribution');
    credits.append(element('summary', '', '出處'), uniqueExternalLink(photo.credit, externalUrl(photo.creditUrl)!, 'pf-credit pf-external') ?? element('span', 'pf-credit', photo.credit));
    caption.append(element('span', 'pf-caption-place', photo.alt), credits);
    const license = 'licenseUrl' in photo && typeof photo.licenseUrl === 'string' ? externalUrl(photo.licenseUrl) : null;
    if (license) credits.append(' · ', uniqueExternalLink('授權', license, 'pf-license pf-external') ?? element('span', 'pf-license', '授權'));
    figure.append(image, caption);
    image.addEventListener('error', () => {
      if (figure.closest('.lg-item')) { image.remove(); return; }
      keepPhotoText(caption, note => copy.append(note));
      figure.remove(); hero.classList.add('pf-hero-text');
    }, { once: true });
    hero.append(figure);
  }
  // Keep .pf-photo-image exclusive to the pre-existing credited hero photo.
  // A new lead photo is consumed here, not rendered again in the gallery.
  const leadPhoto = !imageUrl ? extraPhotos.shift() : undefined;
  if (leadPhoto) {
    hero.classList.remove('pf-hero-text');
    const lead = createExtraPhoto(leadPhoto);
    const caption = lead.querySelector('figcaption');
    if (caption) markTravelTarget(caption, travelAnchor('photo', leadPhoto.caption));
    lead.classList.add('pf-extra-lead');
    lead.querySelector('img')!.addEventListener('error', () => {
      if (lead.closest('.lg-item')) { lead.querySelector('img')?.remove(); return; }
      keepPhotoText(caption, note => copy.append(note));
      lead.remove();
      hero.classList.add('pf-hero-text');
    }, { once: true });
    hero.append(lead);
  }
  page.append(hero);

  if (pref.code === '13') {
    const core = element('section', 'pf-tokyo-core');
    core.setAttribute('aria-labelledby', 'pf-tokyo-core-title');
    const heading = element('h2', 'pf-section-title', '東京核心：首都、政府與交通樞紐');
    heading.id = 'pf-tokyo-core-title';
    core.append(heading);
    const list = element('div', 'pf-tokyo-core-list');
    for (const item of TOKYO_CORE) {
      const entry = element('article', 'pf-tokyo-core-item');
      entry.append(externalLink(item.name, item.url, 'pf-tokyo-core-link pf-external'));
      entry.append(element('p', 'pf-tokyo-core-description', item.description));
      list.append(entry);
    }
    core.append(list);
    page.append(core);
  }

  if (sights.length || guides.length) {
    const sightsSection = element('section', 'pf-sights');
    sightsSection.setAttribute('aria-labelledby', 'pf-sights-title');
    const sightsTitle = element('h2', 'pf-section-title', sights.length ? '景點與旅遊' : '旅遊資訊');
    sightsTitle.id = 'pf-sights-title';
    const sightsHead = element('div', 'pf-section-head');
    sightsHead.append(sightsTitle);
    if (sights.length) sightsHead.append(element('span', 'pf-section-hint', '點景點看官方介紹'));
    sightsSection.append(sightsHead);
    if (guides.length) {
      const tourism = element('div', 'pf-tourism');
      tourism.setAttribute('role', 'group');
      tourism.setAttribute('aria-label', '旅遊資訊');
      if (sights.length) tourism.append(element('h3', 'pf-tourism-title', '旅遊資訊'));
      const links = element('ul', 'pf-tourism-links');
      for (const guide of guides) {
        const row = element('li', 'pf-tourism-item');
        row.append(externalLink(guide.label, guide.url, 'pf-guide pf-external'));
        links.append(row);
      }
      tourism.append(links);
      sightsSection.append(tourism);
    }
    const sightsList = element('div', 'pf-sights-list');
    for (const sight of sights) {
      const entry = element('article', 'pf-sight');
      markTravelTarget(entry, travelAnchor('sight', sight.name));
      entry.setAttribute('aria-label', sight.name);
      const name = element('h3','pf-sight-name');
      const official = uniqueExternalLink(sight.name, externalUrl(sight.url)!, 'pf-sight-source pf-external');
      official?.setAttribute('aria-label', `${sight.name}・${sight.sourceName}官方介紹（新分頁）`);
      name.append(official ?? document.createTextNode(sight.name));
      entry.append(name, element('p','pf-sight-description',sight.description));
      const locationIndex = suppliedSights.indexOf(sight) + 1;
      appendPlaceLocation(entry, getPlaceLocation(`sight:${pref.code}:${locationIndex}`, sight.name));
      const readings = getTermPronunciations(pref.code, sight.name)
        .map(sample => createTermPronunciationLine(sample, sight.name))
        .filter((reading): reading is HTMLElement => reading !== null);
      name.after(...readings);
      sightsList.append(entry);
    }
    if (sights.length) sightsSection.append(sightsList);
    page.append(sightsSection);
  }

  if (extraPhotos.length) {
    const gallery = element('section', 'pf-extra-gallery');
    gallery.setAttribute('aria-labelledby', 'pf-extra-title');
    const title = element('h2', 'pf-section-title', '地方風景');
    title.id = 'pf-extra-title';
    const grid = element('div', 'pf-extra-grid');
    for (const extraPhoto of extraPhotos) {
      // Never repeat an image already serving as the original hero.
      if (extraPhoto.url === imageUrl) continue;
      const figure = createExtraPhoto(extraPhoto);
      const caption = figure.querySelector('figcaption');
      if (caption) markTravelTarget(caption, travelAnchor('photo', extraPhoto.caption));
      figure.querySelector('img')!.addEventListener('error', () => {
        if (figure.classList.contains('pf-sight-shared')) {
          figure.querySelector('img')?.remove();
          return;
        }
        if (figure.closest('.lg-item')) { figure.querySelector('img')?.remove(); return; }
        keepPhotoText(caption, note => gallery.before(note));
        figure.remove();
        if (!grid.childElementCount) gallery.remove();
      }, { once: true });
      grid.append(figure);
    }
    gallery.append(title, grid);
    if (grid.childElementCount) page.append(gallery);
  }

  // Resolve shared photos only after the canonical hero/gallery figures exist.
  if (isCanonicalProfile) {
    const entries = page.querySelectorAll<HTMLElement>('.pf-sight');
    sights.forEach((sight, index) => {
      const heroFigure = hero.querySelector<HTMLElement>('.pf-photo');
      const figure = createSightPhoto(pref.code, sight, allExtraPhotos,
        imageUrl && heroFigure && photo ? { url: photo.url, figure: heroFigure } : undefined, undefined, page);
      if (figure) entries[index].append(figure);
    });
  }

  // Mapped cameras belong exclusively to the map page. Only retain safe
  // original-site resources for cameras which cannot be placed on that map.
  if (originalOnly.length) {
    const section = element('section', 'pf-original-section');
    section.setAttribute('aria-labelledby', 'pf-original-title');
    const heading = element('h2', 'pf-section-title', '原站觀看');
    heading.id = 'pf-original-title';
    section.append(heading, element('p', 'pf-list-note', '以下鏡頭未有可用座標，直接在原站觀看。'));
    const list = element('ul', 'pf-original-list');
    for (const camera of originalOnly) {
      const row = element('li', 'pf-original');
      const place = camera.place || camera.name;
      const link = uniqueExternalLink(place, externalUrl(camera.pageUrl)!, 'pf-original-link pf-external');
      if (!link) continue;
      link.setAttribute('aria-label', `${place}・原站觀看（新分頁）`);
      row.append(link);
      if (camera.provider) row.append(element('span', 'pf-provider', camera.provider));
      list.append(row);
    }
    section.append(list);
    if (list.childElementCount) page.append(section);
  }

  const resourceUrl = externalUrl(resource?.url);
  // Keep the original official resource once, never as another map/camera CTA.
  // A repeated guide or original-site destination needs no second visible link.
  if (resource && resourceUrl && text(resource.name) && !linkedUrls.has(resourceUrl)) {
    const door = element('aside', 'pf-resource');
    door.setAttribute('aria-label', '當地官方資源');
    door.append(element('h2', 'pf-subtitle', '當地官方資源'));
    door.append(uniqueExternalLink(resource.name, resourceUrl, 'pf-resource-link pf-external')!);
    if (text(resource.provider)) door.append(element('p', 'pf-resource-provider', resource.provider));
    if (text(resource.note)) door.append(element('p', 'pf-resource-note', resource.note));
    page.append(door);
  }
  // Preserve the original guide/sight links. New citations can point to their
  // existing destinations rather than duplicate the same external source.
  if (isCanonicalProfile) {
    const existingSources = new Map<string, string>();
    let index = 0;
    for (const link of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'))) {
      // Attribution may be collapsed; prefer the always-visible guide/sights.
      if (link.closest('details') || existingSources.has(link.href)) continue;
      if (!link.id) link.id = `pf-existing-source-${pref.code}-${index++}`;
      existingSources.set(link.href, `#${link.id}`);
    }
    const localGuide = createLocalGuide(pref, existingSources);
    if (localGuide) {
      appendMascotStoryShortcuts(shortcuts, localGuide);
      // Shared URLs outlive replaced or withdrawn portraits. Keep this retired
      // Gifu photo fragment on the real athlete article, even for external-only photos.
      if (pref.code === '21') {
        const athlete = findTravelTarget(localGuide, `#${travelAnchor('guide', '高橋尚子：長良川畔的金牌足印')}`);
        if (athlete) athlete.dataset.travelAliases = travelAnchor('photo', '高橋尚子正在參加馬拉松。');
      }
      // Bind exact rendered articles first; the inline binder then moves every
      // bound original (and its deep anchors) into its article, never clones it.
      const bindPhotoArticle = (guideTitle: string, caption: HTMLElement | null, label: string): boolean => {
        const entry = findTravelTarget(localGuide, `#${travelAnchor('guide', guideTitle)}`);
        if (!caption || !entry?.matches('article.lg-item') || entry.getAttribute('aria-label') !== guideTitle) return false;
        if (Array.from(caption.querySelectorAll('a')).some(link => link.getAttribute('href') === `#${entry.id}`)) return true;
        const jump = element('a', 'lg-source', `看實景相片（${label}）`);
        jump.href = `#${caption.id}`;
        const row = element('p', 'lg-item-source');
        row.append(jump);
        entry.append(row);
        const back = element('a', 'pf-credit', `返回文章：${guideTitle}`);
        back.href = `#${entry.id}`;
        caption.append(back);
        return true;
      };
      const heroTitle = getGuideHeroTitle(pref.code, photo);
      const heroBound = Boolean(heroTitle && imageUrl && bindPhotoArticle(heroTitle,
        findTravelTarget(page, '#travel-photo-main'), photo!.alt));
      for (const extraPhoto of allExtraPhotos) {
        const guideTitle = text(extraPhoto.guideTitle);
        if (extraPhoto.code !== pref.code || !guideTitle) continue;
        if (heroBound && extraPhoto.url === imageUrl) continue;
        const caption = findTravelTarget(page, extraPhoto.url === imageUrl
          ? '#travel-photo-main' : `#${travelAnchor('photo', extraPhoto.caption)}`);
        bindPhotoArticle(guideTitle, caption, extraPhoto.caption);
      }
      const locations = localGuide.querySelectorAll<HTMLElement>('[data-destination="true"]');
      const sightsSection = page.querySelector('.pf-sights');
      if (locations.length && sightsSection) {
        const nav = element('nav', 'pf-destination-index');
        nav.setAttribute('aria-label', '更多景點');
        nav.append(element('h3', 'pf-tourism-title', '更多景點 · 點選看本頁介紹'));
        const links = element('ul', 'pf-tourism-links');
        for (const place of Array.from(locations)) {
          const li = element('li', 'pf-tourism-item');
          const link = element('a', 'pf-destination-link', place.getAttribute('aria-label') ?? '');
          link.href = `#${place.id}`;
          li.append(link); links.append(li);
        }
        nav.append(links); sightsSection.append(nav);
      }
      const gallery = page.querySelector('.pf-extra-gallery');
      if (gallery) gallery.after(localGuide);
      else hero.after(localGuide);
    }
  }
  root.replaceChildren(page);
  bindGuideInlinePhotos(page, pref.code, allExtraPhotos);
  if (isCanonicalProfile) bindHistoryArticles(page, pref.code);
  bindTravelTargets(root, page);
}
