import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { searchTravel, type TravelHit } from '../src/travel-search';
import { travelAnchor } from '../src/travel-anchor';
import { PREFECTURES } from '../src/regions';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { getPrefectureSights } from '../src/prefecture-sights';
import { getLocalGuide } from '../src/local-guide-data';
import { getExtraPhotos } from '../src/extra-photos';
import { getTermPronunciations } from '../src/pronunciation-terms';

const target = (hits: TravelHit[], code: string, anchor: string) => hits.find(hit => hit.code === code && hit.anchor === anchor);

describe('travel search over rendered prefecture content', () => {
  it('returns no results for empty, punctuation-only, or absent terms', () => {
    for (const query of ['', '  \n ', '！「」#', 'unlisted-phrase-9d471e', '不存在的景點名字xyz']) {
      expect(searchTravel(query)).toEqual([]);
    }
  });

  it('puts all 47 exact prefecture names first and also finds literal names inside articles', () => {
    for (const pref of PREFECTURES) {
      const guide = getLocalGuide(pref.code)!;
      for (const query of [pref.zh, pref.ja, guide.reading]) {
        expect(searchTravel(query)[0], query).toMatchObject({
          code: pref.code, prefecture: pref.zh, title: pref.zh, anchor: 'pf-title', match: 'title',
        });
      }
    }
    expect(searchTravel('北海道 北海道')).toEqual(searchTravel('北海道'));
    expect(target(searchTravel('北海道'), '01', travelAnchor('guide', '成吉思汗烤羊肉'))?.snippet).toContain('北海道鄉土料理');
    const across = target(searchTravel('東京'), '12', travelAnchor('guide', '鋸山採石遺跡'));
    expect(across).toMatchObject({ match: 'body' });
    expect(across!.snippet).toContain('東京灣展望台');
    expect(searchTravel('长野县')[0]?.code).toBe('20');
    expect(searchTravel('冲绳县')[0]?.code).toBe('47');
    expect(searchTravel('ホッカイドウ')[0]?.code).toBe('01');
  });

  it('indexes actual intros, all directory sights, every guide item, access and capitals for every page', () => {
    for (const pref of PREFECTURES) {
      const profile = getPrefectureProfile(pref.code);
      const intro = target(searchTravel(profile.intro), pref.code, 'travel-intro');
      expect(intro, pref.zh).toMatchObject({ match: 'body' });
      expect(profile.intro).toContain(intro!.snippet);
      for (const sight of getPrefectureSights(pref.code)) {
        expect(target(searchTravel(`${pref.zh} ${sight.name}`), pref.code, travelAnchor('sight', sight.name)), sight.name)
          .toMatchObject({ title: sight.name, match: 'title' });
        const body = target(searchTravel(sight.description), pref.code, travelAnchor('sight', sight.name));
        expect(body, sight.name).toMatchObject({ match: 'body', snippet: sight.description });
      }
      const guide = getLocalGuide(pref.code)!;
      for (const item of guide.items) {
        expect(target(searchTravel(`${pref.zh} ${item.title}`), pref.code, travelAnchor('guide', item.title)), item.title)
          .toMatchObject({ title: item.title, match: 'title' });
        const body = target(searchTravel(item.text), pref.code, travelAnchor('guide', item.title));
        expect(body, item.title).toMatchObject({ match: 'body' });
        expect(item.text).toContain(body!.snippet);
      }
      expect(target(searchTravel(guide.access.text), pref.code, 'travel-access'), pref.zh).toMatchObject({ match: 'body' });
      expect(target(searchTravel(`${pref.zh} ${guide.capital}`), pref.code, 'travel-capital'), pref.zh)
        .toMatchObject({ snippet: guide.capital, match: 'body' });
      expect(target(searchTravel(`${pref.zh} 日文讀音`), pref.code, 'travel-reading'))
        .toMatchObject({ snippet: `${pref.ja}・${guide.reading}` });
    }
  });

  it('finds mascots and athletes in all 47 prefectures', () => {
    for (const term of ['吉祥物', '運動員', '运动员']) {
      expect(new Set(searchTravel(term).map(hit => hit.code)).size).toBe(47);
    }
  });

  it('finds body-only local references with the matched source sentence', () => {
    const item = getLocalGuide('04')!.items.find(item => item.text.includes('伊達政宗'))!;
    expect(item.title).not.toContain('伊達政宗');
    const hit = target(searchTravel('宮城 伊达政宗'), '04', travelAnchor('guide', item.title));
    expect(hit).toMatchObject({ title: item.title, match: 'body' });
    expect(hit!.snippet).toContain('伊達政宗');
    expect(item.text).toContain(hit!.snippet);
    expect(hit!.snippet).not.toContain('仙台市青葉山');

    const hokkaido = getLocalGuide('01')!.items.find(item => item.title !== '洞爺湖' && item.text.includes('洞爺湖'))!;
    expect(hokkaido).toBeDefined();
    const lake = target(searchTravel('北海道 洞爷湖'), '01', travelAnchor('guide', hokkaido.title));
    expect(lake).toMatchObject({ title: hokkaido.title, match: 'body' });
    expect(lake!.snippet).toContain('洞爺湖');
    expect(hokkaido.text).toContain(lake!.snippet);
    expect(searchTravel('洞爷湖')).toEqual(searchTravel('洞爺湖'));
  });

  it('ranks exact/partial title hits ahead of body hits and keeps deterministic ordering', () => {
    const hits = searchTravel('松本城');
    expect(hits[0]).toMatchObject({ title: '松本城', match: 'title', code: '20' });
    expect(hits.some(hit => hit.match === 'body')).toBe(true);
    const firstBody = hits.findIndex(hit => hit.match === 'body');
    expect(hits.slice(firstBody).every(hit => hit.match === 'body')).toBe(true);
    expect(searchTravel('松本城')).toEqual(hits);
    const copy = searchTravel('松本城');
    copy[0].title = 'mutated';
    expect(searchTravel('松本城')[0].title).toBe('松本城');
  });

  it('requires all subjects in one section and uses prefecture names as context', () => {
    expect(searchTravel('北海道 雪像')).not.toHaveLength(0);
    expect(searchTravel('北海道 雪像').every(hit => hit.code === '01')).toBe(true);
    expect(searchTravel('青森 雪像')).toEqual([]);
    expect(searchTravel('北海道 青森 雪像')).toEqual([]);
    expect(searchTravel('北海道 雪像 羊肉')).toEqual([]);
    const combined = searchTravel('北海道 成吉思汗 蔬菜');
    expect(combined).toHaveLength(1);
    expect(combined[0]).toMatchObject({ title: '成吉思汗烤羊肉', match: 'body' });
    expect(combined[0].snippet).toContain('蔬菜');
    expect(searchTravel('海').some(hit => hit.match === 'body')).toBe(true);
  });

  it('folds common Chinese/Japanese variants, kana, width and Latin case without altering source snippets', () => {
    expect(searchTravel('北海道 小樽运河')).toEqual(searchTravel('北海道 小樽運河'));
    expect(searchTravel('长野县 松本城')).toEqual(searchTravel('長野県 松本城'));
    expect(searchTravel('岩手县 碗子荞麦面')).toEqual(searchTravel('岩手縣 碗子蕎麥麵'));
    expect(searchTravel('ＡＩＲＰＯＲＴ')).toEqual(searchTravel('airport'));
    expect(target(searchTravel('airport'), '01', 'travel-access')?.snippet).toContain('Airport');
    expect(searchTravel('ジンギスカン')).toEqual(searchTravel('じんぎすかん'));
    expect(searchTravel('ｼﾞﾝｷﾞｽｶﾝ')).toEqual(searchTravel('じんぎすかん'));
  });

  it('indexes every pronunciation form associated with rendered guide items and sights, preserving source snippets', () => {
    for (const pref of PREFECTURES) {
      const articles = [
        ...getLocalGuide(pref.code)!.items.map(item => ({ title: item.title, text: item.text, kind: 'guide' as const })),
        ...getPrefectureSights(pref.code).slice(0, 12).map(sight => ({ title: sight.name, text: sight.description, kind: 'sight' as const })),
      ];
      for (const article of articles) {
        const readings = getTermPronunciations(pref.code, article.title);
        const sources = [article.text, ...readings.flatMap(reading => [
          reading.ja === article.title || reading.ja === reading.kana ? reading.kana : `${reading.ja}・${reading.kana}`,
          reading.zhGloss ?? '',
        ])];
        for (const reading of readings) {
          for (const query of [reading.ja, reading.kana]) {
            const hit = target(searchTravel(`${pref.zh} ${query}`), pref.code, travelAnchor(article.kind, article.title));
            expect(hit, `${pref.code}:${article.title}:${query}`).toBeDefined();
            if (hit!.match === 'body') expect(sources.some(source => source.includes(hit!.snippet))).toBe(true);
          }
        }
      }
    }
  });

  it('matches Japanese 温泉 against the original Traditional 溫泉 sentence, not rewritten reading text', () => {
    const item = getLocalGuide('01')!.items.find(item => item.text.includes('大湯沼川天然足湯'))!;
    const anchor = travelAnchor('guide', item.title);
    const hit = target(searchTravel('北海道 温泉'), '01', anchor);
    expect(hit).toMatchObject({ match: 'body' });
    expect(hit!.snippet).toContain('溫泉');
    expect(hit!.snippet).not.toContain('温泉');
    expect(item.text).toContain(hit!.snippet);
    expect(target(searchTravel('北海道 溫泉'), '01', anchor)).toEqual(hit);
  });

  it('indexes pronunciation for visible twelve sights, rejecting invalid readings and entries beyond the limit', async () => {
    vi.resetModules();
    const sights = await import('../src/prefecture-sights');
    const terms = await import('../src/pronunciation-terms');
    const originalSights = sights.getPrefectureSights;
    const originalTerms = terms.getTermPronunciations;
    const first = originalSights('01')[0];
    const fillers = Array.from({ length: 9 }, (_, index) => ({
      ...first,
      name: `測試景點${index + 1}`,
      description: `這是測試景點的實用旅遊介紹${index + 1}。`,
      url: `https://example.jp/filler-${index + 1}`,
    }));
    const twelfth = { ...first, name: '第十二景點', description: '這是第十二項景點的實用旅遊介紹。', url: 'https://example.jp/twelfth' };
    const extra = { ...first, name: '函館山', description: '函館市街を見渡す展望地。', url: 'https://example.jp/extra' };
    const expanded = [...originalSights('01'), ...fillers, twelfth, extra];
    expect(expanded).toHaveLength(13);
    const sightSpy = vi.spyOn(sights, 'getPrefectureSights').mockImplementation(code =>
      code === '01' ? expanded : originalSights(code));
    const termSpy = vi.spyOn(terms, 'getTermPronunciations').mockImplementation((code, title) => {
      const sample = (id: string, ja: string, kana: string, zhGloss?: string) => ({ code, title, id, ja, kana, zhGloss, source: first.url });
      if (code === '01' && title === first.name) return [
        sample('term-goryokaku', '五稜郭', 'ごりょうかく'),
        sample('term-observation-deck', '展望台', 'てんぼうだい', '觀景平台'),
        sample('invalid-id', '隱藏詞', 'かくしことば'),
      ];
      if (code === '01' && title === twelfth.name) return [sample('term-visible-twelfth', '第十二景點', 'だいじゅうにてん')];
      if (code === '01' && title === extra.name) return [sample('term-hakodate-yama', '函館山', 'はこだてやま')];
      return originalTerms(code, title);
    });
    try {
      const fresh = await import('../src/travel-search');
      const anchor = travelAnchor('sight', first.name);
      expect(target(fresh.searchTravel('北海道 ゴリョウカク'), '01', anchor))
        .toMatchObject({ match: 'body', snippet: '五稜郭・ごりょうかく' });
      expect(target(fresh.searchTravel('北海道 テンボウダイ'), '01', anchor))
        .toMatchObject({ match: 'body', snippet: '展望台・てんぼうだい' });
      expect(target(fresh.searchTravel('北海道 觀景平台'), '01', anchor)?.snippet).toBe('觀景平台');
      expect(target(fresh.searchTravel('北海道 かくしことば'), '01', anchor)).toBeUndefined();
      expect(target(fresh.searchTravel('北海道 ジンギスカン'), '01', anchor)).toBeUndefined();
      expect(target(fresh.searchTravel('北海道 だいじゅうにてん'), '01', travelAnchor('sight', twelfth.name)))
        .toMatchObject({ title: twelfth.name, match: 'body', snippet: 'だいじゅうにてん' });
      expect(target(fresh.searchTravel('北海道 はこだてやま'), '01', travelAnchor('sight', extra.name))).toBeUndefined();
      expect(fresh.searchTravel(`北海道 ${first.name}`)[0])
        .toMatchObject({ title: first.name, anchor, match: 'title' });
    } finally {
      sightSpy.mockRestore();
      termSpy.mockRestore();
    }
  });

  it('indexes visible main/extra photo captions, excluding duplicate main URLs and hidden alt/credit text', () => {
    let extraCount = 0;
    let mainCount = 0;
    for (const pref of PREFECTURES) {
      const profile = getPrefectureProfile(pref.code);
      if (profile.photo) {
        mainCount++;
        expect(target(searchTravel(profile.photo.alt), pref.code, 'travel-photo-main'), pref.zh)
          .toMatchObject({ title: profile.photo.alt, snippet: profile.photo.alt, match: 'title' });
      }
      for (const photo of getExtraPhotos(pref.code)) {
        const anchor = travelAnchor('photo', photo.caption);
        const hit = target(searchTravel(photo.caption), pref.code, anchor);
        if (photo.url === profile.photo?.url) {
          expect(hit).toBeUndefined();
          continue;
        }
        extraCount++;
        expect(hit, photo.caption).toMatchObject({ title: photo.caption, snippet: photo.caption, match: 'title' });
        if (photo.alt !== photo.caption) expect(target(searchTravel(photo.alt), pref.code, anchor)).toBeUndefined();
        expect(target(searchTravel(photo.author), pref.code, anchor)).toBeUndefined();
        expect(searchTravel(photo.sourceUrl)).toEqual([]);
      }
    }
    expect(mainCount).toBeGreaterThan(0);
    expect(extraCount).toBeGreaterThan(0);
  });

  it('produces only the shared no-hash anchor contract, not external URLs or orphan resources', () => {
    const allowed = new Set<string>();
    for (const pref of PREFECTURES) {
      for (const anchor of ['pf-title', 'travel-intro', 'travel-access', 'travel-capital', 'travel-reading', 'travel-photo-main']) {
        allowed.add(`${pref.code}:${anchor}`);
      }
      for (const area of getLocalGuide(pref.code)!.areas ?? []) allowed.add(`${pref.code}:travel-area-${area.id}`);
      for (const sight of getPrefectureSights(pref.code)) allowed.add(`${pref.code}:${travelAnchor('sight', sight.name)}`);
      for (const item of getLocalGuide(pref.code)!.items) allowed.add(`${pref.code}:${travelAnchor('guide', item.title)}`);
      for (const photo of getExtraPhotos(pref.code)) allowed.add(`${pref.code}:${travelAnchor('photo', photo.caption)}`);
    }
    for (const query of ['北海道', '城', '溫泉', '博物館', 'JR', '洞爷湖', '海']) {
      for (const hit of searchTravel(query)) {
        expect(allowed.has(`${hit.code}:${hit.anchor}`)).toBe(true);
        expect(hit.anchor).not.toMatch(/#|https?:|\//);
        expect(hit.snippet).not.toMatch(/https?:\/\//);
      }
    }
    expect(searchTravel('https://www.jrhokkaido.co.jp/airport/')).toEqual([]);
    expect(searchTravel('鏡頭')).toEqual([]);
    expect(searchTravel('地方介紹')).toEqual([]);
    const source = readFileSync(new URL('../src/travel-search.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from ['"][^'"]*(?:camera|catalog|classify|prefecture-page|local-guide['"])/);
  });

  it('materializes getter snapshots once on the first substantive search, not on import', async () => {
    vi.resetModules();
    const profiles = await import('../src/prefecture-profiles');
    const sights = await import('../src/prefecture-sights');
    const guides = await import('../src/local-guide-data');
    const photos = await import('../src/extra-photos');
    const spies = [vi.spyOn(profiles, 'getPrefectureProfile'), vi.spyOn(sights, 'getPrefectureSights'),
      vi.spyOn(guides, 'getLocalGuide'), vi.spyOn(photos, 'getExtraPhotos')];
    try {
      const fresh = await import('../src/travel-search');
      fresh.searchTravel('  ');
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
      fresh.searchTravel('北海道');
      for (const spy of spies) expect(spy).toHaveBeenCalledTimes(47);
      fresh.searchTravel('松本城');
      fresh.searchTravel('洞爺湖');
      for (const spy of spies) expect(spy).toHaveBeenCalledTimes(47);
    } finally {
      spies.forEach(spy => spy.mockRestore());
    }
  });
});
