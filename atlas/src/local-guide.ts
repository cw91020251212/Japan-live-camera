import { categoryName } from './local-guide-categories';
import type { Prefecture } from './regions';
import type { LocalGuide } from './local-guide-data';
import { createPronunciationPlayer, createTermPronunciationLine, stopPronunciationWithin } from './pronunciation-player';
import { travelAnchor } from './travel-anchor';
import { markTravelTarget } from './travel-target';
import { appendOfficialGuideMedia } from './official-guide-media';
import { appendPlaceLocation } from './place-locations-ui';
import { createYouTubeVideoCard } from './youtube-video-card';
import {
  applyEditorialQuotation,
  applyGuideArticlePhoto,
  applyMascotStaticEmbed,
  resolveLocalGuide,
  resolveMascotSourceImage,
  resolvePlaceLocation,
  resolveTermPronunciations,
} from './prefecture-slot';
import './local-guide.css';
import './place-location.css';

const REGION_NAMES: Record<string, string> = {
  hokkaido: '北海道地方', tohoku: '東北地方', kanto: '關東地方', chubu: '中部地方',
  kansai: '近畿・關西地方', chugoku: '中國地方', shikoku: '四國地方', kyushu: '九州・沖繩地方',
};
type Item = LocalGuide['items'][number];

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}
function clean(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }

/** Editorial citations are HTTPS only, without credentials or ambiguous separators. */
export function localGuideHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function citation(label: string, url: string, reference?: string): HTMLAnchorElement {
  const link = node('a', 'lg-source', `${label} ↗`);
  link.href = reference ?? url;
  if (reference) {
    link.textContent = `${label}（見來源）`;
    link.setAttribute('aria-label', `${label}（前往本頁已列來源）`);
  } else {
    link.target = '_blank';
    link.rel = 'noopener noreferrer external';
    link.setAttribute('aria-label', `${label}（來源，新分頁）`);
  }
  return link;
}
function renderItem(code: string, item: Item, source: (label: string, url: string) => HTMLAnchorElement, uniqueMascot = true, locationId?: string): HTMLElement {
  const entry = node('article', 'lg-item');
  markTravelTarget(entry, travelAnchor('guide', item.title));
  entry.setAttribute('aria-label', clean(item.title));
  entry.append(node('h3', 'lg-item-title', clean(item.title)), node('p', 'lg-item-text', clean(item.text)));
  const readings = resolveTermPronunciations(code, clean(item.title))
    .map(sample => createTermPronunciationLine(sample, clean(item.title)))
    .filter((reading): reading is HTMLElement => reading !== null);
  entry.querySelector('h3')!.after(...readings);
  applyGuideArticlePhoto(entry, code, clean(item.title), item.category);
  const video = createYouTubeVideoCard(item.video?.videoId, item.video?.title, item.title);
  if (video) entry.append(video);
  if (item.destination) entry.dataset.destination = 'true';
  if (clean(item.detail)) entry.append(node('p', 'lg-item-detail', `${categoryName(item.category)} · ${clean(item.detail)}`));
  if (locationId) appendPlaceLocation(entry, resolvePlaceLocation(code, locationId, clean(item.title)));
  const credit = node('p', 'lg-item-source');
  credit.append(source(clean(item.sourceLabel), localGuideHttpsUrl(item.url)!));
  const extra = item.extraSource;
  const extraUrl = localGuideHttpsUrl(extra?.url);
  if (extraUrl && extraUrl !== localGuideHttpsUrl(item.url) && clean(extra?.sourceLabel)) {
    credit.append(' · ', source(clean(extra?.sourceLabel), extraUrl));
  }
  if (item.category === 'mascot') {
    entry.dataset.mascotStory = '';
    const imagePage = localGuideHttpsUrl(resolveMascotSourceImage(code));
    const appendImageFallback = (): void => {
      if (!entry.querySelector('.pf-article-photo img, .lg-mascot-static-embed img') && !credit.querySelector('.lg-mascot-image-fallback')
        && imagePage && imagePage !== extraUrl && imagePage !== localGuideHttpsUrl(item.url)) {
        const fallback = citation('看官方角色圖片', imagePage);
        fallback.classList.add('lg-mascot-image-fallback'); credit.append(' · ', fallback);
      }
    };
    if (uniqueMascot) applyMascotStaticEmbed(entry, code, clean(item.title), item.category, appendImageFallback);
    appendOfficialGuideMedia(entry, code, clean(item.title), item.category);
    appendImageFallback();
    if (uniqueMascot && applyEditorialQuotation(entry, code, clean(item.title), item.category, appendImageFallback)) credit.querySelector('.lg-mascot-image-fallback')?.remove();
  }
  entry.append(credit);
  return entry;
}

