import { PREFECTURES, REGIONS } from '../src/regions';
import { PUBLIC_SITE_URL } from '../src/public-site';

const title = '日本在望｜日本街景地圖';
const description = '從北海道到沖繩，睇日本四季風景相，按地圖探索 47 個都道府縣嘅景點同 LIVE CAM。';
const alt = '冬季河口湖畔的富士山，白雪山頂映襯藍天與湖面。';
const esc = (v: string) => v.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** Keep development aliases and alternative local test bases out of share URLs. */
export function socialRoot(base: string, origin = ''): string | null {
  if (!origin) return base === new URL(PUBLIC_SITE_URL).pathname ? PUBLIC_SITE_URL : null;
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin.replace(/\/$/, '')) throw new Error('PAGES_PUBLIC_ORIGIN must be an HTTPS origin');
  return new URL(base, url.origin).href;
}

export function socialPath(route: string): string {
  return !route || route.endsWith('.html') ? route : `${route}/`;
}

function copyFor(route: string): [string,string] {
  const [group, id] = route.split('/');
  const place = PREFECTURES.find(p => p.code === id);
  if (group === 'history') return ['日本歷史疆界互動地圖｜日本在望', '比較 1868 年舊國與 2019 年都道府縣資料切片，探索信濃國與長野縣的沿革。'];
  if (group === 'heritage') return ['日本世界遺產地圖｜日本在望', '在日本地圖探索文化與自然遺產，按列入年份排列，查看各都道府縣的組成地點與 UNESCO 官方介紹。'];
  if (group === 'castles') return ['日本名城｜天守、古城與居城人物｜日本在望', '從現存天守到城跡，查看日本 16 座名城的歷史、位置、照片，以及大名與將軍的築城、居城、短期住宿和到訪關係。'];
  if (group === 'mascots') return ['日本吉祥物目錄｜日本在望', '按吉祥物名字、日文讀音、羅馬字或地方搜尋，查看角色來自哪個都道府縣、市町村或地區，再開啟角色原文與公開來源。'];
  if (group === 'places' && place) return [`${place.zh}景點與實景｜日本在望`, `睇${place.zh}風景、搵景點同官方旅遊資訊，亦可以打開當地 LIVE CAM 地圖。`];
  if (group === 'map') { const region = REGIONS.find(r => r.id === id)?.label || '全日本'; return [`${region} LIVE CAM 鏡頭地圖｜日本在望`, `按地圖搵${region}嘅公開鏡頭，睇當地實況。`]; }
  if (group === 'prefecture-map') return ['日本 47 都道府縣位置圖｜日本在望', '喺日本地圖揀都道府縣，睇行政邊界同相鄰地方，再入縣頁搵相片同景點。'];
  if (group === 'photo-credits.html') return ['攝影出處｜日本在望', '查閱本站日本實景相片嘅攝影者、原作同授權。'];
  return [title, description];
}

/** Applied to the emitted HTML: WhatsApp's preview doesn't run application JS. */
export function buildSocialPage(html: string, route: string, root: string | null): string {
  if (route === '404') return html.replace('</head>', '<meta name="robots" content="noindex"/>\n</head>');
  const [heading, desc] = copyFor(route);
  let page = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(heading)}</title>`)
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '');
  const lines = [`<meta name="description" content="${esc(desc)}"/>`];
  if (root) {
    const url = new URL(socialPath(route), root).href, image = new URL('share/fuji-v1.jpg', root).href;
    lines.push(`<link rel="canonical" href="${esc(url)}"/>`);
    const og = { 'og:type':'website','og:site_name':'日本在望','og:locale':'zh_HK','og:title':heading,'og:description':desc,'og:url':url,'og:image':image,'og:image:type':'image/jpeg','og:image:width':'800','og:image:height':'533','og:image:alt':alt };
    for (const [name,value] of Object.entries(og)) lines.push(`<meta property="${name}" content="${esc(value)}"/>`);
    for (const [name,value] of Object.entries({'twitter:card':'summary_large_image','twitter:title':heading,'twitter:description':desc,'twitter:image':image,'twitter:image:alt':alt})) lines.push(`<meta name="${name}" content="${esc(value)}"/>`);
  }
  return page.replace('</head>', `${lines.join('\n')}\n</head>`);
}
