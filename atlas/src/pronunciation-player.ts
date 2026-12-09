import { claimArticlePlayback } from './article-playback';
import './pronunciation-player.css';

export type Pronunciation = { id: string; ja: string; kana: string };

/** Only bundled Japanese samples may be requested; never accept arbitrary URLs. */
export function pronunciationAudioUrl(id: string): string | null {
  if (!/^(?:pref-(?:0[1-9]|[1-3][0-9]|4[0-7])|term-[a-z0-9-]+)$(?![\s\S])/.test(id)) return null;
  const base = import.meta.env.BASE_URL;
  if (!base.endsWith('/')) return null;
  const path = `${base}audio/ja/${id}.mp3`;
  try {
    const url = new URL(path, document.baseURI);
    if (url.origin !== window.location.origin || url.username || url.password
      || !['http:', 'https:'].includes(url.protocol)) return null;
    return path;
  } catch { return null; }
}

type Playback = { audio: HTMLAudioElement; host: HTMLElement; stop: () => void };
let active: Playback | undefined;
let nextStatusId = 0;

/** Closing a section must not interrupt playback elsewhere on the page. */
export function stopPronunciationWithin(container: HTMLElement): void {
  if (active && container.contains(active.host)) active.stop();
}

/** Creating controls does not create Audio, preload, or request any media. */
export function createPronunciationPlayer(sample: Pronunciation): HTMLElement | null {
  if (!pronunciationAudioUrl(sample.id) || !sample.ja.trim() || !sample.kana.trim()) return null;
  const host = document.createElement('span');
  host.className = 'pronunciation-player';
  host.lang = 'zh-Hant';
  host.dataset.pronunciationId = sample.id;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pronunciation-button';
  button.dataset.state = 'idle';
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const indicator = document.createElement('span');
  indicator.className = 'pronunciation-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  button.append(indicator);
  const feedback = document.createElement('span');
  feedback.className = 'pronunciation-feedback';
  feedback.id = `pronunciation-feedback-${++nextStatusId}`;
  feedback.setAttribute('aria-live', 'polite');
  feedback.setAttribute('aria-atomic', 'true');
  button.setAttribute('aria-describedby', feedback.id);
  host.append(button, feedback);
  const label = `${sample.ja}（${sample.kana}）`;
  const update = (state: 'idle' | 'playing' | 'replay', message = '') => {
    button.dataset.state = state;
    button.setAttribute('aria-pressed', String(state === 'playing'));
    const action = state === 'playing' ? '停止' : state === 'replay' ? '重播' : '播放';
    button.setAttribute('aria-label', `${action}${label}的日文讀音`);
    button.title = `${action}日文讀音`;
    indicator.textContent = state === 'idle' ? '' : action;
    feedback.textContent = message;
  };
  update('idle');
  button.addEventListener('click', () => {
    if (!host.isConnected) return;
    if (active?.host === host) { active.stop(); return; }
    active?.stop();
    const url = pronunciationAudioUrl(sample.id);
    if (!url) { update('replay', '語音網址無效，無法播放。'); return; }
    let audio: HTMLAudioElement;
    try {
      audio = new Audio();
      audio.preload = 'none';
      audio.src = url;
    } catch {
      update('replay', '目前無法播放語音，請稍後再試。');
      return;
    }
    let observer: MutationObserver | undefined;
    let session: Playback;
    let release: () => void = () => {};
    const finish = (message: string) => {
      if (active !== session) return;
      active = undefined;
      release();
      observer?.disconnect();
      window.removeEventListener('pagehide', stop);
      audio.onended = null;
      audio.onerror = null;
      try { audio.pause(); audio.currentTime = 0; } catch { /* Already unavailable. */ }
      audio.removeAttribute('src');
      update('replay', message);
    };
    const stop = () => finish('已停止，可再次播放。');
    const failed = (error?: unknown) => {
      const blocked = typeof error === 'object' && error !== null
        && 'name' in error && error.name === 'NotAllowedError';
      finish(blocked ? '瀏覽器暫時阻擋語音播放，請再次點選播放。' : '語音暫時無法播放，請稍後再試。');
    };
    session = { audio, host, stop };
    release = claimArticlePlayback(stop);
    active = session;
    audio.onended = () => finish('播放完畢，可再次播放。');
    audio.onerror = () => failed();
    window.addEventListener('pagehide', stop);
    observer = new MutationObserver(() => { if (!host.isConnected) stop(); });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    update('playing', '正在播放日文讀音；再次點選可停止。');
    // Call play synchronously in the user's activation; a stale rejection must not
    // change a newer session, even when the same button was clicked again.
    try { void audio.play().catch(failed); } catch (error) { failed(error); }
  });
  return host;
}
