import { homeContentSearchHref } from "./travel-anchor";
import L from "leaflet";
import { officialWatchUrl, prefersOfficialYoutube, youtubeChoice } from "./youtube-preference";
import { sourceMode, setSourceMode, lastFilters, setFilters, rememberMap, getLargeMapLabels, saveLargeMapLabels } from "./memory";
// @ts-ignore Stylesheets are resolved by the project's browser bundler.
import "leaflet/dist/leaflet.css";
// @ts-ignore Stylesheets are resolved by the project's browser bundler.
import "./map-page.css";
import "./map-workspace.css";
import "./live-boundary.css";
import "./camera-priority.css";
import { escapeHtml, icon } from "./ui";
import { backToPlace, directoryContext } from "./directory-context";
import type { Catalog } from "./catalog";
import type { Camera, Category } from "./classify";
import type { OfficialDoor } from "./select";
import { JAPAN_BOUNDS, PREFECTURES, REGIONS, regionBounds, type RegionId, type Prefecture } from "./regions";
import { bindPrefecturePicker } from "./atlas-pref-picker";
import { mountCameraBasemap } from "./camera-basemap";
import { bindAtlasFullscreen } from "./atlas-fullscreen";
import {bindAtlasMapRefresh,createAtlasMapRefreshButton,resetAtlasMapToInitialState} from "./atlas-map-refresh";
import { bindLeafletUserLocationWithHook, isJapanCoordinate } from "./user-location";
import { addLiveBoundary, fetchLiveBoundary, liveBoundaryBounds } from "./live-boundary";
import { getPrefectureResource } from "./prefecture-resources";
import { mapRouteHref, singleRegionPrefecture } from "./place-route";
import "./map-layout.css";
import "./map-corners.css";
import "./journal-map.css";
import { clusterCameras } from "./map-cluster";
import { createClusterYoutubePreview } from "./map-cluster-preview";
import { cameraScenePhotoFor, createCameraScenePhoto } from "./camera-scene-photos";
import { publisherPosterVideoId } from "./camera-publisher-posters";
import { appPathname } from "./pages-path";
import { verifiedLocationFor, highlightVerifiedLocation, type VerifiedLocation } from "./camera-verified-locations";
import { visibleMountainLabels as visiblePlaceLabels,type MountainLabelCandidate as PlaceLabelCandidate,type LabelRect } from "./mountain-map-labels";
import { getCachedMarkerLabel, measureMarkerAndLabel, primeLabelSizes, type LabelSizeCache } from "./map-label-measure";

import { bindMapOverlayDismissal } from './map-overlay-dismissal';

/** Prefecture vectors, OSM street tiles and catalog cameras share real-world
 * coordinates at every zoom. No geocoding or inset relocations are used. */
const categories: Record<Category | "all", string> = {
  all: "全部", road: "道路", tourism: "觀光", weather: "天氣災害", other: "其他",
};
type MapDoor = Omit<OfficialDoor, "category"> & { category: Category | "all" };
const kindNames: Record<Camera["kind"], string> = { video: "YouTube", image: "圖片", link: "原站連結" };
const mounted = new WeakMap<HTMLElement, () => void>();

