#!/usr/bin/env python3
"""Case-reviewed quotation validation; no automatic legal or visual classification."""
import base64
import hashlib
import io
import ipaddress
import json
import socket
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image

MAX_ORIGINAL = 20 * 1024 * 1024
MAX_INLINE = 400 * 1024
REVIEW_FIELDS = ('necessity', 'wholeWork', 'subordinate', 'marketEffect', 'lawfulPublication',
                 'rightsLayers', 'contractTerms', 'identityEvidence', 'visualFeatures')

def require(condition, message):
    if not condition:
        raise ValueError(message)

def text(value):
    return isinstance(value, str) and bool(value.strip()) and value == value.strip() and not any(ord(c) < 32 for c in value)

def https(value):
    require(text(value) and not any(c.isspace() or c == '\\' for c in value), 'Invalid source URL')
    u = urllib.parse.urlsplit(value)
    require(u.scheme == 'https' and u.hostname and not u.username and not u.password and u.port in (None, 443), 'HTTPS public source required')
    require(u.hostname != 'localhost', 'Local source prohibited')
    try:
        require(ipaddress.ip_address(u.hostname).is_global, 'Private source prohibited')
    except ValueError as e:
        if 'Private source' in str(e):
            raise
    return u

def validate(row, guides, imported=False):
    require(isinstance(row, dict), 'Record must be an object')
    code = row.get('code')
    require(code in guides and guides[code]['code'] == code, 'Unknown canonical guide code')
    matches = [i for i in guides[code]['items'] if i['title'] == row.get('title')]
    require(len(matches) == 1 and matches[0]['category'] == 'mascot', 'Exact unique native mascot title required')
    require(row.get('status') == 'quotation', 'Only the quotation route is eligible')
    subjects = row.get('subjects')
    require(isinstance(subjects, list) and subjects and all(text(s) for s in subjects) and len(set(subjects)) == len(subjects), 'Distinct actual subjects required')
    require(all(s in row['title'] for s in subjects), 'Only actual mascot subjects matching the story are eligible')
    for key in ('workTitle', 'credit', 'alt', 'caption'):
        require(text(row.get(key)), 'Missing ' + key)
    require(all(s in row['alt'] for s in subjects), 'Alt must name every depicted subject')
    for key in ('sourcePage', 'assetUrl', 'rightsUrl', 'characterRightsUrl'):
        https(row.get(key))
    require(not any(term in (row['credit'] + row['caption']).lower() for term in ('cc-by', 'cc0', 'creative commons', 'used with permission', 'licensed', '已獲許可')), 'Quotation must not claim a licence/grant')
    author = row.get('author')
    if isinstance(author, str):
        require(text(author) and any(s in author for s in ('未', '設計', '匿名')) and any(s in author for s in ('發布', '刊載', '管理', '角色')), 'Author description must distinguish known design authorship from uncredited specific work')
    else:
        require(isinstance(author, dict) and author.get('status') in ('named', 'not-stated', 'anonymous') and text(author.get('publisher')) and text(author.get('owner')), 'Author status must distinguish artist, publisher and owner')
        require(author['status'] != 'named' or text(author.get('name')), 'Named artist required')
        require(author['status'] == 'named' or not author.get('name'), 'Do not invent an artist')
    paragraphs = row.get('paragraphs')
    require(isinstance(paragraphs, list) and len(paragraphs) >= 2, 'Two substantial original analytical paragraphs required')
    for p in paragraphs:
        require(isinstance(p, dict) and text(p.get('text')) and len(p['text']) >= 100 and text(p.get('label')), 'Each paragraph needs >=100 characters and its own citation')
        https(p.get('url'))
    require(len(set(p['url'] for p in paragraphs)) >= 2 and len(set(p['text'] for p in paragraphs)) == len(paragraphs), 'Separate paragraph sources and original distinct analysis required')
    rationale = row.get('rationale')
    require(isinstance(rationale, dict), 'Structured per-case rationale required (see QA contract)')
    require(all(text(rationale.get(k)) and len(rationale[k]) >= 30 for k in REVIEW_FIELDS), 'Incomplete specific review rationale')
    require(all(s in rationale['identityEvidence'] for s in subjects), 'Identity evidence must identify real subjects, not another texture')
    acceptance = rationale.get('publisherAcceptance')
    require(isinstance(acceptance, dict) and acceptance.get('JP') is True and acceptance.get('HK') is True and text(acceptance.get('reviewer')) and text(acceptance.get('date')), 'Explicit case-by-case JP/HK publisher acceptance required')
    require(rationale.get('analysisReviewed') is True and rationale.get('visualReviewed') is True and rationale.get('entireWork') is True, 'Human/editorial analysis and full-work visual review required')
    dims = row.get('verifiedDimensions')
    require(isinstance(dims, dict) and all(isinstance(dims.get(k), int) and not isinstance(dims[k], bool) and 0 < dims[k] <= 20000 for k in ('width', 'height')), 'Verified original dimensions required')
    if imported:
        require(isinstance(row.get('originalSha256'), str) and len(row['originalSha256']) == 64 and all(c in '0123456789abcdef' for c in row['originalSha256']), 'Original SHA required')
        require(rationale.get('visualSha256') == row['originalSha256'], 'Visual review must bind exact original SHA')
        require(row.get('imageHost') == https(row['assetUrl']).hostname, 'Reviewed image host mismatch')
    return row

