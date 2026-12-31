import './phrasebook.css';
import {DRINK_COUNTS, DRINKS, FOOD_AVOID_OPTIONS, FOOD_COOK_OPTIONS, FOOD_REPLACEMENT_OPTIONS, FOODS, SCENES, SERVING_COUNTS, type FoodOption, type Phrase, type Scene} from './phrasebook-data';

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]!));
const normalize = (value: string): string => value.normalize('NFKC').toLocaleLowerCase().trim();

function foodOptionChoices(options: FoodOption[], name: string, defaultIndex: number): string {
  return options.map((item, index) => `<label class="pb-food-choice">
    <input type="checkbox" name="${name}" value="${index}" ${index === defaultIndex ? 'checked' : ''}>
    <span><strong>${escapeHtml(item.zh)}</strong><small lang="ja">${escapeHtml(item.ja)}（${escapeHtml(item.kana)}）</small></span>
  </label>`).join('');
}

function joinFoodNames(items: FoodOption[], field: 'ja' | 'kana' | 'romaji' | 'zh', kind: 'avoid' | 'alternatives'): string {
  const names = items.map(item => item[field]);
  if (names.length < 2) return names[0] ?? '';
  if (kind === 'alternatives') {
    if (field === 'ja' || field === 'kana') return names.length === 2 ? `${names[0]}か${names[1]}` : `${names.join('、')}のいずれか`;
    if (field === 'romaji') return names.length === 2 ? `${names[0]} ka ${names[1]}` : `${names.join(', ')} no izureka`;
    return names.length === 2 ? `${names[0]}或${names[1]}` : `${names.slice(0, -1).join('、')}或${names.at(-1)}`;
  }
  if (field === 'ja' || field === 'kana') return names.length === 2 ? `${names[0]}と${names[1]}` : names.join('、');
  if (field === 'romaji') return names.length === 2 ? `${names[0]} to ${names[1]}` : names.join(', ');
  return names.length === 2 ? `${names[0]}和${names[1]}` : `${names.slice(0, -1).join('、')}和${names.at(-1)}`;
}

function phraseCard(phrase: Phrase, sceneLabel = ''): string {
  return `<article class="pb-phrase-card">
    ${sceneLabel ? `<span class="pb-result-scene">${escapeHtml(sceneLabel)}</span>` : ''}
    <div class="pb-phrase-copy"><p class="pb-ja" lang="ja">${escapeHtml(phrase.ja)}</p>
      <p class="pb-kana" lang="ja">${escapeHtml(phrase.kana)}</p>
      ${phrase.romaji ? `<p class="pb-romaji" lang="en">${escapeHtml(phrase.romaji)}</p>` : ''}
      <p class="pb-translation">${escapeHtml(phrase.zh)}</p>
    </div>
    <button class="pb-speak" type="button" data-speak="${escapeHtml(phrase.ja)}" aria-label="聽日語發音：${escapeHtml(phrase.ja)}">聽發音</button>
  </article>`;
}

function sceneButton(scene: Scene): string {
  return `<button class="pb-scene-button" type="button" data-scene="${scene.id}" aria-pressed="${scene.id === 'restaurant'}"><span>${escapeHtml(scene.title)}</span><small>${scene.phrases.length} 句</small></button>`;
}

function builderResult(id: string, ja: string, kana: string, romaji: string, zh: string): string {
  return `<div class="pb-generated" id="${id}" aria-live="polite">
    ${phraseCard({id, ja, kana, romaji, zh})}
  </div>`;
}

