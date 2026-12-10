import raw from '../data/pronunciation-terms.json?raw';
export type TermPronunciation = Readonly<{ code: string; title: string; id: string; ja: string; kana: string; source: string; zhGloss?: string }>;
const terms: TermPronunciation[] = JSON.parse(raw);
const byLocalTitle = new Map<string, TermPronunciation[]>();
for (const term of terms) {
  if (!term || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(term.code)
    || typeof term.title !== 'string' || !term.title.trim()
    || !/^term-[a-z0-9-]+$(?![\s\S])/.test(term.id)
    || typeof term.ja !== 'string' || !term.ja.trim()
    || typeof term.kana !== 'string' || !term.kana.trim()
    || typeof term.source !== 'string' || !term.source.trim()) continue;
  const key = `${term.code}:${term.title}`;
  const group = byLocalTitle.get(key) ?? [];
  if (!group.some(sample => sample.id === term.id)) group.push(term);
  byLocalTitle.set(key, group);
}
/** Exact editorial county/title keys only: never infer a term from Chinese prose. */
export function getTermPronunciations(code: string, title: string): readonly TermPronunciation[] {
  return byLocalTitle.get(`${code}:${title}`) ?? [];
}
/** Compatibility for callers needing only the first sample. */
export function getTermPronunciation(code: string, title: string): TermPronunciation | undefined {
  return getTermPronunciations(code, title)[0];
}
