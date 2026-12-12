import {CASTLES, CASTLE_GROUP_LABELS, CASTLE_RELATION_LABELS, type CastleGroup, type CastleRecord} from './castle-data';
import {escapeHtml as esc} from './ui';
import './castles.css';

const groups: {id: 'all' | CastleGroup; label: string}[] = [
  {id: 'all', label: '全部 16 城'},
  {id: 'keep', label: '現存天守'},
  {id: 'reconstructed', label: '重建／復原'},
  {id: 'historic', label: '歷史城郭'},
  {id: 'ruins', label: '城跡'},
  {id: 'royal', label: '王城'},
];

const mapsUrl = (lat: number, lon: number) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`;
const external = (url: string, label: string, extra = '') => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" ${extra}>${esc(label)}</a>`;

function castleCard(castle: CastleRecord): string {
  const [lat, lon] = castle.coordinates;
  return `<article class="castle-card" id="castle-${esc(castle.id)}" data-castle-group="${esc(castle.group)}" aria-labelledby="castle-title-${esc(castle.id)}">
    <figure class="castle-photo">
      <a class="castle-photo-link" href="${esc(castle.photo.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="在 Wikimedia Commons 查看${esc(castle.name)}照片原頁">
        <img src="${esc(castle.photo.src)}" alt="${esc(castle.photo.alt)}" width="1280" height="800" loading="lazy" decoding="async">
      </a>
      <figcaption><span>攝影：${esc(castle.photo.author)} · ${esc(castle.photo.license)}</span>
        ${external(castle.photo.licenseUrl, '授權條款')}
        ${castle.photo.note ? `<span class="castle-photo-note">${esc(castle.photo.note)}</span>` : ''}
      </figcaption>
    </figure>
    <div class="castle-card-body">
      <div class="castle-title-row"><div><p class="castle-kana" lang="ja">${esc(castle.reading)}</p><h2 id="castle-title-${esc(castle.id)}">${esc(castle.name)}</h2></div><span class="castle-type">${esc(castle.type)}</span></div>
      <p class="castle-location"><strong>${esc(castle.prefecture)}・${esc(castle.city)}</strong> · ${lat.toFixed(5)}, ${lon.toFixed(5)} · ${external(mapsUrl(lat, lon), '開啟地圖')}</p>
      <p class="castle-status">${esc(castle.status)}</p>
      <p class="castle-introduction">${esc(castle.introduction)}</p>
      <section class="castle-facts" aria-label="${esc(castle.name)}沿革"><h3>沿革</h3><ul>${castle.history.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
      <section class="castle-people" aria-label="${esc(castle.name)}相關人物"><h3>大名、將軍與相關人物</h3><ul>${castle.figures.map(person => `<li><span class="castle-relation castle-relation-${esc(person.kind)}">${esc(CASTLE_RELATION_LABELS[person.kind])}</span><div><strong>${esc(person.name)}</strong><span class="castle-role">${esc(person.role)}</span><p>${esc(person.relationship)}</p></div></li>`).join('')}</ul></section>
      <details class="castle-sources"><summary>史料來源與照片原頁</summary><ul>${castle.sources.map(source => `<li>${external(source.url, source.label)}</li>`).join('')}<li>${external(castle.photo.sourceUrl, `照片原頁：${castle.photo.author}`)}</li></ul></details>
    </div>
  </article>`;
}

export function mountJapaneseCastles(root: HTMLElement): void {
  root.innerHTML = `<section class="castle-page" aria-labelledby="castles-title">
    <header class="castle-heading"><div><p class="castle-eyebrow">天守・古城・王城</p><h1 id="castles-title">日本名城</h1><p class="castle-lead">從國寶現存天守到只留下石垣的古城，沿著位置、歷史與人物故事認識日本城郭。</p></div><a class="castle-back" href="${esc(import.meta.env.BASE_URL)}">← 返回日本在望</a></header>
    <aside class="castle-reading-note" aria-label="人物關係標記說明"><h2>城主不一定等於住過</h2><p>人物標籤會分開標示「築城／營建、城主／領主、居城／實際居住、短期住宿、到訪／視察」。只有來源記載居城或實際居住，才標作居城或實際居住；城主身分或單純入城不會自動當成住過。</p><div class="castle-relation-legend"><span class="castle-relation castle-relation-residence">居城／實際居住</span><span class="castle-relation castle-relation-shortStay">短期住宿</span><span class="castle-relation castle-relation-visit">到訪／視察</span><span class="castle-relation castle-relation-build">築城／營建</span></div></aside>
    <div class="castle-filter-row"><p class="castle-count" role="status" aria-live="polite">共 ${CASTLES.length} 座名城</p><div class="castle-filters" role="group" aria-label="按保存型態篩選">${groups.map((group, index) => `<button type="button" data-castle-filter="${esc(group.id)}" aria-pressed="${index === 0}">${esc(group.label)}</button>`).join('')}</div></div>
    <div class="castle-grid">${CASTLES.map(castleCard).join('')}</div>
    <p class="castle-page-note">位置標記指向城郭代表點，並非整個城址邊界。現況依官方資料整理至 2026 年 12 月；預定工程日期以來源公告為準。照片均附攝影者、原頁與授權條款。</p>
  </section>`;
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.castle-card'));
  const status = root.querySelector<HTMLElement>('.castle-count')!;
  root.querySelectorAll<HTMLButtonElement>('[data-castle-filter]').forEach(button => {
    button.addEventListener('click', () => {
      const filter = button.dataset.castleFilter ?? 'all';
      let visible = 0;
      for (const card of cards) {
        const show = filter === 'all' || card.dataset.castleGroup === filter;
        card.hidden = !show;
        if (show) visible++;
      }
      root.querySelectorAll<HTMLButtonElement>('[data-castle-filter]').forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)));
      status.textContent = filter === 'all' ? `共 ${visible} 座名城` : `顯示 ${visible} 座・${CASTLE_GROUP_LABELS[filter as CastleGroup]}`;
    });
  });
}
