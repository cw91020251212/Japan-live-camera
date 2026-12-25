import {HERITAGE_DATA, heritageCountyHref, heritageEntryId, heritageGoogleMapsUrl, heritageKindLabel, heritageMapHref, heritagePlaceHasPrefecture, heritagePlacePrefectureCodes, heritageSitesForPrefecture, type HeritageData, type HeritagePlace, type HeritageSite} from './heritage-data';
import {prefectureByCode, type Prefecture} from './regions';
import HERITAGE_LOCATIONS from 'virtual:place-locations/heritage';
import {appendPlaceLocation, getPlaceLocationFromData} from './place-locations-ui';
import './heritage.css';
import './place-location.css';

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text:string,className=''):HTMLElementTagNameMap[K] {
  const el=document.createElement(tag);el.textContent=text;el.className=className;return el;
}
export function createHeritageDetails(site:HeritageSite,prefCode?:string,county=false,selectedPlace?:HeritagePlace):HTMLElement {
  const article=node('article','','wh-detail');
  article.dataset.site=site.id;
  const title=node(county?'h3':'h2',site.zh,'wh-detail-title');title.tabIndex=-1;
  article.append(title,node('p',site.officialName,'wh-official-name'),node('p',`${heritageKindLabel(site.kind)} · 列入年份：${site.year}`,'wh-meta'));
  if(site.extensions?.length)article.append(node('p',`擴展年份：${site.extensions.join('、')}`,'wh-meta'));
  if(site.inscriptionNote)article.append(node('p',site.inscriptionNote,'wh-inscription-note'));
  if(site.criteria.length)article.append(node('p',`列入標準：${site.criteria.map(c=>`(${c})`).join('、')}`,'wh-criteria'));
  article.append(node('p',site.summary,'wh-summary'));
  const locationPlace=selectedPlace??(county&&prefCode?site.places.find(place=>heritagePlaceHasPrefecture(place,prefCode)):undefined);
  const locationPlaceIndex=locationPlace?site.places.indexOf(locationPlace):-1;
  const location=locationPlaceIndex>=0
    ?getPlaceLocationFromData(`heritage-component:${site.id}:${locationPlaceIndex+1}`,locationPlace!.label,HERITAGE_LOCATIONS)
    :getPlaceLocationFromData(`heritage-site:${site.id}`,site.zh,HERITAGE_LOCATIONS);
  appendPlaceLocation(article,location);
  const source=node('a','UNESCO 官方名錄 ↗','wh-source');source.href=site.url;source.target='_blank';source.rel='noopener noreferrer';
  source.setAttribute('aria-label',`${site.zh}・UNESCO 官方名錄（新分頁）`);
  article.append(source);
  const photo=locationPlace?.photo??site.photo;
  const safeCredit=(value:string)=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
  if(!county&&photo&&photo.url.startsWith('/photos/')&&!photo.url.split('/').includes('..')
    && !/[\\\u0000-\u001f]/.test(photo.url) && photo.alt && photo.caption && photo.author && photo.license
    && safeCredit(photo.sourceUrl)&&safeCredit(photo.licenseUrl)&&photo.width>0&&photo.height>0){
    const figure=node('figure','','wh-photo'),image=node('img','');
    image.src=import.meta.env.BASE_URL+photo.url.slice(1);image.alt=photo.alt;image.width=photo.width;image.height=photo.height;image.decoding='async';
    const caption=node('figcaption','');caption.append(node('p',photo.caption));
    const author=node('a',photo.author);author.href=photo.sourceUrl;author.target='_blank';author.rel='noopener noreferrer';
    const license=node('a',photo.license);license.href=photo.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';
    caption.append(author,' · ',license);
    if(photo.creditLine){
      const credit=node('p','','wh-photo-credit-line');
      if(photo.creditUrl?.startsWith('https:')&&safeCredit(photo.creditUrl)){
        const link=node('a',photo.creditLine);link.href=photo.creditUrl;link.target='_blank';link.rel='noopener noreferrer';credit.append(link);
      }else credit.textContent=photo.creditLine;
      caption.append(credit);
    }
    if(photo.attributionNote)caption.append(node('p',photo.attributionNote,'wh-photo-note'));
    figure.append(image,caption);article.append(figure);
    image.addEventListener('error',()=>{image.remove();},{once:true});
  }
  const places=node('ul','','wh-place-links');
  for(const [placeIndex,place] of site.places.entries()) {
    if(county&&(!prefCode||!heritagePlaceHasPrefecture(place,prefCode)))continue;
    const li=node('li','');
    const placePrefectures=heritagePlacePrefectureCodes(place).map(code=>prefectureByCode(code)?.zh).filter(Boolean).join('／');
    const linkCode=prefCode&&heritagePlaceHasPrefecture(place,prefCode)?prefCode:place.code;
    const link=node('a',`${placePrefectures} · ${place.label}${county?'：在世界遺產地圖定位':'：看縣內介紹'}`);
    link.href=county?heritageMapHref(site,linkCode,place):heritageCountyHref(site,linkCode);
    if(prefCode&&heritagePlaceHasPrefecture(place,prefCode))li.classList.add('is-selected');
    if(place.description)li.append(node('p',place.description,'wh-place-description'));
    const coordinates=node('span',`座標（代表位置）：${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`,'wh-place-coordinates');
    const mapLink=node('a','Google 地圖定位 ↗','wh-place-map');mapLink.href=heritageGoogleMapsUrl(place);mapLink.target='_blank';mapLink.rel='noopener noreferrer';
    mapLink.setAttribute('aria-label',`${site.zh}・${place.label}・Google 地圖座標 ${place.lat}, ${place.lon}（新分頁）`);
    li.append(link,coordinates,mapLink);places.append(li);
    appendPlaceLocation(li,getPlaceLocationFromData(`heritage-component:${site.id}:${placeIndex+1}`,place.label,HERITAGE_LOCATIONS));
  }
  article.append(node('p',county?'本縣收錄地點':'涉及都道府縣與代表地點','wh-places-title'),places);
  return article;
}

/** Isolated integration: do not alter the local-guide/mascot module or its categories. */
export function attachPrefectureHeritage(root:HTMLElement,pref:Prefecture,data:HeritageData=HERITAGE_DATA):void {
  root.querySelector('.wh-county')?.remove();
  root.querySelector('.wh-county-shortcut')?.remove();
  const sites=heritageSitesForPrefecture(data,pref.code);
  if(!sites.length)return;
  const section=node('section','','wh-county');section.setAttribute('aria-labelledby','world-heritage-title');
  const title=node('h2','世界遺產','pf-section-title');title.id='world-heritage-title';
  section.append(title,node('p','以下列出世界遺產在本縣的組成地點。地圖標示各地點的代表位置。','wh-note'));
  for(const site of sites){
    const entry=createHeritageDetails(site,pref.code,true);entry.id=heritageEntryId(site.id);entry.tabIndex=-1;section.append(entry);
  }
  const page=root.querySelector('.pf-page');
  const hero=page?.querySelector('.pf-hero');
  if(hero)hero.after(section);else page?.append(section);
  const shortcut=node('a','世界遺產','pf-jump wh-county-shortcut');shortcut.href='#world-heritage-title';
  page?.querySelector('.pf-shortcuts')?.append(shortcut);
  // Mount happens after the county renderer: honour direct arrival at the exact site.
  const target=Array.from(section.querySelectorAll<HTMLElement>('[id]')).find(el=>`#${el.id}`===location.hash);
  if(target){target.scrollIntoView?.({block:'start'});target.focus({preventScroll:true});}
}
