import { createExtraPhoto, type ExtraPhoto } from './extra-photos';
import { getLocalGuide } from './local-guide-data';
import { findTravelTarget } from './travel-target';
import './guide-inline-photos.css';

type PortraitSubject = { subject: string; sourceUrl?: string; photoUrl?: string };
export type PersonPortrait = PortraitSubject & { otherSubjects?: PortraitSubject[] };
export type PersonPortraits = Record<string, Record<string, PersonPortrait>>;
const datasets = import.meta.glob<unknown>('../data/person-portraits.json', { eager: true, import: 'default' });
const portraits = datasets['../data/person-portraits.json'] as PersonPortraits | undefined;
const bindings = new WeakMap<HTMLElement, () => void>();

function https(value: unknown): string | null {
  if (typeof value !== 'string' || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

/** Canonical hero/gallery images and anchors never move. Reading copies have no IDs,
 * and are created only for visible, expanded articles (not for folded categories).
 * No external portrait is embedded: only an existing credited extra can be published.
 */
export function bindGuideInlinePhotos(page: HTMLElement, code: string, photos: readonly ExtraPhoto[], portraitData: PersonPortraits | undefined = portraits): () => void {
  bindings.get(page)?.();
  const win = page.ownerDocument.defaultView;
  if (!win) return () => {};
  const entries = Array.from(page.querySelectorAll<HTMLElement>('.lg-item'));
  if (!entries.length) return () => {};
  const guide = getLocalGuide(code);
  const people = new Set(guide?.code === code ? guide.items.filter(item => ['people', 'athlete'].includes(item.category)).map(item => item.title.trim()) : []);
  const pending = new Set<HTMLElement>();
  const mounted = new Map<HTMLElement, HTMLElement>();
  let disposed = false;
  let frame: number | undefined;

  const open = (entry: HTMLElement): boolean => {
    for (let parent = entry.parentElement; parent && parent !== page; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS' && !(parent as HTMLDetailsElement).open) return false;
    }
    return true;
  };
  const sources = (entry: HTMLElement): { figure: HTMLElement; photo?: ExtraPhoto }[] => {
    const result: { figure: HTMLElement; photo?: ExtraPhoto }[] = [];
    for (const link of Array.from(entry.querySelectorAll<HTMLAnchorElement>('a[href^="#travel-photo-"]'))) {
      const caption = findTravelTarget(page, link.getAttribute('href'));
      const figure = caption?.closest<HTMLElement>('figure');
      const image = figure?.querySelector('img');
      if (!figure || !image || result.some(item => item.figure === figure)) continue;
      // Bind only the actual reciprocal gallery/hero link, never a similarly named citation.
      if (!Array.from(caption!.querySelectorAll('a')).some(back => back.getAttribute('href') === `#${entry.id}`)) continue;
      const photo = photos.find(photo => photo.code === code && photo.guideTitle?.trim() === entry.getAttribute('aria-label')
        && image.getAttribute('src') === import.meta.env.BASE_URL + photo.url.slice(1));
      result.push({ figure, photo });
    }
    return result;
  };
  const portraitFor = (title: string): PersonPortrait | undefined => {
    const value = portraitData?.[code]?.[title];
    return value && typeof value.subject === 'string' && value.subject.trim() ? value : undefined;
  };
  const create = (entry: HTMLElement): void => {
    if (disposed || !page.isConnected || !open(entry) || mounted.has(entry)) return;
    const title = entry.getAttribute('aria-label') ?? '';
    const portrait = portraitFor(title);
    const isPerson = people.has(title) || Boolean(portrait);
    const matched = sources(entry);
    const subjects = portrait ? [portrait, ...(Array.isArray(portrait.otherSubjects) ? portrait.otherSubjects : [])]
      .filter(subject => subject && typeof subject.subject === 'string' && subject.subject.trim()) : [];
    const isPortrait = (photo?: ExtraPhoto): boolean => Boolean(photo && ((photo as ExtraPhoto & { role?: string }).role === 'portrait'
      || subjects.some(subject => subject.photoUrl && photo.url === subject.photoUrl)));
    matched.sort((a, b) => Number(isPortrait(b.photo)) - Number(isPortrait(a.photo)));
    const block = page.ownerDocument.createElement('div');
    block.className = 'lg-inline-photos';
    if (isPerson) {
      const note = page.ownerDocument.createElement('p');
      note.className = 'lg-inline-photo-note';
      const linked = new Set<string>();
      for (const subject of subjects) {
        const sourceUrl = https(subject.sourceUrl);
        if (!sourceUrl || linked.has(sourceUrl)) continue;
        linked.add(sourceUrl);
        const link = page.ownerDocument.createElement('a');
        link.className = 'lg-source lg-portrait-source';
        link.href = sourceUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer external';
        link.textContent = `查看${subject.subject.trim()}的人物肖像來源 ↗`;
        if (note.childElementCount) note.append(' · ');
        note.append(link);
      }
      if (!matched.length) note.append(linked.size ? '（肖像在原站觀看；本頁未刊載。）' : '未有可在本頁刊載的已核實人物肖像。');
      else if (!matched.some(item => isPortrait(item.photo))) note.append(' 圖中是相關地點，並非人物肖像。');
      if (note.textContent) block.append(note);
    }
    for (const { figure: canonical, photo } of matched) {
      // Original heroes retain their original credit wording; extras use the same renderer.
      const figure = photo && !canonical.classList.contains('pf-photo') ? createExtraPhoto(photo) : canonical.cloneNode(true) as HTMLElement;
      for (const node of [figure, ...Array.from(figure.querySelectorAll<HTMLElement>('[id], [data-travel-target]'))]) {
        node.removeAttribute('id'); node.removeAttribute('data-travel-target'); node.removeAttribute('tabindex');
      }
      figure.classList.remove('pf-photo', 'pf-extra-lead');
      figure.classList.add('lg-inline-photo');
      const image = figure.querySelector('img')!;
      image.className = 'lg-inline-image';
      image.loading = 'lazy';
      const caption = figure.querySelector('figcaption');
      if (isPerson && !isPortrait(photo)) {
        const note = page.ownerDocument.createElement('p');
        note.className = 'lg-inline-photo-note';
        note.textContent = '圖中是相關地點，並非人物肖像';
        caption?.prepend(note);
      } else if (isPerson && photo && isPortrait(photo)) {
        const note = page.ownerDocument.createElement('p');
        note.className = 'lg-inline-photo-note';
        note.textContent = '人物肖像';
        caption?.prepend(note);
      }
      image.addEventListener('error', () => {
        image.remove();
        const note = page.ownerDocument.createElement('p');
        note.className = 'lg-inline-photo-note';
        note.textContent = '相片未能顯示；照片來源及授權見下方。';
        figure.prepend(note);
      }, { once: true });
      block.append(figure);
    }
    if (!block.childElementCount) return;
    // Photos follow the story text, before pronunciation and citation controls.
    const text = entry.querySelector('.lg-item-text');
    const player = text?.nextElementSibling;
    if (player?.classList.contains('cantonese-player')) player.after(block);
    else if (text) text.after(block);
    else entry.append(block);
    mounted.set(entry, block);
  };
  const observer = typeof win.IntersectionObserver === 'function' ? new win.IntersectionObserver(records => {
    for (const record of records) if (record.isIntersecting) {
      const entry = record.target as HTMLElement;
      if (open(entry)) { create(entry); observer?.unobserve(entry); pending.delete(entry); }
    }
  }, { rootMargin: '160px 0px' }) : undefined;
  const checkViewport = (): void => {
    frame = undefined;
    if (!page.isConnected) { dispose(); return; }
    for (const entry of pending) {
      const rect = entry.getBoundingClientRect();
      // A non-laid-out or hidden article cannot be near the reading viewport.
      if (rect.width > 0 && rect.height > 0 && rect.bottom >= -160 && rect.top <= win.innerHeight + 160 && open(entry)) {
        create(entry); pending.delete(entry);
      }
    }
  };
  const schedule = (): void => {
    if (!observer && frame === undefined) frame = win.requestAnimationFrame ? win.requestAnimationFrame(checkViewport) : win.setTimeout(checkViewport, 16);
  };
  const sync = (): void => {
    for (const entry of entries) {
      if (!open(entry)) {
        mounted.get(entry)?.remove(); mounted.delete(entry);
        pending.delete(entry); observer?.unobserve(entry);
      } else if (!mounted.has(entry)) {
        pending.add(entry); observer?.observe(entry);
      }
    }
    schedule();
  };
  const removal = new win.MutationObserver(() => { if (!page.isConnected) dispose(); });
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    observer?.disconnect(); removal.disconnect();
    page.removeEventListener('toggle', sync, true);
    win.removeEventListener('scroll', schedule); win.removeEventListener('resize', schedule);
    if (frame !== undefined) { if (win.cancelAnimationFrame) win.cancelAnimationFrame(frame); else win.clearTimeout(frame); }
    pending.clear();
    for (const block of mounted.values()) block.remove();
    mounted.clear();
    if (bindings.get(page) === dispose) bindings.delete(page);
  };
  bindings.set(page, dispose);
  page.addEventListener('toggle', sync, true);
  if (!observer) { win.addEventListener('scroll', schedule, { passive: true }); win.addEventListener('resize', schedule); }
  removal.observe(page.ownerDocument.documentElement, { childList: true, subtree: true });
  sync();
  return dispose;
}
