export function bindQuickScroll(doc: Document, win: Window = window): () => void {
  const controls = doc.createElement('div');
  controls.className = 'atlas-quick-scroll';
  controls.setAttribute('aria-label', '頁面快速捲動');

  const button = (label: string, symbol: string): HTMLButtonElement => {
    const element = doc.createElement('button');
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.title = label;
    element.innerHTML = `<span aria-hidden="true">${symbol}</span>`;
    return element;
  };

  const up = button('向上捲兩個畫面，長按到頁頂', '▲');
  const down = button('向下捲兩個畫面，長按到底部', '▼');
  controls.append(up, down);
  doc.body.append(controls);

  const syncMode = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent) || typeof win.requestAnimationFrame !== 'function';
  const scroll = (top: number): void => {
    win.scrollTo({ top, behavior: 'smooth' });
  };
  const readPageHeight = (): number => Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
  const pageBottom = (): number => Math.max(0, readPageHeight() - win.innerHeight);
  let edgeDirection: -1 | 1 | undefined;
  let edgeWatchTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPageHeight = syncMode ? readPageHeight() : 0;
  let heightDirty = true;
  let updateFrame = 0;
  let lastHideUp = true;
  let lastHideDown = true;
  up.hidden = true;
  down.hidden = true;
  const watchEdgeScroll = (): void => {
    if (edgeWatchTimer !== undefined) clearTimeout(edgeWatchTimer);
    if (edgeDirection === undefined) return;
    const distance = edgeDirection < 0 ? win.scrollY : Math.max(0, pageBottom() - win.scrollY);
    edgeWatchTimer = setTimeout(() => {
      edgeWatchTimer = undefined;
      if (edgeDirection === undefined) return;
      const atEdge = edgeDirection < 0 ? win.scrollY <= 0 : win.scrollY >= pageBottom();
      if (atEdge) edgeDirection = undefined;
      else {
        scroll(edgeDirection < 0 ? 0 : pageBottom());
        watchEdgeScroll();
      }
    }, Math.max(1500, 1200 + distance / 12000 * 1000));
  };
  const cancelEdgeScroll = (): void => {
    edgeDirection = undefined;
    if (edgeWatchTimer !== undefined) clearTimeout(edgeWatchTimer);
    edgeWatchTimer = undefined;
  };
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let clearHoldTimer: ReturnType<typeof setTimeout> | undefined;
  let holdTriggered = false;
  const cancelHold = (): void => {
    if (holdTimer !== undefined) clearTimeout(holdTimer);
    holdTimer = undefined;
    if (holdTriggered) {
      if (clearHoldTimer !== undefined) clearTimeout(clearHoldTimer);
      clearHoldTimer = setTimeout(() => { holdTriggered = false; }, 1000);
    }
  };
  const bindArrow = (element: HTMLButtonElement, direction: -1 | 1): void => {
    element.addEventListener('pointerdown', () => {
      cancelHold();
      if (clearHoldTimer !== undefined) clearTimeout(clearHoldTimer);
      clearHoldTimer = undefined;
      holdTriggered = false;
      cancelEdgeScroll();
      holdTimer = setTimeout(() => {
        holdTimer = undefined;
        holdTriggered = true;
        edgeDirection = direction;
        scroll(direction < 0 ? 0 : pageBottom());
        watchEdgeScroll();
      }, 500);
    });
    element.addEventListener('click', () => {
      if (holdTriggered) {
        holdTriggered = false;
        if (clearHoldTimer !== undefined) clearTimeout(clearHoldTimer);
        clearHoldTimer = undefined;
        return;
      }
      cancelEdgeScroll();
      scroll(Math.max(0, Math.min(pageBottom(), win.scrollY + direction * win.innerHeight * 2)));
    });
    element.addEventListener('contextmenu', event => {
      if (holdTriggered) event.preventDefault();
    });
  };
  bindArrow(up, -1);
  bindArrow(down, 1);
  win.addEventListener('pointerup', cancelHold);
  win.addEventListener('pointercancel', cancelHold);
  win.addEventListener('blur', cancelHold);
  win.addEventListener('wheel', cancelEdgeScroll, { passive: true });
  win.addEventListener('touchstart', cancelEdgeScroll, { passive: true });

  const applyUpdate = (): void => {
    updateFrame = 0;
    const height = heightDirty || !lastPageHeight ? readPageHeight() : lastPageHeight;
    heightDirty = false;
    if (height !== lastPageHeight) {
      lastPageHeight = height;
      if (edgeDirection === 1) {
        scroll(Math.max(0, height - win.innerHeight));
        watchEdgeScroll();
      }
    }
    const viewHeight = win.innerHeight;
    const scrollY = win.scrollY;
    const canScroll = height > viewHeight + 120;
    const hideUp = !canScroll || scrollY <= 160;
    const hideDown = !canScroll || scrollY + viewHeight >= height - 80;
    if (hideUp !== lastHideUp) { lastHideUp = hideUp; up.hidden = hideUp; }
    if (hideDown !== lastHideDown) { lastHideDown = hideDown; down.hidden = hideDown; }
  };
  const scheduleUpdate = (markHeightDirty = false): void => {
    if (markHeightDirty) heightDirty = true;
    if (syncMode) { applyUpdate(); return; }
    if (!updateFrame) updateFrame = win.requestAnimationFrame(applyUpdate);
  };
  const onScroll = (): void => scheduleUpdate(false);
  const onResize = (): void => scheduleUpdate(true);
  win.addEventListener('scroll', onScroll, { passive: true });
  win.addEventListener('resize', onResize);
  const isIgnoredMutationTarget = (node: Node): boolean => {
    if (node === controls || controls.contains(node)) return true;
    const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
    if (!element) return false;
    return Boolean(element.closest('.leaflet-pane, .leaflet-control-container, .maplibregl-map, svg'));
  };
  const ResizeObserverCtor = (win as Window & typeof globalThis).ResizeObserver ?? (typeof ResizeObserver === 'function' ? ResizeObserver : undefined);
  const useMutationObserver = syncMode || typeof ResizeObserverCtor !== 'function';
  const observer = useMutationObserver ? new MutationObserver(records => {
    if (!syncMode && records.every(record => isIgnoredMutationTarget(record.target))) return;
    scheduleUpdate(true);
  }) : undefined;
  observer?.observe(doc.body, { childList: true, subtree: true });
  // ResizeObserver runs after layout completes, avoiding forced synchronous reflows during scroll/zoom.
  const resizeObserver = typeof ResizeObserverCtor !== 'function' ? undefined : new ResizeObserverCtor(() => {
    heightDirty = true;
    applyUpdate();
  });
  resizeObserver?.observe(doc.documentElement);
  resizeObserver?.observe(doc.body);
  if (useMutationObserver) scheduleUpdate(true);

  return () => {
    if (updateFrame && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(updateFrame);
    updateFrame = 0;
    observer?.disconnect();
    resizeObserver?.disconnect();
    cancelHold();
    if (clearHoldTimer !== undefined) clearTimeout(clearHoldTimer);
    if (edgeWatchTimer !== undefined) clearTimeout(edgeWatchTimer);
    win.removeEventListener('wheel', cancelEdgeScroll);
    win.removeEventListener('touchstart', cancelEdgeScroll);
    win.removeEventListener('pointerup', cancelHold);
    win.removeEventListener('pointercancel', cancelHold);
    win.removeEventListener('blur', cancelHold);
    win.removeEventListener('scroll', onScroll);
    win.removeEventListener('resize', onResize);
    controls.remove();
  };
}
