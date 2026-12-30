/** Static, safe YouTube link card shared by attraction and local-guide stories. */
export function createYouTubeVideoCard(videoId: unknown, title: unknown, context?: unknown): HTMLAnchorElement | null {
  if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)
    || typeof title !== 'string' || !title.trim()) return null;

  const label = title.trim();
  const place = typeof context === 'string' ? context.trim() : '';
  const link = document.createElement('a');
  link.className = 'pf-sight-video';
  link.href = `https://www.youtube.com/watch?v=${videoId}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `${label}${place ? `，相關景點：${place}` : ''}（YouTube 影片，新分頁）`);

  const thumbnail = document.createElement('img');
  thumbnail.className = 'pf-sight-video-thumbnail';
  thumbnail.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  thumbnail.alt = '';
  thumbnail.width = 480;
  thumbnail.height = 270;
  thumbnail.loading = 'lazy';
  thumbnail.decoding = 'async';
  thumbnail.referrerPolicy = 'no-referrer';
  link.append(thumbnail);

  const heading = document.createElement('span');
  heading.className = 'pf-sight-video-title';
  heading.textContent = label;
  link.append(heading);
  if (place) {
    const location = document.createElement('span');
    location.className = 'pf-sight-video-context';
    location.textContent = `相關景點：${place}`;
    link.append(location);
  }
  return link;
}
