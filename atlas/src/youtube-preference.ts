import {memoryEnabled} from './memory';
// A local viewing preference only. YouTube, in its own first-party context,
// owns any account session. Never store identity, watch history or credentials.
const KEY = 'machi-atlas.youtube.open-mode.v1';
export function prefersOfficialYoutube(): boolean {
  try { return memoryEnabled() && window.localStorage.getItem(KEY) === 'official'; } catch { return false; }
}
export function rememberOfficialYoutube(on: boolean): boolean {
  try {
    if (on && !memoryEnabled()) return false;
    if (on) window.localStorage.setItem(KEY, 'official');
    else window.localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}
export function officialWatchUrl(input: string | null | undefined): string | null {
  if (!input || /[\u0000-\u001f\u007f]/.test(input)) return null;
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const p = u.pathname.split('/');
    let id: string | null = null;
    if (host === 'youtu.be' && p.length === 2) id = p[1];
    else if (['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)) {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else if (p.length === 3 && ['embed','live','shorts'].includes(p[1])) id = p[2];
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  } catch { return null; }
}
/** Add the official sign-in path both before and after the inline player loads. */
export function youtubeChoice(watch: string, refresh: () => void): HTMLElement {
  const saved = prefersOfficialYoutube();
  const wrap = document.createElement('div'); wrap.className='ma-yt-choice';
  const info = document.createElement('p'); info.className='ma-disclaimer';
  info.textContent = saved ? '已記住在 YouTube 觀看。只要同一瀏覽器或 YouTube App 仍然登入，就不必再次登入。' : '若播放器要求登入，可改到 YouTube 觀看。選擇後，這部裝置會記住開啟方式。';
  const a=document.createElement('a'); a.className=saved?'ma-yt-direct':'ma-yt-remember';
  a.href=watch; a.target='_blank'; a.rel='noopener noreferrer external';
  a.textContent=saved?'直接在 YouTube 觀看 ↗':'在 YouTube 觀看並記住 ↗';
  const note=document.createElement('span'); note.className='ma-yt-note'; note.setAttribute('role','status');
  if(!saved) a.addEventListener('click',()=>{
    // Native top-level link, initiated by this click. Don't cancel the default
    // action or replace the link until the browser has followed it.
    if(rememberOfficialYoutube(true)) window.setTimeout(refresh,0);
    else note.textContent='本次仍可在 YouTube 觀看，但本機紀錄已關閉或瀏覽器未允許儲存。';
  });
  wrap.append(info,a);
  if(saved){const reset=document.createElement('button');reset.type='button';reset.className='ma-text-button ma-yt-reset';reset.textContent='改回站內播放器';reset.addEventListener('click',()=>{if(rememberOfficialYoutube(false))refresh();else note.textContent='瀏覽器不允許更改已儲存的偏好。';});wrap.append(reset);}
  wrap.append(note); return wrap;
}