/** Render a supplied snapshot without sorting or modifying the source object. */
export function renderLocalGuide(pref: Prefecture, guide: LocalGuide, existingSources: ReadonlyMap<string, string> = new Map()): HTMLElement | null {
  if (guide.code !== pref.code) return null;
  const references = new Map(existingSources);
  const itemIndexes = new Map(guide.items.map((item, index) => [item, index + 1]));
  const locationId = (item: Item) => {
    const index = itemIndexes.get(item);
    return index ? `guide:${pref.code}:${index}` : undefined;
  };
  let sourceIndex = 0;
  const source = (label: string, url: string, visible = true): HTMLAnchorElement => {
    const reference = references.get(url);
    const safeReference = reference && /^#[A-Za-z][\w-]*$/.test(reference) ? reference : undefined;
    const link = citation(label, url, safeReference);
    if (!safeReference && visible) {
      link.id = `lg-source-${pref.code}-${sourceIndex++}`;
      references.set(url, `#${link.id}`);
    }
    return link;
  };
  const seen = new Set<string>();
  const items = (Array.isArray(guide.items) ? guide.items : []).filter(item => {
    if (!item || !clean(item.category) || !clean(item.title) || !clean(item.text)
      || !clean(item.sourceLabel) || !localGuideHttpsUrl(item.url)) return false;
    const key = `${clean(item.title)}\n${clean(item.text)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const uniqueMascot = (item: Item): boolean => items.filter(other => other.category === 'mascot' && clean(other.title) === clean(item.title)).length === 1;
  const wrapper = node('div', 'pf-local-guide');
  if (items.length) {
    const areas = (guide.areas ?? []).filter(area => /^[a-z]+$/.test(area.id) && clean(area.title)
      && clean(area.text) && clean(area.sourceLabel) && localGuideHttpsUrl(area.url));
    const byArea = new Map(areas.map(area => [area.id, area]));
    const regional = byArea.size > 0;
    const highlights = node('section', 'lg-highlights');
    highlights.setAttribute('aria-labelledby', 'lg-highlights-title');
    const heading = node('h2', 'lg-title', regional ? `${pref.zh}分區遊` : '先認識這裡');
    heading.id = 'lg-highlights-title';
    highlights.append(heading);
    if (regional) {
      const wide = items.filter(item => item.area === 'statewide');
      if (wide.length) {
        highlights.append(node('h3', 'lg-title', '全道代表'));
        wide.forEach(item => highlights.append(renderItem(pref.code, item, source, uniqueMascot(item), locationId(item))));
      }
    } else {
      const list = node('div', 'lg-highlight-list');
      items.slice(0, 3).forEach(item => list.append(renderItem(pref.code, item, source, uniqueMascot(item), locationId(item))));
      highlights.append(list);
    }
    const categories = new Map<string, Item[]>();
    if (regional) for (const area of areas) categories.set(area.title, []);
    for (const item of regional ? items.filter(item => item.area !== 'statewide') : items.slice(3)) {
      const label = regional ? (byArea.get(item.area ?? '')?.title ?? '其他地方故事') : categoryName(item.category);
      const group = categories.get(label) ?? [];
      group.push(item);
      categories.set(label, group);
    }
    if (categories.size) {
      const more = node('div', 'lg-more');
      const status = node('p', 'lg-feedback');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.setAttribute('aria-atomic', 'true');
      if (regional) more.append(node('p', 'lg-more-hint', '跨區路程長，排行程前可先比較車程。'));
      let index = 0;
      for (const [label, group] of categories) {
        const area = areas.find(area => area.title === label);
        const details = node('details', 'lg-category');
        details.open = true;
        let lastOpen = details.open;
        const summary = node('summary', 'lg-summary');
        const action = node('span', 'lg-toggle-hint', '收合');
        action.setAttribute('aria-hidden', 'true');
        summary.append(node('span', 'lg-category-label', area ? label : `${label}（${group.length}）`), action);
        const body = node('div', 'lg-category-items');
        body.id = `lg-category-${pref.code}-${index++}`;
        summary.setAttribute('aria-controls', body.id);
        if (area) {
          const intro = node('div', 'lg-area-intro');
          markTravelTarget(intro, `travel-area-${area.id}`);
          intro.append(node('p', 'lg-item-text', area.text), source(area.sourceLabel, area.url, false));
          body.append(intro);
        }
        group.forEach(item => body.append(renderItem(pref.code, item, (label, url) => source(label, url, false), uniqueMascot(item), locationId(item))));
        details.append(summary, body);
        details.addEventListener('toggle', () => {
          action.textContent = details.open ? '收合' : '展開';
          // Native details queues an initial toggle; do not announce every chapter on load.
          if (details.open === lastOpen) return;
          lastOpen = details.open;
          status.textContent = details.open ? `已展開${label}，${group.length} 則內容。` : `已收合${label}。`;
          if (!details.open) stopPronunciationWithin(details);
        });
        more.append(details);
      }
      more.append(status);
      highlights.append(more);
    }
    wrapper.append(highlights);
  }

  const facts = node('section', 'lg-facts');
  facts.setAttribute('aria-labelledby', 'lg-facts-title');
  const factsHeading = node('h2', 'lg-title', '地方小檔案');
  factsHeading.id = 'lg-facts-title';
  const definition = node('dl', 'lg-fact-list');
  const fact = (label: string, value: string, targetId?: string): HTMLElement => {
    const row = node('div', 'lg-fact');
    if (targetId) markTravelTarget(row, targetId);
    row.append(node('dt', 'lg-fact-label', label), node('dd', 'lg-fact-value', value));
    definition.append(row);
    return row.querySelector('dd')!;
  };
  if (clean(guide.reading)) {
    const name = fact('日文讀音', `${pref.ja}・${clean(guide.reading)}`, 'travel-reading');
    name.textContent = '';
    const japanese = node('span', 'lg-pref-japanese', `${pref.ja}・${clean(guide.reading)}`);
    japanese.lang = 'ja';
    name.append(japanese);
    const player = createPronunciationPlayer({ id: `pref-${pref.code}`, ja: pref.ja, kana: clean(guide.reading) });
    if (player) name.append(' ', player);
    const link = source('總務省・地名表', 'https://www.soumu.go.jp/denshijiti/code.html');
    link.lang = 'zh-Hant';
    name.append(' ', link);
    if (player) {
      const credits = node('a', 'lg-source', '語音出處');
      credits.href = `${import.meta.env.BASE_URL}audio/ja/credits.html`;
      credits.lang = 'zh-Hant';
      name.append(' ・ ', credits);
      name.append(' ・ ', node('small', 'lg-pronunciation-disclosure', '日語合成語音'));
    }
  }
  if (Object.hasOwn(REGION_NAMES, pref.regionId)) fact('所在地方', REGION_NAMES[pref.regionId]);
  if (clean(guide.capital)) fact('行政中心', clean(guide.capital), 'travel-capital').append(' ', source('縣廳地址表', 'https://www.j-lis.go.jp/spd/code-address/todouhuken/cms_16914188.html'));
  const population = guide.population;
  const populationUrl = localGuideHttpsUrl(population?.url);
  if (population && Number.isSafeInteger(population.persons) && population.persons >= 0
    && clean(population.asOf) && clean(population.sourceLabel) && populationUrl) {
    const value = fact('人口', `${new Intl.NumberFormat('zh-TW').format(population.persons)} 人`);
    value.append(node('span', 'lg-measurement', `統計日期：${clean(population.asOf)}`), source(clean(population.sourceLabel), populationUrl));
  }
  const area = guide.area;
  const areaUrl = localGuideHttpsUrl(area?.url);
  if (area && Number.isFinite(area.squareKilometers) && area.squareKilometers > 0
    && Math.abs(Math.round(area.squareKilometers * 100) - area.squareKilometers * 100) <= 1e-7
    && clean(area.asOf) && clean(area.sourceLabel) && areaUrl) {
    const value = fact('面積', `${new Intl.NumberFormat('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(area.squareKilometers)} km²${area.isReferenceValue ? '＊' : ''}`);
    value.append(node('span', 'lg-measurement', `平方公里 · 基準日：${clean(area.asOf)}`), source(clean(area.sourceLabel), areaUrl));
    if (area.isReferenceValue) value.append(node('span', 'lg-measurement', '＊參考值：含縣界未定區域。'));
  }
  if (definition.childElementCount) facts.append(factsHeading, definition);
  const access = guide.access;
  const accessUrl = localGuideHttpsUrl(access?.url);
  if (access && clean(access.text) && clean(access.sourceLabel) && accessUrl) {
    if (!facts.childElementCount) facts.append(factsHeading);
    const arrival = node('div', 'lg-arrival');
    markTravelTarget(arrival, 'travel-access');
    arrival.append(node('h3', 'lg-arrival-title', '如何抵達'), node('p', 'lg-arrival-text', clean(access.text)), source(clean(access.sourceLabel), accessUrl));
    facts.append(arrival);
  }
  if (facts.childElementCount) wrapper.append(facts);
  return wrapper.childElementCount ? wrapper : null;
}

/** Derive navigation from rendered stories, never from an unrelated photo or video list. */
export function appendMascotStoryShortcuts(nav: HTMLElement, guide: HTMLElement): void {
  for (const article of Array.from(guide.querySelectorAll<HTMLElement>('article[data-mascot-story][data-travel-target]'))) {
    const title = article.getAttribute('aria-label');
    if (!title || article.id !== travelAnchor('guide', title)) continue;
    const link = node('a', 'pf-jump lg-mascot-shortcut', `睇吉祥物：${title.split(/[：:]/, 1)[0]}`);
    link.href = `#${article.id}`;
    link.setAttribute('aria-label', `睇吉祥物：${title}（前往本頁故事）`);
    nav.append(link);
  }
}

export function createLocalGuide(pref: Prefecture, existingSources?: ReadonlyMap<string, string>): HTMLElement | null {
  const guide = resolveLocalGuide(pref.code);
  return guide ? renderLocalGuide(pref, guide, existingSources) : null;
}
