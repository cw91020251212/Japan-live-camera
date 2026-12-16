import hydrated from 'virtual:editorial-quotations';
import { getLocalGuide } from './local-guide-data';
import { renderEditorialQuotation, type EditorialQuotation } from './editorial-quotation-render';
import { travelAnchor } from './travel-anchor';
import './editorial-quotations.css';

export type { EditorialQuotation };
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
  return renderEditorialQuotation(entry, q, onFailure);
}
