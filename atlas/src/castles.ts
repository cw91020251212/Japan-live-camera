import {CASTLES, CASTLE_GROUP_LABELS, CASTLE_RELATION_LABELS, type CastleGroup, type CastleFigureSubject, type CastleRecord} from './castle-data';
import {CASTLE_FIGURE_SUBJECTS, CASTLE_HISTORY_SUPPLEMENTS} from './castle-research';
import {mountCastleMap} from './castle-map';
import CASTLE_LOCATIONS from 'virtual:place-locations/castle';
import {appendPlaceLocation, getPlaceLocationFromData, locationCoordinates} from './place-locations-ui';
import {escapeHtml as esc} from './ui';
import './castles.css';
import './place-location.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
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
const subjectsFor=(castle:CastleRecord,figureName:string):readonly CastleFigureSubject[]=>CASTLE_FIGURE_SUBJECTS[castle.id]?.[figureName]??[{name:figureName,identitySourceUrl:castle.sources[0]?.url,note:'尚未找到同時能核實人物身份與授權的肖像圖。'}];

function subjectMarkup(castle:CastleRecord,figureIndex:number,subject:CastleFigureSubject,subjectIndex:number):string{
  const image=subject.portrait?`<img src="${esc(subject.portrait.src)}" data-image-src="${esc(subject.portrait.src)}" alt="${esc(subject.portrait.alt)}" width="58" height="72" loading="lazy" decoding="async">`:'<span class="castle-person-no-photo" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="7.2" r="3.5"/><path d="M4.5 20c.4-4.2 3.1-6.4 7.5-6.4s7.1 2.2 7.5 6.4z"/></svg></span>';
  const hint=subject.portrait?'點擊姓名查看肖像與來源':'點擊查看肖像核實情況';
  return `<li class="castle-person-subject"><button type="button" class="castle-person-open" data-castle-id="${esc(castle.id)}" data-figure-index="${figureIndex}" data-subject-index="${subjectIndex}" aria-label="${esc(subject.name)}：${hint}">${image}<span class="castle-person-label"><strong>${esc(subject.name)}</strong><span>${hint}</span></span></button></li>`;
}

