#!/usr/bin/env python3
"""Import one verified Commons scene per prefecture through one bounded pipeline.
Requires requests and Pillow. No large originals are downloaded or retained.
Usage: python3 scripts/import-prefecture-photos.py [--cache-dir /tmp]
Cache is an optional local development optimization; default queries live APIs.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote
import argparse, html, io, json, re, threading, time, unicodedata
import requests
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
UA = 'MachiAtlasPhotoImporter/1.0 (Commons attribution; https://en.wikivoyage.org/)'
LOCK = threading.Lock()
LAST = 0.0
STOP = threading.Event()

CAPTIONS = {
    '01': '北海道・洞爺湖湖畔', '06': '山形縣・山寺俯瞰山谷',
    '11': '埼玉縣・長瀞溪谷岩疊', '12': '千葉縣・佐原秋祭夜景',
    '13': '東京都・從文京區眺望新宿高樓與遠方富士山',
    '18': '福井縣・夜叉池與周圍山林', '21': '岐阜縣・高山新穗高纜車站眺望西穗高岳',
    '25': '滋賀縣・彥根玄宮園湖景', '26': '京都府・金閣寺與池水倒影',
    '27': '大阪府・大阪城與大阪商務園區', '28': '兵庫縣・砥峰高原芒草步道',
    '29': '奈良縣・興福寺東金堂與五重塔', '30': '和歌山縣・串本橋杭岩海岸',
    '32': '島根縣・松江玉造溫泉街', '37': '香川縣・小豆島寒霞溪',
    '38': '愛媛縣・從今治眺望來島海峽大橋', '39': '高知縣・柏島海景',
    '40': '福岡縣・糸島野北海岸', '44': '大分縣・別府白池地獄溫泉池',
    '45': '宮崎縣・高千穗峽與河上小舟', '46': '鹿兒島縣・霧島神宮',
}


def request(url, params=None):
    global LAST
    if STOP.is_set():
        raise RuntimeError('Pipeline halted after Wikimedia rate limit')
    with LOCK:
        time.sleep(max(0, 0.65 - (time.monotonic() - LAST)))
        LAST = time.monotonic()
    response = requests.get(url, params=params, headers={'User-Agent': UA}, timeout=40)
    if response.status_code == 429:
        STOP.set()  # Never hammer/retry a throttled endpoint.
    response.raise_for_status()
    return response


def plain(value):
    return re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', value))).strip()


def normalized(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value).lower() if not unicodedata.combining(c))


def originals(page):
    credit = page.get('imageinfo', [{}])[0].get('extmetadata', {}).get('Credit', {}).get('value', '')
    return list(dict.fromkeys(unquote(html.unescape(x)).replace('_', ' ') for x in re.findall(r'title="(File:[^"]+)"', credit)))


def metadata_batch(titles):
    if not titles:
        return {'query': {'pages': {}}}
    return request('https://commons.wikimedia.org/w/api.php', {
        'action': 'query', 'titles': '|'.join(sorted(set(titles))), 'prop': 'imageinfo',
        'iiprop': 'url|size|extmetadata', 'iiurlwidth': 800, 'format': 'json',
    }).json()


def license_gate(meta):
    v = lambda key: plain(meta.get(key, {}).get('value', ''))
    name, url, author = v('LicenseShortName'), v('LicenseUrl'), v('Artist')
    author = v('Attribution') or author
    if any(v(k).lower() in ('true', '1') for k in ('NonFree',)) or v('DeletionReason'):
        return None
    if not author or re.search(r'assumed|no machine-readable|unknown|anonymous', author, re.I):
        return None
    match = re.fullmatch(r'CC (BY(?:-SA)?) (1\.0|2\.0|2\.5|3\.0|4\.0)', name)
    if match:
        kind, version = match.groups()
        # Verify name and license URL agree, not merely the Commons host.
        expected = 'https://creativecommons.org/licenses/' + kind.lower() + '/' + version
        if url.replace('http://', 'https://').rstrip('/') != expected:
            return None
        return {'author': author, 'license': 'CC ' + kind, 'licenseVersion': version,
                'licenseLabel': name, 'licenseURL': expected + '/'}
    if name == 'CC0' and re.match(r'https?://creativecommons.org/publicdomain/zero/1\.0(?:/|$)', url):
        return {'author': author, 'license': 'CC0', 'licenseVersion': '1.0',
                'licenseLabel': 'CC0 1.0', 'licenseURL': 'https://creativecommons.org/publicdomain/zero/1.0/'}
    if name == 'Public domain' and v('Copyrighted').lower() == 'false' and 'PD-self' in v('Categories'):
        return {'author': author, 'license': 'Public domain', 'licenseVersion': None,
                'licenseLabel': 'Public domain', 'licenseURL': 'https://commons.wikimedia.org/wiki/Template:PD-self'}
    return None


def inspect(page, pref):
    info = page.get('imageinfo', [{}])[0]
    meta = info.get('extmetadata', {})
    lic = license_gate(meta)
    if not lic:
        return None, 'missing/ambiguous author or unsupported/inconsistent license'
    width, height = info.get('width', 0), info.get('height', 0)
    if not height or not 1.25 <= width / height <= 3.2 or width < 760:
        return None, 'too narrow/portrait/low-resolution for a small detail photo'
    if not re.search(r'\.(jpe?g|png)$', page['title'], re.I):
        return None, 'not a supported photographic raster'
    description = plain(meta.get('ImageDescription', {}).get('value', ''))
    categories = plain(meta.get('Categories', {}).get('value', ''))
    evidence = description + ' | ' + categories
    if re.search(r'flag|coat of arms|\bmap\b|collage|montage|stitched|images with annotations|unidentified locations|created with hugin', evidence, re.I):
        return None, 'non-photo/composite/annotated or unresolved location'
    en = pref['englishName'].replace(' Prefecture', '')
    ja = re.sub('[都府県]$', '', pref['ja'])
    if normalized(en) not in normalized(evidence) and ja not in evidence:
        return None, 'original description/categories do not independently establish this prefecture'
    named_prefectures = {x.lower() for x in re.findall(r'([A-Za-z]+) prefecture', evidence, re.I)}
    if len(named_prefectures) > 1:
        return None, 'multiple prefectures named; camera location cannot be assigned safely'
    if not info.get('thumburl') or info.get('thumbwidth', 0) > 800:
        return None, 'no stable thumbnail at <=800px'
    return dict(lic, commonsFileURL=info['descriptionurl'], commonsTitle=page['title'],
                sourceDescription=description, locationEvidence=evidence,
                thumbnailURL=info['thumburl'], originalDimensions=[width, height],
                extmetadata={k: meta[k] for k in ('Artist', 'Attribution', 'LicenseShortName', 'LicenseUrl',
                             'Copyrighted', 'UsageTerms', 'Credit', 'Categories', 'ImageDescription') if k in meta}), None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache-dir', type=Path)
    args = parser.parse_args()
    prefectures = [{'code': c, 'ja': ja, 'zh': zh} for c, ja, zh in
        re.findall(r'code: "(\d+)", ja: "([^"]+)", zh: "([^"]+)"', (ROOT/'src/regions.ts').read_text())]
    def cached(name, load):
        path = args.cache_dir / name if args.cache_dir else None
        return json.loads(path.read_text()) if path and path.exists() else load()
    entities = cached('prefecture-wikidata.json', lambda: request('https://www.wikidata.org/w/api.php', {
        'action': 'wbgetentities', 'sites': 'jawiki', 'titles': '|'.join(p['ja'] for p in prefectures),
        'props': 'claims|sitelinks|labels', 'languages': 'en|ja', 'format': 'json'}).json())['entities']
    by_ja = {e['sitelinks']['jawiki']['title']: e for e in entities.values() if 'jawiki' in e.get('sitelinks', {})}
    for pref in prefectures:
        entity = by_ja[pref['ja']]
        pref.update(wikidataURL='https://www.wikidata.org/wiki/'+entity['id'],
                    englishName=entity['labels']['en']['value'],
                    banners=['File:'+c['mainsnak']['datavalue']['value'] for c in entity.get('claims', {}).get('P948', [])
                             if c.get('rank') != 'deprecated' and 'datavalue' in c['mainsnak']])
    banners = cached('prefecture-commons.json', lambda: metadata_batch([n for p in prefectures for n in p['banners']]))
    banner_pages = {p['title']: p for p in banners['query']['pages'].values()}
    source_titles = [links[0] for page in banner_pages.values() if len(links := originals(page)) == 1]
    source_data = cached('prefecture-originals.json', lambda: metadata_batch(source_titles))
    source_pages = {p['title']: p for p in source_data['query']['pages'].values()}
    out = ROOT/'public/photos/prefectures'
    out.mkdir(parents=True, exist_ok=True)
    existing = json.loads((ROOT/'data/prefecture-profile-photos.json').read_text())
    def work(pref):
        if pref['code'] in existing or pref['code'] == '20':
            return dict(pref, status='using-existing', photo=None, attempts=[])
        attempts = []
        for title in pref['banners']:
            page = banner_pages.get(title, {})
            links = originals(page)
            candidate = source_pages.get(links[0], {}) if len(links) == 1 else page
            photo, reason = inspect(candidate, pref)
            attempts.append({'banner': title, 'candidate': candidate.get('title'), 'rejection': reason})
            if not photo:
                continue
            try:
                # Gate has already passed. Retrieve server-sized thumbnail, never original.
                data = request(photo['thumbnailURL']).content
                thumbnail = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
                encoded = io.BytesIO()
                for max_width in (800, 760, 720, 680, 640, 600):
                    image = thumbnail.copy()
                    image.thumbnail((max_width, max_width), Image.Resampling.LANCZOS)
                    for quality in (76, 70, 64, 58, 52):
                        encoded.seek(0); encoded.truncate()
                        image.save(encoded, 'WEBP', quality=quality, method=6)
                        if len(encoded.getvalue()) <= 65000:
                            break
                    if len(encoded.getvalue()) <= 65000:
                        break
                filename = pref['code']+'.webp'
                (out/filename).write_bytes(encoded.getvalue())
                photo.update(url='/photos/prefectures/'+filename,
                             alt=CAPTIONS.get(pref['code'], pref['zh']+' · '+photo['sourceDescription'][:180]),
                             credit=photo['author']+' · '+photo['licenseLabel'],
                             creditUrl=photo['commonsFileURL'], licenseUrl=photo['licenseURL'],
                             dimensions=list(image.size), bytes=len(encoded.getvalue()),
                             webpQuality=quality,
                             cropped=False, modifications='Resized proportionally and re-encoded as WebP; no additional crop.',
                             bannerSourceURL='https://commons.wikimedia.org/wiki/'+title.replace(' ', '_'),
                             sourceSelection='Single original file explicitly linked in banner Commons Credit' if len(links)==1 else 'P948 file')
                print(pref['code'], 'OK', photo['commonsTitle'], photo['bytes'], flush=True)
                return dict(pref, status='available', photo=photo, attempts=attempts)
            except Exception as error:
                attempts[-1]['rejection'] = 'thumbnail download/conversion: '+str(error)
        print(pref['code'], 'EMPTY', flush=True)
        return dict(pref, status='unavailable', photo=None, attempts=attempts)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(work, prefectures))
    if STOP.is_set():
        raise RuntimeError('Wikimedia rate limit: existing provenance and assets were retained')
    available_codes = {p['code'] for p in results if p['photo']}
    for stale in out.glob('*.webp'):
        if re.fullmatch(r'\d{2}', stale.stem) and stale.stem not in available_codes:
            stale.unlink()
    payload = {'schemaVersion': 1, 'retrievedAt': datetime.now(timezone.utc).isoformat(),
        'source': 'Wikidata wbgetentities: jawiki prefecture articles → P948 → Commons imageinfo extmetadata',
        'policy': 'Same algorithm for 47 prefectures; at most one Credit-linked original; explicit matching prefecture in original description/categories; no open-ended searches. License and author gate before thumbnail download. Concurrency 2, global spacing 650ms, no HTTP retries; 429 halts downloads. No originals retained.',
        'documentation': ['https://www.mediawiki.org/wiki/Extension:WikidataPageBanner', 'https://www.mediawiki.org/wiki/Extension:CommonsMetadata'],
        'prefectures': results}
    (ROOT/'public/prefecture-photo-sources.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2)+'\n')
    photos = {p['code']: {k:p['photo'][k] for k in ('url','alt','credit','creditUrl','licenseUrl')} for p in results if p['photo']}
    module = 'export type PrefecturePhoto = { url: string; alt: string; credit: string; creditUrl: string; licenseUrl?: string };\n\n'
    module += '// Verified Commons photo provenance and modifications: /prefecture-photo-sources.json\n'
    module += 'const PHOTOS: Record<string, PrefecturePhoto> = '+json.dumps(photos, ensure_ascii=False, indent=2)+';\n\n'
    module += 'export function getPrefecturePhoto(code: string): PrefecturePhoto | undefined {\n  return Object.prototype.hasOwnProperty.call(PHOTOS, code) ? PHOTOS[code] : undefined;\n}\n'
    (ROOT/'src/prefecture-photos.ts').write_text(module)
    print('COMPLETE', len(photos), 'photos', flush=True)

if __name__ == '__main__':
    main()
