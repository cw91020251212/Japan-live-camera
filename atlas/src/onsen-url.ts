export function youtubeVideoId(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be', 'www.youtu.be'].includes(host)) return null;
    const path = url.pathname.split('/').filter(Boolean);
    const id = host.endsWith('youtu.be') ? path[0]
      : url.pathname === '/watch' ? url.searchParams.get('v')
      : ['embed', 'shorts', 'live', 'v'].includes(path[0]) ? path[1] : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