function castleCard(castle: CastleRecord, number:string): string {
  const location = getPlaceLocationFromData(`castle:${castle.id}`, castle.name, CASTLE_LOCATIONS);
  const [mapLat, mapLon] = locationCoordinates(location, castle.coordinates);
  const additions=CASTLE_HISTORY_SUPPLEMENTS[castle.id]??[];
  const sources=[...castle.sources,...additions.map(({label,url})=>({label,url}))];
  const uniqueSources=[...new Map(sources.map(source=>[source.url,source])).values()];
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
      <div class="castle-title-row"><div><p class="castle-kana" lang="ja">${esc(castle.reading)}</p><h2 id="castle-title-${esc(castle.id)}" tabindex="-1">${esc(castle.name)}</h2></div><span class="castle-type">${esc(castle.type)}</span></div>
      <button type="button" class="castle-map-return" data-castle-return="${esc(castle.id)}">返回地圖上的 #${number} · ${esc(castle.name)}</button>
      <p class="castle-location"><strong>${esc(castle.prefecture)}・${esc(castle.city)}</strong>${location ? '' : ` · 城郭既有地圖標記 ${mapLat.toFixed(5)}, ${mapLon.toFixed(5)} · ${external(mapsUrl(mapLat, mapLon), 'Google 地圖定位')}`}</p>
      <p class="castle-status">${esc(castle.status)}</p>
      <p class="castle-introduction">${esc(castle.introduction)}</p>
      <section class="castle-facts" aria-label="${esc(castle.name)}沿革"><h3>沿革</h3><ul>${[...castle.history,...additions.map(item=>item.text)].map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
      <section class="castle-people" aria-label="${esc(castle.name)}相關人物"><h3>大名、將軍與相關人物</h3><ul>${castle.figures.map((person,figureIndex) => {
        const subjects=person.subjects??subjectsFor(castle,person.name);
        return `<li><span class="castle-relation castle-relation-${esc(person.kind)}">${esc(CASTLE_RELATION_LABELS[person.kind])}</span><div class="castle-person-details"><ul class="castle-person-subjects">${subjects.map((subject,subjectIndex)=>subjectMarkup(castle,figureIndex,subject,subjectIndex)).join('')}</ul><span class="castle-role">${esc(person.role)}</span><p>${esc(person.relationship)}</p></div></li>`;
      }).join('')}</ul></section>
      <details class="castle-sources"><summary>史料來源與照片原頁</summary><ul>${uniqueSources.map(source => `<li>${external(source.url, source.label)}</li>`).join('')}
        ${castle.photo.note?`<li>${external(castle.photo.sourceUrl, `城堡照片原頁：${castle.photo.author}`)} · ${esc(castle.photo.license)}</li>`:''}
        ${castle.figures.flatMap(figure=>figure.subjects??subjectsFor(castle,figure.name)).filter(subject=>subject.portrait).map(subject=>`<li>${external(subject.portrait!.sourceUrl,`${subject.name}肖像原頁`)} · ${esc(subject.portrait!.author)} · ${esc(subject.portrait!.license)}</li>`).join('')}
      </ul></details>
    </div>
  </article>`;
}

function renderPortraitContent(target:HTMLElement,subject:CastleFigureSubject):void{
  const portrait=subject.portrait;
  if(!portrait){
    target.innerHTML=`<div class="castle-no-portrait"><div class="castle-no-portrait-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="7.2" r="3.5"/><path d="M4.5 20c.4-4.2 3.1-6.4 7.5-6.4s7.1 2.2 7.5 6.4z"/></svg></div><h2 id="castle-portrait-title" tabindex="-1">${esc(subject.name)}</h2><p>${esc(subject.note||'目前未能核實一張人物身份與重用授權均清楚的肖像。')}</p>${subject.identitySourceUrl?external(subject.identitySourceUrl,'查看人物身份核對來源','class="castle-portrait-source"'):''}<p class="castle-no-portrait-note">因此不以同名人物或不明授權圖片代替。</p></div>`;
    return;
  }
  target.innerHTML=`<figure class="castle-portrait-figure"><a href="${esc(portrait.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="在 Wikimedia Commons 開啟${esc(subject.name)}肖像原頁"><img src="${esc(portrait.src)}" alt="${esc(portrait.alt)}" width="600" height="760" loading="lazy" decoding="async"></a><figcaption>${esc(portrait.kind)}${portrait.note?`。${esc(portrait.note)}`:''}</figcaption></figure><h2 id="castle-portrait-title" tabindex="-1">${esc(subject.name)}</h2><dl class="castle-portrait-meta"><div><dt>作者／攝影者</dt><dd>${esc(portrait.author)}</dd></div><div><dt>授權</dt><dd>${external(portrait.licenseUrl,portrait.license)}</dd></div><div><dt>肖像原頁</dt><dd>${external(portrait.sourceUrl,'Wikimedia Commons 文件頁')}</dd></div><div><dt>人物身份核對</dt><dd>${external(portrait.identitySourceUrl,'開啟核對來源')}</dd></div></dl>`;
}