/** Only absolute HTTP(S) links are clickable; credentials and script URLs fail closed. */
export function safeExternalUrl(value: string | null | undefined, httpsOnly = false): string | null {
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && (httpsOnly || url.protocol !== "http:")) return null;
    if (!url.hostname || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

export function isMappableCamera(camera: Camera): boolean {
  return !camera.hidden && Number.isFinite(camera.latitude) && Number.isFinite(camera.longitude)
    && camera.latitude >= 20 && camera.latitude <= 50 && camera.longitude >= 122 && camera.longitude <= 154;
}

/** Rebuild trusted embeds rather than embedding arbitrary catalog iframe URLs. */
export function youtubeEmbedUrl(value: string | null): string | null {
  const safe = safeExternalUrl(value, true);
  if (!safe) return null;
  const url = new URL(safe);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else if (/^\/(embed|live|shorts)\//.test(url.pathname)) id = url.pathname.split("/")[2] ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=0&rel=0` : null;
}

type CameraMedia = { kind: "image" | "video"; url: string };
const mediaCache = new WeakMap<Camera, CameraMedia | null>();
function mediaFor(camera: Camera): CameraMedia | null {
  if (mediaCache.has(camera)) return mediaCache.get(camera) ?? null;
  let result: CameraMedia | null = null;
  if (camera.kind === "image") {
    const url = safeExternalUrl(camera.mediaUrl, true);
    result = url ? { kind: "image", url } : null;
  } else if (camera.kind === "video") {
    const url = youtubeEmbedUrl(camera.embedUrl) ?? youtubeEmbedUrl(camera.pageUrl);
    result = url ? { kind: "video", url } : null;
  }
  mediaCache.set(camera, result);
  return result;
}

function normalized(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/縣/g, "県").replace(/\s+/g, " ").trim();
}
/** Suppress repeated place/provider copy, but keep distinct source organisations. */
export function cameraPlaceCredit(camera: Pick<Camera, 'place' | 'provider' | 'name'>): string {
  const place = camera.place.trim(), provider = camera.provider.trim();
  const comparable = (value: string) => normalized(value).replace(/[\s·・／/（）()「」『』]/g, '');
  const same = (a: string, b: string) => Boolean(a && b) && comparable(a) === comparable(b);
  const parts = same(place, camera.name) ? [] : [place].filter(Boolean);
  if (provider && !same(provider, place) && !same(provider, camera.name)) parts.push(provider);
  return parts.join(' · ');
}
export function matchesMapSearch(camera: Camera, query: string): boolean {
  const haystack = normalized([camera.place, camera.prefectureJa, camera.prefectureZh, camera.name, camera.provider].join(" "));
  return searchMatchesText(haystack, searchTerms(query));
}
function searchTerms(query: string): string[] {
  return normalized(query).split(" ").filter(Boolean);
}
function searchMatchesText(haystack: string, terms: readonly string[]): boolean {
  return terms.every((term) => haystack.includes(term));
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function button(text: string, className = "ma-button"): HTMLButtonElement {
  const element = el("button", className, text);
  element.type = "button";
  return element;
}
function mapPoster(camera: Camera, context: "list" | "detail"): HTMLElement | null {
  if (camera.hidden || (camera.kind !== "video" && !publisherPosterVideoId(camera))) return null;
  const wrap = el("span", `ma-map-poster ma-map-poster-${context}`);
  const placeholder = el("span", `yt-poster yt-poster-${context}`);
  wrap.append(placeholder, el("span", "ma-map-poster-label", "YouTube 影片封面 · 非即時畫面"));
  // The publisher-poster inventory and its rendering code are only needed after
  // someone opens a camera card or search list, not while the map first mounts.
  void import("./youtube-poster").then(({ createYoutubePoster }) => {
    const poster = createYoutubePoster(camera, context);
    if (!poster) {
      wrap.remove();
      wrap.dispatchEvent(new Event("youtube-poster-unavailable"));
      return;
    }
    poster.addEventListener("youtube-poster-unavailable", () => {
      wrap.dispatchEvent(new Event("youtube-poster-unavailable"));
    }, { once: true });
    wrap.replaceChild(poster, placeholder);
  }).catch(() => {
    wrap.remove();
    wrap.dispatchEvent(new Event("youtube-poster-unavailable"));
  });
  return wrap;
}
function cameraPopupThumbnail(camera: Camera): { src: string; alt: string; needsYoutubePoster?: boolean } | null {
  const scene = cameraScenePhotoFor(camera);
  if (scene) return {
    src: `${import.meta.env.BASE_URL}photos/camera-scenes/${scene.file}`,
    alt: `${camera.name}：${scene.caption}（參考相片，非即時畫面）`,
  };
  const media = mediaFor(camera);
  if (media?.kind === "image") return { src: media.url, alt: `${camera.name}：來源圖片（非即時畫面）` };
  return camera.kind === "video"
    ? { src: "", alt: `${camera.name}：YouTube 影片封面（非即時畫面）`, needsYoutubePoster: true }
    : null;
}
function externalLink(label: string, value: string | null): HTMLElement {
  const href = safeExternalUrl(value);
  if (!href) return el("span", "ma-link-unavailable", `${label}（網址不可用）`);
  const link = el("a", "ma-external", label);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer external";
  link.referrerPolicy = "no-referrer";
  link.setAttribute("aria-label", `${label}，在新分頁開啟`);
  return link;
}
function boundsFor(region: RegionId | "all"): L.LatLngBoundsExpression {
  const [west, south, east, north] = region === "all" ? JAPAN_BOUNDS : regionBounds(region);
  return [[south, west], [north, east]];
}

/** Region changes discard camera selection; single-prefecture regions keep their canonical scope. */
export function mapRegionUrl(region: RegionId | "all", query = ""): string {
  const [pathname, search] = mapRouteHref(region).split("?");
  const params = new URLSearchParams(search);
  if (query) params.set("q", query);
  return `${pathname}${params.size ? `?${params}` : ""}`;
}

export function mountMap(root: HTMLElement, catalog: Catalog, region: RegionId | "all", cameraId: string | null, pref?: Prefecture): void {
  mounted.get(root)?.();
  const page = el("section", "ma-map-page");
  page.classList.toggle("ma-prefecture-map", Boolean(pref));
  page.setAttribute("aria-label", pref ? `${pref.zh}公開鏡頭地圖` : "日本公開鏡頭地圖");
  const mapStage = el("div", "ma-map-stage");
  const userLocationButton = button("", "atlas-user-location ma-user-location");
  userLocationButton.setAttribute("aria-label", "定位我目前位置"); userLocationButton.title = "定位我目前位置";
  userLocationButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
  const mapElement = el("div", "ma-map-canvas");
  mapElement.setAttribute("role", "region");
  mapElement.setAttribute("aria-label", "LIVE CAM 鏡頭地圖：雙指縮放、雙擊放大，或用加減按鈕；亦可用搜尋清單選取鏡頭");
  mapElement.setAttribute("aria-describedby", "camera-map-cue");
  const controls = el("div", "ma-map-controls");
  const topLine = el("div", "ma-map-topline");
  const regionLabel = el("label", "ma-region-label", "地方");
  const regionSelect = el("select", "ma-region-select");
  regionSelect.setAttribute("aria-label", "切換地方");
  for (const item of [{ id: "all", label: "日本全國" }, ...REGIONS]) {
    const option = el("option", "", item.label);
    option.value = item.id;
    regionSelect.append(option);
  }
  regionSelect.value = region;
  regionLabel.append(regionSelect);
  const listToggle = button("找鏡頭", "ma-button ma-find ma-list-toggle");
  listToggle.prepend(document.createRange().createContextualFragment(icon('search',18)));
  listToggle.setAttribute("aria-label", "找鏡頭：搜尋地點、大字清單及官方入口");
  listToggle.setAttribute("aria-expanded", "false");
  listToggle.setAttribute("aria-controls", "camera-finder");
  const toolbox = el("details", "ma-map-options ma-toolbox");
  const optionsSummary = el("summary", "ma-tools-opener", "地圖工具（選擇底圖）");
  const toolContent = el("div", "ma-tools-content");
  const toolHeading = el("div", "ma-tools-heading");
  const dismissTools = button("完成", "ma-tools-done");
  toolHeading.append(el("strong", "", "地圖工具"), dismissTools);
  toolContent.append(toolHeading, regionLabel);
  toolbox.append(optionsSummary, toolContent);
  toolbox.open = false;
  if (pref) {
    const back = el("a", "ma-prefecture-back", `返回${pref.zh}介紹`);
    back.href = backToPlace(pref,new URLSearchParams(window.location.search));
    toolContent.append(back);
  }
  const fitButton = button(pref ? "回到本縣" : "回到全區", "ma-button ma-fit");
  fitButton.title = pref ? "顯示整個都道府縣的行政範圍" : "回到本區全貌";
  const toolsFooter=el("div","ma-tools-view");
  let largeLabels = getLargeMapLabels();
  const labelToggle = button(`大字縣名：${largeLabels ? "開" : "關"}`, "ma-button ma-label-toggle");
  labelToggle.setAttribute("aria-pressed", String(largeLabels));
  labelToggle.title = "放大縣名；鏡頭位置及地圖範圍不變";
  const mapStyleLabel = el("label", "ma-map-style-label", "底圖");
  const mapStyleSelect = el("select", "ma-map-style-select");
  mapStyleSelect.setAttribute("aria-label", "選擇地圖樣式");
  for (const [value, text] of [["streets", "道路地圖"], ["minimal", "OpenFreeMap Positron（道路／地名）"], ["prefectures", "都道府縣色塊"]] as const) {
    const option = el("option", "", text); option.value = value; mapStyleSelect.append(option);
  }
  mapStyleLabel.append(mapStyleSelect);
  mapStyleSelect.title = "即時切換地圖樣式；鏡頭位置不變";
  toolsFooter.append(labelToggle, mapStyleLabel, fitButton);
  const filters = el("div", "ma-map-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "鏡頭篩選");
  const categoryButtons = new Map<Category | "all", HTMLButtonElement>();
  // Legacy filter keys are regional, not prefectural. Do not read or overwrite
  // another prefecture's filters; selection memory carries its own prefecture code.
  const savedFilters = pref ? { category: "all" as const, imagesOnly: false } : lastFilters(region);
  const saveFilters = () => { if (!pref) setFilters(region, category, imagesOnly); };
  const rememberSelection = (id: string | null) => rememberMap(region, id, pref?.code);
  let category: Category | "all" = savedFilters.category;
  let imagesOnly = savedFilters.imagesOnly;
  for (const key of Object.keys(categories) as (Category | "all")[]) {
    const item = button(categories[key], "ma-filter");
    item.setAttribute("aria-pressed", String(key === "all"));
    item.addEventListener("click", () => { category = key; saveFilters(); refresh(); });
    categoryButtons.set(key, item);
    filters.append(item);
  }
  const imageFilter = button("只看有畫面", "ma-filter ma-image-filter");
  imageFilter.setAttribute("aria-pressed", "false");
  imageFilter.addEventListener("click", () => { imagesOnly = !imagesOnly; saveFilters(); refresh(); });
  const resetFilters = button("恢復預設", "ma-text-button ma-reset-filters");
  resetFilters.addEventListener("click", () => { category = "all"; imagesOnly = false; saveFilters(); refresh(); });
  filters.append(imageFilter, resetFilters);
  toolContent.append(el("span", "ma-tools-label", "鏡頭篩選"), filters, el("span", "ma-tools-label", "地圖顯示"), toolsFooter);
  const areaName = pref?.zh ?? REGIONS.find(r => r.id === region)?.label ?? '全國';
  const title = el("strong", "ma-area-title", `${areaName}地圖`);
  const count = el("p", "ma-map-count");
  count.setAttribute("aria-live", "polite");
  const boundaryNote=el("span","ma-boundary-note");
  const scopeCount=el("span","ma-boundary-count");
  boundaryNote.setAttribute("role","status");
  if(pref){
    const area=el("div","ma-boundary-heading");
    boundaryNote.id="camera-boundary-note";
    boundaryNote.textContent="行政界線";
    boundaryNote.dataset.state="visible";
    mapElement.setAttribute("aria-describedby", "camera-map-cue camera-boundary-note");
    area.append(title,boundaryNote,scopeCount);topLine.append(area);
  }else topLine.append(title);
  topLine.append(listToggle, count, toolbox);
  controls.append(topLine);
  const cue = el("div", "ma-map-cue");
  cue.id = "camera-map-cue";
  const liveCamTotal = el("span", "ma-live-cam-total");
  const prefecturePickerHost = el("div", "ma-prefecture-picker");
  cue.append(prefecturePickerHost);
  controls.append(cue);
  const mapAlert = el("div", "ma-map-alert");
  mapAlert.hidden = true;
  mapAlert.setAttribute("role", "status");

  const source = el("details", "ma-map-source atlas-map-sources");
  source.append(el("summary", "", "圖資與位置說明"));
  const sourceBody = el("div", "ma-source-body");
  sourceBody.append(
    el("p", "", "道路地圖可選 OpenStreetMap 圖磚，或選用舊站同一套 OpenFreeMap Positron 向量道路／地名圖；署名見地圖右下角。縣界及鏡頭位置按實際座標標示；沒有座標的鏡頭不會放在圖上。"),
    el("p", "", "縣名只在縣界內有足夠空間時顯示，可在地圖工具切換大字。"),
    el("p", "", "公開畫面及來源網頁的著作權屬原提供者。畫面是否直播、更新頻率與可播放狀態以原站為準。"),
    el("p", "ma-boundary-credit", "縣界按 2019 年 1 月 1 日資料簡化，供辨認位置，不作測量用途。"),
    externalLink("「国土数値情報（行政区域データ）」（国土交通省、2019年1月1日時点）を加工して作成", "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html"),
    externalLink("行政區合併圖資：© 2019 Fabio Crisci（MIT）", "https://github.com/piuccio/open-data-jp-prefectures-geojson/tree/513fb852832c99470e16b95a30ddd68bf3469dc0"),
    externalLink("Leaflet 地圖程式", "https://leafletjs.com"),
    externalLink("OpenFreeMap・OpenMapTiles・OpenStreetMap 圖資說明", "https://openfreemap.org/"),
  );
  const retryBoundary=button("重試詳細縣界", "ma-text-button ma-retry-boundary");
  retryBoundary.hidden=true;
  if(pref)toolContent.append(retryBoundary);
  source.append(sourceBody);
  toolContent.append(source);
  const closeTools = (focus=false) => {
    if (!toolbox.open) return;
    toolbox.open=false;
    if (focus) optionsSummary.focus({preventScroll:true});
  };
  dismissTools.addEventListener("click", () => closeTools(true));
  toolbox.addEventListener("keydown", event => {
    if(event.key === 'Escape' && toolbox.open){event.preventDefault();event.stopPropagation();closeTools(true);}
  });
  const outsideTools = (e:Event) => {
    if(e.target instanceof Node && !toolbox.contains(e.target))closeTools();
  };
  document.addEventListener('pointerdown',outsideTools);
  document.addEventListener('focusin',outsideTools);
  const dock = el("div", "ma-map-dock");
  const drawer = el("section", "ma-search-drawer");
  drawer.id="camera-finder";
  drawer.hidden = true;
  drawer.setAttribute("aria-label", "搜尋與鏡頭清單");
  const drawerHeader = el("div", "ma-drawer-header");
  const drawerTitle = el("h2", "", "尋找一個地方");
  drawerTitle.tabIndex = -1;
  drawerHeader.append(drawerTitle);
  const closeDrawer = button("關閉清單", "ma-text-button");
  drawerHeader.append(closeDrawer);
  const searchForm = el("form", "ma-search-form");
  const searchLabel = el("label", "ma-search-label", "地點、縣名或鏡頭名稱");
  const input = el("input", "ma-search-input");
  input.type = "search";
  input.placeholder = pref ? `只搜尋${pref.zh}鏡頭` : "例如：東京都、富士山、淺草";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "搜尋地點、縣名、鏡頭名稱");
  searchLabel.append(input);
  const clearSearch = button("清除", "ma-text-button");
  searchForm.append(searchLabel, clearSearch);
  const resultSummary = el("p", "ma-result-summary");
  resultSummary.setAttribute("aria-live", "polite");
  const results = el("div", "ma-search-results");
  drawer.append(drawerHeader, searchForm, resultSummary, results);
  const card = el("section", "ma-camera-card");
  card.hidden = true;
  card.setAttribute("aria-label", "選取的鏡頭");
  // A native top-layer sheet keeps the list inside even a short embedded Preview.
  // https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal
  const sheet = el("dialog", "ma-panel-host");
  const groupPanel = el("section", "ma-cluster-panel");
  groupPanel.hidden = true;
  groupPanel.setAttribute("aria-label", "本組鏡頭與預覽");
  dock.append(drawer, card, groupPanel, sheet);
  const mapBasemapLabel=el('label','ma-map-basemap-control');
  const mapBasemapSelect=el('select','ma-map-basemap-select');
  mapBasemapSelect.setAttribute('aria-label','選擇地圖底圖');mapBasemapSelect.title='選擇地圖底圖';
  for(const [value,text] of [['streets','道路地圖'],['minimal','OpenFreeMap Positron（道路／地名）'],['prefectures','都道府縣色塊']] as const){const option=el('option','',text);option.value=value;mapBasemapSelect.append(option);}
  mapBasemapLabel.append(mapBasemapSelect);
  const mapFullscreen=button('', 'ma-map-fullscreen');mapFullscreen.dataset.iconOnly='true';mapFullscreen.setAttribute('aria-label','全螢幕');mapFullscreen.setAttribute('aria-pressed','false');mapFullscreen.title='全螢幕';
  mapFullscreen.innerHTML='<svg class="ma-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="ma-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0v5h5M21 21l-6-6m0 5v-5h5"/></svg>';
  const mapRefresh=createAtlasMapRefreshButton();
  const mapScrollRailLeft=el('div','ma-map-scroll-rail ma-map-scroll-rail-left atlas-map-scroll-rail');
  const mapScrollRailRight=el('div','ma-map-scroll-rail ma-map-scroll-rail-right atlas-map-scroll-rail');
  mapScrollRailLeft.setAttribute('aria-hidden','true');mapScrollRailRight.setAttribute('aria-hidden','true');
  mapStage.append(mapElement, userLocationButton, mapScrollRailLeft, mapScrollRailRight, mapBasemapLabel, mapRefresh, mapFullscreen, mapAlert);
  page.append(controls, mapStage, dock);
  root.replaceChildren(page);
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const resetParams=directoryContext(new URLSearchParams(window.location.search));
  if(pref)resetParams.set('pref',pref.code);
  const unbindMapRefresh=bindAtlasMapRefresh(mapRefresh,()=>resetAtlasMapToInitialState(resetParams));

  let alive = true;
  let map: L.Map | null = null;
  let boundaryRequest: AbortController | null = null;
  let markerLayer: L.LayerGroup | null = null;
  let basemap: ReturnType<typeof mountCameraBasemap> | null = null;
  let stopMapFullscreen=()=>{};
  let stopUserLocation=()=>{};
  let stopCameraDetail: (() => void) | undefined;
  let detailLoadFrame = 0;
  let detailLoadScheduled = false;
  let selected: Camera | null = null;
  let query = new URLSearchParams(window.location.search).get("q") ?? "";
  input.value = query;
  let visibleCameras: Camera[] = [];
  let visibleDoors: MapDoor[] = [];
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let mediaCleanup: (() => void) | null = null;
  let imageVisibility: (() => void) | null = null;
  let resizeFrame = 0;
  let revealFrame = 0;
  let markerLabelFrame = 0;
  let markerMountFrame = 0;
  let markerMountIdle = false;
  let markerMountToken = 0;
  let freeExploreRefreshFrame = 0;
  let activePlaceLabels: HTMLElement[] = [];
  let labelSizeCache: LabelSizeCache = new WeakMap();
  let activeSelectedMarker: L.Marker | null = null;
  let drawerReturn: HTMLElement = listToggle;
  const markers = new Map<string, L.Marker>();
  const markerCache = new Map<string, { ids: string[]; marker: L.Marker }>();
  const markerMountImmediate = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
  const setMarkerSelectedState = (marker: L.Marker | null | undefined, active: boolean) => {
    const element = marker?.getElement();
    if (!element) return;
    element.classList.toggle("ma-marker-selected", active);
    element.setAttribute("aria-label", `${active ? "已選取：" : "選取位置："}${marker!.options.title}`);
  };
  const syncSelectedMarker = (nextMarker: L.Marker | null) => {
    if (activeSelectedMarker && activeSelectedMarker !== nextMarker) {
      setMarkerSelectedState(activeSelectedMarker, false);
    }
    activeSelectedMarker = nextMarker;
    if (nextMarker) setMarkerSelectedState(nextMarker, true);
  };
  const cancelMarkerMount = () => {
    if (!markerMountFrame) return;
    if (markerMountIdle) (window as Window & { cancelIdleCallback?: (id:number)=>void }).cancelIdleCallback?.(markerMountFrame);
    else cancelAnimationFrame(markerMountFrame);
    markerMountFrame = 0;
    markerMountIdle = false;
  };
  const scheduleMarkerMount = (callback: (deadline?: IdleDeadline) => void) => {
    const idleWindow = window as Window & { requestIdleCallback?: (callback:(deadline: IdleDeadline) => void, options?:{timeout:number})=>number };
    if (idleWindow.requestIdleCallback) {
      markerMountIdle = true;
      markerMountFrame = idleWindow.requestIdleCallback(callback, { timeout: 120 });
    } else {
      markerMountIdle = false;
      markerMountFrame = requestAnimationFrame(() => callback());
    }
  };
  let resultLimit = 80;
  let groupMembers: Camera[] = [];
  let groupReturn: { opener: HTMLElement; center: L.LatLng; zoom: number; x: number; y: number } | null = null;
  let locationMarker: L.Marker | null = null;
  let locationReturn: { row: HTMLElement; scroll: number; sheetScroll: number } | null = null;
  const locationControls = el('section', 'ma-location-controls');
  locationControls.hidden = true;
  locationControls.setAttribute('aria-label', '地點標示與返回本組鏡頭');
  const locationLabel = el('p');
  locationLabel.setAttribute('role', 'status');
  const locationActions = el('div', 'ma-location-controls-actions');
  const returnLocation = button('', 'ma-button ma-location-return');
  const clearLocation = button('清除標示・返回地圖', 'ma-text-button ma-location-clear');
  locationActions.append(returnLocation, clearLocation);
  locationControls.append(locationLabel, locationActions);
  page.append(locationControls);
  const globalLocations = new Map<string, { latitude:number; longitude:number }>();
  for (const camera of catalog.cameras) if (isMappableCamera(camera)) {
    const key = `${camera.latitude},${camera.longitude}`;
    if (!globalLocations.has(key)) globalLocations.set(key, { latitude:camera.latitude, longitude:camera.longitude });
  }
  const locationNumbers = new Map(Array.from(globalLocations.entries())
    .sort(([, a], [, b]) => a.latitude - b.latitude || a.longitude - b.longitude)
    .map(([key], index) => [key, String(index + 1).padStart(3, '0')]));
  const exploreCameras = clusterCameras(catalog.cameras).filter(isMappableCamera);
  const regionCameras = exploreCameras.filter((camera) => region === "all" || camera.regionId === region);
  const allCameras = regionCameras.filter((camera) => !pref
    || (camera.prefectureJa === pref.ja && camera.regionId === pref.regionId));
  const prefByCode = new Map(PREFECTURES.map(item => [item.code, item]));
  const prefCodeByRegionAndJa = new Map(PREFECTURES.map(item => [`${item.regionId}\0${item.ja}`, item.code]));
  const prefectureCameraCounts = new Map<string, number>();
  for (const camera of exploreCameras) {
    const code = prefCodeByRegionAndJa.get(`${camera.regionId}\0${camera.prefectureJa}`);
    if (code) prefectureCameraCounts.set(code, (prefectureCameraCounts.get(code) ?? 0) + 1);
  }
  const prefecturePicker = bindPrefecturePicker(prefecturePickerHost, code => {
    const next = prefByCode.get(code);
    if (next) window.location.assign(new URL(mapRouteHref(next.regionId, next), window.location.origin).href);
  });
  const prefecturePickerToggle = prefecturePickerHost.querySelector<HTMLButtonElement>(".pa-picker-toggle")!;
  for (const option of Array.from(prefecturePickerHost.querySelectorAll<HTMLButtonElement>("[data-pref-code]"))) {
    const selectedPref = option.dataset.prefCode ? prefByCode.get(option.dataset.prefCode) : undefined;
    if (!selectedPref) continue;
    const cameraCount = prefectureCameraCounts.get(selectedPref.code) ?? 0;
    option.append(el("span", "ma-pref-camera-count", String(cameraCount)));
    option.setAttribute("aria-label", `${selectedPref.zh}，${cameraCount} 個鏡頭`);
  }
  prefecturePicker.setCurrent(pref?.code ?? null);
  prefecturePickerToggle.replaceChildren(document.createRange().createContextualFragment(icon('video',20)),
    el("span", "ma-prefecture-picker-label", pref?.zh ?? "LIVE CAM"), liveCamTotal);
  prefecturePickerToggle.title = "按都道府縣篩選鏡頭";
  let freeExplore = region === "all";
  const resource = pref && !allCameras.length ? getPrefectureResource(pref.code) : undefined;
  // Regional/national doors have no prefecture identity; never relabel them.
  const allDoors: MapDoor[] = pref ? (resource && safeExternalUrl(resource.url) ? [{
    id: `prefecture-${pref.code}`, name: resource.name, provider: resource.provider,
    pageUrl: resource.url, note: resource.note, regionId: pref.regionId, category: "other", hidden: false,
  }] : []) : catalog.doors.filter((door) => !door.hidden && (region === "all" || door.regionId === "all" || door.regionId === region));
  // A unified single-prefecture region must not strand its regional index.
  // Keep it separate: these sources are not county cameras or county websites.
  const regionalSources = pref && singleRegionPrefecture(region)?.code === pref.code
    ? catalog.doors.filter(door => !door.hidden && door.regionId === region && safeExternalUrl(door.pageUrl)) : [];
  const cameraSearchText = new Map(exploreCameras.map(camera => [camera.id,
    normalized([camera.place, camera.prefectureJa, camera.prefectureZh, camera.name, camera.provider].join(" "))]));
  const doorSearchText = new Map(allDoors.map(door => {
    const regionName = REGIONS.find(item => item.id === door.regionId)?.label ?? "全國";
    return [door.id, normalized([door.name, door.provider, door.note, regionName].join(" "))] as const;
  }));
  if (pref && !allCameras.length) {
    const empty = el("aside", "ma-prefecture-empty");
    empty.setAttribute("aria-label", `${pref.zh}鏡頭狀態`);
    empty.append(el("p", "", `${pref.zh}：0 個有座標鏡頭。`));
    if (allDoors[0]) empty.append(externalLink(allDoors[0].name, allDoors[0].pageUrl));
    else empty.append(el("p", "", "目前沒有可用官方入口。"));
    dock.prepend(empty);
  }

  function fitArea(): void {
    if (!map) return;
    if (pref) {
      // Includes remote islands. Never infer administrative territory from a
      // fixed-location marker, filtered list, or inset from the schematic prefecture atlas.
      map.fitBounds(liveBoundaryBounds(pref.code), {
        paddingTopLeft: [18, 18], paddingBottomRight: [18, 26], animate: false,
      });
    } else map.fitBounds(boundsFor(region), {
      paddingTopLeft: [64, 24], paddingBottomRight: [24, 56], animate: false,
    });
  }
  function loadBoundary(): void {
    if(!pref || !map || boundaryRequest)return;
    const controller=new AbortController(), targetMap=map;
    boundaryRequest=controller;
    boundaryNote.textContent="行政界線";boundaryNote.dataset.state="visible";
    retryBoundary.hidden=true;
    fetchLiveBoundary(pref.code,controller.signal).then(feature=>{
      if(!alive || controller.signal.aborted || map!==targetMap)return;
      // No camera movement on load: a user may have zoomed or followed a deep link.
      addLiveBoundary(targetMap,feature);
      basemap?.setSelectedDetail(true);
      boundaryNote.dataset.state="visible";boundaryNote.textContent="行政界線";
    }).catch(()=>{
      if(!alive || controller.signal.aborted || map!==targetMap)return;
      basemap?.setSelectedDetail(false);
      boundaryNote.dataset.state="visible";boundaryNote.textContent="行政界線（簡化）";
      retryBoundary.title="較細緻的縣界未能載入，簡圖及鏡頭位置仍可使用";
      retryBoundary.hidden=false;
    }).finally(()=>{if(boundaryRequest===controller)boundaryRequest=null;});
  }
  // Detailed boundary geometry is useful after the map is visible, but it is
  // not needed to paint the first map or create the camera markers. Let those
  // interactions get the first turn on the main thread.
  let boundaryLoadTimer: ReturnType<typeof setTimeout> | null = null;
  function scheduleBoundaryLoad(): void {
    if (!pref || !map || boundaryRequest || boundaryLoadTimer !== null) return;
    boundaryLoadTimer = setTimeout(() => {
      boundaryLoadTimer = null;
      if (alive) loadBoundary();
    }, 120);
  }
  retryBoundary.addEventListener("click",loadBoundary);

  let lastAvailableHeight = "";
  let lastControlsHeight = "";
  let lastDockHeight = "";
  function sizePage(): void {
    if (!alive) return;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const rootTop = root.getBoundingClientRect().top;
    const controlsHeight = controls.getBoundingClientRect().height;
    const dockHeight = dock.getBoundingClientRect().height;
    const nextAvailable = `${Math.max(1, viewportHeight - Math.max(0, rootTop))}px`;
    const nextControls = `${controlsHeight}px`;
    const nextDock = `${dockHeight}px`;
    let dimensionsChanged = false;
    if (nextAvailable !== lastAvailableHeight) {
      lastAvailableHeight = nextAvailable;
      page.style.setProperty("--ma-available-height", nextAvailable);
      dimensionsChanged = true;
    }
    if (nextControls !== lastControlsHeight) {
      lastControlsHeight = nextControls;
      page.style.setProperty("--ma-controls-height", nextControls);
      dimensionsChanged = true;
    }
    if (nextDock !== lastDockHeight) {
      lastDockHeight = nextDock;
      page.style.setProperty("--ma-dock-height", nextDock);
      dimensionsChanged = true;
    }
    if (dimensionsChanged) map?.invalidateSize({ pan: false });
  }
  function scheduleSize(): void {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(sizePage);
  }
  function loadCameraDetailAtCloseZoom(): void {
    if (detailLoadScheduled || !map || !basemap || map.getZoom() < 10) return;
    detailLoadScheduled = true;
    detailLoadFrame = requestAnimationFrame(() => {
      detailLoadFrame = 0;
      void import("./camera-detail").then(({ watchCameraDetail }) => {
        if (!alive || !map || !basemap) return;
        stopCameraDetail = watchCameraDetail(map, pref?.code, basemap.setContextGeometry);
      }).catch(() => { /* Simplified geometry remains a valid fallback. */ });
    });
  }
  function enableFreeExplore(code?: string): void {
    if (!pref || freeExplore || (code && code === pref.code)) return;
    if (selected) clearSelection();
    freeExplore = true;
    title.textContent = "日本地圖";
    boundaryNote.textContent = "自由探索";
    boundaryNote.dataset.state = "visible";
    if (code && map) map.fitBounds(liveBoundaryBounds(code), {
      paddingTopLeft: [18, 18], paddingBottomRight: [18, 26], animate: false,
    });
    refresh();
  }
  function showSmallSheet(panel: HTMLElement):boolean {
    if (!window.matchMedia?.("(max-width: 760px)").matches || typeof sheet.showModal !== "function")return false;
    sheet.setAttribute("aria-label", panel === drawer ? "大字鏡頭清單" : panel === groupPanel ? "本組鏡頭與預覽" : "鏡頭資料");
    if (!sheet.open) {sheet.append(drawer, card, groupPanel);sheet.showModal();}
    sheet.scrollTop = 0;
    return true;
  }
  function closeSmallSheet():void {
    if (!sheet.open) return;
    sheet.close();
    dock.insertBefore(drawer,sheet);
    dock.insertBefore(card,sheet);
    dock.insertBefore(groupPanel,sheet);
  }
  function reveal(element: HTMLElement, panel?: HTMLElement): void {
    if (panel && showSmallSheet(panel)) {cancelAnimationFrame(revealFrame);element.focus({preventScroll:true});return;}
    sizePage();
    element.focus({ preventScroll: true });
    cancelAnimationFrame(revealFrame);
    if (panel) {
      // Let the resized page and scrollable panel lay out before positioning it.
      revealFrame = requestAnimationFrame(() => {
        if (!alive || !panel.isConnected || panel.hidden) return;
        sizePage();
        panel.scrollIntoView?.({ block: "start", inline: "nearest", behavior: "instant" });
      });
    } else element.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "instant" });
  }
  function clearLocationHighlight(): void {
    locationMarker?.remove();
    locationMarker = null;
    locationReturn = null;
    locationControls.hidden = true;
  }
  function showGroupLocation(location: VerifiedLocation, row: HTMLElement): void {
    if (!map || !groupReturn) return;
    locationReturn = { row, scroll: groupPanel.scrollTop, sheetScroll: sheet.scrollTop };
    cancelAnimationFrame(revealFrame);
    groupPanel.hidden = true;
    closeSmallSheet();
    locationMarker?.remove();
    locationMarker = highlightVerifiedLocation(map, location);
    locationLabel.textContent = `地點：${location.label}（非鏡頭安裝位置）`;
    returnLocation.textContent = `返回此座標 ${groupMembers.length} 個鏡頭`;
    locationControls.hidden = false;
    sizePage();
    // Only this explicit row action moves the map; opening a same-coordinate member list does not.
    map.setView([location.latitude, location.longitude], map.getZoom(), { animate: false });
    returnLocation.focus({ preventScroll: true });
  }
  function returnToLocationGroup(): void {
    const previous = locationReturn, viewport = groupReturn;
    if (!previous || !viewport || !map) return;
    clearLocationHighlight();
    groupPanel.hidden = false;
    showSmallSheet(groupPanel);
    sizePage();
    // Same-zoom setView otherwise pans by rounded pixels, which can drift the
    // original viewport at fractional fitBounds zooms. Reset the native view.
    const restoreView = { animate: false, reset: true };
    map.setView(viewport.center, viewport.zoom, restoreView);
    groupPanel.scrollTop = previous.scroll;
    sheet.scrollTop = previous.sheetScroll;
    previous.row.querySelector<HTMLElement>('.ma-location-button')?.focus({ preventScroll: true });
    window.scrollTo?.(viewport.x, viewport.y);
    revealFrame = requestAnimationFrame(() => {
      if (!alive || groupPanel.hidden) return;
      groupPanel.scrollTop = previous.scroll;
      sheet.scrollTop = previous.sheetScroll;
      window.scrollTo?.(viewport.x, viewport.y);
    });
  }
  returnLocation.addEventListener('click', returnToLocationGroup);
  clearLocation.addEventListener('click', () => closeGroup());
  page.addEventListener('keydown', event => {
    if (event.key === 'Escape' && locationReturn) {
      event.preventDefault(); event.stopPropagation(); returnToLocationGroup();
    }
  });
  function closeGroup(restore = true): void {
    if (!groupReturn) { clearLocationHighlight(); return; }
    const previous = groupReturn, first = groupMembers[0];
    clearLocationHighlight();
    groupPanel.querySelectorAll('img').forEach(image => image.removeAttribute('src'));
    groupPanel.replaceChildren();
    groupPanel.hidden = true;
    groupMembers = [];
    groupReturn = null;
    closeSmallSheet();
    cancelAnimationFrame(revealFrame);
    sizePage();
    if (restore && previous && map) {
      if (map.project(map.getCenter(), previous.zoom).distanceTo(map.project(previous.center, previous.zoom)) >= 1 || map.getZoom() !== previous.zoom) {
        const restoreView = { animate: false, reset: true };
        map.setView(previous.center, previous.zoom, restoreView);
      }
      const marker = first && markers.get(first.id);
      const target = previous.opener.isConnected ? previous.opener : marker?.getElement() ?? mapElement;
      target.tabIndex = 0;
      target.focus({ preventScroll: true });
      window.scrollTo?.(previous.x, previous.y);
    }
    scheduleSize();
  }
  function openGroup(cameras: Camera[], opener?: HTMLElement): void {
    if (!map || cameras.length < 2) return;
    closeGroup(false);
    groupReturn = { opener: opener ?? mapElement, center: map.getCenter(), zoom: map.getZoom(), x: window.scrollX, y: window.scrollY };
    selected = null;
    updateUrl(null);
    rememberSelection(null);
    syncSelectedMarker(null);
    stopMedia();
    card.hidden = true;
    drawer.hidden = true;
    results.replaceChildren();
    listToggle.setAttribute('aria-expanded', 'false');
    closeTools();
    groupMembers = cameras;
    groupPanel.hidden = false;
    const header = el('div', 'ma-cluster-header');
    const locationKey = `${cameras[0].latitude},${cameras[0].longitude}`;
    const number = locationNumbers.get(locationKey) ?? '000';
    const title = el('h2', 'ma-cluster-title', `#${number} · 此座標 ${cameras.length} 個鏡頭`);
    title.tabIndex = -1;
    const close = button('返回地圖', 'ma-text-button');
    close.addEventListener('click', () => closeGroup());
    header.append(title, close);
    const note = el('p', 'ma-cluster-note', '預覽及參考相，非連續直播。載入來源圖片會向來源傳送 IP；本地參考相不會。');
    const list = el('ol', 'ma-cluster-list');
    const pendingImages: (() => void)[] = [];
    const multiPrefecture = new Set(cameras.map(camera => camera.prefectureJa)).size > 1;
    for (const camera of cameras) {
      const row = el('li', 'ma-cluster-row');
      row.dataset.cameraId = camera.id;
      const name = el('h3', 'ma-cluster-name', camera.name);
      name.tabIndex = 0;
      row.append(name);
      const placeCredit = [multiPrefecture ? camera.prefectureZh || camera.prefectureJa : '', cameraPlaceCredit(camera)].filter(Boolean).join(' · ');
      if (placeCredit) row.append(el('p', 'ma-cluster-place', placeCredit));
      let scene: HTMLElement | null = null;
      const showScene = () => {
        scene ??= createCameraScenePhoto(camera);
        if (!scene) return false;
        scene.hidden = false;
        if (!row.contains(scene)) {
          const watch = row.querySelector('.ma-external, .ma-link-unavailable');
          row.insertBefore(scene, watch);
        }
        return true;
      };
      const poster = createClusterYoutubePreview(camera, showScene);
      const media = mediaFor(camera);
      if (poster) row.append(poster);
      else if (media?.kind === 'image') {
        const page = safeExternalUrl(camera.pageUrl);
        const mode = sourceMode(new URL(page ?? media.url).hostname);
        const hasScene = showScene();
        const status = el('p', 'ma-cluster-preview-note', mode === 'official' ? '原站觀看' : '來源圖片待載入');
        status.hidden = hasScene;
        const load = () => {
          const image = el('img', 'ma-cluster-source-image');
          image.alt = `${camera.name}：來源圖片`;
          image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer';
          image.addEventListener('load', () => {
            if (scene) scene.hidden = true;
            status.hidden = false;
            status.textContent = '本次載入的來源圖片 · 拍攝時間以原站為準';
          });
          image.addEventListener('error', () => {
            image.hidden = true;
            status.hidden = showScene();
            status.textContent = '未有合適實景相';
          });
          image.src = media.url;
          row.insertBefore(image, status);
          status.textContent = '正在載入來源圖片…';
        };
        row.append(status);
        if (mode === 'image') load();
        else if (mode !== 'official') pendingImages.push(load);
      } else if (!showScene()) row.append(el('p', 'ma-cluster-preview-note', '未有合適實景相'));
      row.append(externalLink('在原站觀看', officialWatchUrl(camera.embedUrl) ?? camera.pageUrl));
      const location = verifiedLocationFor(camera.id);
      if (location) {
        const locate = button('在地圖標示地點', 'ma-text-button ma-location-button');
        locate.setAttribute('aria-label', `在地圖標示地點：${location.label}；非鏡頭安裝位置`);
        locate.addEventListener('click', () => showGroupLocation(location, row));
        row.append(locate);
      }
      const fullDetails=button('查看完整鏡頭資料','ma-button ma-cluster-detail');
      fullDetails.addEventListener('click',()=>selectCamera(camera,true));
      row.append(fullDetails);
      list.append(row);
    }
    groupPanel.append(header, note);
    if (pendingImages.length) {
      const loadAll = button(`載入本組來源圖片（${pendingImages.length} 個）`, 'ma-button ma-cluster-load-images');
      loadAll.addEventListener('click', () => { pendingImages.forEach(load => load()); loadAll.remove(); });
      groupPanel.append(loadAll);
    }
    groupPanel.append(list);
    groupPanel.scrollTop = 0;
    reveal(title, groupPanel);
    scheduleSize();
  }
  groupPanel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closeGroup(); }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !(event.target instanceof HTMLElement) || !event.target.matches('.ma-cluster-name')) return;
    const names = Array.from(groupPanel.querySelectorAll<HTMLElement>('.ma-cluster-name'));
    const index = names.indexOf(event.target);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? names.length - 1 : Math.max(0, Math.min(names.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
    event.preventDefault(); names[next]?.focus();
  });
  function openDrawer(open: boolean, focus = false, opener?: HTMLElement): void {
    if (open) closeGroup(false);
    if (open && opener) drawerReturn = opener;
    drawer.hidden = !open;
    if (open) card.hidden = true;
    else card.hidden = !selected;
    if (!open && card.hidden) closeSmallSheet();
    listToggle.setAttribute("aria-expanded", String(open));
    if(open) closeTools();
    renderResults();
    imageVisibility?.();
    if (open) {
      drawer.scrollTop = 0;
      reveal(drawerTitle, drawer);
      if (focus) input.focus({ preventScroll: true });
    }
    scheduleSize();
  }
  function updateUrl(id: string | null): void {
    const url = new URL(window.location.href);
    const parts = appPathname(url.pathname).split('/').filter(Boolean);
    // Selection changes are not navigation: preserve an equivalent path and its trailing slash.
    if (parts.length !== 2 || parts[0] !== 'map' || parts[1] !== region) {
      url.pathname = `${import.meta.env.BASE_URL}map/${region}`;
    }
    url.hash = "";
    if (pref && (!id || allCameras.some((camera) => camera.id === id))) url.searchParams.set("pref", pref.code);
    else url.searchParams.delete("pref");
    if (id) url.searchParams.set("camera", id);
    else url.searchParams.delete("camera");
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }
  function stopMedia(): void {
    mediaCleanup?.();
    mediaCleanup = null;
    imageVisibility = null;
    // Removing an iframe terminates its playback; removing images stops refreshes.
    card.replaceChildren();
  }
  function clearSelection(syncUrl = true): void {
    selected = null;
    closeSmallSheet();
    stopMedia();
    card.hidden = true;
    syncSelectedMarker(null);
    if (syncUrl) updateUrl(null);
    rememberSelection(null);
    refreshPlaceLabels();
    scheduleSize();
    reveal(drawerReturn);
  }
  function markerIcon(camera: Camera, number: string): L.DivIcon {
    return L.divIcon({
      className: `ma-camera-marker ma-marker-${camera.kind}`,
      html: `<span class="ma-marker-content"><span class="ma-marker-dot"><span>${escapeHtml(number)}</span></span><span class="ma-marker-place-label" aria-hidden="true">${escapeHtml(camera.place||camera.name)}</span></span>`,
      iconSize: [38, 38], iconAnchor: [19, 19],
    });
  }
  function refreshPlaceLabels():void{
    if(!map||!alive)return;
    if(markerLabelFrame)cancelAnimationFrame(markerLabelFrame);
    markerLabelFrame=requestAnimationFrame(()=>{
      markerLabelFrame=0;if(!map||!alive)return;
      const selectedMarker=selected?markers.get(selected.id):undefined;
      const showAll=map!.getZoom()>=9;
      if(!showAll&&!selectedMarker){
        for(const label of activePlaceLabels)label.classList.remove("is-visible","is-top","is-right","is-left","is-bottom");
        activePlaceLabels=[];
        return;
      }
      const viewport=mapElement.getBoundingClientRect();
      const viewBounds=showAll&&typeof map!.getBounds==="function"?map!.getBounds().pad(0.15):null;
      const unique=showAll?[...new Set(markers.values())]:[selectedMarker!];
      const labelById=new Map<string,HTMLElement>();
      const candidates:PlaceLabelCandidate[]=[];
      const entriesToMeasure:Array<{id:string;isSelected:boolean;element:HTMLElement;label:HTMLElement;marker:L.Marker}>=[];
      let index=0;
      for(const marker of unique){
        const isSelected=marker===selectedMarker;
        if(!isSelected&&viewBounds&&!viewBounds.contains(marker.getLatLng())){index++;continue;}
        const element=marker.getElement();
        const label=element?getCachedMarkerLabel(element,".ma-marker-place-label"):null;
        if(!element||!label){index++;continue;}
        const id=String((marker as L.Marker&{locationNumber?:string}).locationNumber??index++);
        entriesToMeasure.push({id,isSelected,element,label,marker});
      }
      primeLabelSizes(entriesToMeasure.map(item=>item.label),labelSizeCache);
      for(const {id,isSelected,element,label,marker} of entriesToMeasure){
        labelById.set(id,label);
        const measured=measureMarkerAndLabel(map!,viewport,element,label,labelSizeCache,38,38,19,19);
        candidates.push({id,selected:isSelected,pin:measured.pin,label:measured.label});
      }
      const rect=(element:Element|null):LabelRect|null=>{if(!element)return null;const r=element.getBoundingClientRect();return r.width&&r.height?{left:r.left,top:r.top,right:r.right,bottom:r.bottom}:null;};
      const obstacles=candidates.length?Array.from(mapElement.querySelectorAll<HTMLElement>(".leaflet-control")).map(rect).filter((item):item is LabelRect=>Boolean(item)):[];
      if(candidates.length&&!mapAlert.hidden){const alertRect=rect(mapAlert);if(alertRect)obstacles.push(alertRect);}
      const placements=visiblePlaceLabels(candidates,{left:viewport.left,top:viewport.top,right:viewport.right,bottom:viewport.bottom},obstacles);
      for(const label of activePlaceLabels)label.classList.remove("is-visible","is-top","is-right","is-left","is-bottom");
      const nextActive:HTMLElement[]=[];
      for(const [id,side] of placements){
        const label=labelById.get(id);if(!label)continue;
        label.classList.add("is-visible",`is-${side}`);
        nextActive.push(label);
      }
      activePlaceLabels=nextActive;
    });
  }
  function markerSummary(camera:Camera,number:string,members:Camera[],openDetails:()=>void):HTMLElement{
    const summary=el('article','ma-pin-summary');
    const pinTopline=el('div','ma-pin-topline');pinTopline.append(el('p','ma-pin-number',`#${number} · LIVE CAM`));
    const thumbnail=cameraPopupThumbnail(camera);
    summary.append(pinTopline);
    const heading=el('div','ma-pin-heading'),copy=el('div','ma-pin-heading-copy');
    if(thumbnail){
      heading.classList.add('has-thumbnail');
      const image=el('img','ma-pin-thumbnail');if(thumbnail.src)image.src=thumbnail.src;image.alt=thumbnail.alt;image.width=56;image.height=42;image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';
      image.addEventListener('error',()=>{image.remove();heading.classList.remove('has-thumbnail');},{once:true});heading.append(image);
      if(thumbnail.needsYoutubePoster)void import('./youtube-poster').then(({youtubePosterUrl})=>{
        if(!image.isConnected)return;
        const src=youtubePosterUrl(camera,'list');if(src)image.src=src;else{image.remove();heading.classList.remove('has-thumbnail');}
      }).catch(()=>{image.remove();heading.classList.remove('has-thumbnail');});
    }
    copy.append(el('h3','ma-pin-place',camera.place||camera.name));
    if(camera.name!==camera.place)copy.append(el('p','ma-pin-camera-name',camera.name));
    heading.append(copy);summary.append(heading);
    summary.append(el('p','ma-pin-meta',members.length>1?`此固定座標有 ${members.length} 個鏡頭`:`${camera.prefectureZh} · ${categories[camera.category]} · ${kindNames[camera.kind]}`));
    if(members.length===1)summary.append(el('p','ma-pin-provider',`提供機構：${camera.provider.trim()||'來源未提供'}`));
    const action=button(members.length>1?'選擇同座標鏡頭':'查看完整鏡頭資料','ma-button ma-pin-open-details');
    action.addEventListener('click',event=>{event.stopPropagation();openDetails();});summary.append(action);
    return summary;
  }
  function recenterSelectedCamera():void{
    if(!map||!selected)return;
    map.closePopup();map.setView([selected.latitude,selected.longitude],map.getZoom(),{animate:false});
  }
  const onPopupCloseButton=(event:MouseEvent)=>{const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;event.preventDefault();event.stopPropagation();map?.closePopup();window.requestAnimationFrame(recenterSelectedCamera);};
  mapElement.addEventListener('click',onPopupCloseButton,true);
  function returnToCameraPin(camera:Camera):void{
    if(!map)return;
    closeGroup(false);stopMedia();selected=camera;updateUrl(camera.id);rememberSelection(camera.id);
    card.hidden=true;drawer.hidden=true;listToggle.setAttribute('aria-expanded','false');closeSmallSheet();
    const marker=markers.get(camera.id) ?? null;
    syncSelectedMarker(marker);
    marker?.closePopup();
    sizePage();
    const targetMap=map,center=L.latLng(camera.latitude,camera.longitude),zoom=Math.max(targetMap.getZoom(),14);
    cancelAnimationFrame(revealFrame);
    revealFrame=requestAnimationFrame(()=>{
      if(!alive||map!==targetMap)return;
      sizePage();
      // Restore the exact source coordinate after the detail panel/sheet has
      // left layout. Do not reopen the auto-panning summary popup here.
      targetMap.setView(center,zoom,{animate:false});
      marker?.getElement()?.focus({preventScroll:true});
    });
    renderResults();scheduleSize();
  }
  function selectCamera(camera: Camera, locate = true, syncUrl = true, showDetails = true): void {
    if (!alive || !visibleCameras.some((item) => item.id === camera.id)) return;
    closeGroup(false);
    selected = camera;
    if (syncUrl) updateUrl(camera.id);
    rememberSelection(camera.id);
    drawer.hidden = true;
    const selectedMarker = markers.get(camera.id) ?? null;
    syncSelectedMarker(selectedMarker);
    if(showDetails){
      renderCard(camera);openDrawer(false);card.scrollTop=0;
      const cardTitle=card.querySelector<HTMLElement>(".ma-card-title");if(cardTitle)reveal(cardTitle,card);
    }else{
      stopMedia();card.hidden=true;drawer.hidden=true;listToggle.setAttribute('aria-expanded','false');closeSmallSheet();
    }
    if (locate && map) {
      const marker = markers.get(camera.id);
      if (marker) {
        const activeMap = map;
        // The numbered marker is anchored to this source coordinate; no dynamic
        // cluster centroid or zoom-dependent relocation is involved.
        sizePage();
        activeMap.setView([camera.latitude, camera.longitude], Math.max(activeMap.getZoom(), 14), { animate: false });
        marker.getElement()?.classList.add("ma-marker-selected");
        scheduleSize();
      } else if (freeExplore) {
        const activeMap = map;
        activeMap.setView([camera.latitude, camera.longitude], Math.max(activeMap.getZoom(), 14), { animate: false });
        refresh(true);
      }
    }
    renderResults();
  }

  function renderCard(camera: Camera): void {
    stopMedia();
    card.hidden = false;
    const header = el("div", "ma-card-header");
    const headings = el("div", "ma-card-headings");
    const number = locationNumbers.get(`${camera.latitude},${camera.longitude}`) ?? '000';
    const title = el("h2", "ma-card-title", `#${number} · ${camera.place || camera.name}`);
    title.tabIndex = -1;
    headings.append(title);
    const actions=el('div','ma-card-actions');
    const backToMap=button(`返回地圖上的 #${number}`,'ma-button ma-card-return-map');
    backToMap.addEventListener('click',()=>returnToCameraPin(camera));
    actions.append(backToMap);
    const close = button("關閉", "ma-text-button");
    close.addEventListener("click", () => clearSelection());
    actions.append(close);header.append(headings,actions);
    const body = el("div", "ma-card-body");
    const info = el("div", "ma-card-info");
    const metadata = el("details", "ma-secondary-details ma-camera-metadata");
    metadata.append(el("summary", "", "鏡頭資料與街景"),
      el("p", "ma-eyebrow", `${camera.prefectureZh} / ${categories[camera.category]} / ${kindNames[camera.kind]}`),
      el("p", "ma-camera-name", camera.name));
    const provider = camera.provider.trim() || "來源未提供機構名稱";
    metadata.append(el("p", "ma-provider", `提供機構：${provider}`));
    const safePage = safeExternalUrl(camera.pageUrl);
    metadata.append(el("p", "ma-source-host", `來源：${safePage ? new URL(safePage).hostname : "網址不可用"}`));
    const links = el("div", "ma-card-links");
    links.append(externalLink("開啟原站", camera.pageUrl));
    const pano = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(`${camera.latitude},${camera.longitude}`)}`;
    links.append(externalLink("附近 360° 街景", pano));
    const locationDetails = el("details", "ma-secondary-details");
    locationDetails.append(el("summary", "", "座標與街景說明"),
      el("p", "ma-coordinate", `來源座標 ${camera.latitude}, ${camera.longitude}（非裝置 GPS）`),
      el("p", "ma-disclaimer", "Google 街景不是直播，可能沒有覆蓋；來源座標不保證就是鏡頭的精確位置。"));
    metadata.append(links, locationDetails);
    info.append(metadata);
    const colocated = visibleCameras.filter((item) => item.latitude === camera.latitude && item.longitude === camera.longitude);
    if (colocated.length > 1) {
      const label = el("label", "ma-colocated-label", `同一來源座標有 ${colocated.length} 個鏡頭`);
      const select = el("select", "ma-colocated-select");
      select.setAttribute("aria-label", "切換同一座標的鏡頭");
      for (const item of colocated) {
        const option = el("option", "", item.name);
        option.value = item.id;
        select.append(option);
      }
      select.value = camera.id;
      select.addEventListener("change", () => {
        const next = colocated.find((item) => item.id === select.value);
        if (next) selectCamera(next, false);
      });
      label.append(select);
      metadata.append(label);
    }
    const preview = el("div", "ma-media-area");
    const media = mediaFor(camera);
    const youtube = media?.kind === "video" ? officialWatchUrl(media.url) : null;
    card.classList.toggle("ma-camera-card-youtube", Boolean(youtube));
    const host = !youtube ? (safePage ? new URL(safePage).hostname : media ? new URL(media.url).hostname : null) : null;
    const mode = host ? sourceMode(host) : "ask";
    card.classList.remove("ma-camera-card-scene");
    let scene: HTMLElement | null = null;
    const showScene = () => {
      scene ??= createCameraScenePhoto(camera);
      if (!scene) return false;
      scene.hidden = false;
      if (!preview.contains(scene)) preview.prepend(scene);
      card.classList.add("ma-camera-card-scene");
      scheduleSize();
      return true;
    };
    if (!youtube) showScene();
    const sourceChoice = () => {
      const choice = el("div", "ma-source-choice");
      if (!host) return choice;
      const privacyDetails = el("details", "ma-secondary-details ma-viewing-preferences");
      privacyDetails.append(el("summary", "", "觀看選擇與記憶"),
        el("p", "ma-disclaimer", `只在本機記錄來源 ${host} 的主機名稱與觀看模式，不保存完整網址、密碼、Cookie 或 token。下次選到此來源才會連線，背景、清單與其他來源不會自動載入。`));
      if (media?.kind === "image") privacyDetails.append(el("p", "ma-disclaimer", `載入圖片會連線至 ${new URL(media.url).hostname}；不代替原站登入，也不保證可沿用登入觀看此圖片。`));
      privacyDetails.append(el("p", "ma-disclaimer", "原站已有的有效登入可由瀏覽器沿用；不需要、也不提供 iframe 登入。圖片仍可能受原站限制，登入是否有效以原站為準。"));
      choice.append(privacyDetails);
      const note = el("span", "ma-source-note");
      note.setAttribute("role", "status");
      const save = (next: "ask" | "image" | "official") => {
        if (!setSourceMode(host, next)) { note.textContent = "瀏覽器無法儲存此偏好；本次仍可使用原站或手動載入。"; return; }
        if (alive && selected?.id === camera.id) { renderCard(camera); renderResults(); }
      };
      if (media?.kind === "image" && mode !== "image") {
        const remember = button("記住此來源，下次自動載入", "ma-text-button ma-source-remember-image");
        remember.addEventListener("click", () => save("image"));
        privacyDetails.append(remember);
      }
      if (safePage && mode !== "official") {
        const official = externalLink("記住此來源，改用原站觀看", safePage);
        official.classList.add("ma-source-remember-official");
        official.addEventListener("click", () => save("official"));
        privacyDetails.append(official);
      }
      if (mode !== "ask") {
        privacyDetails.append(el("p", "ma-disclaimer", mode === "image" ? "已記住：選取此來源時自動載入圖片。" : "已記住：使用原站連結；不會自動開啟新分頁。"));
        const reset = button("取消此來源記憶", "ma-text-button ma-source-reset");
        reset.addEventListener("click", () => save("ask"));
        privacyDetails.append(reset);
      }
      privacyDetails.append(note);
      return choice;
    };
    const detailPoster = () => {
      const poster = mapPoster(camera, "detail");
      const label = poster?.querySelector<HTMLElement>(".ma-map-poster-label");
      if (label) {
        label.textContent = "非即時封面";
        label.append(el("span", "ma-priority-sr-only", "YouTube 影片封面 · 非即時畫面"));
      }
      poster?.addEventListener('youtube-poster-unavailable', () => {
        if (alive && selected?.id === camera.id && showScene()) poster.hidden = true;
      }, { once: true });
      return poster;
    };
    const newYouTubeChoice = () => {
      const choice = youtubeChoice(youtube!, () => {
        if (alive && selected?.id === camera.id) { renderCard(camera); renderResults(); }
      });
      const preferences = el("details", "ma-secondary-details ma-viewing-preferences");
      preferences.append(el("summary", "", "觀看選擇與記憶"));
      // A remembered official link remains a primary, native user-initiated action.
      const direct = choice.querySelector<HTMLAnchorElement>("a.ma-yt-direct");
      for (const child of Array.from(choice.childNodes)) {
        if (child !== direct) preferences.append(child);
      }
      choice.append(preferences);
      return choice;
    };
    if (youtube && prefersOfficialYoutube()) {
      const direct = el("div", "ma-media-consent");
      const choice = newYouTubeChoice();
      const watch = choice.querySelector<HTMLAnchorElement>("a.ma-yt-direct");
      const poster = detailPoster();
      if (watch && poster) {
        watch.classList.add("ma-map-poster-action");
        watch.append(poster);
        watch.setAttribute("aria-label", `${camera.place || camera.name}：YouTube 影片封面，非即時畫面；直接在 YouTube 觀看，在新分頁開啟`);
      }
      direct.append(choice, el("p", "ma-disclaimer", "在新分頁開啟 YouTube，不會自動播放或開啟。"));
      preview.append(direct);
    } else if (!youtube && mode === "official") {
      const watch = externalLink("前往來源頁面", camera.pageUrl);
      watch.classList.add("ma-primary-watch");
      const poster = !scene ? detailPoster() : null;
      if (poster) preview.append(poster);
      preview.append(watch, el("p", "ma-disclaimer", "已選擇原站觀看；按下才會在新分頁開啟。"), sourceChoice());
    } else if (media) {
      const consent = el("div", "ma-media-consent");
      const connectionNote = el("p", "ma-disclaimer", media.kind === "video" ? "開啟播放器會向 YouTube 傳送 IP。" : "載入圖片會向來源網站傳送 IP。");
      connectionNote.id = "ma-view-connection";
      consent.append(connectionNote);
      const load = button("", "ma-button ma-load-media");
      load.setAttribute("aria-describedby", connectionNote.id);
      load.append(el("span", "ma-load-label", media.kind === "video" ? "開啟播放器" : "載入來源圖片"));
      if (media.kind === "video") load.append(el("span", "ma-priority-sr-only", " · 載入 YouTube 畫面"));
      const poster = youtube ? detailPoster() : null;
      if (poster) {
        load.classList.add("ma-map-poster-action");
        load.append(poster);
      }
      consent.prepend(load);
      const official = externalLink(youtube ? "在 YouTube 觀看" : "在原站觀看", youtube ?? camera.pageUrl);
      official.classList.add("ma-alternate-watch");
      consent.append(official);
      if (youtube) consent.append(newYouTubeChoice());
      preview.append(consent);
      if (!youtube) consent.append(sourceChoice());
      const loadMedia = () => {
        if (selected?.id !== camera.id) return;
        if (media.kind === "image" && (document.visibilityState === "hidden" || !drawer.hidden || card.hidden)) return;
        const mediaBox = el("div", "ma-media-box");
        const status = el("p", "ma-media-status", "正在連線到來源…");
        status.setAttribute("role", "status");
        let disposed = false;
        if (media.kind === "video") {
          const iframe = el("iframe", "ma-youtube-frame");
          iframe.title = `${camera.place} — ${camera.name}`;
          iframe.referrerPolicy = "strict-origin-when-cross-origin";
          iframe.allow = "encrypted-media; fullscreen; picture-in-picture";
          iframe.allowFullscreen = true;
          iframe.addEventListener("load", () => { if (!disposed) status.textContent = "播放器已載入；若無法播放，請開啟原站。"; });
          iframe.addEventListener("error", () => {
            if (!disposed) { status.textContent = "播放器載入失敗，請開啟原站。"; showScene(); }
          });
          iframe.src = media.url;
          mediaBox.append(iframe);
          mediaCleanup = () => { disposed = true; iframe.remove(); };
        } else {
          const image = el("img", "ma-source-image");
          image.alt = `${camera.place}：${camera.name}，來源 ${provider}`;
          image.referrerPolicy = "no-referrer";
          image.loading = "eager";
          image.decoding = "async";
          let displayedImage = image;
          let hasSuccessfulFrame = false;
          let refreshInFlight = false;
          let paused = false;
          let attemptCount = 0;
          let failureCount = 0;
          let lastSuccessfulAt: number | null = null;
          let generation = 0;
          let candidate: HTMLImageElement | null = null;
          let attemptTimeout: number | null = null;
          let retryTimer: number | null = null;
          const active = () => document.visibilityState !== "hidden" && drawer.hidden && !card.hidden;
          const lastSuccess = () => lastSuccessfulAt === null
            ? "尚未成功載入圖片"
            : `最後成功於 ${new Date(lastSuccessfulAt).toLocaleTimeString("zh-TW")}`;
          const clearAttempt = () => {
            if (attemptTimeout !== null) clearTimeout(attemptTimeout);
            if (retryTimer !== null) clearTimeout(retryTimer);
            attemptTimeout = null;
            retryTimer = null;
            if (candidate) {
              const pending = candidate;
              candidate = null;
              pending.removeAttribute("src");
              pending.remove();
            }
          };
          image.addEventListener("load", () => {
            if (!disposed) {
              hasSuccessfulFrame = true;
              lastSuccessfulAt = Date.now();
              if (scene) scene.hidden = true;
              status.textContent = `圖片載入於 ${new Date().toLocaleTimeString("zh-TW")}；不是拍攝時間，最新狀態以原站為準。`;
            }
          });
          image.addEventListener("error", () => {
            if (!disposed && !hasSuccessfulFrame) {
              failureCount++;
              status.textContent = "來源圖片載入失敗；可在原站觀看。";
              image.hidden = true; showScene();
            }
          });
          image.src = media.url;
          mediaBox.append(image);
          const seconds = camera.refreshSeconds;
          const canRefresh = seconds !== null && Number.isFinite(seconds) && seconds >= 10;
          let refreshCycle = 0;
          const failAttempt = (cycle: number, pending: HTMLImageElement) => {
            if (disposed || cycle !== generation || candidate !== pending) return;
            if (attemptTimeout !== null) clearTimeout(attemptTimeout);
            attemptTimeout = null;
            candidate = null;
            pending.removeAttribute("src");
            pending.remove();
            failureCount++;
            if (attemptCount < 3 && active()) {
              status.textContent = `圖片更新失敗，${attemptCount} 秒後重試；仍顯示上一張圖片（${lastSuccess()}）；累計失敗 ${failureCount} 次。`;
              retryTimer = window.setTimeout(() => {
                retryTimer = null;
                attemptCandidate(cycle);
              }, attemptCount * 1000);
            } else {
              refreshInFlight = false;
              status.textContent = `圖片更新失敗 ${attemptCount} 次；仍顯示上一張圖片（${lastSuccess()}）；累計失敗 ${failureCount} 次。`;
            }
          };
          const attemptCandidate = (cycle: number) => {
            if (disposed || cycle !== generation || !refreshInFlight) return;
            if (!active()) {
              paused = true;
              generation++;
              refreshInFlight = false;
              clearAttempt();
              return;
            }
            attemptCount++;
            const pending = el("img", "ma-source-image-candidate");
            pending.alt = image.alt;
            pending.referrerPolicy = "no-referrer";
            pending.loading = "eager";
            pending.decoding = "async";
            pending.hidden = true;
            candidate = pending;
            pending.addEventListener("load", () => {
              if (disposed || cycle !== generation || candidate !== pending) return;
              if (attemptTimeout !== null) clearTimeout(attemptTimeout);
              attemptTimeout = null;
              pending.hidden = false;
              pending.classList.remove("ma-source-image-candidate");
              pending.classList.add("ma-source-image");
              mediaBox.replaceChild(pending, displayedImage);
              displayedImage = pending;
              candidate = null;
              refreshInFlight = false;
              hasSuccessfulFrame = true;
              lastSuccessfulAt = Date.now();
              if (scene) scene.hidden = true;
              status.textContent = `圖片載入於 ${new Date(lastSuccessfulAt).toLocaleTimeString("zh-TW")}；不是拍攝時間，最新狀態以原站為準。累計失敗 ${failureCount} 次。`;
            }, { once: true });
            pending.addEventListener("error", () => failAttempt(cycle, pending), { once: true });
            mediaBox.append(pending);
            attemptTimeout = window.setTimeout(() => failAttempt(cycle, pending), 15_000);
            // Keep the source's complete signed URL unchanged.
            pending.src = media.url;
            status.textContent = `正在重新載入圖片（第 ${attemptCount}/3 次）；保留現有畫面。`;
          };
          const startRefresh = () => {
            if (disposed || refreshInFlight || selected?.id !== camera.id || !active()) return;
            refreshInFlight = true;
            attemptCount = 0;
            refreshCycle = ++generation;
            attemptCandidate(refreshCycle);
          };
          const reload = button("重新載入圖片", "ma-text-button");
          reload.addEventListener("click", startRefresh);
          mediaBox.append(reload);
          if (canRefresh) mediaBox.append(el("p", "ma-media-status", `每 ${seconds} 秒重新載入，背景分頁暫停；來源快取可能保留舊圖。`));
          const timer = canRefresh ? setInterval(startRefresh, seconds! * 1000) : null;
          imageVisibility = () => {
            if (disposed) return;
            if (!active()) {
              if (!paused) {
                paused = true;
                generation++;
                refreshInFlight = false;
                clearAttempt();
                if (!hasSuccessfulFrame) displayedImage.removeAttribute("src");
                status.textContent = `背景或清單開啟時暫停圖片連線；${lastSuccess()}，保留現有畫面。`;
              }
            } else if (paused) {
              paused = false;
              if (!hasSuccessfulFrame && !displayedImage.hasAttribute("src")) {
                displayedImage.src = media.url;
                status.textContent = "正在連線到來源…";
              } else startRefresh();
            }
          };
          const visibility = imageVisibility;
          document.addEventListener("visibilitychange", visibility);
          mediaCleanup = () => {
            disposed = true;
            refreshInFlight = false;
            generation++;
            if (timer !== null) clearInterval(timer);
            clearAttempt();
            document.removeEventListener("visibilitychange", visibility);
            displayedImage.removeAttribute("src");
            if (displayedImage !== image) image.removeAttribute("src");
          };
        }
        const fallback = el("details", "ma-secondary-details ma-playback-help");
        fallback.append(el("summary", "", "無法觀看？開啟備用連結"),
          externalLink(youtube ? "在 YouTube 觀看" : "無法觀看？到原站開啟", youtube ?? camera.pageUrl));
        if (youtube && safePage !== youtube) fallback.append(externalLink("開啟原站", camera.pageUrl));
        preview.replaceChildren(mediaBox, status, fallback, youtube ? newYouTubeChoice() : sourceChoice());
        if (scene) { scene.hidden = true; preview.prepend(scene); }
        scheduleSize();
      };
      load.addEventListener("click", loadMedia);
      if (media.kind === "image" && mode === "image") {
        const autoLoad = () => {
          if (alive && selected?.id === camera.id && card.contains(consent) && document.visibilityState !== "hidden" && drawer.hidden && !card.hidden) {
            document.removeEventListener("visibilitychange", autoLoad);
            loadMedia();
          }
        };
        imageVisibility = autoLoad;
        document.addEventListener("visibilitychange", autoLoad);
        mediaCleanup = () => { document.removeEventListener("visibilitychange", autoLoad); };
        autoLoad();
      }
    } else {
      const watch = externalLink("前往來源頁面", camera.pageUrl);
      watch.classList.add("ma-primary-watch");
      const poster = !scene ? detailPoster() : null;
      if (poster) preview.append(poster);
      preview.append(watch, el("p", "ma-no-embed", "此鏡頭在原站觀看"),
        ...(!scene && !poster ? [el("p", "ma-disclaimer", "未有合適實景相")] : []));
      if (!youtube) preview.append(sourceChoice());
    }
    body.append(preview, info);
    card.append(header, body);
    imageVisibility?.();
    scheduleSize();
  }

  function renderResults(): void {
    results.replaceChildren();
    // Do not create a hidden catalogue of poster requests or outgoing links.
    // Rebuild on opening; the shared poster component handles visible-row loading.
    if (drawer.hidden) return;
    const terms = searchTerms(query);
    const cameraMatches = terms.length
      ? visibleCameras.filter((camera) => searchMatchesText(cameraSearchText.get(camera.id) ?? "", terms))
      : visibleCameras;
    const doorMatches = terms.length
      ? visibleDoors.filter((door) => searchMatchesText(doorSearchText.get(door.id) ?? "", terms))
      : visibleDoors;
    resultSummary.textContent = `${cameraMatches.length} 個鏡頭 · ${doorMatches.length} 個無座標入口${query ? `，搜尋「${query}」` : ""}`;
    if (regionalSources.length) resultSummary.textContent += ` · ${regionalSources.length} 個地方索引`;
    if (cameraMatches.length) {
      results.append(el("h3", "ma-list-heading", "鏡頭 · 選取後定位"));
      const list = el("ul", "ma-camera-results");
      for (const camera of cameraMatches.slice(0, resultLimit)) {
        const li = el("li", "ma-camera-result-row");
        const item = button("", "ma-result-button");
        const number = locationNumbers.get(`${camera.latitude},${camera.longitude}`) ?? '000';
        const label = `地點 #${number}，${camera.place || camera.name}，${camera.name}，${camera.prefectureZh}，${kindNames[camera.kind]}；選取鏡頭並定位`;
        item.setAttribute("aria-pressed", String(selected?.id === camera.id));
        item.setAttribute("aria-label", label);
        item.title = `${camera.name} · ${camera.provider.trim() || "來源機構未標示"}`;
        let poster: HTMLElement | null = null;
        const showScene = () => {
          const scene = createCameraScenePhoto(camera);
          if (!scene) return;
          scene.classList.add("ma-camera-scene-list");
          // A credit-bearing figure must not be nested inside the selection button.
          li.prepend(scene);
          poster?.remove();
          item.setAttribute("aria-label", label);
        };
        poster = mapPoster(camera, "list");
        if (poster) {
          item.append(poster);
          item.setAttribute("aria-label", `${item.getAttribute("aria-label")}；YouTube 影片封面，非即時畫面`);
          poster.addEventListener('youtube-poster-unavailable', showScene, { once: true });
        } else showScene();
        const text = el("span", "ma-result-text");
        text.append(el("span", "ma-result-place", `#${number} · ${camera.place || camera.name}`));
        if (camera.name !== camera.place) text.append(el("span", "ma-result-name", camera.name));
        text.append(el("span", "ma-result-meta", `${camera.prefectureZh} · ${kindNames[camera.kind]}`));
        item.append(text);
        item.addEventListener("click", () => selectCamera(camera));
        li.append(item);
        if (camera.kind === "video" && prefersOfficialYoutube()) {
          const watch = officialWatchUrl(camera.embedUrl) ?? officialWatchUrl(camera.pageUrl);
          if (watch) { const direct = externalLink("YouTube 觀看",watch); direct.classList.add("ma-map-list-direct"); li.append(direct); }
        } else if (camera.kind !== "video") {
          const pageUrl = safeExternalUrl(camera.pageUrl);
          if (pageUrl && (camera.kind === "link" || sourceMode(new URL(pageUrl).hostname) === "official")) {
            const direct = externalLink("原站觀看", pageUrl);
            direct.classList.add("ma-map-list-direct");
            li.append(direct);
          }
        }
        list.append(li);
      }
      results.append(list);
      if (cameraMatches.length > resultLimit) {
        const more = button(`顯示更多（還有 ${cameraMatches.length - resultLimit} 個）`);
        more.addEventListener("click", () => {
          const previousLimit = resultLimit;
          resultLimit += 80;
          renderResults();
          const firstNewResult = results.querySelectorAll<HTMLButtonElement>(".ma-result-button")[previousLimit];
          if (firstNewResult) reveal(firstNewResult);
        });
        results.append(more);
      }
    } else {
      const empty = el("p", "ma-empty", "沒有符合的鏡頭。試試清除搜尋或調整上方篩選。");
      if (query.trim()) {
        const more = el("a", "ma-content-search", "改搜全站旅遊內文");
        more.href = homeContentSearchHref(query);
        empty.append(" ", more);
      }
      results.append(empty);
    }
    results.append(el("h3", "ma-list-heading", "鏡頭入口 · 不標示位置"));
    results.append(el("p", "ma-disclaimer", pref
      ? "只列本縣可用官方網站；入口不是鏡頭，不標示位置。"
      : "這些入口沒有鏡頭座標，不以縣市中心代替。全國入口也會列在各地區清單；「只看有畫面」僅篩選上方鏡頭。"));
    const doors = el("ul", "ma-door-results");
    for (const door of doorMatches) {
      const li = el("li", "ma-door-item");
      li.append(externalLink(door.name, door.pageUrl), el("p", "", `${door.provider} · ${door.note}`));
      doors.append(li);
    }
    if (!doorMatches.length) doors.append(el("li", "ma-empty", "目前沒有符合的入口。"));
    results.append(doors);
    if (regionalSources.length) {
      const regional = el("section", "ma-regional-sources");
      regional.setAttribute("aria-label", "地方索引來源");
      regional.append(el("h3", "ma-list-heading", "地方索引來源 · 不標示位置"),
        el("p", "ma-disclaimer", "地方索引可能涵蓋其他地區，不計入本縣鏡頭或官方網站數。全國河川等入口可在地圖工具切換「日本全國」查看。"));
      const list = el("ul");
      for (const source of regionalSources) {
        const item = el("li", "ma-regional-source");
        item.append(externalLink(source.name, source.pageUrl), el("p", "", `${source.provider} · ${source.note}`));
        list.append(item);
      }
      regional.append(list);
      results.append(regional);
    }
  }

  function refreshFreeExploreMarkers(): void {
    if (!freeExplore || !alive || freeExploreRefreshFrame) return;
    freeExploreRefreshFrame = requestAnimationFrame(() => {
      freeExploreRefreshFrame = 0;
      if (alive && freeExplore) refresh(true);
    });
  }

  function refresh(markersOnly = false): void {
    if (!alive) return;
    if (!markersOnly) {
      closeGroup(false);
      visibleCameras = (freeExplore ? exploreCameras : allCameras).filter((camera) => (category === "all" || camera.category === category) && (!imagesOnly || mediaFor(camera) !== null));
      visibleDoors = pref ? allDoors : allDoors.filter((door) => category === "all" || door.category === "all" || door.category === category);
      for (const [key, item] of categoryButtons) item.setAttribute("aria-pressed", String(category === key));
      imageFilter.setAttribute("aria-pressed", String(imagesOnly));
      const filtered = category !== 'all' || imagesOnly;
      optionsSummary.textContent = filtered ? '地圖工具（已篩選）' : '地圖工具（選擇底圖）';
      optionsSummary.title = `篩選：${categories[category]}${imagesOnly?'・只看有畫面':''}`;
      liveCamTotal.textContent = `(${visibleCameras.length})`;
      prefecturePickerToggle.setAttribute("aria-label", `LIVE CAM ${pref?.zh ?? "全國"}・${visibleCameras.length} 個鏡頭・選擇都道府縣`);
      count.textContent = `${visibleCameras.length} 個鏡頭 / ${visibleDoors.length} 個入口`;
      if(pref)scopeCount.textContent=freeExplore
        ? `自由探索：${visibleCameras.length}／${exploreCameras.length} 個鏡頭`
        : filtered?`顯示 ${visibleCameras.length}／${allCameras.length} 個鏡頭`:`${allCameras.length} 個鏡頭`;
      if (selected && !visibleCameras.some((item) => item.id === selected?.id)) clearSelection();
    }
    markers.clear();
    if (markerLayer) {
      const locations = new Map<string, Camera[]>();
      const markerBounds = freeExplore && map && !markerMountImmediate ? map.getBounds().pad(0.35) : null;
      for (const camera of visibleCameras) {
        if (markerBounds && !markerBounds.contains([camera.latitude, camera.longitude])) continue;
        const key = `${camera.latitude},${camera.longitude}`;
        const members = locations.get(key) ?? [];
        members.push(camera);
        locations.set(key, members);
      }
      const token = ++markerMountToken;
      cancelMarkerMount();
      const nextKeys = new Set(locations.keys());
      // Keep unchanged markers mounted. Removing only stale locations avoids
      // rebuilding hundreds of Leaflet DOM nodes on every filter toggle.
      for (const [key, cached] of markerCache) {
        if (nextKeys.has(key)) continue;
        if (markerLayer.hasLayer(cached.marker)) markerLayer.removeLayer(cached.marker);
        markerCache.delete(key);
      }
      const entries = [...locations.entries()];
      let cursor = 0;
      const mountBatch = (deadline?: IdleDeadline) => {
        if (!alive || token !== markerMountToken || !markerLayer) return;
        const limit = freeExplore && !markerMountImmediate ? Math.min(cursor + 16, entries.length) : entries.length;
        for (; cursor < limit; cursor++) {
          if (freeExplore && !markerMountImmediate && deadline && cursor > 0 && deadline.timeRemaining() < 6) break;
          const [key, members] = entries[cursor];
        const camera = members[0];
        const number = locationNumbers.get(key) ?? '000';
        const label = `#${number} · ${camera.place || camera.name}`;
        const suffix = members.length > 1 ? ` · ${members.length} 個同座標鏡頭` : '';
        const ids = members.map(member => member.id);
          const cached = markerCache.get(key);
          const reusable = cached && cached.ids.length === ids.length && cached.ids.every((id, index) => id === ids[index]);
          let marker: L.Marker;
          if (reusable) marker = cached.marker;
          else {
            if (cached && markerLayer.hasLayer(cached.marker)) markerLayer.removeLayer(cached.marker);
            marker = L.marker([camera.latitude, camera.longitude], {
            icon: markerIcon(camera, number), title: `${label}${suffix}`, alt: `固定地點編號 ${number}：${camera.place || camera.name}${suffix}`, keyboard: true, riseOnHover: true,
          });
          (marker as L.Marker & { cameraId: string; locationNumber: string }).cameraId = camera.id;
          (marker as L.Marker & { cameraId: string; locationNumber: string }).locationNumber = number;
          marker.bindTooltip(`${label}${suffix}`, { direction: "top", offset: [0, -9] });
          let popupBuilt = false;
          marker.bindPopup("",{autoPan:true,autoPanPaddingTopLeft:[8,56],autoPanPaddingBottomRight:[56,8],closeButton:true});
          marker.on("popupopen", () => {
            if (popupBuilt) return;
            popupBuilt = true;
            marker.setPopupContent(markerSummary(camera,number,members,()=>members.length>1?openGroup(members,marker.getElement()??mapElement):selectCamera(camera,true,true,true)));
          });
          marker.on("click", () => {
            marker.closeTooltip();
            map?.setView([camera.latitude,camera.longitude],Math.max(map.getZoom(),14),{animate:false});
            if(members.length>1)openGroup(members,marker.getElement()??mapElement);
            else selectCamera(camera,true,true,false);
          });
          marker.on("add", () => {
            const active = Boolean(selected && members.some(member => member.id === selected?.id));
            if (active) activeSelectedMarker = marker;
            const element = marker.getElement();
            if (element) {
              if (active) element.classList.add("ma-marker-selected");
              element.setAttribute("aria-label", `${active ? "已選取：" : "選取固定地點："}${label}${suffix}`);
            }
          });
          markerCache.set(key, { ids, marker });
        }
        for (const member of members) markers.set(member.id, marker);
        if (!markerLayer.hasLayer(marker)) markerLayer.addLayer(marker);
      }
        if (cursor < entries.length) scheduleMarkerMount(mountBatch);
        else {
          markerMountFrame = 0;
          markerMountIdle = false;
          if (freeExplore && !markerMountImmediate) {
            basemap?.refreshLabels();
            refreshPlaceLabels();
          }
        }
      };
      if (freeExplore && !markerMountImmediate) scheduleMarkerMount(mountBatch);
      else mountBatch();
    }
    if (!markersOnly) {
      basemap?.refreshLabels();
      refreshPlaceLabels();
      resultLimit = 80;
      renderResults();
      // Rebuild the same-coordinate selector after filters change.
      if (selected) {
        const wasOpen = !drawer.hidden;
        renderCard(selected);
        if (wasOpen) card.hidden = true;
      }
      scheduleSize();
    }
  }

  listToggle.addEventListener("click", () => openDrawer(drawer.hidden !== false, false, listToggle));
  closeDrawer.addEventListener("click", () => { openDrawer(false); reveal(drawerReturn); });
  drawer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault();openDrawer(false);reveal(drawerReturn); }
  });
  card.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {event.preventDefault();clearSelection();}
  });
  sheet.addEventListener("cancel", event=>{
    event.preventDefault();
    if (!groupPanel.hidden) closeGroup();
    else if (!drawer.hidden) {openDrawer(false);reveal(drawerReturn);} else clearSelection();
  });
  const runSearch = () => {
    clearTimeout(searchTimer);
    query = input.value.trim();
    resultLimit = 80;
    renderResults();
    updateUrl(selected?.id ?? null);
  };
  input.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 120); });
  searchForm.addEventListener("submit", (event) => { event.preventDefault(); runSearch(); });
  clearSearch.addEventListener("click", () => { input.value = ""; runSearch(); input.focus(); });
  regionSelect.addEventListener("change", () => {
    if (pref && regionSelect.value === region && pref.code === singleRegionPrefecture(region)?.code) return;
    const url = new URL(mapRegionUrl(regionSelect.value as RegionId | "all", query), window.location.origin);
    window.location.assign(url.href);
  });
  fitButton.addEventListener("click", () => {
    closeTools(true);
    fitArea();
  });
  labelToggle.addEventListener("click", () => {
    largeLabels = !largeLabels;
    saveLargeMapLabels(largeLabels);
    labelToggle.textContent = `大字縣名：${largeLabels ? "開" : "關"}`;
    labelToggle.setAttribute("aria-pressed", String(largeLabels));
    basemap?.setLargeNames(largeLabels);
  });
  mapStyleSelect.addEventListener("change", () => {
    basemap?.setMapStyle(mapStyleSelect.value as "streets" | "minimal" | "prefectures");
    mapBasemapSelect.value=mapStyleSelect.value;
  });
  mapBasemapSelect.addEventListener('change',()=>{mapStyleSelect.value=mapBasemapSelect.value;mapStyleSelect.dispatchEvent(new Event('change'));});

  sizePage();
  try {
    map = L.map(mapElement, {
      zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 18,
      touchZoom: true, doubleClickZoom: true, scrollWheelZoom: true,
      zoomSnap: 0.25, zoomDelta: 1,
      dragging: true, keyboard: true, boxZoom: true,
    });
    map.attributionControl.setPrefix(false);
    map.on("click",recenterSelectedCamera);
    map.on("zoomend moveend resize",refreshPlaceLabels);
    map.on("zoomend moveend", loadCameraDetailAtCloseZoom);
    map.on("zoomend moveend", refreshFreeExploreMarkers);
    L.control.zoom({ position: "topleft", zoomInTitle: "放大地圖", zoomOutTitle: "縮小地圖" }).addTo(map);
    map.attributionControl.addAttribution('<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer" aria-label="簡圖圖資：日本國土交通省行政區域資料，加工製作">圖資：國土交通省</a>');
    markerLayer = L.layerGroup().addTo(map);
    stopUserLocation=bindLeafletUserLocationWithHook(userLocationButton,map,position=>{
      if(!isJapanCoordinate(position))basemap?.setMapStyle('streets');
    });
    mapElement.addEventListener('keydown', event => {
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.matches('.ma-camera-marker')) {
        event.preventDefault(); event.target.click();
      }
    });
    fitArea();
    basemap = mountCameraBasemap(map, pref?.code, largeLabels, {
      streetTiles:true,
      onPrefectureClick: pref ? enableFreeExplore : code => {
        const next = PREFECTURES.find(item => item.code === code);
        if (!next || next.regionId !== region) return;
        const firstCamera = catalog.cameras.find(camera => !camera.hidden
          && camera.prefectureJa === next.ja && camera.regionId === next.regionId
          && isMappableCamera(camera));
        const url = new URL(mapRouteHref(region, next), window.location.origin);
        if (firstCamera) url.searchParams.set("camera", firstCamera.id);
        window.location.assign(url.href);
      },
    });
    stopMapFullscreen=bindAtlasFullscreen(mapStage,mapFullscreen,()=>map?.invalidateSize({pan:false}),()=>{});
    // Detailed boundary observation only matters after a close-up zoom. Keep
    // the bundled simplified geometry available immediately, and only parse
    // the detail index after the first zoom >= 10. The alive/map checks make
    // route replacement safe while the dynamic import is in flight.
    loadCameraDetailAtCloseZoom();
    scheduleBoundaryLoad();
  } catch (error) {
    // Map runtime failure must not prevent catalog browsing.
    console.error("Map initialization failed", error);
    mapAlert.replaceChildren(el("span", "", "地圖無法初始化；仍可從搜尋與清單開啟鏡頭及原站。"));
    mapAlert.hidden = false;
    mapElement.hidden = true;
    boundaryNote.hidden = true;
    prefecturePicker.destroy();
    cue.replaceChildren(el("span", "", "LIVE CAM 鏡頭清單 · 互動地圖暫不可用"));
    stopCameraDetail?.();
    stopUserLocation(); stopUserLocation=()=>{};
    stopMapFullscreen();
    basemap?.destroy(); basemap = null;
    try { map?.remove(); } catch { /* partially initialized map */ }
    map = null;
    markerLayer = null;
  }
  // A saved filter must not turn a valid deep link into a missing camera.
  const linkedCamera = cameraId ? allCameras.find((camera) => camera.id === cameraId) : null;
  if (linkedCamera) {
    if (category !== "all" && category !== linkedCamera.category) category = "all";
    if (imagesOnly && !mediaFor(linkedCamera)) imagesOnly = false;
  }
  refresh();
  const initialCamera = cameraId ? visibleCameras.find((camera) => camera.id === cameraId) : null;
  if (initialCamera) selectCamera(initialCamera, true, false);
  else if (cameraId) {
    count.textContent += pref ? " · 指定鏡頭不存在、未公開或不屬本縣" : " · 指定鏡頭不存在、未公開或不屬本區";
    if (pref) updateUrl(null);
    openDrawer(true);
  } else if (query || !map) openDrawer(true);
  rememberSelection(initialCamera?.id ?? null);
  let observedInitialResize = false;
  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
    if (!observedInitialResize) { observedInitialResize = true; return; }
    scheduleSize();
  }) : null;
  resizeObserver?.observe(dock);
  resizeObserver?.observe(controls);
  resizeObserver?.observe(mapStage);
  const siteHeader = document.querySelector("header");
  if (siteHeader) resizeObserver?.observe(siteHeader);
  const memoryChanged = () => {
    if (!alive) return;
    if (selected) {
      const wasHidden = card.hidden;
      renderCard(selected);
      card.hidden = wasHidden;
      imageVisibility?.();
    }
    renderResults();
  };
  const onReadingChange = () => {
    labelSizeCache = new WeakMap();
    scheduleSize();
  };
  window.addEventListener("atlas-memory-change", memoryChanged);
  window.addEventListener("atlas-reading-change", onReadingChange);
  window.addEventListener("resize", scheduleSize);
  window.visualViewport?.addEventListener("resize", scheduleSize);
  // Route code may replace root instead of calling mountMap again. Disconnect
  // listeners, pending media and Leaflet as soon as this page is removed.
  const removalObserver = new MutationObserver(() => {
    if (!page.isConnected || !root.contains(page)) cleanup();
  });
  // Observe only root and its direct ancestor chain (never subtree:true on body)
  // so Leaflet tile, marker, and popup DOM updates never wake the observer.
  for (let node: Node | null = root; node; node = node.parentNode) {
    removalObserver.observe(node, { childList: true });
    if (node === document.body) break;
  }
  function cleanup(): void {
    if (!alive) return;
    alive = false;
    if(markerLabelFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(markerLabelFrame);
    cancelMarkerMount();
    markerMountToken++;
    if(detailLoadFrame)cancelAnimationFrame(detailLoadFrame);
    if (boundaryLoadTimer !== null) { clearTimeout(boundaryLoadTimer); boundaryLoadTimer = null; }
    boundaryRequest?.abort();
    clearTimeout(searchTimer);
    cancelAnimationFrame(resizeFrame);
    cancelAnimationFrame(revealFrame);
    if (freeExploreRefreshFrame) cancelAnimationFrame(freeExploreRefreshFrame);
    resizeObserver?.disconnect();
    removalObserver.disconnect();
    unbindMapOverlayDismissal();
    unbindMapRefresh();
    prefecturePicker.destroy();
    document.removeEventListener("pointerdown", outsideTools);
    document.removeEventListener("focusin", outsideTools);
    window.removeEventListener("atlas-memory-change", memoryChanged);
    window.removeEventListener("atlas-reading-change", onReadingChange);
    window.removeEventListener("resize", scheduleSize);
    window.visualViewport?.removeEventListener("resize", scheduleSize);
    map?.off("zoomend moveend", loadCameraDetailAtCloseZoom);
    map?.off("zoomend moveend", refreshFreeExploreMarkers);
    mapElement.removeEventListener('click',onPopupCloseButton,true);
    closeGroup(false);
    stopMedia();
    stopCameraDetail?.();
    stopUserLocation();
    stopMapFullscreen();
    basemap?.destroy(); basemap = null;
    map?.remove();
    markers.clear();
    markerCache.clear();
    mounted.delete(root);
  }
  mounted.set(root, cleanup);
  scheduleSize();
}
