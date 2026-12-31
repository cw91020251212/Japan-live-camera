/** Only explicitly marked travel sections participate; other fragment links stay native. */
export function markTravelTarget(target: HTMLElement, id: string): void {
  target.id = id;
  target.dataset.travelTarget = '';
  target.tabIndex = -1;
}

export function findTravelTarget(page: HTMLElement | null, hash: string | null): HTMLElement | null {
  if (!page || !hash?.startsWith('#') || hash.length < 2) return null;
  let id: string;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return null; }
  // Never interpolate the URL into a CSS selector (even after decoding it).
  if (page.isConnected) {
    const byId = page.ownerDocument.getElementById(id);
    if (byId && page.contains(byId) && byId.hasAttribute('data-travel-target')) return byId;
  }
  const targets = page.querySelectorAll<HTMLElement>('[data-travel-target]');
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (target.id === id) return target;
  }
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (target.dataset.travelAliases?.split(' ').includes(id)) return target;
  }
  return null;
}

const bindings = new WeakMap<HTMLElement, () => void>();

/** Call after the final page is inserted, including mounts following async data/imports. */
export function bindTravelTargets(root: HTMLElement, page: HTMLElement | null): () => void {
  bindings.get(root)?.();
  const win = root.ownerDocument.defaultView;
  if (!win || !page || !root.contains(page) || !page.isConnected) return () => {};

  let disposed = false;
  let frame: number | undefined;
  let active: HTMLElement | null = null;
  let activeHash = '';
  const requestFrame = (callback: FrameRequestCallback): number => typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame(callback) : win.setTimeout(() => callback(0), 16);
  const cancelFrame = (id: number): void => {
    if (typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(id);
    else win.clearTimeout(id);
  };
  const cancel = (): void => {
    if (frame !== undefined) cancelFrame(frame);
    frame = undefined;
  };
  const connected = (): boolean => page.isConnected && root.contains(page);
  const visible = (): boolean => {
    if (!active || !page.contains(active)) return false;
    for (let parent = active.parentElement; parent && parent !== page; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS' && !(parent as HTMLDetailsElement).open) return false;
    }
    return true;
  };
  const scroll = (): void => {
    if (!disposed && connected() && win.location.hash === activeHash && visible()) {
      active?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    }
  };
  const settle = (): void => {
    cancel();
    // Two paints let native disclosure layout and the newly mounted page settle.
    frame = requestFrame(() => {
      frame = undefined;
      scroll();
      if (disposed || !connected() || win.location.hash !== activeHash || !visible()) return;
      frame = requestFrame(() => { frame = undefined; scroll(); });
    });
  };
  const reveal = (): void => {
    cancel();
    active = null;
    if (!connected()) { dispose(); return; }
    const hash = win.location.hash;
    const target = findTravelTarget(page, hash);
    if (!target) return;
    active = target;
    activeHash = hash;
    // Open only disclosures containing this exact result, not sibling categories.
    for (let parent = target.parentElement; parent && parent !== page; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') (parent as HTMLDetailsElement).open = true;
    }
    target.focus({ preventScroll: true });
    scroll();
    settle();
  };
  const onToggle = (event: Event): void => {
    const details = event.target;
    if (active && details instanceof win.HTMLElement && details.tagName === 'DETAILS' && details.contains(active)) {
      if (visible()) settle();
      else cancel();
    }
  };
  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof win.Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    // A repeated same-fragment click does not emit hashchange. Leave navigation
    // native, but reveal our result again if its disclosure was since closed.
    if (link.origin === win.location.origin && link.pathname === win.location.pathname
      && link.search === win.location.search && link.hash === win.location.hash) reveal();
  };
  // A root can be replaced by another route without a dedicated unmount API.
  const removal = new win.MutationObserver(() => { if (!connected()) dispose(); });
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    cancel();
    active = null;
    win.removeEventListener('hashchange', reveal);
    page.removeEventListener('toggle', onToggle, true);
    page.removeEventListener('click', onClick);
    removal.disconnect();
    if (bindings.get(root) === dispose) bindings.delete(root);
  };
  bindings.set(root, dispose);
  win.addEventListener('hashchange', reveal);
  page.addEventListener('toggle', onToggle, true);
  page.addEventListener('click', onClick);
  for (let node: Node | null = page.parentNode; node; node = node.parentNode) {
    removal.observe(node, { childList: true });
    if (node === root.ownerDocument.documentElement) break;
  }
  reveal();
  return dispose;
}