export function mountJapaneseCastles(root: HTMLElement): void {
  mounted.get(root)?.();
  root.innerHTML = `<section class="castle-page" aria-labelledby="castle-map-title">
    <div class="castle-map-mount"></div>
    <details class="castle-reading-note" aria-label="人物關係標記說明"><summary>城主不一定等於住過</summary><p>人物標籤會分開標示「築城／營建、城主／領主、居城／實際居住、短期住宿、到訪／視察」。只有來源記載居城或實際居住，才標作居城或實際居住；城主身分或單純入城不會自動當成住過。人物姓名旁的縮圖可點開查看肖像、原始文件頁、作者和授權；沒有可靠可用圖像時會說明原因。</p><div class="castle-relation-legend"><span class="castle-relation castle-relation-residence">居城／實際居住</span><span class="castle-relation castle-relation-shortStay">短期住宿</span><span class="castle-relation castle-relation-visit">到訪／視察</span><span class="castle-relation castle-relation-build">築城／營建</span></div></details>
    <div class="castle-filter-row"><p class="castle-count" role="status" aria-live="polite">共 ${CASTLES.length} 座名城</p><div class="castle-filters" role="group" aria-label="按保存型態篩選">${groups.map((group, index) => `<button type="button" data-castle-filter="${esc(group.id)}" aria-pressed="${index === 0}">${esc(group.label)}</button>`).join('')}</div></div>
    <div class="castle-grid">${CASTLES.map((castle,index)=>castleCard(castle,String(index+1).padStart(2,'0'))).join('')}</div>
    <p class="castle-page-note atlas-map-note">位置標記指向城郭代表點，並非整個城址邊界。現況依官方資料整理至 2026 年 12 月。城堡與人物肖像均附來源；肖像圖說標明作品類型、作者與授權。</p>
    <div class="castle-portrait-dialog" hidden role="dialog" aria-modal="true" aria-label="人物肖像資料"><div class="castle-portrait-panel"><button type="button" class="castle-portrait-close" aria-label="關閉肖像資料">關閉</button><div class="castle-portrait-content"></div></div></div>
    <div class="castle-image-dialog" hidden role="dialog" aria-modal="true" aria-label="放大圖片"><div class="castle-image-panel"><button type="button" class="castle-image-close" aria-label="關閉放大圖片">關閉</button><div class="castle-image-content"><img class="castle-image-view" alt=""><p class="castle-image-alt"></p></div></div></div>
  </section>`;
  for (const castle of CASTLES) {
    const location = getPlaceLocationFromData(`castle:${castle.id}`, castle.name, CASTLE_LOCATIONS);
    const body = root.querySelector<HTMLElement>(`#castle-${castle.id} .castle-card-body`);
    if (!body || !location) continue;
    appendPlaceLocation(body, location);
    const locationRow = body.querySelector<HTMLElement>('.place-location');
    body.querySelector('.castle-location')?.after(locationRow!);
  }
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.castle-card'));
  const mapLocators=new Map<string,()=>void>();
  const onMapReturn=(event:MouseEvent)=>{const button=(event.target as Element).closest<HTMLButtonElement>('[data-castle-return]');if(!button||!root.contains(button))return;root.querySelector('.castle-page')?.classList.remove('is-castle-detail');document.body.classList.remove('castle-detail-open');cards.forEach(card=>card.classList.remove('is-castle-detail-active'));mapLocators.get(button.dataset.castleReturn||'')?.();};
  root.addEventListener('click',onMapReturn);
  const status = root.querySelector<HTMLElement>('.castle-count')!;
  const dialog=root.querySelector<HTMLElement>('.castle-portrait-dialog')!,dialogContent=root.querySelector<HTMLElement>('.castle-portrait-content')!,dialogClose=root.querySelector<HTMLButtonElement>('.castle-portrait-close')!;
  const imageDialog=root.querySelector<HTMLElement>('.castle-image-dialog')!,imageView=root.querySelector<HTMLImageElement>('.castle-image-view')!,imageAlt=root.querySelector<HTMLElement>('.castle-image-alt')!,imageClose=root.querySelector<HTMLButtonElement>('.castle-image-close')!;
  let returnFocus:HTMLElement|null=null;
  let imageReturnFocus:HTMLElement|null=null;
  const closePortrait=()=>{if(dialog.hidden)return;dialog.hidden=true;document.body.classList.remove('castle-portrait-open');returnFocus?.focus({preventScroll:true});returnFocus=null;};
  const onPortraitClick=(event:MouseEvent)=>{
    if((event.target as Element).closest('img'))return;
    const button=(event.target as Element).closest<HTMLButtonElement>('.castle-person-open');if(!button||!root.contains(button))return;
    const castle=CASTLES.find(item=>item.id===button.dataset.castleId),figureIndex=Number(button.dataset.figureIndex),subjectIndex=Number(button.dataset.subjectIndex);
    const figure=castle?.figures[figureIndex],subjects=castle&&figure?(figure.subjects??subjectsFor(castle,figure.name)):undefined,subject=subjects?.[subjectIndex];
    if(!subject)return;returnFocus=button;renderPortraitContent(dialogContent,subject);dialog.hidden=false;document.body.classList.add('castle-portrait-open');dialog.querySelector<HTMLElement>('#castle-portrait-title')?.focus({preventScroll:true});
  };
  const closeImage=()=>{if(imageDialog.hidden)return;imageDialog.hidden=true;document.body.classList.remove('castle-image-open');imageView.removeAttribute('src');imageAlt.textContent='';imageReturnFocus?.focus({preventScroll:true});imageReturnFocus=null;};
  const onImageClick=(event:MouseEvent)=>{
    const image=(event.target as Element).closest<HTMLImageElement>('img');
    if(!image||!root.contains(image)||image===imageView)return;
    event.preventDefault();event.stopPropagation();
    imageReturnFocus=image.closest<HTMLElement>('button')||image;imageView.src=image.dataset.imageSrc||image.currentSrc||image.src;imageView.alt=image.alt;imageAlt.textContent=image.alt;imageDialog.hidden=false;document.body.classList.add('castle-image-open');imageClose.focus({preventScroll:true});
  };
  const onDialogKey=(event:KeyboardEvent)=>{
    if(dialog.hidden)return;
    if(event.key==='Escape'){event.preventDefault();closePortrait();return;}
    if(event.key==='Tab'){
      const focusables=Array.from(dialog.querySelectorAll<HTMLElement>('button,a[href]')).filter(item=>!item.hasAttribute('disabled'));
      if(!focusables.length)return;const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  };
  const onImageDialogKey=(event:KeyboardEvent)=>{if(!imageDialog.hidden&&event.key==='Escape'){event.preventDefault();closeImage();}};
  root.addEventListener('click',onPortraitClick);root.addEventListener('click',onImageClick);dialogClose.addEventListener('click',closePortrait);dialog.addEventListener('click',event=>{if(event.target===dialog)closePortrait();});imageClose.addEventListener('click',closeImage);imageDialog.addEventListener('click',event=>{if(event.target===imageDialog)closeImage();});document.addEventListener('keydown',onDialogKey);document.addEventListener('keydown',onImageDialogKey);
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
  const mapHost=root.querySelector<HTMLElement>('.castle-map-mount')!;
  const unmountMap=mountCastleMap(mapHost,CASTLES,(castle,returnToMap)=>{
    mapLocators.set(castle.id,returnToMap);
    const allFilter=root.querySelector<HTMLButtonElement>('[data-castle-filter="all"]');if(allFilter?.getAttribute('aria-pressed')!=='true')allFilter?.click();
    const card=root.querySelector<HTMLElement>(`#castle-${castle.id}`),heading=card?.querySelector<HTMLElement>('h2');
    if(card&&heading){cards.forEach(candidate=>candidate.classList.toggle('is-castle-detail-active',candidate===card));root.querySelector('.castle-page')?.classList.add('is-castle-detail');document.body.classList.add('castle-detail-open');card.scrollTop=0;heading.focus({preventScroll:true});}
  },(castle,returnToMap)=>mapLocators.set(castle.id,returnToMap));
  mounted.set(root,()=>{unmountMap();root.removeEventListener('click',onPortraitClick);root.removeEventListener('click',onImageClick);root.removeEventListener('click',onMapReturn);dialogClose.removeEventListener('click',closePortrait);imageClose.removeEventListener('click',closeImage);document.removeEventListener('keydown',onDialogKey);document.removeEventListener('keydown',onImageDialogKey);document.body.classList.remove('castle-portrait-open','castle-image-open','castle-detail-open');mounted.delete(root);});
}
