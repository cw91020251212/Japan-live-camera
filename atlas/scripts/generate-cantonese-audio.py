#!/usr/bin/env python3
"""Build static paragraph MP3s locally; never calls a service or modifies UI/data.

Ubuntu setup: sudo apt-get install espeak-ng ffmpeg
Generate: python3 scripts/generate-cantonese-audio.py --input /tmp/atlas-yue/paragraphs.json
Verify:   python3 scripts/generate-cantonese-audio.py --input /tmp/atlas-yue/paragraphs.json --verify-only

Engine: eSpeak NG, GPL-3.0-or-later, https://github.com/espeak-ng/espeak-ng
Voice: yue, Cantonese formant synthesis (not a cloned/recorded human voice).
No neural weights, browser credentials, external synthesis, music, or microphones.
Reports are maintenance artifacts outside public/; this does not create manifests.
"""
import argparse
import array
import concurrent.futures
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile
import sys
import time
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
KANA_PATTERN = re.compile(r'[\u3041-\u3096\u30a1-\u30fa\u30fc]+')
KANA_ROMAJI = {}

# Japanese orthographic variants have the same underlying Chinese characters.
HAN_VARIANTS = str.maketrans({'県': '縣', '沢': '澤', '浜': '濱', '広': '廣', '関': '關',
                            '栄': '榮', '辺': '邊', '桜': '櫻', '駅': '驛', '縄': '繩',
                            '竜': '龍', '徳': '德', '峠': '山口'})
# Only unambiguous established names, for spoken rendering; source stays untouched.
KANA_NAMES = {'さいたま': '埼玉', 'ジンギスカン': '成吉思汗', 'もんじゃ焼き': '文字燒'}


def run(command, text=None):
    if text is not None:
        text = text.rstrip('\n') + '\n'
    p = subprocess.run(command, input=text, text=True, capture_output=True, timeout=180)
    if p.returncode:
        raise RuntimeError(f'{command[0]} failed: {p.stderr[-2000:]}')
    return p.stdout


def spoken_text(text):
    text = unicodedata.normalize('NFKC', text)
    for source, replacement in KANA_NAMES.items():
        text = text.replace(source, replacement)
    text = text.translate(HAN_VARIANTS)
    text = KANA_PATTERN.sub(lambda m: ' ' + KANA_ROMAJI[m.group()] + ' ', text)
    text = re.sub(r'[「」『』【】“”]', '', text)
    text = re.sub(r'[・·•/／|｜]', '，', text)
    text = re.sub(r'[—–]+', '，', text)
    return re.sub(r'\s+', ' ', text).strip()


def dataset(path):
    rows = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(rows, list) or not rows:
        raise ValueError('Input must be a nonempty JSON array')
    ids, codes = set(), set()
    for row in rows:
        if not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in ('id', 'code', 'text')):
            raise ValueError('Each paragraph needs string id, code, text')
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', row['id']) or row['id'] in ids:
            raise ValueError(f'Invalid or duplicate paragraph id: {row["id"]}')
        if not re.fullmatch(r'(?:0[1-9]|[1-3][0-9]|4[0-7])', row['code']):
            raise ValueError(f'Invalid prefecture code: {row["code"]}')
        if not row['text'].strip() or not re.search(r'[\w\u3400-\u9fff]', row['text']):
            raise ValueError(f'No speakable text: {row["id"]}')
        ids.add(row['id'])
        codes.add(row['code'])
    return rows, sorted(codes)