const DESTINATIONS = [
  {ja: '東京駅', kana: 'とうきょうえき', romaji: 'Tokyo eki', zh: '東京站'},
  {ja: '新宿駅', kana: 'しんじゅくえき', romaji: 'Shinjuku eki', zh: '新宿站'},
  {ja: '渋谷駅', kana: 'しぶやえき', romaji: 'Shibuya eki', zh: '澀谷站'},
  {ja: '上野駅', kana: 'うえのえき', romaji: 'Ueno eki', zh: '上野站'},
  {ja: '品川駅', kana: 'しながわえき', romaji: 'Shinagawa eki', zh: '品川站'},
  {ja: '池袋駅', kana: 'いけぶくろえき', romaji: 'Ikebukuro eki', zh: '池袋站'},
  {ja: '浅草', kana: 'あさくさ', romaji: 'Asakusa', zh: '淺草'},
  {ja: '浅草寺', kana: 'せんそうじ', romaji: 'Sensouji', zh: '淺草寺'},
  {ja: '東京スカイツリー', kana: 'とうきょうスカイツリー', romaji: 'Tokyo Skytree', zh: '東京晴空塔'},
  {ja: '東京タワー', kana: 'とうきょうタワー', romaji: 'Tokyo Tower', zh: '東京鐵塔'},
  {ja: '東京ディズニーリゾート', kana: 'とうきょうディズニーリゾート', romaji: 'Tokyo Disney Resort', zh: '東京迪士尼度假區'},
  {ja: '京都駅', kana: 'きょうとえき', romaji: 'Kyoto eki', zh: '京都站'},
  {ja: '清水寺', kana: 'きよみずでら', romaji: 'Kiyomizudera', zh: '清水寺'},
  {ja: '祇園', kana: 'ぎおん', romaji: 'Gion', zh: '祇園'},
  {ja: '金閣寺', kana: 'きんかくじ', romaji: 'Kinkakuji', zh: '金閣寺'},
  {ja: '嵐山', kana: 'あらしやま', romaji: 'Arashiyama', zh: '嵐山'},
  {ja: '大阪駅', kana: 'おおさかえき', romaji: 'Osaka eki', zh: '大阪站'},
  {ja: '新大阪駅', kana: 'しんおおさかえき', romaji: 'Shin-Osaka eki', zh: '新大阪站'},
  {ja: '道頓堀', kana: 'どうとんぼり', romaji: 'Doutonbori', zh: '道頓堀'},
  {ja: 'ユニバーサル・スタジオ・ジャパン', kana: 'ユニバーサル・スタジオ・ジャパン', romaji: 'Universal Studios Japan', zh: '日本環球影城'},
  {ja: '羽田空港', kana: 'はねだくうこう', romaji: 'Haneda kuukou', zh: '羽田機場'},
  {ja: '成田空港', kana: 'なりたくうこう', romaji: 'Narita kuukou', zh: '成田機場'},
  {ja: '関西空港', kana: 'かんさいくうこう', romaji: 'Kansai kuukou', zh: '關西機場'},
  {ja: '奈良公園', kana: 'ならこうえん', romaji: 'Nara kouen', zh: '奈良公園'},
  {ja: '札幌駅', kana: 'さっぽろえき', romaji: 'Sapporo eki', zh: '札幌站'},
  {ja: '広島駅', kana: 'ひろしまえき', romaji: 'Hiroshima eki', zh: '廣島站'},
  {ja: 'ホテル', kana: 'ほてる', romaji: 'hoteru', zh: '酒店'},
];

const TAXI_PATTERNS = {
  ride: {ja: 'までお願いします。', kana: 'までおねがいします。', romaji: 'made onegaishimasu'},
  time: {ja: 'までどれくらいかかりますか。', kana: 'までどれくらいかかりますか。', romaji: 'made dorekurai kakarimasu ka'},
  stop: {ja: 'の近くで降ろしてください。', kana: 'のちかくでおろしてください。', romaji: 'no chikaku de oroshite kudasai'},
} as const;

type TaxiPattern = keyof typeof TAXI_PATTERNS;

