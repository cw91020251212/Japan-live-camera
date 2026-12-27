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

  const scroll = (top: number): void => {
    win.scrollTo({ top, behavior: 'smooth' });
  };
  const pageBottom = (): number => Math.max(0, Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight) - win.innerHeight);
  let edgeDirection: -1 | 1 | undefined;
  let edgeWatchTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPageHeight = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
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

  const update = (): void => {
    const height = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
    if (height !== lastPageHeight) {
      lastPageHeight = height;
      if (edgeDirection === 1) {
        scroll(pageBottom());
        watchEdgeScroll();
      }
    }
    const canScroll = height > win.innerHeight + 120;
    up.hidden = !canScroll || win.scrollY <= 160;
    down.hidden = !canScroll || win.scrollY + win.innerHeight >= height - 80;
  };
  win.addEventListener('scroll', update, { passive: true });
  win.addEventListener('resize', update);
  const observer = new MutationObserver(update);
  observer.observe(doc.body, { childList: true, subtree: true });
  const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
  resizeObserver?.observe(doc.documentElement);
  resizeObserver?.observe(doc.body);
  update();

  return () => {
    observer.disconnect();
    resizeObserver?.disconnect();
    cancelHold();
    if (clearHoldTimer !== undefined) clearTimeout(clearHoldTimer);
    if (edgeWatchTimer !== undefined) clearTimeout(edgeWatchTimer);
    win.removeEventListener('wheel', cancelEdgeScroll);
    win.removeEventListener('touchstart', cancelEdgeScroll);
    win.removeEventListener('pointerup', cancelHold);
    win.removeEventListener('pointercancel', cancelHold);
    win.removeEventListener('blur', cancelHold);
    win.removeEventListener('scroll', update);
    win.removeEventListener('resize', update);
    controls.remove();
  };
}
