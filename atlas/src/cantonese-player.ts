import { getCantoneseAudioUrl } from './cantonese-audio';
import { claimArticlePlayback } from './article-playback';
import './cantonese-player.css';

export const CANTONESE_PARAGRAPHS = 'p.pf-intro, p.pf-sight-description, p.lg-item-text, p.lg-item-detail, p.lg-arrival-text';
const bound = new WeakSet<HTMLElement>();
let nextId = 0;
let active: { paragraph: HTMLElement; stop: () => void } | undefined;

/** zh-HK alone is not proof of Cantonese. Sin-Ji is Apple's HK Cantonese voice.
 * Require an on-device voice so narration never calls a remote speech service. */
export function getCantoneseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices.find(voice => {
    if (!voice.localService || /mandarin|putonghua|guoyu|普通[話话]|[國国][語语]/i.test(voice.name)) return false;
    const lang = voice.lang.toLowerCase().replace(/_/g, '-');
    return /^yue(?:-|$)/.test(lang) || (lang === 'zh-hk'
      && /cantonese|[粵粤]|廣東話|广东话|sin[- ]?ji/i.test(voice.name));
  });
}

/** A stale editorial paragraph must never inherit another paragraph's recording. */
function audioUrl(text: string): string | undefined {
  const path = getCantoneseAudioUrl(text);
  if (!path || /[\\\u0000-\u001f\u007f]/.test(path)) return undefined;
  try {
    const url = new URL(path, document.baseURI);
    if (url.origin !== window.location.origin || url.username || url.password
      || !['http:', 'https:'].includes(url.protocol) || !url.pathname.endsWith('.mp3')
      || url.search || url.hash) return undefined;
    return path;
  } catch { return undefined; }
}

function available(paragraph: HTMLElement): boolean {
  if (!paragraph.isConnected) return false;
  for (let parent: HTMLElement | null = paragraph; parent; parent = parent.parentElement) {
    if (parent.hidden || parent.getAttribute('aria-hidden') === 'true'
      || parent.style.display === 'none' || parent.style.visibility === 'hidden'
      || (parent instanceof HTMLDetailsElement && !parent.open)) return false;
  }
  return true;
}

export function stopCantoneseWithin(container: HTMLElement): void {
  if (active && container.contains(active.paragraph)) active.stop();
}

/** Explicit local Cantonese voice first, otherwise a bundled Cantonese recording.
 * No Audio, speech synthesis, fetch, or preload is created until a user activation. */
