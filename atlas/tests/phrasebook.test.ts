// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {DRINKS, FOOD_AVOID_OPTIONS, FOOD_REPLACEMENT_OPTIONS, FOODS, SCENES} from '../src/phrasebook-data';
import {mountPhrasebook} from '../src/phrasebook';

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: {lang: string} | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

let synthesis: {getVoices: () => {lang: string}[]; cancel: ReturnType<typeof vi.fn>; speak: ReturnType<typeof vi.fn>};
let utterances: FakeUtterance[];
const field = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const changeSelect = (selector: string, value: string): void => {
  const select = field<HTMLSelectElement>(selector);
  select.value = value;
  select.dispatchEvent(new Event('change', {bubbles: true}));
};

beforeEach(() => {
  utterances = [];
  synthesis = {
    getVoices: () => [{lang: 'ja-JP'}],
    cancel: vi.fn(),
    speak: vi.fn((utterance: FakeUtterance) => utterances.push(utterance)),
  };
  vi.stubGlobal('speechSynthesis', synthesis);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  document.body.innerHTML = '<main id="test-root"></main>';
  mountPhrasebook(field<HTMLElement>('#test-root'));
});

describe('旅日一句通', () => {
  it('shows a separate scene directory and only the selected scene phrases', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(14);
    expect(field<HTMLElement>('#pb-results-title').textContent).toBe('餐廳點餐');
    expect(document.querySelectorAll('#pb-phrase-list .pb-phrase-card')).toHaveLength(SCENES.find(scene => scene.id === 'restaurant')!.phrases.length);
    expect(field<HTMLButtonElement>('[data-scene="restaurant"]').getAttribute('aria-pressed')).toBe('true');

    field<HTMLButtonElement>('[data-scene="hotel"]').click();
    expect(field<HTMLElement>('#pb-results-title').textContent).toBe('酒店住宿');
    expect(field<HTMLButtonElement>('[data-scene="hotel"]').getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('入住');
    expect(document.querySelector('#pb-phrase-list')?.textContent).not.toContain('拉麵');
    expect(document.querySelector('.pb-self-build')!.compareDocumentPosition(document.querySelector('.pb-results')!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('searches all scenes by Japanese, reading, romaji or Chinese', () => {
    const search = field<HTMLInputElement>('#pb-search');
    search.value = 'sumimasen';
    search.dispatchEvent(new Event('input', {bubbles: true}));
    expect(field<HTMLElement>('#pb-results-title').textContent).toBe('搜尋結果');
    expect(document.querySelectorAll('#pb-phrase-list .pb-phrase-card')).toHaveLength(1);
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('基本禮貌與溝通');

    search.value = '登機閘口';
    search.dispatchEvent(new Event('input', {bubbles: true}));
    expect(document.querySelectorAll('#pb-phrase-list .pb-phrase-card')).toHaveLength(1);
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('搭乗口はどこですか');
  });

  it('combines drink and serving choices into spoken Japanese phrases', () => {
    const coffeeIndex = String(DRINKS.findIndex(item => item.ja === 'コーヒー'));
    changeSelect('#pb-drink-count', '1');
    changeSelect('#pb-drink-item', coffeeIndex);
    expect(document.querySelector('#pb-drink-generated')?.textContent).toContain('コーヒーを二杯ください。');
    expect(document.querySelector('#pb-drink-generated')?.textContent).toContain('こーひーをにはいください。');
    expect(document.querySelector('#pb-drink-generated')?.textContent).toContain('請給我兩杯咖啡。');

    const sushiIndex = String(FOODS.findIndex(item => item.ja === '寿司'));
    changeSelect('#pb-food-count', '2');
    changeSelect('#pb-food-item', sushiIndex);
    expect(document.querySelector('#pb-food-generated')?.textContent).toContain('寿司を三人前ください。');
    expect(document.querySelector('#pb-food-generated')?.textContent).toContain('すしをさんにんまえください。');
    expect(document.querySelector('#pb-food-generated')?.textContent).toContain('請給我三份壽司。');
  });

  it('builds separate no-food and substitution sentences from scrollable selectors', () => {
    const avoid = field<HTMLSelectElement>('#pb-food-avoid');
    const replacement = field<HTMLSelectElement>('#pb-food-replacement');
    expect(avoid.tagName).toBe('SELECT');
    expect(replacement.tagName).toBe('SELECT');
    expect(avoid.options.length).toBe(FOOD_AVOID_OPTIONS.length);
    expect(replacement.options.length).toBe(FOOD_REPLACEMENT_OPTIONS.length);
    expect(document.querySelector('.pb-food-swap-card')).not.toBeNull();
    expect(document.querySelector('#pb-phrase-list')?.textContent).not.toContain('不吃的食材');
    expect(document.querySelector('.pb-self-build')?.textContent).toContain('不吃的食材');
    expect(document.querySelector('#pb-food-avoid-generated')?.textContent).toContain('魚は食べません。');
    expect(document.querySelector('#pb-food-avoid-generated')?.textContent).toContain('さかなはたべません。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('魚の代わりに、野菜にしていただけますか。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('さかなのかわりに、やさいにしていただけますか。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('可以把魚改成蔬菜嗎？');

    const seafoodIndex = String(FOOD_AVOID_OPTIONS.findIndex(item => item.ja === '魚介類'));
    const cookedFoodIndex = String(FOOD_REPLACEMENT_OPTIONS.findIndex(item => item.zh === '充分煮熟的食物'));
    changeSelect('#pb-food-avoid', seafoodIndex);
    changeSelect('#pb-food-replacement', cookedFoodIndex);
    expect(document.querySelector('#pb-food-avoid-generated')?.textContent).toContain('魚介類は食べません。');
    expect(document.querySelector('#pb-food-avoid-generated')?.textContent).toContain('我不吃海鮮。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('魚介類の代わりに、しっかり火を通した料理にしていただけますか。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('ぎょかいるいのかわりに、しっかりひをとおしたりょうりにしていただけますか。');
    expect(document.querySelector('#pb-food-replacement-generated')?.textContent).toContain('可以把海鮮改成充分煮熟的食物嗎？');

    document.querySelector<HTMLButtonElement>('[data-speak="魚介類は食べません。"]')!.click();
    expect(utterances.at(-1)?.text).toBe('魚介類は食べません。');
    document.querySelector<HTMLButtonElement>('[data-speak="魚介類の代わりに、しっかり火を通した料理にしていただけますか。"]')!.click();
    expect(utterances.at(-1)?.text).toBe('魚介類の代わりに、しっかり火を通した料理にしていただけますか。');
  });

  it('offers common destinations in a native select without destination text inputs', () => {
    const destination = field<HTMLSelectElement>('#pb-destination');
    expect(destination.tagName).toBe('SELECT');
    expect(destination.options.length).toBeGreaterThanOrEqual(24);
    expect(Array.from(destination.options).map(option => option.textContent).join(' ')).toContain('東京站（東京駅）');
    expect(Array.from(destination.options).map(option => option.textContent).join(' ')).toContain('清水寺（清水寺）');
    expect(document.querySelector('#pb-destination-kana')).toBeNull();
    expect(document.querySelector('#pb-destination-options')).toBeNull();
  });

  it('generates taxi phrases, kana and romaji from a selected destination', () => {
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('東京駅までお願いします。');
    const destination = field<HTMLSelectElement>('#pb-destination');
    const sapporo = Array.from(destination.options).find(option => option.textContent?.includes('札幌駅'))!;
    changeSelect('#pb-destination', sapporo.value);
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('札幌駅までお願いします。');
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('さっぽろえきまでおねがいします。');
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('Sapporo eki made onegaishimasu');
    changeSelect('#pb-taxi-pattern', 'time');
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('札幌駅までどれくらいかかりますか。');
    expect(document.querySelector('#pb-taxi-generated')?.textContent).toContain('到「札幌站」大約要多久？');
  });

  it('uses the selected Japanese device voice for playback', () => {
    field<HTMLButtonElement>('[data-scene="basics"]').click();
    const button = document.querySelector<HTMLButtonElement>('[data-speak="すみません。"]')!;
    button.click();
    expect(synthesis.cancel).toHaveBeenCalledOnce();
    expect(synthesis.speak).toHaveBeenCalledOnce();
    expect(utterances[0].text).toBe('すみません。');
    expect(utterances[0].lang).toBe('ja-JP');
    expect(utterances[0].voice?.lang).toBe('ja-JP');
  });

  it('identifies unavailable Japanese voice data rather than silently selecting another language', () => {
    synthesis.getVoices = () => [{lang: 'en-US'}];
    field<HTMLButtonElement>('[data-scene="basics"]').click();
    document.querySelector<HTMLButtonElement>('[data-speak="すみません。"]')!.click();
    expect(synthesis.speak).not.toHaveBeenCalled();
    expect(field<HTMLElement>('#pb-speech-status').textContent).toContain('沒有可用的日語語音');
  });

  it('keeps the curated inventory complete and free of placeholder destination text', () => {
    const phrases = SCENES.flatMap(scene => scene.phrases);
    expect(new Set(phrases.map(item => item.id)).size).toBe(phrases.length);
    expect(phrases.every(item => item.ja && item.kana && item.romaji && item.zh)).toBe(true);
    expect(phrases.some(item => /〇〇|＿＿/.test(item.ja))).toBe(false);
    expect(phrases.length).toBeGreaterThanOrEqual(90);
  });
});
