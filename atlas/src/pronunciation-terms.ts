import raw from '../data/pronunciation-terms.json?raw';
export type TermPronunciation = Readonly<{ code: string; title: string; id: string; ja: string; kana: string; source: string; zhGloss?: string }>;
const terms: TermPronunciation[] = JSON.parse(raw);
const byLocalTitle = new Map(terms.map(term => [`${term.code}:${term.title}`, term]));
export function getTermPronunciation(code: string, title: string): TermPronunciation | undefined {
  return byLocalTitle.get(`${code}:${title}`);
}