const mounted = new WeakMap<HTMLElement, () => void>();
const sceneSearchIndex = new WeakMap<Scene, Array<{ item: Phrase; haystack: string }>>();
function getSceneSearchIndex(scene: Scene): Array<{ item: Phrase; haystack: string }> {
  let indexed = sceneSearchIndex.get(scene);
  if (!indexed) {
    indexed = scene.phrases.map(item => ({
      item,
      haystack: normalize(`${scene.title} ${item.ja} ${item.kana} ${item.romaji} ${item.zh}`),
    }));
    sceneSearchIndex.set(scene, indexed);
  }
  return indexed;
}

export function mountPhrasebook(root: HTMLElement): void {
  mounted.get(root)?.();
  let activeScene = SCENES.find(scene => scene.id === 'restaurant') ?? SCENES[0];
  root.innerHTML = `<section class="phrasebook-page" aria-labelledby="pb-title">
    <header class="pb-heading"><p class="pb-eyebrow">旅行日語・按一下聽發音</p><h1 id="pb-title">旅日一句通</h1><p>按場景找常用日語，查看假名與羅馬字，或聽裝置讀出來。</p></header>
    <section class="pb-search-section" aria-label="搜尋日語短句">
      <label for="pb-search">搜尋日文、讀音或中文</label>
      <input id="pb-search" type="search" autocomplete="off" placeholder="例如：拉麵、洗手間、行李、sumimasen">
      <p>搜尋會涵蓋所有場景；留空時，按上方情境目錄切換短句。</p>
    </section>
    <section class="pb-directory" aria-labelledby="pb-directory-title"><div class="pb-section-heading"><div><p class="pb-eyebrow">先選需要的場合</p><h2 id="pb-directory-title">情境目錄</h2></div><span class="pb-directory-total">${SCENES.length} 個場景</span></div>
      <nav class="pb-scene-grid" aria-label="日語短句情境">${SCENES.map(sceneButton).join('')}</nav>
    </section>
    <section class="pb-results" aria-labelledby="pb-results-title">
      <div class="pb-section-heading"><div><p class="pb-eyebrow">常用短句</p><h2 id="pb-results-title">餐廳點餐</h2></div><span id="pb-result-count" class="pb-result-count" role="status" aria-live="polite"></span></div>
      <div id="pb-phrase-list" class="pb-phrase-list"></div>
    </section>
    <section class="pb-self-build" aria-labelledby="pb-self-build-title">
      <div class="pb-self-build-heading"><p class="pb-eyebrow">另一個獨立工具</p><h2 id="pb-self-build-title">自己製造句子</h2><p>選好詞語、食材和數量，日文、假名與中文意思會即時組合。這一欄和上面的情境短句分開。</p></div>
      <section class="pb-builder-group" aria-labelledby="pb-order-build-title"><h3 id="pb-order-build-title">點餐配搭</h3><div class="pb-builder-grid">
        <article class="pb-builder-card" aria-labelledby="pb-drink-title"><h4 id="pb-drink-title">飲品：選杯數和飲料</h4><div class="pb-builder-fields">
          <label>杯數<select id="pb-drink-count" aria-label="選擇飲品杯數">${DRINK_COUNTS.map((item, index) => `<option value="${index}">${item.zh}</option>`).join('')}</select></label>
          <label>飲品<select id="pb-drink-item" aria-label="選擇飲品">${DRINKS.map((item, index) => `<option value="${index}">${escapeHtml(item.zh)}（${escapeHtml(item.ja)}）</option>`).join('')}</select></label>
        </div><div id="pb-drink-result"></div></article>
        <article class="pb-builder-card" aria-labelledby="pb-food-title"><h4 id="pb-food-title">餐點：選份數和菜式</h4><div class="pb-builder-fields">
          <label>份數<select id="pb-food-count" aria-label="選擇餐點份數">${SERVING_COUNTS.map((item, index) => `<option value="${index}">${item.zh}</option>`).join('')}</select></label>
          <label>餐點<select id="pb-food-item" aria-label="選擇餐點">${FOODS.map((item, index) => `<option value="${index}">${escapeHtml(item.zh)}（${escapeHtml(item.ja)}）</option>`).join('')}</select></label>
        </div><div id="pb-food-result"></div></article>
      </div>
        <article class="pb-builder-card pb-food-swap-card" aria-labelledby="pb-food-swap-title"><h4 id="pb-food-swap-title">不吃的食材、可替代食物與熟度</h4>
        <p class="pb-field-hint">食材清單可同時勾選多項；熟度選一項。直接在頁面清單內點選，不用輸入文字或開啟輸入法。</p>
        <div class="pb-food-choice-grid">
          <fieldset class="pb-food-choice-group"><legend>我不吃（可多選）</legend><div class="pb-food-choice-scroll" aria-label="不吃的食材選項">${foodOptionChoices(FOOD_AVOID_OPTIONS, 'pb-food-avoid', 0)}</div></fieldset>
          <fieldset class="pb-food-choice-group"><legend>可以改成（可多選）</legend><div class="pb-food-choice-scroll" aria-label="替代食材選項">${foodOptionChoices(FOOD_REPLACEMENT_OPTIONS, 'pb-food-replacement', FOOD_REPLACEMENT_OPTIONS.findIndex(item => item.ja === '野菜'))}</div></fieldset>
        </div>
        <fieldset class="pb-food-cook-group"><legend>替代食物的熟度（單選）</legend><div class="pb-cook-options">${FOOD_COOK_OPTIONS.map(item => `<label class="pb-cook-option"><input type="radio" name="pb-food-cook" value="${item.id}" ${item.id === 'any' ? 'checked' : ''}><span><strong>${escapeHtml(item.zh)}</strong>${item.id !== 'any' ? `<small lang="ja">${escapeHtml(item.ja)}（${escapeHtml(item.kana)}）</small>` : ''}</span></label>`).join('')}</div></fieldset>
        <p class="pb-field-hint">下面會把不吃的食材、可接受的替代食物和熟度合成句子。</p>
        <div id="pb-food-swap-result"></div>
      </article></section>
      <section class="pb-builder-group" aria-labelledby="pb-transport-build-title"><h3 id="pb-transport-build-title">交通目的地</h3>
        <article class="pb-builder-card pb-destination-card" aria-labelledby="pb-destination-title"><h4 id="pb-destination-title">跟的士司機說目的地</h4>
          <div class="pb-builder-fields pb-destination-fields">
            <label>目的地（在選單中選擇）<select id="pb-destination" aria-describedby="pb-destination-hint">${DESTINATIONS.map((item, index) => `<option value="${index}">${escapeHtml(item.zh)}（${escapeHtml(item.ja)}）</option>`).join('')}</select></label>
            <label>句型<select id="pb-taxi-pattern" aria-label="選擇目的地句型"><option value="ride">請送我到這裡</option><option value="time">詢問車程</option><option value="stop">請在附近下車</option></select></label>
          </div>
          <p class="pb-field-hint" id="pb-destination-hint">點按選單後捲動選擇目的地；日文和假名會自動帶入，無需輸入。</p>
          <div id="pb-taxi-result"></div>
        </article>
      </section>
    </section>
    <p id="pb-speech-status" class="pb-speech-status" role="status" aria-live="polite">語音使用裝置的日語朗讀功能。</p>
    <p class="pb-note">若按下後沒有聲音，請確認裝置已安裝日語語音。自組句子的語音會按所選內容朗讀。</p>
  </section>`;

  const search = root.querySelector<HTMLInputElement>('#pb-search')!;
  const list = root.querySelector<HTMLElement>('#pb-phrase-list')!;
  const resultTitle = root.querySelector<HTMLElement>('#pb-results-title')!;
  const resultCount = root.querySelector<HTMLElement>('#pb-result-count')!;
  const speechStatus = root.querySelector<HTMLElement>('#pb-speech-status')!;

  const renderResults = (): void => {
    const query = normalize(search.value);
    if (query) {
      const matches: Array<{ item: Phrase; scene: Scene }> = [];
      for (const scene of SCENES) {
        for (const entry of getSceneSearchIndex(scene)) {
          if (entry.haystack.includes(query)) matches.push({ item: entry.item, scene });
        }
      }
      resultTitle.textContent = '搜尋結果';
      resultCount.textContent = `${matches.length} 句`;
      list.innerHTML = matches.length
        ? matches.map(({item, scene}) => phraseCard(item, scene.title)).join('')
        : '<p class="pb-empty">找不到相符短句，請試其他字詞，或按一個情境查看。</p>';
      return;
    }
    resultTitle.textContent = activeScene.title;
    resultCount.textContent = `${activeScene.phrases.length} 句`;
    list.innerHTML = activeScene.phrases.map(item => phraseCard(item)).join('');
  };

  const updateSceneSelection = (): void => {
    root.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => {
      button.setAttribute('aria-pressed', String(!search.value && button.dataset.scene === activeScene.id));
    });
  };

  const makeGenerated = (ja: string, kana: string, romaji: string, zh: string, id: string): string => {
    const hasKana = Boolean(kana.trim());
    const card = phraseCard({id, ja, kana: hasKana ? kana : '請補上目的地假名，以查看完整讀音。', romaji, zh});
    const withHint = hasKana ? card : card.replace('class="pb-kana"', 'class="pb-kana pb-kana-hint"');
    return `<div class="pb-generated" id="${escapeHtml(id)}" aria-live="polite">${withHint}</div>`;
  };

  const drinkCount = root.querySelector<HTMLSelectElement>('#pb-drink-count')!;
  const drinkItem = root.querySelector<HTMLSelectElement>('#pb-drink-item')!;
  const foodCount = root.querySelector<HTMLSelectElement>('#pb-food-count')!;
  const foodItem = root.querySelector<HTMLSelectElement>('#pb-food-item')!;
  const drinkResult = root.querySelector<HTMLElement>('#pb-drink-result')!;
  const foodResult = root.querySelector<HTMLElement>('#pb-food-result')!;
  const foodSwapResult = root.querySelector<HTMLElement>('#pb-food-swap-result')!;
  const destination = root.querySelector<HTMLSelectElement>('#pb-destination')!;
  const taxiPattern = root.querySelector<HTMLSelectElement>('#pb-taxi-pattern')!;
  const taxiResult = root.querySelector<HTMLElement>('#pb-taxi-result')!;

  const updateDrink = (): void => {
    const item = DRINKS[Number(drinkItem.value)] ?? DRINKS[0];
    const count = DRINK_COUNTS[Number(drinkCount.value)] ?? DRINK_COUNTS[0];
    drinkResult.innerHTML = builderResult('pb-drink-generated', `${item.ja}を${count.kanji}ください。`, `${item.kana}を${count.kana}ください。`, `${item.romaji} o ${count.romaji} kudasai`, `請給我${count.zh}${item.zh}。`);
  };
  const updateFood = (): void => {
    const item = FOODS[Number(foodItem.value)] ?? FOODS[0];
    const count = SERVING_COUNTS[Number(foodCount.value)] ?? SERVING_COUNTS[0];
    foodResult.innerHTML = builderResult('pb-food-generated', `${item.ja}を${count.kanji}ください。`, `${item.kana}を${count.kana}ください。`, `${item.romaji} o ${count.romaji} kudasai`, `請給我${count.zh}${item.zh}。`);
  };
  const updateFoodSwap = (): void => {
    const selected = (name: string, options: FoodOption[]): FoodOption[] => Array.from(root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`))
      .map(input => options[Number(input.value)]).filter((item): item is FoodOption => Boolean(item));
    const avoided = selected('pb-food-avoid', FOOD_AVOID_OPTIONS);
    const replacements = selected('pb-food-replacement', FOOD_REPLACEMENT_OPTIONS);
    const cook = FOOD_COOK_OPTIONS.find(item => item.id === root.querySelector<HTMLInputElement>('input[name="pb-food-cook"]:checked')?.value) ?? FOOD_COOK_OPTIONS[0];
    if (!avoided.length && !replacements.length && cook.id === 'any') {
      foodSwapResult.innerHTML = '<p class="pb-empty">請至少勾選一項不吃的食材、替代食物，或熟度要求。</p>';
      return;
    }

    const avoidJa = joinFoodNames(avoided, 'ja', 'avoid');
    const avoidKana = joinFoodNames(avoided, 'kana', 'avoid');
    const avoidRomaji = joinFoodNames(avoided, 'romaji', 'avoid');
    const avoidZh = joinFoodNames(avoided, 'zh', 'avoid');
    const alternativeJa = joinFoodNames(replacements, 'ja', 'alternatives');
    const alternativeKana = joinFoodNames(replacements, 'kana', 'alternatives');
    const alternativeRomaji = joinFoodNames(replacements, 'romaji', 'alternatives');
    const alternativeZh = joinFoodNames(replacements, 'zh', 'alternatives');
    const avoidSentence = avoided.length ? `${avoidJa}は食べません。` : '';
    const avoidKanaSentence = avoided.length ? `${avoidKana}はたべません。` : '';
    const avoidRomajiSentence = avoided.length ? `${avoidRomaji} wa tabemasen. ` : '';
    const avoidZhSentence = avoided.length ? `我不吃${avoidZh}。` : '';
    let requestJa = '';
    let requestKana = '';
    let requestRomaji = '';
    let requestZh = '';
    if (replacements.length) {
      const introJa = avoided.length ? '代わりに、' : '料理に';
      const introKana = avoided.length ? 'かわりに、' : 'りょうりに';
      const introRomaji = avoided.length ? 'kawari ni, ' : 'ryouri ni ';
      requestJa = `${introJa}${alternativeJa}を使って${cook.id === 'any' ? 'いただけますか。' : `、${cook.actionJa}`}`;
      requestKana = `${introKana}${alternativeKana}をつかって${cook.id === 'any' ? 'いただけますか。' : `、${cook.actionKana}`}`;
      requestRomaji = `${introRomaji}${alternativeRomaji} o tsukatte${cook.id === 'any' ? ' itadakemasu ka' : `, ${cook.actionRomaji}`}`;
      requestZh = avoided.length
        ? `可以改用${alternativeZh}代替${avoidZh}嗎？`
        : `可以在料理中使用${alternativeZh}${cook.id === 'any' ? '嗎？' : `，並${cook.actionZh}嗎？`}`;
      if (avoided.length && cook.id !== 'any') requestZh = `可以改用${alternativeZh}代替${avoidZh}，並${cook.actionZh}嗎？`;
    } else if (cook.id !== 'any') {
      const isRaw = cook.id === 'raw';
      requestJa = `${isRaw ? '料理を' : '料理に'}${cook.actionJa}`;
      requestKana = `${isRaw ? 'りょうりを' : 'りょうりに'}${cook.actionKana}`;
      requestRomaji = `${isRaw ? 'ryouri o' : 'ryouri ni'} ${cook.actionRomaji}`;
      requestZh = isRaw ? `可以將料理${cook.actionZh}嗎？` : `可以將料理${cook.actionZh}嗎？`;
    }
    const ja = [avoidSentence, requestJa].filter(Boolean).join('');
    const kana = [avoidKanaSentence, requestKana].filter(Boolean).join('');
    const romaji = `${avoidRomajiSentence}${requestRomaji}`.trim();
    const zh = [avoidZhSentence, requestZh].filter(Boolean).join('');
    foodSwapResult.innerHTML = `<section class="pb-food-swap-sentence" aria-label="合成句子"><p class="pb-field-hint pb-sentence-label">合成句子</p>${makeGenerated(ja, kana, romaji, zh, 'pb-food-swap-generated')}</section>`;
  };
  const updateTaxi = (): void => {
    const place = DESTINATIONS[Number(destination.value)] ?? DESTINATIONS[0];
    const pattern = TAXI_PATTERNS[taxiPattern.value as TaxiPattern] ?? TAXI_PATTERNS.ride;
    const translation = taxiPattern.value === 'time' ? `到「${place.zh}」大約要多久？`
      : taxiPattern.value === 'stop' ? `麻煩在「${place.zh}」附近讓我下車。` : `請送我到「${place.zh}」。`;
    taxiResult.innerHTML = makeGenerated(`${place.ja}${pattern.ja}`, `${place.kana}${pattern.kana}`, `${place.romaji} ${pattern.romaji}`, translation, 'pb-taxi-generated');
  };

  root.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => button.addEventListener('click', () => {
    const scene = SCENES.find(item => item.id === button.dataset.scene);
    if (!scene) return;
    activeScene = scene;
    search.value = '';
    updateSceneSelection();
    renderResults();
    root.querySelector<HTMLElement>('.pb-results')?.scrollIntoView?.({block: 'start', behavior: 'smooth'});
  }));
  search.addEventListener('input', () => { updateSceneSelection(); renderResults(); });
  drinkCount.addEventListener('change', updateDrink);
  drinkItem.addEventListener('change', updateDrink);
  foodCount.addEventListener('change', updateFood);
  foodItem.addEventListener('change', updateFood);
  const onRootChange = (event: Event) => {
    if ((event.target as HTMLElement).matches('input[name="pb-food-avoid"], input[name="pb-food-replacement"], input[name="pb-food-cook"]')) updateFoodSwap();
  };
  root.addEventListener('change', onRootChange);
  destination.addEventListener('change', updateTaxi);
  taxiPattern.addEventListener('change', updateTaxi);
  const onRootClick = (event: Event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-speak]');
    if (!button) return;
    const text = button.dataset.speak?.trim();
    if (!text) return;
    const synthesis = window.speechSynthesis;
    if (!synthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      speechStatus.textContent = '此瀏覽器未提供日語語音播放功能。';
      return;
    }
    const voices = synthesis.getVoices();
    const japaneseVoice = voices.find(voice => voice.lang.toLocaleLowerCase().startsWith('ja'));
    if (voices.length && !japaneseVoice) {
      speechStatus.textContent = '此裝置目前沒有可用的日語語音，請在裝置語音設定安裝日語語音後再試。';
      return;
    }
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.9;
    if (japaneseVoice) utterance.voice = japaneseVoice;
    utterance.onstart = () => { speechStatus.textContent = '正在播放日語發音。'; };
    utterance.onend = () => { speechStatus.textContent = '播放完成。'; };
    utterance.onerror = () => { speechStatus.textContent = '語音播放失敗，請檢查裝置的日語語音設定。'; };
    try {
      synthesis.speak(utterance);
      speechStatus.textContent = '正在播放日語發音。';
    } catch {
      speechStatus.textContent = '語音播放失敗，請檢查裝置的日語語音設定。';
    }
  };
  root.addEventListener('click', onRootClick);
  const onPagehide = () => window.speechSynthesis?.cancel();
  window.addEventListener('pagehide', onPagehide, {once: true});
  mounted.set(root, () => {
    root.removeEventListener('change', onRootChange);
    root.removeEventListener('click', onRootClick);
    window.removeEventListener('pagehide', onPagehide);
    window.speechSynthesis?.cancel();
  });

  updateSceneSelection();
  renderResults();
  updateDrink();
  updateFood();
  updateFoodSwap();
  updateTaxi();
}
