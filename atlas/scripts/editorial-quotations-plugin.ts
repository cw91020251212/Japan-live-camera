import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:editorial-quotations';
const fields = ['code', 'title', 'subjects', 'paragraphs', 'sourcePage', 'assetUrl', 'author', 'workTitle', 'credit', 'alt', 'caption', 'rationale', 'originalSha256', 'sourceSha256', 'verifiedDimensions'];
function canonical(value: any): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
function hash(value: string | Buffer): string { return createHash('sha256').update(value).digest('hex'); }
function assert(test: unknown, message: string): asserts test { if (!test) throw new Error(`Quotation refused: ${message}`); }
function text(value: any): boolean { return typeof value === 'string' && value.trim() === value && Boolean(value); }
function https(value: any): boolean {
  if (!text(value) || /[\\\s\u0000-\u001f\u007f]/.test(value)) return false;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.port; } catch { return false; }
}
/** Pure local hydration: no Python, network, temp path or separately published image. */
export function prepareEditorialQuotations(root: string): any[] {
  const rows = JSON.parse(readFileSync(resolve(root, 'data/editorial-quotations.json'), 'utf8'));
  const guides = JSON.parse(readFileSync(resolve(root, 'data/local-guides.json'), 'utf8'));
  assert(Array.isArray(rows), 'manifest must be an array');
  assert(Object.keys(guides).length === 47, '47 original guides required');
  const codes = new Set(), originals = new Set();
  return rows.map((row: any) => {
    assert(row && row.status === 'quotation' && /^\d{2}$/.test(row.code), 'only individually reviewed quotations');
    const matches = guides[row.code]?.items.filter((i: any) => i.title === row.title);
    assert(matches?.length === 1 && matches[0].category === 'mascot', 'exact unique native story binding');
    assert(!codes.has(row.code) && !originals.has(row.originalSha256), 'duplicate story or artwork');
    codes.add(row.code); originals.add(row.originalSha256);
    assert(Array.isArray(row.subjects) && row.subjects.length && row.subjects.every((s: any) => text(s) && row.title.includes(s) && row.alt.includes(s)), 'real mascot subject binding');
    assert(['sourcePage', 'assetUrl', 'rightsUrl', 'characterRightsUrl'].every(k => https(row[k])), 'source URLs');
    assert(['originalSha256', 'sourceSha256', 'reviewSha256'].every(k => /^[a-f0-9]{64}$/.test(row[k])), 'review/original SHA metadata');
    const r = row.rationale;
    assert(r?.publisherAcceptance?.JP === true && r.publisherAcceptance.HK === true && text(r.publisherAcceptance.reviewer)
      && r.analysisReviewed === true && r.visualReviewed === true && r.entireWork === true && r.visualSha256 === row.originalSha256, 'case-specific JP/HK and visual acceptance');
    assert(['necessity', 'wholeWork', 'subordinate', 'marketEffect', 'lawfulPublication', 'rightsLayers', 'contractTerms', 'identityEvidence', 'visualFeatures'].every(k => text(r[k]) && r[k].length >= 30), 'substantial specific rationale');
    assert(Array.isArray(row.paragraphs) && row.paragraphs.length >= 2 && row.paragraphs.every((p: any) => text(p.text) && p.text.length >= 100 && text(p.label) && https(p.url))
      && new Set(row.paragraphs.map((p: any) => p.url)).size >= 2, 'separately sourced substantial analysis');
    const image = row.inlineImage;
    assert(image && typeof image.dataUri === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image.dataUri), 'bounded inline PNG required');
    const bytes = Buffer.from(image.dataUri.slice(22), 'base64');
    assert(bytes.length >= 33 && bytes.length <= 400 * 1024 && hash(bytes) === image.reducedSha256, 'reduced raster SHA/byte bound');
    assert(bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.subarray(12, 16).toString() === 'IHDR'
      && bytes.readUInt32BE(16) === image.width && bytes.readUInt32BE(20) === image.height, 'actual PNG dimensions');
    assert([image.width, image.height].every(n => Number.isSafeInteger(n) && n > 0 && n <= 320)
      && image.width <= row.verifiedDimensions.width && image.height <= row.verifiedDimensions.height, 'no upscaling or oversized raster');
    const payload: any = Object.fromEntries(fields.map(k => [k, row[k]]));
    payload.inlineImage = Object.fromEntries(['width', 'height', 'reducedSha256'].map(k => [k, image[k]]));
    assert(hash(canonical(payload)) === row.reviewSha256, 'exact review/text/source/image binding SHA');
    const result = Object.fromEntries(['code', 'title', 'subjects', 'paragraphs', 'sourcePage', 'author', 'workTitle', 'credit', 'alt', 'caption'].map(k => [k, row[k]]));
    // Reader-facing footer identifies the work and actual credit, not legal reasoning.
    result.workTitle = row.workTitle.split('（')[0];
    result.credit = row.credit.split(/本文|為本[文篇]|限於本文|法定引用|此圖僅|未取得使用許可/)[0].trim();
    return { ...result, ...image };
  });
}
/** All quote bytes remain bound inline in reading code, never in public/ or an asset URL. */
export function editorialQuotationsPlugin(): Plugin {
  let root = process.cwd();
  return {
    name: 'editorial-quotations',
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === ID ? `\0${ID}` : undefined; },
    load(id) {
      if (id !== `\0${ID}`) return;
      this.addWatchFile(resolve(root, 'data/editorial-quotations.json'));
      this.addWatchFile(resolve(root, 'data/local-guides.json'));
      return `export default ${JSON.stringify(prepareEditorialQuotations(root))};`;
    },
  };
}
