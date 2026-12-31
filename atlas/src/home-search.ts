import type { Catalog } from './catalog';
import { officialWatchUrl, prefersOfficialYoutube } from './youtube-preference';
import { createYoutubePoster } from './youtube-poster';
import { createCameraScenePhoto } from './camera-scene-photos';
import { icon, escapeHtml as esc, mapHref, search, displayName, kindLabel } from './ui';
import { travelPassageHref } from './travel-anchor';

// Structural contract keeps this UI independent of the destination data module.
export interface HomeTravelHit {
  code: string;
  prefecture: string;
  title: string;
  snippet: string;
  anchor: string;
  match: 'title' | 'body';
}
type TravelSearch = { searchTravel(query: string): HomeTravelHit[] };
type TravelLoader = () => Promise<TravelSearch>;
const mountedSearch = new WeakMap<HTMLElement, () => void>();

export function mountHomeSearch(root: HTMLElement, catalog: Catalog,
  loadTravel: TravelLoader = () => import('./travel-search')) {
  mountedSearch.get(root)?.();
  const input = root.querySelector<HTMLInputElement>('#spot')!;
  const results = root.querySelector<HTMLElement>('.result-box')!;
  let cameraShown = 8;
  let travelShown = 8;
  let revision = 0;
  let query = '';
  let cameraMatches: Catalog['cameras'] = [];
  let focusRevision = 0;
  let pendingSubmitFocus: { ticket: number; close: HTMLElement; focusRevision: number } | undefined;
  let travelHits: HomeTravelHit[] = [];
  let travelState: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  let travelModule: Promise<TravelSearch> | undefined;
  let inputTimer: ReturnType<typeof setTimeout> | undefined;
  let headTitle: HTMLElement;
  let cameraGroup: HTMLElement;
  let travelGroup: HTMLElement;
  let status: HTMLElement;
  let shellReady = false;

  const ensureResultsShell = () => {
    if (shellReady && results.contains(cameraGroup) && results.contains(travelGroup)) return;
    results.innerHTML = `<div class="result-head"><strong></strong><span role="status" aria-live="polite" aria-atomic="true"></span><button type="button" aria-label="關閉搜尋結果" class="close-result">${icon('x', 22)}<span>關閉</span></button></div><section class="camera-search-group" aria-labelledby="home-camera-matches"></section><section class="travel-search-group" aria-labelledby="home-travel-matches" hidden></section>`;
    headTitle = results.querySelector('.result-head strong')!;
    cameraGroup = results.querySelector('.camera-search-group')!;
    travelGroup = results.querySelector('.travel-search-group')!;
    status = results.querySelector('[role="status"]')!;
    results.querySelector('.close-result')!.addEventListener('click', () => closeResults(true));
    shellReady = true;
  };

  const onFocusIn = () => { focusRevision++; };
  document.addEventListener('focusin', onFocusIn);
  const closeResults = (focus = false) => {
    if (inputTimer !== undefined) { clearTimeout(inputTimer); inputTimer = undefined; }
    revision++;
    pendingSubmitFocus = undefined;
    results.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    if (focus) input.focus();
  };
  const firstResult = () => results.querySelector<HTMLElement>('.match-list a, .travel-match a')
    ?? results.querySelector<HTMLElement>('.close-result');
  const updateStatus = () => {
    const cameras = cameraMatches.length;
    status.textContent = `${cameras} 個鏡頭` + (query ?
      travelState === 'ready' ? ` · ${travelHits.length} 筆旅遊文字` :
      travelState === 'error' ? ' · 旅遊文字暫時無法搜尋' : ' · 正在搜尋旅遊文字' : '');
  };

  function drawCameras() {
    const matches = cameraMatches;
    const visible = matches.slice(0, cameraShown);
    cameraGroup.innerHTML = `<h2 class="search-group-title" id="home-camera-matches">鏡頭 <span>${matches.length}</span></h2>${matches.length ?
      `<div class="match-list">${visible.map(c => {
        const watch = c.kind === 'video' && prefersOfficialYoutube() ?
          (officialWatchUrl(c.embedUrl) ?? officialWatchUrl(c.pageUrl)) : null;
        return `<div class="match-row"><a href="${esc(mapHref(c))}"><span class="match-icon">${icon('pin', 22)}</span><div class="match-label"><strong>${esc(displayName(c))}</strong><small>${esc(c.prefectureZh)} · ${kindLabel(c)}</small></div>${icon('right', 20)}</a>${watch ? `<a class="match-youtube" target="_blank" rel="noopener noreferrer" aria-label="在 YouTube 觀看 ${esc(displayName(c))}" href="${esc(watch)}">YouTube ↗</a>` : ''}</div>`;
      }).join('')}</div>${matches.length > cameraShown ? '<button type="button" class="more-matches" aria-label="顯示更多鏡頭結果">顯示更多結果</button>' : ''}` :
      '<div class="no-result">找不到相符鏡頭。可改用縣名或較短的地名，例如「東京」。</div>'}`;
    cameraGroup.querySelectorAll<HTMLElement>('.match-row').forEach((row, index) => {
      const camera = visible[index];
      const poster = createYoutubePoster(camera, 'list', true);
      const showScene = () => {
        const scene = createCameraScenePhoto(camera);
        if (!scene) return;
        scene.classList.add('ma-camera-scene-list');
        // Credits remain separate from the camera's navigation link.
        row.prepend(scene);
        poster?.replaceWith(rowIcon);
        rowLink.classList.remove('has-poster');
      };
      const rowIcon = row.querySelector<HTMLElement>('.match-icon')!;
      const rowLink = row.querySelector<HTMLAnchorElement>('a')!;
      if (!poster) { showScene(); return; }
      poster.classList.add('match-poster');
      rowIcon.replaceWith(poster);
      rowLink.classList.add('has-poster');
      poster.addEventListener('youtube-poster-unavailable', showScene, { once: true });
    });
    cameraGroup.querySelector('.more-matches')?.addEventListener('click', () => {
      const previous = cameraShown;
      cameraShown += 10;
      drawCameras();
      cameraGroup.querySelectorAll<HTMLElement>('.match-row > a:first-of-type')[previous]?.focus();
    });
  }

  function drawTravel() {
    // Only this group is replaced when the lazy module settles: camera focus,
    // poster fallback state and expanded camera rows must survive unchanged.
    const activeIndex = Array.from(travelGroup.querySelectorAll('a')).indexOf(document.activeElement as HTMLAnchorElement);
    cameraGroup.hidden = cameraMatches.length === 0 && travelState === 'ready' && travelHits.length > 0;
    travelGroup.hidden = !query;
    travelGroup.setAttribute('aria-busy', String(travelState === 'loading'));
    if (!query) { travelGroup.replaceChildren(); return; }
    const heading = '<h2 class="search-group-title" id="home-travel-matches">旅遊文字</h2>';
    if (travelState === 'loading') {
      travelGroup.innerHTML = heading + '<p class="travel-search-note">正在搜尋旅遊內文；鏡頭結果可先開啟。</p>';
    } else if (travelState === 'error') {
      travelGroup.innerHTML = heading + '<p class="travel-search-note">旅遊文字暫時無法載入，鏡頭搜尋仍可使用。</p><button type="button" class="retry-travel-search">重試文字搜尋</button>';
      travelGroup.querySelector('button')!.addEventListener('click', () => requestTravel());
    } else if (!travelHits.length) {
      travelGroup.innerHTML = heading + '<p class="travel-search-note">找不到相符旅遊文字，可試試地名或景點。</p>';
    } else {
      const groups = new Map<string, { hit: HomeTravelHit; index: number }[]>();
      travelHits.slice(0, travelShown).forEach((hit, index) => {
        const key = hit.code;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push({ hit, index });
      });
      travelGroup.innerHTML = heading + Array.from(groups.values(), hits =>
        `<section class="travel-prefecture"><h3>${esc(hits[0].hit.prefecture)}</h3><ul>${hits.map(({ hit, index }) => {
          // Encode path/hash components as well as HTML escaping. No data or
          // query is treated as markup, and all destinations stay local.
          const href = travelPassageHref(hit.code, hit.anchor);
          return `<li class="travel-match"><a data-travel-index="${index}" href="${esc(href)}"><strong>${esc(hit.title)}</strong><span class="travel-match-kind">${hit.match === 'body' ? '內文符合' : '標題符合'}</span><span class="travel-snippet">${esc(hit.snippet)}</span></a></li>`;
        }).join('')}</ul></section>`).join('') +
        (travelHits.length > travelShown ? '<button type="button" class="more-travel-matches">顯示更多旅遊文字</button>' : '');
      travelGroup.querySelector('.more-travel-matches')?.addEventListener('click', () => {
        const previous = travelShown;
        travelShown += 10;
        drawTravel();
        travelGroup.querySelector<HTMLElement>(`[data-travel-index="${previous}"]`)?.focus();
      });
    }
    if (activeIndex >= 0) travelGroup.querySelectorAll<HTMLElement>('a')[activeIndex]?.focus();
    updateStatus();
  }

  function requestTravel() {
    if (!query) return;
    const requestedQuery = query;
    const ticket = ++revision;
    travelState = 'loading';
    drawTravel();
    // Retry a failed import, but share an in-flight/successful import across
    // queries. No import occurs during mount, clear, or blank submission. Keep
    // the rejection on this handled branch: an expired query must not create
    // an unhandled rejection merely because its result is no longer visible.
    travelModule ??= Promise.resolve().then(loadTravel);
    const current = () => ticket === revision && !results.hidden &&
      input.value.trim() === requestedQuery && root.querySelector('.result-box') === results;
    travelModule.then(module => {
      if (!current()) return;
      travelHits = module.searchTravel(requestedQuery);
      travelState = 'ready';
      drawTravel();
      const submitted = pendingSubmitFocus;
      pendingSubmitFocus = undefined;
      if (submitted?.ticket === revision && submitted.focusRevision === focusRevision &&
        document.activeElement === submitted.close && cameraMatches.length === 0 && travelHits.length > 0) {
        travelGroup.querySelector<HTMLElement>('a')?.focus();
      }
    }, () => {
      // A failed module may be retried by the visible button. Do not leave a
      // rejected shared promise behind, and do not surface an old failure
      // after the user cleared or replaced the query.
      travelModule = undefined;
      if (!current()) return;
      pendingSubmitFocus = undefined;
      travelHits = [];
      travelState = 'error';
      drawTravel();
    });
  }

  function openResults(showAll = false) {
    query = input.value.trim();
    revision++;
    pendingSubmitFocus = undefined;
    if (!query && !showAll) { closeResults(); return; }
    cameraMatches = search(catalog.cameras, query);
    travelHits = [];
    travelShown = query === '吉祥物' ? Number.POSITIVE_INFINITY : 8;
    travelState = query ? 'loading' : 'idle';
    results.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    ensureResultsShell();
    headTitle.textContent = query ? '搜尋結果' : '全國鏡頭';
    drawCameras();
    drawTravel();
    updateStatus();
    if (query) requestTravel();
  }
  input.addEventListener('input', () => {
    cameraShown = 8;
    if (inputTimer !== undefined) clearTimeout(inputTimer);
    inputTimer = undefined;
    // Camera matching is local and bounded; paint it immediately so keyboard
    // users can open a result without waiting for the lazy travel import.
    openResults();
  });
  root.querySelector('.spot-search')!.addEventListener('submit', event => {
    event.preventDefault();
    if (inputTimer !== undefined) { clearTimeout(inputTimer); inputTimer = undefined; }
    openResults(true);
    const target = firstResult();
    target?.focus();
    if (query && cameraMatches.length === 0 && target?.classList.contains('close-result')) {
      pendingSubmitFocus = { ticket: revision, close: target, focusRevision };
    }
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' && !results.hidden) {
      event.preventDefault();
      firstResult()?.focus();
    }
  });
  results.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const stops = Array.from(results.querySelectorAll<HTMLElement>('a, button'));
    const index = stops.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) input.focus();
    else stops[Math.min(next, stops.length - 1)]?.focus();
  });
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !results.hidden) closeResults(true);
  };
  const onDocumentPointerdown = (event: Event) => {
    if (!results.hidden && !(event.target instanceof Element && event.target.closest('.hero-wrap'))) closeResults();
  };
  document.addEventListener('keydown', onDocumentKeydown);
  document.addEventListener('pointerdown', onDocumentPointerdown);
  const sharedQuery = new URLSearchParams(window.location.search).get('q')?.trim().slice(0, 64);
  if (sharedQuery) {
    input.value = sharedQuery;
    openResults();
    if (window.location.hash === '#home-search-results') results.scrollIntoView?.({ block: 'start' });
  }
  const cleanup = () => {
    if (inputTimer !== undefined) { clearTimeout(inputTimer); inputTimer = undefined; }
    revision++;
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('keydown', onDocumentKeydown);
    document.removeEventListener('pointerdown', onDocumentPointerdown);
    if (mountedSearch.get(root) === cleanup) mountedSearch.delete(root);
  };
  mountedSearch.set(root, cleanup);
}
