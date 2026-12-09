#!/usr/bin/env python3
"""JNTO index -> 47 prefecture pages; requests + beautifulsoup4 required.
Run from any directory: python3 scripts/verify-prefecture-profiles.py
No images are downloaded. HTML cache is shared with the attractions workflow.
"""
import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
from datetime import datetime, timezone
from urllib.parse import urljoin
import subprocess
import sys
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
INDEX_URL = 'https://www.japan.travel/en/destinations/'
NAMES = 'Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Niigata Toyama Ishikawa Fukui Yamanashi Nagano Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima Okinawa'.split()


def retrieve(url):
    response = requests.get(url, timeout=(15, 60), headers={'User-Agent': 'MachiAtlas-source-verification/1.0'})
    response.raise_for_status()
    if response.url != url:
        raise ValueError(f'Unexpected redirect: {url} -> {response.url}')
    if 'text/html' not in response.headers.get('Content-Type', ''):
        raise ValueError(f'Not HTML: {url}')
    return response


def clean(node):
    return re.sub(r'\s+', ' ', node.get_text(' ', strip=True)).strip()


def run(concurrency=4, cache=Path('/tmp/machi-jnto-cache')):
    if not 1 <= concurrency <= 8:
        raise ValueError('Concurrency must be 1..8')
    cache.mkdir(parents=True, exist_ok=True)
    index_response = retrieve(INDEX_URL)
    cache.joinpath('index.html').write_bytes(index_response.content)
    index = BeautifulSoup(index_response.text, 'html.parser')
    # Header menu contains the exact prefecture page even for Hokkaido/Okinawa,
    # whose map entries are regional landing pages. Resolve relative URLs against
    # the official locale root, not the index URL.
    links = {}
    for a in index.select('a.mod-header__sub-menu-link[href]'):
        label = clean(a)
        href = urljoin('https://www.japan.travel/en/', a['href'])
        if label in NAMES and re.fullmatch(r'https://www\.japan\.travel/en/destinations/[^/]+/[^/]+/', href):
            if label in links and links[label] != href:
                raise ValueError(f'Ambiguous prefecture {label}')
            links[label] = href
    if set(links) != set(NAMES) or len(set(links.values())) != 47:
        raise ValueError('Official index must enumerate 47 distinct prefecture pages')
    directory = [{'code': f'{i:02}', 'name': name, 'url': links[name]} for i, name in enumerate(NAMES, 1)]
    cache.joinpath('directory.json').write_text(json.dumps(directory, ensure_ascii=False, indent=2) + '\n')
    public_sources = {p['code']: p for p in json.loads((ROOT / 'data/prefecture-profiles-public-sources.json').read_text())}
    editorial = {p['code']: p for p in json.loads((ROOT / 'data/prefecture-profiles.editorial.json').read_text())}

    def verify(item):
        response = retrieve(item['url'])
        raw = response.content
        cache.joinpath(item['code'] + '.html').write_bytes(raw)
        soup = BeautifulSoup(response.text, 'html.parser')
        title = clean(soup.title) if soup.title else ''
        heading_node = soup.select_one('h1.mod-keyvisual__heading')
        heading = clean(heading_node) if heading_node else ''
        if item['name'] not in title or item['name'] not in heading:
            raise ValueError(f'Identity mismatch: {item} {title} {heading}')
        content = soup.select('.mod-wysiwyg, .mod-reference, .mod-figure-column2, .mod-image-gallery')
        body = ' '.join(clean(node) for node in content)
        labels = list(dict.fromkeys(clean(a) for node in content for a in node.select('a') if clean(a)))
        headings = list(dict.fromkeys(clean(h) for node in content for h in node.select('h2,h3,h4') if clean(h)))
        paragraphs = list(dict.fromkeys(clean(p) for node in content for p in node.select('p') if clean(p)))
        if len(body) < 500 or not paragraphs or not headings:
            raise ValueError(f'Incomplete prefecture template: {item["url"]}')
        result = {**item, 'finalUrl': response.url, 'status': response.status_code,
                  'checkedAt': datetime.now(timezone.utc).isoformat(), 'htmlSha256': hashlib.sha256(raw).hexdigest(),
                  'title': title, 'heading': heading, 'headings': headings[:3],
                  'headingCount': len(headings), 'labelCount': len(labels),
                  'evidenceExcerpt': body[:100]}
        public_url = public_sources[item['code']]['url']
        expected_path = item['url'].replace('/en/', '/tw/')
        if public_url != expected_path + '?language=tw':
            raise ValueError(f'Public locale page does not match index prefecture: {public_url}')
        public_response = retrieve(public_url)
        public_soup = BeautifulSoup(public_response.text, 'html.parser')
        public_title = clean(public_soup.title) if public_soup.title else ''
        public_h1 = public_soup.select_one('h1.mod-keyvisual__heading')
        public_heading = clean(public_h1) if public_h1 else ''
        local_name = editorial[item['code']]['name'].removesuffix('縣').removesuffix('府').removesuffix('都')
        if local_name not in public_title or local_name not in public_heading:
            raise ValueError(f'Public Traditional Chinese identity mismatch: {public_url}')
        cache.joinpath(item['code'] + '.tw.html').write_bytes(public_response.content)
        result.update({'publicUrl': public_url, 'publicFinalUrl': public_response.url,
                       'publicStatus': public_response.status_code, 'publicTitle': public_title,
                       'publicHeading': public_heading, 'publicCheckedAt': datetime.now(timezone.utc).isoformat(),
                       'publicHtmlSha256': hashlib.sha256(public_response.content).hexdigest()})
        print(f'{item["code"]} {item["name"]}: HTTP {response.status_code}; identity/template OK', flush=True)
        return result

    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        pages = list(pool.map(verify, directory))
    report = {'indexUrl': INDEX_URL, 'indexStatus': index_response.status_code,
              'indexSha256': hashlib.sha256(index_response.content).hexdigest(),
              'method': 'Official header directory; exact prefecture labels; GET; no redirects; title/h1/template identity checks',
              'concurrency': concurrency, 'pages': pages}
    output = ROOT / 'docs/prefecture-profiles-sources.json'
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    cache.joinpath('verification.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(f'47/47 verified; saved {output}', flush=True)
    if (ROOT / 'data/prefecture-profiles.editorial.json').exists():
        subprocess.run([sys.executable, str(ROOT / 'scripts/generate-prefecture-profiles.py'), '--cache', str(cache)], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--concurrency', type=int, default=4)
    parser.add_argument('--cache', type=Path, default=Path('/tmp/machi-jnto-cache'))
    args = parser.parse_args()
    run(args.concurrency, args.cache)
