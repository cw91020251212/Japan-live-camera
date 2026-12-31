import type { Camera } from './classify';
import { PREFECTURES, REGIONS } from './regions';
import { mapRouteHref } from './place-route';
const strokes:Record<string,string>={
 compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
 map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
 book:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.7-2.5 2.1-2.5 4M12 17h.01"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
 camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.5"/>',
 video:'<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4z"/>',
 external:'<path d="M14 4h6v6M20 4l-9 9M10 5H4v15h15v-6"/>',
 right:'<path d="M4 12h15m-6-6 6 6-6 6"/>', prev:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
 x:'<path d="m6 6 12 12M6 18 18 6"/>', globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>', layers:'<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
			 list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',bear:'<circle cx="5" cy="5" r="3.2" fill="currentColor" stroke="none"/><circle cx="19" cy="5" r="3.2" fill="currentColor" stroke="none"/><path d="M12 3.1C7.2 3.1 3.5 6.8 3.5 11.5V14c0 4.4 3.7 7 8.5 7s8.5-2.6 8.5-7v-2.5C20.5 6.8 16.8 3.1 12 3.1Z" fill="currentColor" stroke="none"/><circle cx="8.5" cy="10" r="1.7" fill="#fff" stroke="none"/><circle cx="15.5" cy="10" r="1.7" fill="#fff" stroke="none"/><circle cx="8.5" cy="10" r=".72" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10" r=".72" fill="currentColor" stroke="none"/><circle cx="8.25" cy="9.7" r=".18" fill="#fff" stroke="none"/><circle cx="15.75" cy="9.7" r=".18" fill="#fff" stroke="none"/><circle cx="5.5" cy="14.3" r="1.65" fill="#ee3f20" stroke="none"/><circle cx="18.5" cy="14.3" r="1.65" fill="#ee3f20" stroke="none"/><ellipse cx="12" cy="14.7" rx="4.7" ry="3.35" fill="#fff" stroke="none"/><path d="M10.8 13.65c0-.6.5-1 1.2-1s1.2.4 1.2 1c0 .45-.5.7-1.2.7s-1.2-.25-1.2-.7ZM12 14.35v.85M10.15 15.55c.5.65 1.1.9 1.85.9s1.35-.25 1.85-.9" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>',
	 mountain:'<path d="m3 19 6.5-11 3.5 5 2.5-3.5L21 19z"/><path d="m8 10 1.5 2.5"/>',castle:'<path d="M4 20V8h3V5h3v3h4V5h3v3h3v12M3 20h18M7 12h2m6 0h2m-6 8v-5h4v5"/>',
	 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',checklist:'<path d="M9 6h12M9 12h12M9 18h12M3.5 6l1.5 1.5L7 5.5M3.5 12l1.5 1.5L7 11.5M3.5 18l1.5 1.5L7 17.5"/>',
	 filter:'<path d="M4 6h16M7 12h10M10 18h4"/><circle cx="8" cy="6" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="12" cy="18" r="1.5"/>',
};
export const icon=(name:string,size=18)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${strokes[name]||''}</svg>`;
export const escapeHtml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const mapHref=(c:Camera)=>{
  const pref=PREFECTURES.find(p=>p.regionId===c.regionId&&p.ja===c.prefectureJa);
  const href=mapRouteHref(c.regionId,pref);
  return `${href}${href.includes('?')?'&':'?'}camera=${encodeURIComponent(c.id)}`;
};
export const displayName=(c:Camera)=>c.place||c.name;
export const kindLabel=(c:Camera)=>({video:'影片',image:'相片',link:'原站觀看'}[c.kind]);
const variants:Record<string,string>={'関':'關','东':'東','县':'縣','県':'縣','縄':'繩','绳':'繩','岛':'島','静':'靜','冈':'岡','広':'廣','广':'廣','徳':'德','长':'長','马':'馬','泽':'澤','観':'觀','观':'觀','国':'國','门':'門','児':'兒','儿':'兒','台':'臺','湾':'灣','峡':'峽','沢':'澤','桜':'櫻','龙':'龍','竜':'龍','駅':'站'};
const REGION_LABEL_BY_ID = new Map(REGIONS.map(r => [r.id, r.label]));
export const normalize=(s:string)=>{const n=s.normalize('NFKC').toLowerCase();let out='';for(const x of n)out+=variants[x]||x;return out.trim();};
const searchTextCache=new WeakMap<Camera,string>();
export function search(cameras:Camera[],s:string):Camera[]{const trimmed=normalize(s);if(!trimmed)return cameras.filter(c=>!c.hidden);const words=trimmed.split(/\s+/).filter(Boolean);return cameras.filter(c=>{if(c.hidden)return false;let text=searchTextCache.get(c);if(text===undefined){text=normalize([c.place,c.prefectureJa,c.prefectureZh,c.name,c.provider,REGION_LABEL_BY_ID.get(c.regionId)||''].join(' '));searchTextCache.set(c,text);}return words.every(w=>text.includes(w));});}