export function bindCantoneseParagraphs(container: HTMLElement): void {
  for (const paragraph of Array.from(container.querySelectorAll<HTMLElement>(CANTONESE_PARAGRAPHS))) {
    if (bound.has(paragraph)) continue;
    const text = paragraph.textContent ?? '';
    if (!text.trim() || !audioUrl(text)) continue;
    bound.add(paragraph);
    const id = ++nextId;
    if (!paragraph.id) paragraph.id = `cantonese-paragraph-${id}`;
    paragraph.classList.add('cantonese-paragraph');
    paragraph.dataset.cantoneseState = 'idle';
    const host = document.createElement('span');
    host.className = 'cantonese-player';
    host.lang = 'zh-Hant';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cantonese-button';
    button.setAttribute('aria-controls', paragraph.id);
    const feedback = document.createElement('span');
    feedback.className = 'cantonese-feedback';
    feedback.id = `cantonese-feedback-${id}`;
    feedback.setAttribute('aria-live', 'polite');
    feedback.setAttribute('aria-atomic', 'true');
    button.setAttribute('aria-describedby', feedback.id);
    host.append(button, feedback);
    paragraph.after(host);
    const update = (playing: boolean, message = '') => {
      paragraph.dataset.cantoneseState = playing ? 'playing' : 'idle';
      button.dataset.state = playing ? 'playing' : 'idle';
      button.setAttribute('aria-pressed', String(playing));
      button.textContent = `粵語朗讀 · ${playing ? '停止' : '播放'}`;
      button.setAttribute('aria-label', `${playing ? '停止' : '播放'}這段粵語朗讀：${text.slice(0, 24)}`);
      feedback.textContent = message;
    };
    update(false);
    let nativeFailed = false;
    const toggle = () => {
      if (!available(paragraph) || !host.isConnected) return;
      if (active && active.paragraph === paragraph) { active.stop(); return; }
      // Recheck the live prose, not the captured manifest key, on every tap.
      if (paragraph.textContent !== text) {
        update(false, '文章已更新，這段粵語錄音暫未提供。');
        return;
      }
      const url = audioUrl(text);
      if (!url) { update(false, '這段粵語錄音暫未提供。'); return; }
      let audio: HTMLAudioElement | undefined;
      let synthesis: SpeechSynthesis | undefined;
      let utterance: SpeechSynthesisUtterance | undefined;
      let ownsSpeech = false;
      let observer: MutationObserver | undefined;
      let release: () => void = () => {};
      let finished = false;
      const finish = (message: string) => {
        if (finished) return;
        finished = true;
        if (active?.paragraph === paragraph) active = undefined;
        release();
        observer?.disconnect();
        window.removeEventListener('pagehide', stop);
        window.removeEventListener('popstate', stop);
        document.removeEventListener('visibilitychange', visibility);
        document.removeEventListener('click', leaving, true);
        document.removeEventListener('toggle', collapsed, true);
        if (utterance) { utterance.onend = null; utterance.onerror = null; }
        // Never cancel Japanese, idle speech, or speech that was already in use
        // by another app. Native synthesis was claimed only while it was idle.
        if (ownsSpeech) {
          ownsSpeech = false;
          try { synthesis?.cancel(); } catch { /* Engine already unavailable. */ }
        }
        if (audio) {
          audio.onended = null;
          audio.onerror = null;
          try { audio.pause(); audio.currentTime = 0; } catch { /* Media is already unavailable. */ }
          audio.removeAttribute('src');
        }
        update(false, message);
      };
      const stop = () => finish('已停止，可再次播放。');
      const failed = (error?: unknown) => {
        const blocked = typeof error === 'object' && error !== null && 'name' in error && error.name === 'NotAllowedError';
        finish(blocked ? '瀏覽器暫時阻擋語音播放，請再次點選播放。' : '粵語錄音暫時無法播放，請稍後再試。');
      };
      const visibility = () => { if (document.visibilityState === 'hidden') stop(); };
      const leaving = (event: MouseEvent) => {
        const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
        if (link && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
          && event.button === 0 && link.target !== '_blank' && !link.hasAttribute('download')) stop();
      };
      const collapsed = () => { if (!available(paragraph)) stop(); };
      release = claimArticlePlayback(stop);
      active = { paragraph, stop };
      window.addEventListener('pagehide', stop);
      window.addEventListener('popstate', stop);
      document.addEventListener('visibilitychange', visibility);
      document.addEventListener('click', leaving, true);
      document.addEventListener('toggle', collapsed, true);
      observer = new MutationObserver(() => {
        if (!available(paragraph) || !host.isConnected || paragraph.textContent !== text) stop();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['open', 'hidden', 'aria-hidden', 'style'] });
      update(true, '正在粵語朗讀；再點這段文字或停止按鈕可停止。');
      const playRecording = () => {
        if (finished || audio) return;
        try {
          audio = new Audio();
          audio.preload = 'none';
          audio.src = url;
          audio.onended = () => finish('播放完畢，可再次播放。');
          audio.onerror = () => failed();
          void audio.play().catch(failed);
        } catch (error) { failed(error); }
      };
      try {
        synthesis = window.speechSynthesis;
        const voice = !nativeFailed && synthesis && !synthesis.speaking && !synthesis.pending
          ? getCantoneseVoice(synthesis.getVoices()) : undefined;
        if (voice && typeof SpeechSynthesisUtterance !== 'undefined') {
          utterance = new SpeechSynthesisUtterance(text);
          utterance.voice = voice;
          utterance.lang = voice.lang;
          utterance.onend = () => {
            if (finished || !ownsSpeech) return;
            ownsSpeech = false;
            finish('播放完畢，可再次播放。');
          };
          utterance.onerror = () => {
            if (finished || !ownsSpeech) return;
            nativeFailed = true;
            ownsSpeech = false;
            if (utterance) { utterance.onend = null; utterance.onerror = null; }
            playRecording();
          };
          ownsSpeech = true;
          synthesis!.speak(utterance);
          return;
        }
      } catch {
        if (utterance) nativeFailed = true;
        if (ownsSpeech) {
          try { synthesis?.cancel(); } catch { /* Failed engine already unavailable. */ }
        }
        ownsSpeech = false;
        if (utterance) { utterance.onend = null; utterance.onerror = null; }
      }
      // Empty/unavailable/busy/non-Cantonese native voices never select another
      // language. This synchronous play stays in the original tap activation.
      playRecording();
    };
    button.addEventListener('click', toggle);
    // Leave paragraphs as real, selectable prose. The sibling button provides
    // native Enter/Space keyboard activation; links and selection stay untouched.
    let start: { x: number; y: number } | undefined;
    let dragged = false;
    paragraph.addEventListener('pointerdown', event => {
      start = { x: event.clientX, y: event.clientY };
      dragged = false;
    });
    paragraph.addEventListener('pointermove', event => {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) dragged = true;
    });
    paragraph.addEventListener('pointercancel', () => { dragged = true; start = undefined; });
    paragraph.addEventListener('click', event => {
      start = undefined;
      if (event.button !== 0 || event.detail > 1 || dragged || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, summary, [contenteditable]')) return;
      if (window.getSelection()?.isCollapsed === false) return;
      toggle();
    });
  }
}
