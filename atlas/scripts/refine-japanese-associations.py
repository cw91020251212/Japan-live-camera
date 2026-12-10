#!/usr/bin/env python3
"""Rebuild lexical bindings from attested Chinese contexts; never write audio/sources.

Run from the repository root. Ordinary vocabulary rules use title/body only;
single-character glosses require explicit domain noun contexts in the body.
The audit records every feature and its article examples, including zero matches.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def load(path):
    return json.loads((ROOT / path).read_text())
def save(path, value):
    (ROOT / path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')

# Multi-character Chinese noun contexts, not kanji substrings or place-name hints.
RULES = {
    '塩': '鹽烤|鹽味|食鹽|加鹽|鹽漬', '麺': '麵條|寬扁麵|細麵|粗麵',
    '鍋': '專用鍋|鍋物|大鍋|火鍋|麵鍋|米棒鍋|鮟鱇鍋|涮涮鍋',
    '炭火': '炭火|炭烤', '生姜': '薑等藥味|生薑|薑汁|薑末',
    '茶': '茶飲|茶點|泡茶|品茶|茶道|抹茶|煎茶|玉露|焙茶|沖入高湯或茶',
    '酒': '釀酒|清酒|日本酒|葡萄酒|酒桶|品酒',
    'えび': '蝦肉|鮮蝦|甜蝦|白蝦|櫻花蝦|龍蝦',
    'かに': '蟹肉|螃蟹|松葉蟹|帝王蟹|毛蟹', '柿': '柿乾|柿子',
    '磁器': '瓷器|瓷製|白瓷|青瓷', '織物': '紡織品|絲織品|織物|編織小袋|織造|織機',
    '筆': '毛筆|畫筆|製筆|手製的熊野筆',
    '竹': '竹竿|竹篾|竹編|竹製品|標本竹|竹材',
    '楮': '楮纖維|楮皮|楮樹|楮為原料',
    '祭り': '祭典|夏祭|祭車|祭會|雪祭期間|舉行[^。]{0,12}祭|祭[^。]{0,8}舉行',
    '踊り': '舞蹈|舞者|舞步|舞姿|起舞|群舞|舞團',
    '城': '天守|城郭|城牆|城門|城垣|本丸|護城河|城跡|城堡|城道',
    '神社': '神社(?:周邊|參道|境內|建築|參拜|內|前|旁|彩色雕刻|鳥居)|往神社走|參拜[^。]{0,8}神社',
    '湖': '湖泊|湖水|湖面|湖畔|湖中|隔湖|湖沼|地下湖',
    '海': '海岸|海灣|海面|海港|海邊|海水|沿海|望海|臨海|大海',
    '島': '島嶼|小島|島上|島群|離島|岩島',
    '橋': '橋身|橋梁|吊橋|拱橋|棧橋|小橋|跨橋|過橋|橋上',
    '雪': '雪像|冰雪|積雪|融雪|殘雪|雪鞋|雪牆|雪壁',
    '川': '河川|河流',
    '酢': '食醋|米醋|醋飯|醋汁|加醋',
    '郷土料理': '鄉土料理|鄉土飯',
}
# These match exact ordinary nouns; only original prose is considered.
# A museum/studio name alone, for example, is not a teaching association.
BODY_ONLY = set(RULES) | {'博物館', '資料館', '美術館', '工房', '庭園', '温泉', '渓谷'}
EXCEPTIONS = {
    '海': '北海道|東海道|鳴海|海豹|海鮮|海苔|海舟|海老',
    '筆': '筆直', '竹': '竹原市|竹田市|竹富町|竹富島|竹莢魚',
    '踊り': '舞茸|舞鶴|歌舞伎|舞台', '城': '[一-鿿]{1,5}城市|城市|城鎮|城下町',
    '島': '廣島|福島|德島|鹿兒島|島根',
    '海苔': '布海苔',
}

def feature(ja, gloss):
    # All fallback glosses are multi-character, exact Chinese domain nouns.
    return RULES.get(ja, re.escape(gloss)) if len(gloss) > 1 or ja in RULES else r'(?!)'

def match(ja, pattern, title, body):
    text = body if ja in BODY_ONLY else title + ' ' + body
    text = re.sub(EXCEPTIONS.get(ja, r'(?!)'), '', text)
    text = re.sub(r'(?:並非|沒有|無)(?:日式|現存古)?天守', '', text)
    found = re.search(pattern, text)
    return found.group() if found else None


def main():
    terms = load('data/pronunciation-terms.json')
    sources = load('data/pronunciation-sources.json')
    cards = load('data/local-guides.json')
    sights = load('data/prefecture-sights.json')
    retained = [t for t in terms if t.get('category') not in ('vocabulary', 'sight-vocabulary')]
    templates = {t['ja']: t for t in terms if t.get('category') == 'vocabulary'}
    previous = ROOT / 'docs/pronunciation-association-audit.json'
    if previous.exists():
        for ja, row in json.loads(previous.read_text()).items():
            if row.get('template'):
                templates.setdefault(ja, row['template'])
    for id, row in sources.items():
        if row['ja'] == '酢':
            templates.setdefault('酢', dict(id=id, ja='酢', kana=row['kana'], source=row['nameSource'], zhGloss='醋', category='vocabulary', readingBasis=row['readingBasis'], readingSource=row['readingSource']))
    audit = {}
    keys = {(t['code'], t['title'], t['id']) for t in retained}
    for ja, t in templates.items():
        pattern = feature(ja, t['zhGloss'])
        audit[ja] = {'pattern': pattern, 'exceptions': EXCEPTIONS.get(ja),
                     'scope': 'body' if ja in BODY_ONLY else 'title/body', 'template': t, 'examples': []}
        articles = [(code, i['title'], i['text'], i['url'], i['category'], False)
                    for code, card in cards.items() for i in card['items']]
        articles += [(code, s['name'], s['description'], s['url'], 'sight', True)
                     for code, ss in sights.items() for s in ss]
        for code, title, body, url, category, sight in articles:
            if category in ('people', 'athlete', 'mascot'):
                continue
            if ja == '絵付け' and category != 'craft':
                continue  # Ceramic/craft decoration, not temple mural painting.
            # Sight teaching is supported by description, never just the name.
            token = match(ja, pattern, '' if sight else title, body)
            key = code, title, t['id']
            if not token or key in keys:
                continue
            entry = dict(t, code=code, title=title,
                         category='sight-vocabulary' if sight else 'vocabulary',
                         articleSource=url, matchFeature=token)
            # Audio headword/nameSource remains the immutable source manifest value.
            entry['source'] = sources[t['id']]['nameSource']
            retained.append(entry)
            keys.add(key)
            audit[ja]['examples'].append({'code': code, 'title': title, 'feature': token,
                                         'articleSource': url, 'body': body, 'sight': sight})
    save('data/pronunciation-terms.json', retained)
    save('docs/pronunciation-association-audit.json', audit)
    food = [(code, i) for code, c in cards.items() for i in c['items'] if i['category'] == 'food']
    assert len(food) == 49
    assert all(any(t['code'] == code and t['title'] == i['title'] for t in retained) for code, i in food)
    print(json.dumps({'bindings': len(retained), 'lexicalBindings': sum(t.get('category') == 'vocabulary' for t in retained),
                      'sightBindings': sum(t.get('category') == 'sight-vocabulary' for t in retained),
                      'referencedTermFiles': len({t['id'] for t in retained}),
                      'audioFiles': len(list((ROOT/'public/audio/ja').glob('*.mp3'))),
                      'sourceEntries': len(sources), 'foodArticles': len(food)}, indent=2))

if __name__ == '__main__':
    main()
