#!/usr/bin/env python3
"""Record source-hosted link previews by exact character ID; never copy image files."""
import concurrent.futures
import argparse
import json
from pathlib import Path
import re
import time
from urllib.parse import urljoin, urlsplit

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'data/mascot-directory.json').read_text())
ITEMS = {item['sourceId']: item for item in DATA['items'] if item['id'].startswith('yurugp-') and re.fullmatch(r'\d{8}', item.get('sourceId', ''))}
BASE = 'https://www.yurugp.jp'


def collect_prefecture(code):
    session = requests.Session()
    session.headers['User-Agent'] = 'Japan-live-camera mascot link-preview index'
    url = f'{BASE}/yvs/vote/prefectures/{code}'
    seen, result = set(), {}
    while url and url not in seen:
        seen.add(url)
        response = None
        for attempt in range(3):
            try:
                response = session.get(url, timeout=35)
                response.raise_for_status()
                break
            except requests.RequestException:
                if attempt == 2:
                    raise
                time.sleep(attempt + 1)
        soup = BeautifulSoup(response.text, 'html.parser')
        for anchor in soup.select('a[href*="/yvs/vote/detail/"]'):
            match = re.fullmatch(r'/yvs/vote/detail/(\d{8})', anchor.get('href', ''))
            image = anchor.find('img')
            if not match or not image:
                continue
            source_id = match[1]
            item = ITEMS.get(source_id)
            image_url = urljoin(BASE, image.get('src', ''))
            parts = urlsplit(image_url)
            if not item or item['code'] != f'{code:02d}' or image.get('alt') != item['name']:
                continue
            if parts.scheme != 'https' or parts.netloc != 'www.yurugp.jp' or not parts.path.startswith('/rails/active_storage/blobs/proxy/'):
                continue
            if not re.fullmatch(source_id + r'(?:_image\d+)?\.(?:jpe?g|png|gif|webp)', parts.path.rsplit('/', 1)[-1], re.I):
                continue
            result[item['id']] = {'url': image_url, 'sourceUrl': item['sourceUrl']}
        next_link = soup.select_one('a[rel="next"]')
        if next_link is None:
            next_link = next((a for a in soup.select('a[href*="page="]') if a.get_text(strip=True).startswith('次')), None)
        url = urljoin(BASE, next_link['href']) if next_link else None
        time.sleep(.15)
    print(f'Prefecture {code:02d}: {len(result)} previews from {len(seen)} pages', flush=True)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--missing-only', action='store_true', help='Retain the current index and fetch only missing source previews.')
    args = parser.parse_args()
    path = ROOT / 'data/mascot-link-previews.json'
    previews = json.loads(path.read_text())['items'] if args.missing_only and path.exists() else {}
    if not args.missing_only:
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            for result in pool.map(collect_prefecture, range(1, 48)):
                previews.update(result)
    remaining = [item for item in DATA['items'] if item['id'] not in previews and (item['id'].startswith('association-') or item['id'].startswith('yurugp-'))]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for index, result in enumerate(pool.map(collect_detail, remaining), 1):
            previews.update(result)
            if index % 25 == 0:
                print(f'Detail previews: {index}/{len(remaining)}', flush=True)
    missing = sorted(item['id'] for item in remaining if item['id'] not in previews)
    output = {'asOf': DATA['asOf'], 'items': dict(sorted(previews.items()))}
    path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')
    print(f'Saved {len(previews)} source-hosted previews; missing {len(missing)}: {missing}', flush=True)
    if missing:
        raise SystemExit('Missing existing character previews; investigate before deploying.')


def collect_detail(item):
    response = requests.get(item['sourceUrl'], timeout=35)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, 'html.parser')
    if item['id'].startswith('association-'):
        image = soup.find('meta', property='og:image')
        url = urljoin(item['sourceUrl'], image.get('content', '')) if image else ''
        if not url.startswith('https://gotouchi-chara.jp/wp_jlca/wp-content/uploads/'):
            return {}
    else:
        # Names can contain surrounding whitespace or an official descriptive prefix.
        # Bind the exact source page plus its character name/alias or ID filename.
        names = {item['name'], *item.get('aliases', [])}
        image = next((img for img in soup.find_all('img') if '/rails/active_storage/blobs/proxy/' in img.get('src', '')
            and (img.get('alt', '').strip() in names or re.fullmatch(re.escape(item['sourceId']) + r'(?:_image\d+)?\.(?:jpe?g|png|gif|webp)', urlsplit(img['src']).path.rsplit('/', 1)[-1], re.I))), None)
        url = urljoin(BASE, image['src']) if image else ''
        if not url:
            return {}
    return {item['id']: {'url': url, 'sourceUrl': item['sourceUrl']}}


if __name__ == '__main__':
    main()
