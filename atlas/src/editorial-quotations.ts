import hydrated from 'virtual:editorial-quotations';
import { getLocalGuide } from './local-guide-data';
import { travelAnchor } from './travel-anchor';
import './editorial-quotations.css';

type Paragraph = { text: string; url: string; label: string };
export type EditorialQuotation = {
  code: string; title: string; subjects: string[]; paragraphs: Paragraph[];
  sourcePage: string; workTitle: string; credit: string; alt: string; caption: string;
  author: string | { status: 'named' | 'not-stated' | 'anonymous'; name?: string; publisher: string; owner: string };
  dataUri: string; width: number; height: number; reducedSha256: string;
};
function text(x: unknown): x is string { return typeof x === 'string' && x.trim() === x && Boolean(x) && !/[\u0000-\u001f\u007f]/.test(x); }
function https(x: unknown): boolean {
  if (!text(x) || /[\\\s]/.test(x)) return false;
  try { const u = new URL(x); return u.protocol === 'https:' && !u.username && !u.password && !u.port; } catch { return false; }
}
function valid(x: unknown): x is EditorialQuotation {
  if (!x || typeof x !== 'object') return false;
  const q = x as EditorialQuotation;
  const matches = getLocalGuide(q.code)?.items.filter(item => item.title === q.title);
  if (!matches || matches.length !== 1 || matches[0].category !== 'mascot'
    || !['title', 'workTitle', 'credit', 'alt', 'caption'].every(key => text(q[key as keyof EditorialQuotation]))
    || !https(q.sourcePage) || !Array.isArray(q.subjects) || !q.subjects.length
    || !q.subjects.every(s => text(s) && q.title.includes(s) && q.alt.includes(s))
    || !Array.isArray(q.paragraphs) || q.paragraphs.length < 2
    || !q.paragraphs.every(p => p && text(p.text) && p.text.length >= 100 && text(p.label) && https(p.url))
    || new Set(q.paragraphs.map(p => p.url)).size < 2
    || ![q.width, q.height].every(n => Number.isSafeInteger(n) && n > 0 && n <= 320)
    || !/^[a-f0-9]{64}$/.test(q.reducedSha256)
    || typeof q.dataUri !== 'string' || q.dataUri.length > 550000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(q.dataUri)) return false;
  if (typeof q.author === 'string') { if (!text(q.author)) return false; }
  else if (!q.author || !['named', 'not-stated', 'anonymous'].includes(q.author.status) || !text(q.author.publisher) || !text(q.author.owner)
    || (q.author.status === 'named' ? !text(q.author.name) : Boolean(q.author.name))) return false;
  // Check actual PNG header dimensions too: presentation metadata cannot hide a large raster.
  try {
    const bytes = atob(q.dataUri.slice(22));
    const n = (i: number) => ((bytes.charCodeAt(i) << 24) >>> 0) + (bytes.charCodeAt(i + 1) << 16) + (bytes.charCodeAt(i + 2) << 8) + bytes.charCodeAt(i + 3);
    return bytes.slice(0, 8) === '\x89PNG\r\n\x1a\n' && bytes.slice(12, 16) === 'IHDR' && n(16) === q.width && n(20) === q.height;
  } catch { return false; }
}
const supplied = Array.isArray(hydrated) ? hydrated.filter(valid) : [];
const reviewed = supplied.filter(q => supplied.filter(other => other.code === q.code || other.reducedSha256 === q.reducedSha256).length === 1);
const signature = (q: unknown): string | undefined => { try { return JSON.stringify(q); } catch { return undefined; } };
/** Exact build-reviewed allowlist; callers cannot inject replacement artwork or text. */
export function normalizeEditorialQuotations(input: unknown): EditorialQuotation[] {
  if (!Array.isArray(input)) return [];
  return reviewed.filter(q => input.some(value => signature(value) === signature(q))).map(q => structuredClone(q));
}
export function getEditorialQuotations(code: string): EditorialQuotation[] { return reviewed.filter(q => q.code === code).map(q => structuredClone(q)); }
function source(doc: Document, label: string, href: string): HTMLAnchorElement {
  const a = doc.createElement('a'); a.className = 'lg-source'; a.textContent = label;
  a.setAttribute('aria-label', `${label}（新分頁）`);
  a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer external'; return a;
}
/** Only the real original story can own this image. Existing static pictures always win.
 * No preview/card/gallery API is provided. Original body and optional videos stay intact. */
export function appendEditorialQuotation(entry: HTMLElement, code: string, title: string, category: string,
  onFailure?: () => void, input: unknown = getEditorialQuotations(code)): boolean {
  if (category !== 'mascot' || entry.tagName !== 'ARTICLE' || entry.id !== travelAnchor('guide', title)
    || entry.getAttribute('aria-label') !== title || !entry.querySelector('.lg-item-text')
    || entry.querySelector('.lg-design-criticism')
    || entry.querySelector('.pf-article-photo img, .lg-mascot-static-embed img, .lg-design-quotation img')) return false;
  const q = normalizeEditorialQuotations(input).find(q => q.code === code && q.title === title);
  if (!q) return false;
  const doc = entry.ownerDocument;
  const block = doc.createElement('section'); block.className = 'lg-design-criticism';
  block.dataset.editorialQuotation = code;
  const heading = doc.createElement('h4'); heading.textContent = '造型細讀'; block.append(heading);
  for (const paragraph of q.paragraphs) {
    const p = doc.createElement('p'); p.className = 'lg-design-analysis';
    let end = 0;
    for (const match of paragraph.text.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
      const index = match.index!;
      p.append(paragraph.text.slice(end, index));
      p.append(https(match[2]) ? source(doc, match[1], match[2]) : doc.createTextNode(match[0]));
      end = index + match[0].length;
    }
    p.append(paragraph.text.slice(end));
    p.append(' ', source(doc, paragraph.label, paragraph.url)); block.append(p);
  }
  const figure = doc.createElement('figure'); figure.className = 'lg-design-quotation';
  const image = doc.createElement('img'); image.alt = q.alt; image.width = q.width; image.height = q.height;
  image.style.maxWidth = `${q.width}px`; image.loading = 'lazy'; image.decoding = 'async';
  const caption = doc.createElement('figcaption');
  const description = doc.createElement('p'); description.textContent = `圖像引述：${q.workTitle}`;
  const credit = doc.createElement('p'); credit.textContent = q.credit;
  const author = doc.createElement('p');
  author.textContent = typeof q.author === 'string' ? q.author : `${q.author.status === 'named' ? `繪者：${q.author.name}` : q.author.status === 'anonymous' ? '繪者：匿名' : '原圖未署繪者名'}；發布：${q.author.publisher}；權利人：${q.author.owner}`;
  const origin = doc.createElement('p'); origin.append(source(doc, q.workTitle, q.sourcePage));
  caption.append(description, credit, author, origin); figure.append(image, caption);
  // A full figure next to its criticism, not a hero before the original story.
  block.querySelector('.lg-design-analysis')!.after(figure);
  entry.querySelector('.lg-item-text')!.after(block);
  image.addEventListener('error', () => { block.remove(); onFailure?.(); }, { once: true });
  image.src = q.dataUri;
  return true;
}
