import './atlas-pref-picker.css';
import { PREFECTURES } from './regions';

export type PrefecturePicker = {
  setCurrent(code: string | null): void;
  close(): void;
  destroy(): void;
};

let nextId = 0;
const mounted = new WeakMap<HTMLElement, PrefecturePicker>();

/** An in-map listbox: choosing a prefecture only invokes the caller's camera action. */
export function bindPrefecturePicker(host: HTMLElement, onPick: (code: string) => void, toggleContent?: Node, clearOnRepeat = false): PrefecturePicker {
  mounted.get(host)?.destroy();
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'pa-picker-toggle';
  toggle.textContent = '選都道府縣';
  toggle.setAttribute('aria-haspopup', 'listbox');
  toggle.setAttribute('aria-expanded', 'false');

  const panel = doc.createElement('div');
  panel.className = 'pa-picker-panel';
  panel.id = `pa-picker-panel-${++nextId}`;
  panel.setAttribute('role', 'listbox');
  panel.setAttribute('aria-label', '都道府縣（按編號排列）');
  panel.hidden = true;
  toggle.setAttribute('aria-controls', panel.id);
  const options = [...PREFECTURES].sort((a, b) => Number(a.code) - Number(b.code)).map(pref => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'pa-picker-option';
    button.dataset.prefCode = pref.code;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    button.tabIndex = -1;
    const number = doc.createElement('span');
    number.className = 'pa-picker-code';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = pref.code;
    button.append(number, doc.createTextNode(pref.zh));
    button.setAttribute('aria-label', pref.zh);
    panel.append(button);
    return button;
  });
  const byCode = new Map(options.map(button => [button.dataset.prefCode!, button]));
  host.classList.add('pa-picker');
  host.replaceChildren(toggle, panel);

  let current: string | null = null;
  let active = 0;
  let destroyed = false;
  let touchY: number | null = null;

  function measure(): void {
    if (panel.hidden || destroyed) return;
    const sheet = host.closest<HTMLElement>('.pa-sheet');
    if (!sheet) return;
    const bounds = sheet.getBoundingClientRect();
    const anchor = toggle.getBoundingClientRect();
    // CSS is the fallback for detached/zero-sized hosts (including DOM-only tests).
    if (bounds.height > 0) panel.style.setProperty('--pa-picker-room', `${Math.max(0, bounds.bottom - anchor.bottom - 14)}px`);
    if (bounds.width > 0) panel.style.setProperty('--pa-picker-width', `${Math.max(0, bounds.right - anchor.left - 8)}px`);
  }

  function focusOption(index: number): void {
    options[active].tabIndex = -1;
    active = Math.max(0, Math.min(options.length - 1, index));
    const option = options[active];
    option.tabIndex = 0;
    option.focus({ preventScroll: true });
    // Never scrollIntoView: that can scroll the page or map's ancestors on mobile.
    const top = option.offsetTop, bottom = top + option.offsetHeight;
    if (top < panel.scrollTop) panel.scrollTop = top;
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
  }

  function open(index?: number): void {
    if (destroyed) return;
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    measure();
    focusOption(index ?? Math.max(0, options.findIndex(option => option.dataset.prefCode === current)));
  }

  function close(restoreFocus = false): void {
    if (destroyed || panel.hidden) return;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    options[active].tabIndex = -1;
    touchY = null;
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  function choose(button: HTMLButtonElement): void {
    if (destroyed || panel.hidden) return;
    const code = clearOnRepeat && current === button.dataset.prefCode ? '' : button.dataset.prefCode!;
    api.setCurrent(code || null);
    close(true);
    onPick(code);
  }

  function click(event: MouseEvent): void {
    event.stopPropagation();
    if (toggle.contains(event.target as Node)) {
      if (panel.hidden) open(); else close(true);
      return;
    }
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-pref-code]');
    if (button && panel.contains(button)) choose(button);
  }

  function keydown(event: KeyboardEvent): void {
    const onToggle = event.target === toggle;
    const index = options.indexOf(event.target as HTMLButtonElement);
    if (!onToggle && index < 0) return;
    const key = event.key;
    // Bubble Tab and an unhandled Escape to the fullscreen controller.
    if (key === 'Tab' || (key === 'Escape' && panel.hidden)) return;
    // Do not let list navigation also pan/zoom the map.
    event.stopPropagation();
    if (key === 'Escape' && !panel.hidden) { event.preventDefault(); close(true); return; }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (onToggle) { if (panel.hidden) open(); else close(true); }
      else choose(options[index]);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    if (panel.hidden) open(key === 'End' || key === 'ArrowUp' ? options.length - 1 : 0);
    else focusOption(key === 'Home' ? 0 : key === 'End' ? options.length - 1 :
      (onToggle ? active : index) + (key === 'ArrowDown' ? 1 : -1));
  }

  function outside(event: PointerEvent): void {
    if (!event.composedPath().includes(host)) close();
    // No preventDefault/stopPropagation: an outside touch still belongs to the map.
  }
  function focusout(event: FocusEvent): void {
    if (event.relatedTarget) {
      if (!host.contains(event.relatedTarget as Node)) close();
    } else {
      queueMicrotask(() => { if (!destroyed && !host.contains(doc.activeElement)) close(); });
    }
  }
  const stop = (event: Event) => event.stopPropagation();
  function wheel(event: WheelEvent): void {
    event.stopPropagation();
    const atTop = panel.scrollTop <= 0;
    const atBottom = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1;
    if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom) || event.deltaX !== 0) event.preventDefault();
  }
  function touchstart(event: TouchEvent): void {
    event.stopPropagation();
    touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
  }
  function touchmove(event: TouchEvent): void {
    event.stopPropagation();
    if (event.touches.length !== 1 || touchY === null) { event.preventDefault(); return; }
    const nextY = event.touches[0].clientY;
    const delta = touchY - nextY;
    touchY = nextY;
    if ((delta < 0 && panel.scrollTop <= 0) ||
      (delta > 0 && panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1)) event.preventDefault();
  }

  host.addEventListener('click', click);
  host.addEventListener('keydown', keydown);
  host.addEventListener('pointerdown', stop);
  host.addEventListener('focusout', focusout);
  panel.addEventListener('wheel', wheel, { passive: false });
  panel.addEventListener('touchstart', touchstart, { passive: true });
  panel.addEventListener('touchmove', touchmove, { passive: false });
  doc.addEventListener('pointerdown', outside, true);
  win?.addEventListener('resize', measure);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  const sheet = host.closest('.pa-sheet');
  if (sheet) observer?.observe(sheet);

  const api: PrefecturePicker = {
    setCurrent(code) {
      if (destroyed) return;
      byCode.get(current ?? '')?.setAttribute('aria-selected', 'false');
      current = code !== null && byCode.has(code) ? code : null;
      byCode.get(current ?? '')?.setAttribute('aria-selected', 'true');
      const pref = PREFECTURES.find(pref => pref.code === current);
      const label = pref?.zh ?? '選都道府縣';
      if (toggleContent) toggle.replaceChildren(toggleContent.cloneNode(true));
      else toggle.textContent = label;
      toggle.setAttribute('aria-label', pref ? `選都道府縣，目前選擇${pref.zh}` : label);
    },
    close() { close(panel.contains(doc.activeElement)); },
    destroy() {
      if (destroyed) return;
      close(panel.contains(doc.activeElement));
      destroyed = true;
      observer?.disconnect();
      host.removeEventListener('click', click);
      host.removeEventListener('keydown', keydown);
      host.removeEventListener('pointerdown', stop);
      host.removeEventListener('focusout', focusout);
      panel.removeEventListener('wheel', wheel);
      panel.removeEventListener('touchstart', touchstart);
      panel.removeEventListener('touchmove', touchmove);
      doc.removeEventListener('pointerdown', outside, true);
      win?.removeEventListener('resize', measure);
      toggle.remove();
      panel.remove();
      if (mounted.get(host) === api) mounted.delete(host);
    },
  };
  api.setCurrent(null);
  mounted.set(host, api);
  return api;
}
