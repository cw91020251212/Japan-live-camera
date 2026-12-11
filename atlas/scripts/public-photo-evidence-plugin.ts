import type { Plugin } from 'vite';
import { readFileSync } from 'node:fs';

/** Editorial review evidence stays in source data, never in visitor-facing bundles. */
export function sanitizePublicPhotoModule(id: string, source: string): string | null {
  const path = id.split('?')[0].replaceAll('\\', '/');
  const article = path.endsWith('/atlas/data/article-photos.json');
  const extra = path.endsWith('/atlas/data/extra-photos.json');
  const approvals = path.endsWith('/atlas/data/article-intact-photo-approvals.json');
  const history = path.endsWith('/atlas/data/history-articles.json');
  const sightPhotos = path.endsWith('/atlas/data/sight-photos.json');
  const mascotEmbeds = path.endsWith('/atlas/data/mascot-static-embeds.json');
  const localGuides = path.endsWith('/atlas/data/local-guides.json');
  const profilePhotos = path.endsWith('/atlas/data/prefecture-profile-photos.json');
  if (!article && !extra && !approvals && !history && !sightPhotos && !mascotEmbeds && !localGuides && !profilePhotos) return null;

  let data: unknown;
  try { data = JSON.parse(source); } catch { return null; }
  const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));
  const evidenceText = (value: unknown): boolean => typeof value === 'string' && Boolean(value.trim());
  const evidenceValue = (value: unknown): boolean => evidenceText(value) || Array.isArray(value) && value.length > 0 || object(value) && Object.keys(value).length > 0;
  const rows = Array.isArray(data) ? data : null;
  if ((article || approvals || extra || sightPhotos || mascotEmbeds) && !rows) return null;

  if (article || approvals) {
    if (rows!.some(row => !object(row) || !object(row.rights) || !evidenceValue(row.rights.evidence))) return null;
  }
  if (extra && rows!.some(row => !object(row) || !evidenceText(row.evidence))) return null;
  if (sightPhotos && rows!.some(row => !object(row) || !evidenceText(row.evidence))) return null;
  if (mascotEmbeds && rows!.some(row => !object(row) || !object(row.evidence)
    || !evidenceText(row.evidence.permissionQuote) || !evidenceText(row.evidence.identityQuote)
    || typeof row.evidence.checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.evidence.checkedAt)
    || row.evidence.reviewed !== true)) return null;
  if (history) {
    let valid = true;
    const inspect = (value: unknown): void => {
      if (Array.isArray(value)) { value.forEach(inspect); return; }
      if (!object(value)) return;
      if (object(value.rights) && 'basis' in value.rights && !evidenceValue(value.rights.evidence)) valid = false;
      Object.values(value).forEach(inspect);
    };
    inspect(data);
    if (!valid) return null;
  }

  const stripKey = (value: unknown, keys: ReadonlySet<string>): unknown => {
    if (Array.isArray(value)) return value.map(item => stripKey(item, keys));
    if (!object(value)) return value;
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !keys.has(key))
      .map(([key, item]) => [key, stripKey(item, keys)]));
  };
  let sanitized: unknown;
  if (article || approvals || history) {
    sanitized = stripKey(data, new Set(['evidence']));
  } else if (extra || sightPhotos) {
    sanitized = stripKey(data, new Set(['evidence']));
  } else if (mascotEmbeds) {
    sanitized = stripKey(data, new Set(['evidence']));
  } else if (localGuides) {
    sanitized = stripKey(data, new Set(['checkedOn']));
  } else {
    // This file is otherwise only used by the runtime duplicate-photo guard.
    // Preserve exactly the identifiers that guard reads; omit internal selection evidence.
    const project = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(project);
      if (!object(value)) return value;
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        if (['url', 'sourceUrl', 'creditUrl'].includes(key) && typeof item === 'string') result[key] = item;
        else {
          const nested = project(item);
          if (Array.isArray(nested) && nested.length || object(nested) && Object.keys(nested).length) result[key] = nested;
        }
      }
      return result;
    };
    sanitized = project(data);
  }

  const json = JSON.stringify(sanitized);
  // `?raw` imports expect a string; regular JSON imports expect a JS module.
  return id.includes('?raw')
    ? `export default ${JSON.stringify(json)};`
    : `export default ${json};`;
}

export function publicPhotoEvidencePlugin(): Plugin {
  return {
    name: 'atlas-public-editorial-evidence-redaction',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const path = id.split('?')[0].replaceAll('\\', '/');
      if (!path.includes('/atlas/data/')) return null;
      const targeted = [
        'article-photos.json', 'extra-photos.json', 'article-intact-photo-approvals.json',
        'history-articles.json', 'sight-photos.json', 'mascot-static-embeds.json',
        'local-guides.json', 'prefecture-profile-photos.json',
      ].some(file => path.endsWith(`/atlas/data/${file}`));
      if (!targeted) return null;
      const source = readFileSync(path, 'utf8');
      const module = sanitizePublicPhotoModule(id, source);
      if (!module) throw new Error(`Could not safely sanitize public Atlas data: ${path}`);
      // The normal JSON loader can parse sanitized JSON; raw imports need a JS string.
      if (id.includes('?raw')) return module;
      return module.replace(/^export default /, '').replace(/;$/, '');
    },
  };
}
