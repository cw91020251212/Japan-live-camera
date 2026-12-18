import {prefectureByCode, PREFECTURES, REGIONS, type Prefecture, type RegionId} from './regions';
import {appPathname} from './pages-path';

/** Temporarily hidden pending permission-record confirmation. */
export const TEMPORARILY_HIDDEN_PLACE_CODES = new Set(['20']);

export type AtlasRoute =
  | {kind: 'home'}
  | {kind: 'history'}
  | {kind: 'heritage'}
  | {kind: 'castles'}
  | {kind: 'mascots'}
  | {kind: 'phrasebook'}
  | {kind: 'mountains'}
  | {kind: 'place'; pref: Prefecture}
  | {kind: 'map'; region: RegionId | 'all'; pref?: Prefecture}
  | {kind: 'prefecture-map'; pref?: Prefecture}
  | {kind: 'missing'};

/** Only a region with exactly one real prefecture has an implicit local scope. */
export function singleRegionPrefecture(region: RegionId | 'all'): Prefecture | undefined {
  const prefectures = PREFECTURES.filter(pref => pref.regionId === region);
  return prefectures.length === 1 ? prefectures[0] : undefined;
}

/** Canonical map entry point; general regions remain multi-prefecture maps. */
export function mapRouteHref(region: RegionId | 'all', pref = singleRegionPrefecture(region)): string {
  return `/map/${region}${pref ? `?pref=${pref.code}` : ''}`;
}

/** Add only an implicit scope, retaining deep links and directory context. */
export function canonicalAtlasUrl(url: URL): URL {
  const canonical = new URL(url.href);
  const route = resolveAtlasRoute(url.pathname, url.searchParams);
  if (route.kind === 'map' && route.pref && !url.searchParams.has('pref')) {
    canonical.searchParams.set('pref', route.pref.code);
  }
  return canonical;
}

export function resolveAtlasRoute(pathname: string, query: URLSearchParams): AtlasRoute {
  const parts = appPathname(pathname).split('/').filter(Boolean);
  if (!parts.length) return {kind:'home'};
  if (parts.length === 1 && parts[0] === 'history') return {kind:'history'};
  if (parts.length === 1 && parts[0] === 'heritage') return {kind:'heritage'};
  if (parts.length === 1 && parts[0] === 'castles') return {kind:'castles'};
  if (parts.length === 1 && parts[0] === 'mascots') return {kind:'mascots'};
  if (parts.length === 1 && parts[0] === 'phrasebook') return {kind:'phrasebook'};
  if (parts.length === 1 && parts[0] === 'mountains') return {kind:'mountains'};
  if (parts.length === 1 && parts[0] === 'prefecture-map') {
    if (!query.has('pref')) return {kind:'prefecture-map'};
    const pref = prefectureByCode(query.get('pref'));
    return pref ? {kind:'prefecture-map',pref} : {kind:'missing'};
  }
  if (parts.length !== 2) return {kind:'missing'};
  if (parts[0] === 'places') {
    const pref = prefectureByCode(parts[1]);
    return pref && !TEMPORARILY_HIDDEN_PLACE_CODES.has(pref.code) ? {kind:'place',pref} : {kind:'missing'};
  }
  if (parts[0] === 'map') {
    const region = parts[1] === 'all' ? 'all' : REGIONS.find(r => r.id === parts[1])?.id;
    if (!region) return {kind:'missing'};
    if (!query.has('pref')) {
      const pref = singleRegionPrefecture(region);
      return pref ? {kind:'map',region,pref} : {kind:'map',region};
    }
    const pref = prefectureByCode(query.get('pref'));
    if (!pref || pref.regionId !== region) return {kind:'missing'};
    return {kind:'map',region,pref};
  }
  return {kind:'missing'};
}
