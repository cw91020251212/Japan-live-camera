import historyJson from '../data/history-articles.json?raw';
import { createArticlePhoto, normalizeArticlePhotos, type ArticlePhoto } from './article-photos';
import { travelAnchor, travelPassageHref } from './travel-anchor';
import { markTravelTarget } from './travel-target';
import { appendPlaceLocation, getPlaceLocation } from './place-locations';
import './place-location.css';

export type HistoryArticle = {
  key: string; code: string; kind: 'guide' | 'sight'; title: string; heading?: string;
  paragraphs: string[]; sources: { sourceLabel: string; url: string }[];
  archaeology?: boolean;
  photos?: { article: ArticlePhoto; distinct?: boolean }[];
  existingPhotoUrls?: string[];
  related?: { code: string; kind: 'guide' | 'sight'; title: string; text: string; label: string }[];
};
const records: HistoryArticle[] = JSON.parse(historyJson);
const archaeology = new Set(['三內丸山遺跡', '埼玉古墳群', '西都原古墳群']);
function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}
function target(page: HTMLElement, kind: string, title: string): HTMLElement | undefined {
  if (kind !== 'guide' && kind !== 'sight') return;
  const entries = Array.from(page.querySelectorAll<HTMLElement>(kind === 'guide' ? 'article.lg-item' : 'article.pf-sight'))
    .filter(entry => entry.getAttribute('aria-label') === title && entry.id === travelAnchor(kind, title));
  return entries.length === 1 ? entries[0] : undefined;
}
function paragraph(parent: HTMLElement, className: string, text: string): HTMLParagraphElement {
  const node = parent.ownerDocument.createElement('p'); node.className = className; node.textContent = text; parent.append(node); return node;
}
function normalized(text: string): string { return text.normalize('NFC').replace(/\s+/g, '').trim(); }
function labelArchaeology(page: HTMLElement, entry: HTMLElement): void {
  entry.dataset.archaeology = 'true';
  if (!entry.querySelector('.history-site-label')) paragraph(entry, 'lg-item-detail history-site-label', '考古遺跡 · 古代聚落與墓葬');
  const detail = entry.querySelector<HTMLElement>('.lg-item-detail:not(.history-site-label)');
  if (detail?.textContent?.startsWith('城郭古蹟')) detail.textContent = detail.textContent.replace(/^城郭古蹟/, '考古遺跡');
  const chapter = entry.closest('details.lg-category');
  const label = chapter?.querySelector('.lg-category-label');
  if (label?.textContent?.startsWith('城郭古蹟')) {
    const entries = Array.from(chapter!.querySelectorAll<HTMLElement>('article.lg-item'));
    const allAncient = entries.every(item => archaeology.has(item.getAttribute('aria-label') ?? '') || item.dataset.archaeology === 'true');
    label.textContent = `${allAncient ? '古蹟・考古' : '城郭與古蹟'}（${entries.length}）`;
  }
}
function bindExistingPhoto(page: HTMLElement, entry: HTMLElement, block: HTMLElement, url: string, key: string): void {
  const src = import.meta.env.BASE_URL + url.replace(/^\//, '');
  const images = Array.from(page.querySelectorAll<HTMLImageElement>('img')).filter(img => img.getAttribute('src') === src);
  // A caption target identifies the original, not an ID-free progressive reading copy.
  const image = images.find(img => img.closest('figure')?.querySelector('figcaption[id]')) ?? images[0];
  const figure = image?.closest('figure'); const caption = figure?.querySelector<HTMLElement>('figcaption');
  if (!figure || !caption || entry.contains(figure)) return;
  if (figure.closest('.pf-hero')) {
    // Preserve the primary/lead. A reviewed different inline view makes its old reading copy redundant.
    if (block.querySelector('figure img')) for (const copy of images) {
      if (copy !== image && entry.contains(copy) && !copy.closest('figure')?.querySelector('[id]')) copy.closest('figure')?.remove();
    }
    return;
  }
  // Never steal a photograph from another independently named article.
  const owner = figure.closest('article.lg-item, article.pf-sight');
  if (owner && owner !== entry) return;
  if (!caption.id) markTravelTarget(caption, travelAnchor('photo', caption.querySelector('.pf-extra-place')?.textContent ?? image!.alt));
  // Relocate the complete original: retain caption IDs, reciprocal links and archive credits.
  for (const copy of images) if (copy !== image && entry.contains(copy)) copy.closest('figure')?.remove();
  figure.classList.remove('pf-photo', 'pf-extra-lead');
  figure.classList.add('lg-inline-photo'); image!.className = 'lg-inline-image';
  if (entry.classList.contains('pf-sight')) figure.classList.add('pf-sight-photo');
  image!.loading = 'lazy'; image!.decoding = 'async';
  image!.addEventListener('error', () => image!.remove(), { once: true });
  figure.dataset.historyPhoto = key;
  const citations = block.querySelector('.history-sources');
  block.insertBefore(figure, citations);
}
/** Exact titles and stable IDs are mandatory. No fuzzy DOM matching, county panels, or replacement of legacy images. */
export function bindHistoryArticles(page: HTMLElement, code: string, input: readonly HistoryArticle[] = records): void {
  for (const entry of Array.from(page.querySelectorAll<HTMLElement>('article.lg-item'))) {
    if (archaeology.has(entry.getAttribute('aria-label') ?? '')) labelArchaeology(page, entry);
  }
  for (const record of input) {
    if (!record || record.code !== code || typeof record.title !== 'string') continue;
    const entry = target(page, record.kind, record.title);
    if (!entry || entry.querySelector('[data-history-key]')) continue;
    if (record.archaeology) labelArchaeology(page, entry);
    const block = page.ownerDocument.createElement('div'); block.className = 'history-article-detail'; block.dataset.historyKey = record.key;
    if (record.heading && record.heading !== record.title) {
      const heading = page.ownerDocument.createElement('h4'); heading.className = 'lg-item-title history-detail-title'; heading.textContent = record.heading; block.append(heading);
    }
    appendPlaceLocation(block, getPlaceLocation(`article:${record.key}`, record.title));
    const seen = new Set(Array.from(entry.querySelectorAll('p'), p => normalized(p.textContent ?? '')));
    for (const text of record.paragraphs ?? []) {
      if (typeof text !== 'string' || !text.trim() || seen.has(normalized(text))) continue;
      seen.add(normalized(text)); paragraph(block, 'lg-item-text history-paragraph', text.trim());
    }
    const citations = paragraph(block, 'lg-item-source history-sources', '');
    const urls = new Set<string>();
    for (const source of record.sources ?? []) {
      const url = safeUrl(source?.url); if (!url || !source.sourceLabel?.trim() || urls.has(url)) continue;
      urls.add(url);
      const existing = Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]')).find(a => a.href === url && !a.closest('details:not(.lg-category)'));
      const a = page.ownerDocument.createElement('a'); a.className = 'lg-source history-citation'; a.textContent = source.sourceLabel;
      if (existing) {
        if (!existing.id) existing.id = `history-source-${code}-${record.key.replace(/[^a-zA-Z0-9_-]/g, '-')}-${urls.size}`;
        a.href = `#${existing.id}`; a.setAttribute('aria-label', `${source.sourceLabel}（本頁來源）`);
      } else { a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer external'; }
      if (citations.childNodes.length) citations.append(' · '); citations.append(a);
    }
    if (!citations.childNodes.length) citations.remove();
    for (const item of record.photos ?? []) {
      // Reuse the same public photo validator; supplemental images cannot weaken its rights checks.
      const photo = normalizeArticlePhotos([item.article])[0];
      if (!photo || photo.code !== code || photo.kind !== record.kind || photo.title !== record.title) continue;
      const src = import.meta.env.BASE_URL + photo.photo.url.slice(1);
      if (Array.from(page.querySelectorAll('img')).some(img => img.getAttribute('src') === src)) { bindExistingPhoto(page, entry, block, photo.photo.url, record.key); continue; }
      if (entry.querySelector('figure img') && !item.distinct) continue;
      const figure = createArticlePhoto(photo); figure.dataset.historyPhoto = record.key;
      const caption = figure.querySelector<HTMLElement>('figcaption')!;
      const id = travelAnchor('photo', photo.photo.caption);
      if (!Array.from(page.querySelectorAll('[id]')).some(node => node.id === id)) markTravelTarget(caption, id);
      block.insertBefore(figure, citations.parentNode ? citations : null);
    }
    const anchor = entry.querySelector('.lg-item-source');
    if (anchor) anchor.before(block); else entry.append(block);
    for (const url of record.existingPhotoUrls ?? []) if (/^\/photos\/[a-zA-Z0-9._-]+$/.test(url)) bindExistingPhoto(page, entry, block, url, record.key);
  }
  // A separate county gets a short, explicit gateway, never a second full summit article.
  for (const record of input) for (const related of record.related ?? []) {
    if (related.code !== code) continue;
    const entry = target(page, related.kind, related.title);
    if (!entry || Array.from(entry.querySelectorAll<HTMLElement>('[data-history-gateway]')).some(node => node.dataset.historyGateway === record.key)) continue;
    const row = paragraph(entry, 'lg-item-text history-gateway', related.text); row.dataset.historyGateway = record.key;
    const a = page.ownerDocument.createElement('a'); a.className = 'lg-source history-canonical-link';
    a.href = travelPassageHref(record.code, travelAnchor(record.kind, record.title)); a.textContent = related.label; row.append(' ', a);
    // A gateway owns its existing reciprocal photograph, not a second scenery copy.
    for (const link of Array.from(entry.querySelectorAll<HTMLAnchorElement>('a[href^="#travel-photo-"]'))) {
      const caption = Array.from(page.querySelectorAll<HTMLElement>('figcaption[id]')).find(node => `#${node.id}` === link.getAttribute('href'));
      if (!caption || !Array.from(caption.querySelectorAll('a')).some(back => back.getAttribute('href') === `#${entry.id}`)) continue;
      const src = caption.closest('figure')?.querySelector('img')?.getAttribute('src');
      if (!src?.startsWith(import.meta.env.BASE_URL + 'photos/')) continue;
      bindExistingPhoto(page, entry, entry, src.slice(import.meta.env.BASE_URL.length - 1), record.key);
    }
  }
}

export function getHistoryArticles(): readonly HistoryArticle[] { return records; }