def verify(path):
    info = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)]))
    streams = [s for s in info['streams'] if s['codec_type'] == 'audio']
    if len(streams) != 1 or streams[0]['codec_name'] != 'mp3' or streams[0]['channels'] != 1:
        raise ValueError(f'Not a mono MP3: {path}')
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', str(path), '-f', 's16le',
                          '-ac', '1', '-ar', '24000', '-'], capture_output=True, timeout=180, check=True).stdout
    samples = array.array('h')
    samples.frombytes(pcm)
    if not samples:
        raise ValueError(f'Empty decoded MP3: {path}')
    duration = len(samples) / 24000
    rms = math.sqrt(sum(x*x for x in samples) / len(samples)) / 32768
    peak = max(abs(x) for x in samples) / 32768
    gap = longest = 0
    nonsilent = 0
    for start in range(0, len(samples), 480):
        block = samples[start:start+480]
        block_rms = math.sqrt(sum(x*x for x in block)/len(block)) / 32768
        if block_rms < 0.00316227766:  # -50 dBFS, 20 ms frames
            gap += len(block) / 24000
            longest = max(longest, gap)
        else:
            nonsilent += len(block)
            gap = 0
    if duration < 0.15 or rms < 0.003 or peak < 0.025 or nonsilent / len(samples) < 0.1:
        raise ValueError(f'Silent or invalid speech: {path}')
    if longest > 1.0:
        raise ValueError(f'Long silence ({longest:.2f}s): {path}')
    return {'durationSeconds': round(duration, 4), 'containerDurationSeconds': float(info['format']['duration']),
            'codec': 'mp3', 'sampleRate': int(streams[0]['sample_rate']), 'channels': 1,
            'bitRate': int(streams[0].get('bit_rate', 0)), 'bytes': path.stat().st_size,
            'rmsDbfs': round(20*math.log10(rms), 2), 'peakDbfs': round(20*math.log10(peak), 2),
            'nonSilentFraction': round(nonsilent / len(samples), 4),
            'maxSilenceSeconds': round(longest, 4), 'decodable': True,
            'audioSha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--input', type=Path, required=True)
    ap.add_argument('--output', type=Path, default=ROOT/'public/audio/yue')
    ap.add_argument('--report', type=Path, default=Path('/tmp/atlas-yue/synthesis-report.json'))
    ap.add_argument('--workers', type=int, default=min(4, os.cpu_count() or 1))
    ap.add_argument('--verify-only', action='store_true')
    args = ap.parse_args()
    if not 1 <= args.workers <= 8:
        ap.error('--workers must be between 1 and 8')
    rows, codes = dataset(args.input)
    kana_spans = set()
    for row in rows:
        candidate = unicodedata.normalize('NFKC', row['text'])
        for source, replacement in KANA_NAMES.items():
            candidate = candidate.replace(source, replacement)
        kana_spans.update(KANA_PATTERN.findall(candidate))
    if kana_spans:
        sys.path.insert(0, os.environ.get('ATLAS_SYNTHESIS_DEPS', '/tmp/atlas-yue/synthesis-deps'))
        from pykakasi import kakasi
        converter = kakasi()
        for span in kana_spans:
            KANA_ROMAJI[span] = ' '.join(item['hepburn'] for item in converter.convert(span))
    voices = run(['espeak-ng', '--voices=yue'])
    if 'Chinese_(Cantonese)' not in voices or 'sit/yue' not in voices:
        raise ValueError('Cantonese yue voice is not installed')
    phoneme_test = run(['espeak-ng', '-q', '-v', 'yue', '-x', '香港廣東話，你好。'])
    if not all(token in phoneme_test for token in ('ong2', 'ung1', 'aa6', 'ei5', 'ou2')):
        raise ValueError(f'Unexpected Cantonese engine phonemes: {phoneme_test}')
    args.output.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    started = time.time()

    def work(row):
        text = spoken_text(row['text'])
        path = args.output/row['code']/(row['id']+'.mp3')
        phonemes = run(['espeak-ng', '-q', '-b', '1', '-v', 'yue', '-x', '--stdin'], text)
        if 'dZ,a' in phonemes and 'ni:1z' in phonemes:
            raise ValueError(f'Engine is spelling Japanese letters: {row["id"]}')
        if not re.search(r'[a-z]', phonemes):
            raise ValueError(f'No speech phonemes: {row["id"]}')
        kana = sorted(set(re.findall(r'[\u3041-\u3096\u30a1-\u30fa]+', text)))
        if not args.verify_only:
            path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix='synthesis-', dir=str(args.report.parent)) as tmp:
                wav = Path(tmp)/'speech.wav'
                mp3 = Path(tmp)/'speech.mp3'
                run(['espeak-ng', '-b', '1', '-v', 'yue', '-s', '155', '-p', '48', '-a', '150',
                     '-g', '0', '-w', str(wav), '--stdin'], text)
                run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-threads', '1', '-i', str(wav),
                     '-af', 'silenceremove=start_periods=1:start_duration=0.01:start_threshold=-50dB:stop_periods=-1:stop_duration=0.6:stop_threshold=-50dB,alimiter=limit=0.95:level=false',
                     '-ar', '24000', '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '48k',
                     '-map_metadata', '-1', str(mp3)])
                metrics = verify(mp3)
                os.replace(mp3, path)
        else:
            metrics = verify(path)
        return {'id': row['id'], 'code': row['code'], 'file': str(path),
                'sourceSha256': hashlib.sha256(row['text'].encode()).hexdigest(),
                'spokenText': text, 'phonemes': phonemes.strip(), 'unresolvedKana': kana,
                'spokenNormalizationChanged': text != row['text'], **metrics}

    records, errors = [], []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as executor:
        pending = {executor.submit(work, row): row for row in rows}
        for future in concurrent.futures.as_completed(pending):
            row = pending[future]
            try:
                records.append(future.result())
            except Exception as exc:
                errors.append({'id': row['id'], 'code': row['code'], 'error': str(exc)})
            completed = len(records) + len(errors)
            if completed % 25 == 0 or completed == len(rows):
                print(f'{completed}/{len(rows)} paragraphs; {len(errors)} errors', flush=True)
    records.sort(key=lambda r: (r['code'], r['id']))
    expected = {f'{r["code"]}/{r["id"]}.mp3' for r in rows}
    actual = {str(p.relative_to(args.output)) for p in args.output.glob('*/*.mp3')}
    report = {'engine': run(['espeak-ng', '--version']).strip(), 'voice': 'yue',
              'engineLicense': 'GPL-3.0-or-later', 'engineSource': 'https://github.com/espeak-ng/espeak-ng',
              'synthesisMethod': 'offline Cantonese formant synthesis; not human/native neural speech',
              'rate': 155, 'pitch': 48, 'amplitude': 150, 'mp3Bitrate': 48000, 'sampleRate': 24000,
              'workers': args.workers, 'input': str(args.input),
              'kanaRendering': 'PyKakasi 2.3.0 GPL-3.0-or-later; Hepburn romanization read by English fallback',
              'kanaRomanizations': KANA_ROMAJI,
              'inputSha256': hashlib.sha256(args.input.read_bytes()).hexdigest(),
              'inputCount': len(rows), 'verifiedCount': len(records), 'codes': codes,
              'elapsedSeconds': round(time.time()-started, 2), 'verifyOnly': args.verify_only,
              'phonemeTest': phoneme_test.strip(), 'errors': errors,
              'missingFiles': sorted(expected-actual), 'extraFiles': sorted(actual-expected),
              'files': records}
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Report: {args.report}', flush=True)
    if errors or expected-actual:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
