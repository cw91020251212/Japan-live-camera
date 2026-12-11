import type { Camera } from "./classify";
import type { OfficialDoor } from "./select";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const CATEGORY_LABEL = {
  road: "道路",
  tourism: "觀光",
  weather: "天氣災害",
  other: "其他",
} as const;

function youtubeVideoId(embedUrl: string | null): string | null {
  if (!embedUrl) return null;
  try {
    const url = new URL(embedUrl);
    if (!['youtube.com', 'www.youtube.com'].includes(url.hostname)) return null;
    const match = url.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})$/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function renderHome(counts: { id: string; label: string; live: number; doors: number }[]): string {
  const cards = counts
    .map(
      (count) =>
        `<a class="region-card" href="#/${escapeHtml(count.id)}"><span class="region-name">${escapeHtml(count.label)}</span><span>${count.live} 有畫面</span><span>${count.doors} 官方入口</span></a>`,
    )
    .join("");
  return `<main class="home" data-view="home"><h1>Live Camera</h1><p class="subtitle">日本公開鏡頭</p><p class="atlas-entry"><a href="./atlas/">日本在望：睇風景相、揀縣搵景點 →</a></p><nav class="regions">${cards}</nav></main>`;
}

export function renderSheet(camera: Camera): string {
  const name = escapeHtml(camera.name);
  const place = escapeHtml(camera.place);
  const prefecture = escapeHtml(camera.prefectureZh);
  const meta = `${escapeHtml(CATEGORY_LABEL[camera.category])} · ${escapeHtml(camera.provider)}`;
  if (camera.kind === "image" && camera.mediaUrl) {
    const src = escapeHtml(camera.mediaUrl);
    return `<article class="card image"><img alt="" src="${src}" data-refresh="${camera.refreshSeconds ?? 60}"><h2>${place}</h2><p>${name} · ${prefecture}</p><p>${meta}</p></article>`;
  }
  if (camera.kind === "video" && camera.embedUrl) {
    const href = escapeHtml(camera.pageUrl);
    const id = youtubeVideoId(camera.embedUrl);
    const poster = id
      ? `<a class="video-preview" href="${href}" target="_blank" rel="noopener noreferrer" aria-label="${name}：YouTube 影片封面（非即時），點擊後開啟播放"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="${name}：YouTube 影片靜態封面（非即時畫面）" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="480" height="360"><span class="video-preview-badge">YouTube 影片封面 · 非即時</span><span class="video-preview-fallback" hidden>影片封面暫不可用<br>仍可點擊在 YouTube 開啟</span></a>`
      : "";
    return `<article class="card video"><h2>${place}</h2><p>${prefecture}</p><p>${meta}</p>${poster}<p>封面是靜態預覽，非即時畫面；點擊縮圖後在 YouTube 開啟。</p><p><a href="${href}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟</a></p></article>`;
  }
  const href = escapeHtml(camera.pageUrl);
  return `<article class="card link"><h2>${name}</h2><p>${prefecture}</p><p>畫面在官方網站觀看。本站不存放影像。</p><p><a href="${href}" target="_blank" rel="noopener noreferrer">前往官方頁面</a></p></article>`;
}

export function renderDoors(doors: OfficialDoor[]): string {
  if (doors.length === 0) return "";
  const items = doors
    .map(
      (door) =>
        `<li><a href="${escapeHtml(door.pageUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(door.name)}</a><span>${escapeHtml(door.note)}</span></li>`,
    )
    .join("");
  return `<section class="doors"><h2>官方入口</h2><ul>${items}</ul></section>`;
}
