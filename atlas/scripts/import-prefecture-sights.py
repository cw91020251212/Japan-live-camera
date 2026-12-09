#!/usr/bin/env python3
"""Reproduce JNTO source snapshots with bounded concurrency (no generated URLs)."""
import argparse, concurrent.futures, hashlib, json, pathlib, re, time
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = pathlib.Path('/tmp/machi-jnto-sights-cache')
BASE = 'https://www.japan.travel/tw/'
SLUGS = 'hokkaido aomori iwate miyagi akita yamagata fukushima ibaraki tochigi gunma saitama chiba tokyo kanagawa niigata toyama ishikawa fukui yamanashi nagano gifu shizuoka aichi mie shiga kyoto osaka hyogo nara wakayama tottori shimane okayama hiroshima yamaguchi tokushima kagawa ehime kochi fukuoka saga nagasaki kumamoto oita miyazaki kagoshima okinawa'.split()

def page(url):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode()).hexdigest()
    file = CACHE / (key + '.json')
    if file.exists():
        return json.loads(file.read_text())
    for attempt in range(3):
        try:
            response = requests.get(url + ('&' if '?' in url else '?') + 'language=tw', timeout=35)
            response.raise_for_status()
            soup = BeautifulSoup(response.text, 'html.parser')
            if soup.html.get('lang', '').startswith('en'):
                raise ValueError('Expected traditional Chinese page, got English')
            result = {'url':url, 'fetchedUrl':response.url, 'status':response.status_code, 'html':response.text}
            temporary = file.with_suffix('.tmp')
            temporary.write_text(json.dumps(result, ensure_ascii=False))
            temporary.replace(file)
            return result
        except Exception:
            if attempt == 2: raise
            time.sleep(attempt + 1)

def soup_for(url):
    result = page(url)
    return BeautifulSoup(result['html'], 'html.parser'), result

def discover():
    soup, _ = soup_for(BASE + 'destinations/')
    found = {}
    for a in soup.select('a[href]'):
        url = urljoin(BASE, a['href'])
        match = re.search(r'/tw/destinations/[^/]+/([^/]+)/?$', url)
        if match and match[1] in SLUGS:
            found[match[1]] = url
    assert len(found) == 47, f'Expected 47 official destination links, got {len(found)}'
    return [{'code':str(i+1).zfill(2), 'slug':slug, 'url':found[slug]} for i,slug in enumerate(SLUGS)]

def destination(item):
    soup, response = soup_for(item['url'])
    cards=[]
    # JNTO cards are ordinary links; template links are also accepted if present.
    for a in soup.select('.mod-image-gallery a[href]'):
        if not re.search(r'spot/\d+/', a['href']): continue
        cards.append({'name':a.get_text(' ', strip=True), 'url':urljoin(BASE, a['href'])})
    return {**item, 'title':soup.title.get_text(strip=True), 'fetchedUrl':response['fetchedUrl'],
            'cards':cards}

def detail(url):
    soup,response = soup_for(url)
    prose = soup.select_one('.mod-wysiwyg')
    if not prose: raise ValueError('Missing attraction prose: '+url)
    text = prose.get_text(' ',strip=True)
    if len(text)<60: raise ValueError('Insufficient attraction prose: '+url)
    crumbs = [a.get_text(' ',strip=True) for a in soup.select('[class*=breadcrumb] a')]
    return {'url':url,'fetchedUrl':response['fetchedUrl'],'status':response['status'],
            'title':soup.title.get_text(strip=True),'breadcrumbs':crumbs,'text':text}

def main():
    parser=argparse.ArgumentParser(); parser.add_argument('--inventory',action='store_true'); args=parser.parse_args()
    destinations=discover()
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        inventory=list(pool.map(destination,destinations))
    (ROOT/'docs/prefecture-sights-inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2)+'\n')
    print('Collected 47 destinations',flush=True)
    if args.inventory: return
    editorial=json.loads((ROOT/'data/prefecture-sights-editorial.json').read_text())
    selected=[]
    for item in inventory:
        choices=editorial[item['code']]
        for choice in choices:
            # URL must be an observed card link, or an explicitly documented linked-page exception.
            if choice['url'] not in [c['url'] for c in item['cards']]:
                parent_soup,_=soup_for(choice['discoveredOn'])
                observed=[urljoin(BASE,a['href']) for a in parent_soup.select('a[href]')]
                assert choice['url'].rstrip('/') in [u.rstrip('/') for u in observed], 'Unobserved URL '+choice['url']
            selected.append((item,choice))
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        details=list(pool.map(detail,[choice['url'] for _,choice in selected]))
    sources=[]; data={}
    for (item,choice),source in zip(selected,details):
        assert choice['sourceTitleName'] in source['title'], 'Title mismatch: '+choice['name']
        evidence=choice['evidence']
        assert evidence in source['text'], 'Evidence mismatch: '+choice['name']
        prefecture_name=item['title'].split('|')[0].strip()
        assert prefecture_name in source['breadcrumbs'] or choice['url'] in [c['url'] for c in item['cards']], 'Prefecture mismatch'
        sources.append({'code':item['code'],'name':choice['name'],'destinationUrl':item['url'],
                        'discoveredOn':choice.get('discoveredOn',item['url']),
                        **{k:v for k,v in source.items() if k!='text'},'evidence':evidence,
                        'sourceTitleName':choice['sourceTitleName'], 'prefectureName':prefecture_name,
                        'note':choice.get('note','')})
        data.setdefault(item['code'],[]).append({k:choice[k] for k in ['name','description']} | {'url':source['fetchedUrl'],'sourceName':'日本政府觀光局 JNTO'})
    assert len(data)==47 and all(len(v)==2 for v in data.values())
    compact_inventory=[{k:v for k,v in item.items() if k!='cards'} | {'selectedCards':[
        {'name':s['name'],'url':s['url'],'discoveredOn':s['discoveredOn']} for s in sources if s['code']==item['code']
    ]} for item in inventory]
    (ROOT/'docs/prefecture-sights-inventory.json').write_text(json.dumps(compact_inventory,ensure_ascii=False,indent=2)+'\n')
    (ROOT/'data/prefecture-sights.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    (ROOT/'docs/prefecture-sights-sources.json').write_text(json.dumps({'retrievedAt':time.strftime('%Y-%m-%d'), 'sources':sources},ensure_ascii=False,indent=2)+'\n')
    print('Verified 47 prefectures / 94 observed attraction URLs, titles and prose excerpts',flush=True)

if __name__=='__main__': main()
