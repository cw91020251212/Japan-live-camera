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
function source(doc: Document, label: string, href: string): HTMLAnchorElement {
  const a = doc.createElement('a'); a.className = 'lg-source'; a.textContent = label;
  a.setAttribute('aria-label', `${label}（新分頁）`);
  a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer external'; return a;
}

export function renderEditorialQuotation(entry: HTMLElement, q: EditorialQuotation, onFailure?: () => void): boolean {
  const doc = entry.ownerDocument;
  const block = doc.createElement('section'); block.className = 'lg-design-criticism';
  block.dataset.editorialQuotation = q.code;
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
