#!/usr/bin/env python3
"""Export complete, pause-separated native vocabulary into static MP3s.

Input: a JSON array of batches; each batch contains id/ja/kana records.
WAVs: batch-00.wav, batch-01.wav, ... inside --work.
Only long quiet intervals may be used as boundaries. Ambiguous counts fail.
Existing MP3s are never overwritten. This does not call a speech provider.
"""
import argparse, json, re, subprocess, wave, hashlib
from pathlib import Path
import numpy as np


def command(args):
    return subprocess.run(args, check=True, capture_output=True)


def spans(path):
    log = command(['ffmpeg', '-hide_banner', '-i', str(path), '-af',
                   'silencedetect=noise=-30dB:d=0.50', '-f', 'null', '-']).stderr.decode()
    result = []
    for end, duration in re.findall(r'silence_end: ([0-9.]+) \| silence_duration: ([0-9.]+)', log):
        end, duration = float(end), float(duration)
        start = end-duration
        # Small background-noise crossings can split one long pause.
        if result and start-result[-1][1] < 0.065:
            result[-1] = (result[-1][0], end)
        else:
            result.append((start, end))
    return result


def measure(path):
    raw = command(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 's16le',
                   '-ar', '24000', '-ac', '1', '-']).stdout
    a = np.frombuffer(raw, dtype=np.int16).astype(float)/32768
    if not len(a):
        raise ValueError(f'Empty decoded audio: {path}')
    rms = float(np.sqrt(np.mean(a*a)))
    peak = float(np.max(np.abs(a)))
    frames = [float(np.sqrt(np.mean(a[i:i+240]**2))) for i in range(0,len(a),240)]
    speech = [i for i,v in enumerate(frames) if v > 0.015]
    duration = len(a)/24000
    tail = float(np.sqrt(np.mean(a[-4800:]**2)))
    lead = speech[0]*.01 if speech else 0
    trail = max(0,duration-(speech[-1]+1)*.01) if speech else 0
    if rms < 0.012 or peak < 0.08 or not speech or duration < .35:
        raise ValueError(f'Silent or implausible audio: {path}')
    return {'durationSeconds':round(duration,4), 'rms':round(rms,6),
            'peak':round(peak,6), 'tail200msRms':round(tail,6),
            'leadingQuietSeconds':round(lead,4),'trailingQuietSeconds':round(trail,4),
            'decodedSamples':len(a),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--manifest', required=True, type=Path)
    p.add_argument('--inventory', required=True, type=Path)
    p.add_argument('--work', required=True, type=Path)
    p.add_argument('--output', required=True, type=Path)
    p.add_argument('--qa', required=True, type=Path)
    p.add_argument('--repairs', type=Path, help='Optional measured regeneration intervals keyed by term ID')
    args=p.parse_args()
    batches=json.loads(args.manifest.read_text())
    wanted={t['id'] for t in json.loads(args.inventory.read_text())}
    repairs=json.loads(args.repairs.read_text()) if args.repairs else {}
    args.output.mkdir(parents=True,exist_ok=True)
    report={'boundaryMethod':'Measured quiet pause midpoint; no phoneme trimming',
            'mp3Format':'libmp3lame 96kbps CBR mono 24000Hz', 'batches':[], 'files':{}}
    for n,batch in enumerate(batches):
        path=args.work/f'batch-{n:02d}.wav'
        with wave.open(str(path)) as w:
            rate=w.getframerate(); channels=w.getnchannels(); width=w.getsampwidth()
            data=w.readframes(w.getnframes());total=len(data)/(rate*channels*width)
        if (channels,width,rate)!=(1,2,24000):
            raise ValueError(f'Unexpected WAV format: {path}')
        quiet=[(s,e) for s,e in spans(path) if s > .04 and e < total-.03]
        unexpected=[]
        if n==7 and len(quiet)==len(batch)+1:
            # ASR identified two unwanted words after the requested sequence.
            # The final requested term is replaced with a standalone regeneration.
            unexpected=['チーズ','ちくわ']
            quiet=quiet[:len(batch)-1]
        if len(quiet)!=len(batch)-1:
            raise ValueError(f'Ambiguous batch {n}: expected {len(batch)-1} pauses, got {len(quiet)}')
        cuts=[0]+[(s+e)/2 for s,e in quiet]+[total]
        report['batches'].append({'batch':n,'words':len(batch),'duration':total,
                                  'quietSpans':quiet,'rejectedTrailingWords':unexpected})
        for i,t in enumerate(batch):
            if t['id'] not in wanted:continue
            target=args.output/(t['id']+'.mp3')
            if target.exists():
                raise ValueError(f'Refusing to overwrite existing audio: {target}')
            if t['id'] in repairs:
                repair=repairs[t['id']]
                with wave.open(str(args.work/repair['wav'])) as w:replacement=w.readframes(w.getnframes())
                clip=replacement[int(repair['start']*rate)*2:int(repair['end']*rate)*2]
            elif n==7 and i==len(batch)-1:
                with wave.open(str(args.work/'repair-chanpon.wav')) as w:clip=w.readframes(w.getnframes())
            else:
                a,b=int(cuts[i]*rate),int(cuts[i+1]*rate)
                clip=data[a*2:b*2]
            # Retain native endings; add a small predictable release pad.
            clip+=bytes(int(rate*.20)*2)
            wav=args.work/(t['id']+'.wav')
            with wave.open(str(wav),'wb') as w:
                w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(clip)
            command(['ffmpeg','-v','error','-i',str(wav),'-c:a','libmp3lame',
                     '-b:a','96k','-ar','24000','-ac','1','-write_xing','1',str(target)])
            q=measure(target)
            if q['tail200msRms']>.003 or q['trailingQuietSeconds']<.18:
                raise ValueError(f'Insufficient quiet tail: {target}')
            q.update({'ja':t['ja'],'kana':t['kana'],'batch':n,'cutStart':round(cuts[i],6),
                      'cutEnd':round(cuts[i+1],6),'standaloneRepair':n==7 and i==len(batch)-1})
            if t['id'] in repairs:q['regeneration']=repairs[t['id']]
            report['files'][t['id']]=q
        print(f'Exported batch {n}: {len(report["files"])} clips',flush=True)
    if set(report['files'])!=wanted:
        raise ValueError(f'Missing clips: {wanted-set(report["files"])}')
    args.qa.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(f'All {len(wanted)} new MP3s decoded and passed non-silence/tail checks.')

if __name__=='__main__':
    main()
