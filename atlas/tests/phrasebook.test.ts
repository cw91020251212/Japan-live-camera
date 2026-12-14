// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {DRINKS, FOOD_AVOID_OPTIONS, FOOD_COOK_OPTIONS, FOOD_REPLACEMENT_OPTIONS, FOODS, SCENES} from '../src/phrasebook-data';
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
const setChecked = (name: string, values: string[]): void => {
  document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach(input => { input.checked = values.includes(input.value); });
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.dispatchEvent(new Event('change', {bubbles: true}));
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

  it('shows common quantity counters with readings and plays their Japanese pronunciation', () => {
    const scene = SCENES.find(item => item.id === 'quantity')!;
    expect(scene.title).toBe('數量與量詞');
    expect(scene.phrases).toHaveLength(27);
    field<HTMLButtonElement>('[data-scene="quantity"]').click();
    const list = document.querySelector('#pb-phrase-list')?.textContent ?? '';
    expect(list).toContain('一個');
    expect(list).toContain('いっこ');
    expect(list).toContain('一杯');
    expect(list).toContain('いっぱい');
    expect(list).toContain('一樽／一瓶（瓶裝飲品等）');
    expect(list).toContain('一本');
    expect(list).toContain('いっぽん');
    expect(list).toContain('一碟（一份料理）');
    expect(list).toContain('一皿');
    expect(list).toContain('ひとさら');

    document.querySelector<HTMLButtonElement>('[data-speak="一本"]')!.click();
    expect(utterances.at(-1)?.text).toBe('一本');
    expect(utterances.at(-1)?.lang).toBe('ja-JP');

    const search = field<HTMLInputElement>('#pb-search');
    search.value = '一樽';
    search.dispatchEvent(new Event('input', {bubbles: true}));
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('一本');
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('いっぽん');
    expect(document.querySelector('#pb-phrase-list')?.textContent).toContain('數量與量詞');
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

  it('asks naturally whether a prepaid card can be topped up in the payment scene', () => {
    field<HTMLButtonElement>('[data-scene="money"]').click();
    const list = document.querySelector('#pb-phrase-list')?.textContent ?? '';
    expect(list).toContain('このプリペイドカードにチャージできますか。');
    expect(list).toContain('このぷりぺいどかーどにちゃーじできますか。');
    expect(list).toContain('kono puripeido kaado ni chaaji dekimasu ka');
    expect(list).toContain('呢張儲值卡可唔可以增值？');

    document.querySelector<HTMLButtonElement>('[data-speak="このプリペイドカードにチャージできますか。"]')!.click();
    expect(utterances.at(-1)?.text).toBe('このプリペイドカードにチャージできますか。');
    expect(utterances.at(-1)?.lang).toBe('ja-JP');
  });

  it('includes airport phrases to locate the duty-free counter and ask how to get there', () => {
    field<HTMLButtonElement>('[data-scene="airport"]').click();
    const list = document.querySelector('#pb-phrase-list')?.textContent ?? '';
    expect(list).toContain('免税カウンターはどこですか。');
    expect(list).toContain('めんぜいカウンターはどこですか。');
    expect(list).toContain('menzei kauntaa wa doko desu ka');
    expect(list).toContain('免稅櫃檯在哪裡？');
    expect(list).toContain('免税カウンターへはどう行けばいいですか。');
    expect(list).toContain('めんぜいカウンターへはどういけばいいですか。');
    expect(list).toContain('menzei kauntaa e wa dou ikeba ii desu ka');
    expect(list).toContain('免稅櫃檯怎麼走？');
  });

  it('includes sore throat and eye pain in the doctor scene', () => {
    field<HTMLButtonElement>('[data-scene="doctor"]').click();
    const list = document.querySelector('#pb-phrase-list')?.textContent ?? '';
    expect(list).toContain('喉が痛いです。');
    expect(list).toContain('のどがいたいです。');
    expect(list).toContain('nodo ga itai desu');
    expect(list).toContain('我喉嚨痛。');
    expect(list).toContain('目が痛いです。');
    expect(list).toContain('めがいたいです。');
    expect(list).toContain('me ga itai desu');
    expect(list).toContain('我眼睛痛。');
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

  it('offers udon, soba and chashu as restaurant meal choices', () => {
    const select = field<HTMLSelectElement>('#pb-food-item');
    for (const [ja, kana, romaji, zh] of [
      ['うどん', 'うどん', 'udon', '烏冬'],
      ['蕎麦', 'そば', 'soba', '蕎麥麵'],
      ['チャーシュー', 'ちゃーしゅー', 'chaashuu', '叉燒'],
    ]) {
      const item = FOODS.find(food => food.ja === ja)!;
      changeSelect('#pb-food-item', String(FOODS.indexOf(item)));
      const generated = document.querySelector('#pb-food-generated')?.textContent ?? '';
      expect(Array.from(select.options).map(option => option.textContent).join(' ')).toContain(`${zh}（${ja}）`);
      expect(generated).toContain(`${ja}を一人前ください。`);
      expect(generated).toContain(`${kana}をいちにんまえください。`);
      expect(generated).toContain(`${romaji} o ichininmae kudasai`);
      expect(generated).toContain(`請給我一份${zh}。`);
    }
  });

  it('combines multiple avoided foods, replacement choices and cooking preference into one spoken phrase', () => {
    const avoidChoices = document.querySelectorAll<HTMLInputElement>('input[name="pb-food-avoid"]');
    const replacementChoices = document.querySelectorAll<HTMLInputElement>('input[name="pb-food-replacement"]');
    expect(avoidChoices).toHaveLength(FOOD_AVOID_OPTIONS.length);
    expect(replacementChoices).toHaveLength(FOOD_REPLACEMENT_OPTIONS.length);
    expect(Array.from(avoidChoices).every(input => input.type === 'checkbox')).toBe(true);
    expect(Array.from(replacementChoices).every(input => input.type === 'checkbox')).toBe(true);
    expect(Array.from(replacementChoices).find(input => FOOD_REPLACEMENT_OPTIONS[Number(input.value)].ja === '野菜')?.checked).toBe(true);
    expect(document.querySelectorAll<HTMLInputElement>('input[name="pb-food-cook"]')).toHaveLength(FOOD_COOK_OPTIONS.length);
    expect(Array.from(document.querySelectorAll<HTMLInputElement>('input[name="pb-food-cook"]')).every(input => input.type === 'radio')).toBe(true);
    expect(document.querySelector('.pb-food-swap-card')).not.toBeNull();
    expect(document.querySelector('#pb-phrase-list')?.textContent).not.toContain('不吃的食材');
    expect(document.querySelector('.pb-self-build')?.textContent).toContain('不吃的食材');
    expect(document.querySelector('#pb-food-swap-generated')?.textContent).toContain('魚は食べません。');
    expect(document.querySelector('#pb-food-swap-generated')?.textContent).toContain('代わりに、野菜を使っていただけますか。');

    const avoided = ['魚', '卵'].map(ja => String(FOOD_AVOID_OPTIONS.findIndex(item => item.ja === ja)));
    const alternatives = ['鶏肉', '豚肉', '牛肉', '野菜', 'パン', '麺類'].map(ja => String(FOOD_REPLACEMENT_OPTIONS.findIndex(item => item.ja === ja)));
    setChecked('pb-food-avoid', avoided);
    setChecked('pb-food-replacement', alternatives);
    setChecked('pb-food-cook', ['well-done']);
    const generated = document.querySelector('#pb-food-swap-generated')?.textContent ?? '';
    const japanese = '魚と卵は食べません。代わりに、鶏肉、豚肉、牛肉、野菜、パン、麺類のいずれかを使って、しっかり火を通していただけますか。';
    expect(generated).toContain(japanese);
    expect(generated).toContain('さかなとたまごはたべません。かわりに、とりにく、ぶたにく、ぎゅうにく、やさい、ぱん、めんるいのいずれかをつかって、しっかりひをとおしていただけますか。');
    expect(generated).toContain('sakana to tamago wa tabemasen. kawari ni, toriniku, butaniku, gyuuniku, yasai, pan, menrui no izureka o tsukatte, shikkari hi o tooshite itadakemasu ka');
    expect(generated).toContain('我不吃魚和雞蛋。可以改用雞肉、豬肉、牛肉、蔬菜、麵包或麵條代替魚和雞蛋，並充分煮熟嗎？');

    document.querySelector<HTMLButtonElement>(`[data-speak="${japanese}"]`)!.click();
    expect(utterances.at(-1)?.text).toBe(japanese);

    setChecked('pb-food-cook', ['raw']);
    expect(document.querySelector('#pb-food-swap-generated')?.textContent).toContain('生で出していただけますか。');
    setChecked('pb-food-cook', ['cooked']);
    expect(document.querySelector('#pb-food-swap-generated')?.textContent).toContain('火を通していただけますか。');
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
