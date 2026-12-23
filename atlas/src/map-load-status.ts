import type L from 'leaflet';

export type MapLoadStatus = 'loading' | 'ready' | 'partial-error';
export type MapLoadStatusController = {
  setStatus(status: MapLoadStatus, message?: string): void;
  track(layer: L.Layer & { on?: Function; off?: Function; redraw?: Function }): void;
  untrack(layer: L.Layer & { on?: Function; off?: Function; redraw?: Function }): void;
  destroy(): void;
};

type TrackedLayer = L.Layer & { on?: Function; off?: Function; redraw?: Function };

/**
 * Small, dependency-free status surface for Leaflet tile layers.
 * It never retries by itself: recovery is an explicit user action.
 */
export function mountMapLoadStatus(host: HTMLElement, retry?: () => void): MapLoadStatusController {
  const status = document.createElement('div');
  status.className = 'atlas-map-load-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  const message = document.createElement('span');
  const retryButton = document.createElement('button');
  retryButton.type = 'button';
  retryButton.className = 'atlas-map-load-retry';
  retryButton.textContent = '重試地圖';
  retryButton.hidden = true;
  status.append(message, retryButton);
  host.append(status);

  let current: MapLoadStatus = 'loading';
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let errorTimer: ReturnType<typeof setTimeout> | undefined;
  const layers = new Set<TrackedLayer>();
  const handlers = new Map<TrackedLayer, { load: () => void; error: () => void }>();

  const render = (next: MapLoadStatus, text?: string) => {
    current = next;
    if (hideTimer) clearTimeout(hideTimer);
    status.dataset.state = next;
    message.textContent = text ?? (next === 'loading' ? '地圖載入中…' : next === 'partial-error' ? '部分地圖圖磚未能載入。' : '地圖載入完成。');
    retryButton.hidden = next !== 'partial-error' || !retry;
    status.hidden = next === 'ready';
    if (next === 'ready') hideTimer = setTimeout(() => { status.hidden = true; }, 1200);
  };
  const onRetry = () => {
    for (const layer of layers) layer.redraw?.();
    retry?.();
    render('loading', '正在重新載入地圖…');
  };
  retryButton.addEventListener('click', onRetry);

  const track = (layer: TrackedLayer) => {
    if (handlers.has(layer)) return;
    const load = () => render('ready');
    const error = () => {
      // A disconnected mobile device can emit one error per tile. Coalesce them.
      if (errorTimer) return;
      render('partial-error');
      errorTimer = setTimeout(() => { errorTimer = undefined; }, 800);
    };
    layers.add(layer);
    handlers.set(layer, { load, error });
    layer.on?.('tileload', load);
    layer.on?.('tileerror', error);
    render('loading');
  };
  const untrack = (layer: TrackedLayer) => {
    const handler = handlers.get(layer);
    if (!handler) return;
    layer.off?.('tileload', handler.load);
    layer.off?.('tileerror', handler.error);
    handlers.delete(layer);
    layers.delete(layer);
  };

  render('loading');
  return {
    setStatus: render,
    track,
    untrack,
    destroy() {
      if (hideTimer) clearTimeout(hideTimer);
      if (errorTimer) clearTimeout(errorTimer);
      for (const layer of [...layers]) untrack(layer);
      retryButton.removeEventListener('click', onRetry);
      status.remove();
    },
  };
}