def reduce_image(raw, row):
    require(0 < len(raw) <= MAX_ORIGINAL, 'Original too large or empty')
    digest = hashlib.sha256(raw).hexdigest()
    require(digest == row['originalSha256'], 'Original SHA changed; re-review before using')
    with Image.open(io.BytesIO(raw)) as im:
        require(getattr(im, 'n_frames', 1) == 1, 'Animated artwork requires separate review; refused')
        require(im.size == (row['verifiedDimensions']['width'], row['verifiedDimensions']['height']), 'Original dimensions changed')
        require(im.getexif().get(274, 1) == 1, 'EXIF-oriented art requires faithful visual re-review')
        # Never crop, upscale, flatten onto a scene, recolour or strip an artwork signature.
        im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
        im.thumbnail((320, 320), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format='PNG', optimize=False, compress_level=9)
        small = out.getvalue()
        require(len(small) <= MAX_INLINE, 'Reduced quote exceeds bounded inline byte limit')
        return {'dataUri': 'data:image/png;base64,' + base64.b64encode(small).decode('ascii'), 'width': im.width, 'height': im.height, 'reducedSha256': hashlib.sha256(small).hexdigest()}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def download(row):
    url = row['assetUrl']
    # Exact reviewed HTTPS host only; redirects to a new host require a fresh review.
    for _ in range(4):
        u = https(url)
        require(u.hostname == row['imageHost'], 'Unreviewed redirect host')
        addresses = socket.getaddrinfo(u.hostname, 443, type=socket.SOCK_STREAM)
        require(addresses and all(ipaddress.ip_address(a[4][0]).is_global for a in addresses), 'Non-public source address')
        req = urllib.request.Request(url, headers={'User-Agent': 'AtlasEditorialQuotation/1.0'})
        try:
            with urllib.request.build_opener(NoRedirect).open(req, timeout=15) as response:
                raw = response.read(MAX_ORIGINAL + 1)
                require(len(raw) <= MAX_ORIGINAL, 'Original exceeds download limit')
                return raw
        except urllib.error.HTTPError as e:
            if e.code not in (301, 302, 303, 307, 308) or not e.headers.get('Location'):
                raise
            url = urllib.parse.urljoin(url, e.headers['Location'])
    raise ValueError('Excessive source redirects')

def review_digest(row):
    fields = ('code', 'title', 'subjects', 'paragraphs', 'sourcePage', 'assetUrl', 'author', 'workTitle', 'credit', 'alt', 'caption', 'rationale', 'originalSha256', 'sourceSha256', 'verifiedDimensions')
    payload = {k: row[k] for k in fields}
    payload['inlineImage'] = {k: row['inlineImage'][k] for k in ('width', 'height', 'reducedSha256')}
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

def verify_inline(row):
    small = row['inlineImage']
    require(small['dataUri'].startswith('data:image/png;base64,'), 'Only bounded PNG inline fallback allowed')
    raw = base64.b64decode(small['dataUri'].split(',')[1], validate=True)
    require(0 < len(raw) <= MAX_INLINE and hashlib.sha256(raw).hexdigest() == small['reducedSha256'], 'Reduced SHA mismatch')
    require(row.get('reviewSha256') == review_digest(row), 'Exact story/review/image binding changed')
    with Image.open(io.BytesIO(raw)) as im:
        require(im.format == 'PNG' and im.size == (small['width'], small['height']) and max(im.size) <= 320, 'Actual inline raster dimensions exceed review')
        require(im.width <= row['verifiedDimensions']['width'] and im.height <= row['verifiedDimensions']['height'], 'Upscaling prohibited')
        im.load()
    return small

def hydrate(root):
    root = Path(root)
    rows = json.loads((root / 'data/editorial-quotations.json').read_text())
    require(isinstance(rows, list), 'Manifest must be an array')
    guides = json.loads((root / 'data/local-guides.json').read_text())
    require(len({r['code'] for r in rows}) == len(rows) and len({r['assetUrl'] for r in rows}) == len(rows), 'Duplicate quote story or artwork')
    result = []
    for row in rows:
        validate(row, guides, imported=True)
        image = verify_inline(row) if 'inlineImage' in row else reduce_image(download(row), row)
        # Rationale and original URL/hash remain review metadata, never UI grants or assets.
        public = {k: row[k] for k in ('code', 'title', 'subjects', 'paragraphs', 'sourcePage', 'author', 'workTitle', 'credit', 'alt', 'caption')}
        public.update(image)
        result.append(public)
    return result

if __name__ == '__main__':
    try:
        print(json.dumps(hydrate(sys.argv[1]), ensure_ascii=False))
    except Exception as error:
        print('Quotation preparation refused: ' + str(error), file=sys.stderr)
        sys.exit(1)
