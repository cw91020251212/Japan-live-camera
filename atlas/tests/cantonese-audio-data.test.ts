import {readFileSync, statSync} from 'node:fs';
import {describe, it, expect} from 'vitest';
import {getCantoneseAudioUrl} from '../src/cantonese-audio';
import {PREFECTURE_PROFILES} from '../src/prefecture-profiles.generated';
import {categoryName} from '../src/local-guide-categories';
import {getLocalGuide} from '../src/local-guide-data';
import {getPrefectureSights} from '../src/prefecture-sights';

describe('Cantonese paragraph recordings', () => {
  it('ships a local MP3 for every real intro, guide paragraph, detail, sight and arrival text', () => {
    const paths = new Set<string>();
    const textAt = new Map<string, string>();
    for (const [code, profile] of Object.entries(PREFECTURE_PROFILES)) {
      const guide = getLocalGuide(code)!;
      const texts = [profile.intro, ...getPrefectureSights(code).slice(0, 2).map(s=>s.description),
        ...(guide.areas ?? []).map(a=>a.text), ...guide.items.map(i=>i.text),
        ...guide.items.filter(i=>i.detail?.trim()).map(i=>`${categoryName(i.category)} · ${i.detail!.trim()}`), guide.access.text];
      for (const text of texts) {
        const url = getCantoneseAudioUrl(text);
        expect(url, text).toMatch(/^\/audio\/yue\/\d\d\/[a-f0-9]{16}\.mp3$/);
        if (paths.has(url!)) { expect(textAt.get(url!)).toBe(text.trim().normalize('NFC')); continue; }
        paths.add(url!); textAt.set(url!, text.trim().normalize('NFC'));
        expect(statSync(`public${url}`).size).toBeGreaterThan(500);
        const b = readFileSync(`public${url}`);
        expect(b.toString('ascii',0,3)==='ID3' || (b[0]===0xff && (b[1]&0xe0)===0xe0)).toBe(true);
      }
    }
    expect(paths.size).toBe(Object.keys(JSON.parse(readFileSync('data/cantonese-paragraphs.json', 'utf8'))).length);
  });
  it('does not use stale or missing text, and preserves outer-space normalization', () => {
    const text=PREFECTURE_PROFILES['01'].intro;
    expect(getCantoneseAudioUrl(` ${text}\n`)).toBe(getCantoneseAudioUrl(text));
    for(const unknown of ['', '__proto__', text+'這是更新後的字句。']) expect(getCantoneseAudioUrl(unknown)).toBeUndefined();
  });
});
