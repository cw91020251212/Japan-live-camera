import './atlas-fullscreen.css';

/** Fullscreen is scoped to this document (and therefore to the available iframe). */
export function bindAtlasFullscreen(
  sheet: HTMLElement,
  toggle: HTMLButtonElement,
  onLayout: () => void,
  closeList: () => void,
): () => void {
  const doc = sheet.ownerDocument;
  const win = doc.defaultView!;
  let active = false, disposed = false, sequence = 0, nativeSeen = false;
  let requesting = false, exiting: Promise<void> | null = null;
  let restore: (() => void)[] = [];
  let activeListeners: (() => void)[] = [];
  let returnFocus: Element | null = null;
  const isolated = new Set<Element>();
  const ancestors = new Set<Element>();
  const focusable = 'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]';

  function label() {
    toggle.classList.add('pa-fullscreen');
    const name = active ? '退出全螢幕' : '全螢幕';
    if (!toggle.hasAttribute('data-icon-only')) toggle.textContent = name;
    toggle.setAttribute('aria-label', name);
    toggle.title = name;
    toggle.setAttribute('aria-pressed', String(active));
  }
  function listen(target: EventTarget, type: string, listener: EventListener, capture = false) {
    target.addEventListener(type, listener, capture);
    activeListeners.push(() => target.removeEventListener(type, listener, capture));
  }
  function attribute(element: Element, name: string, value: string) {
    const previous = element.getAttribute(name);
    element.setAttribute(name, value);
    restore.push(() => previous === null ? element.removeAttribute(name) : element.setAttribute(name, previous));
  }
  function className(element: Element, name: string) {
    if (element.classList.contains(name)) return;
    element.classList.add(name);
    restore.push(() => element.classList.remove(name));
  }
  function style(element: HTMLElement, name: string, value: string) {
    const previous = element.style.getPropertyValue(name);
    const priority = element.style.getPropertyPriority(name);
    element.style.setProperty(name, value, 'important');
    restore.push(() => previous ? element.style.setProperty(name, previous, priority) : element.style.removeProperty(name));
  }
  function isolate() {
    // Leave the sheet in place: its SVG, overlays, listeners and inherited styles survive.
    for (let branch: Element = sheet; branch.parentElement; branch = branch.parentElement) {
      const parent = branch.parentElement;
      if (!ancestors.has(parent)) {
        ancestors.add(parent);
        className(parent, 'pa-fullscreen-ancestor');
      }
      for (const sibling of Array.from(parent.children)) {
        if (sibling === branch || isolated.has(sibling)) continue;
        isolated.add(sibling);
        attribute(sibling, 'inert', '');
        attribute(sibling, 'aria-hidden', 'true');
        className(sibling, 'pa-fullscreen-hidden');
      }
      if (parent === doc.body) break;
    }
  }
  function controls() {
    return Array.from(sheet.querySelectorAll<HTMLElement | SVGElement>(focusable)).filter(element => {
      if (element.tabIndex < 0 || element.matches(':disabled') || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
      const computed = win.getComputedStyle(element);
      return computed.display !== 'none' && computed.visibility !== 'hidden';
    });
  }
  function focusInside() {
    const target = sheet.contains(toggle) && !toggle.disabled ? toggle : controls()[0] ?? sheet;
    target.focus({ preventScroll: true });
  }
  function exitNative() {
    if (doc.fullscreenElement !== sheet || !doc.exitFullscreen || exiting) return;
    try {
      exiting = Promise.resolve(doc.exitFullscreen()).catch(() => undefined).then(() => {
        exiting = null;
        // A quick exit/re-entry may still be using the CSS fallback. Never revive UI here.
        if (!disposed) onLayout();
      });
    } catch { exiting = null; }
  }
  function leave() {
    ++sequence;
    if (active) {
      active = false;
      nativeSeen = false;
      for (const remove of activeListeners.splice(0)) remove();
      for (const reset of restore.splice(0).reverse()) reset();
      isolated.clear(); ancestors.clear();
      label();
      if (returnFocus?.isConnected && 'focus' in returnFocus) {
        (returnFocus as HTMLElement).focus({ preventScroll: true });
      }
      returnFocus = null;
      if (!disposed) onLayout();
    }
    exitNative();
  }
  function fullscreenChanged() {
    if (doc.fullscreenElement === sheet) {
      nativeSeen = true;
      onLayout();
    } else if (nativeSeen && !exiting) {
      leave();
    } else {
      nativeSeen = false;
      onLayout();
    }
  }
  function keydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      if (event.defaultPrevented) return;
      event.preventDefault();
      // Run after the dropdown's own handler (window bubble), or close it ourselves.
      if (sheet.querySelector('[aria-expanded="true"]')) { closeList(); return; }
      leave();
    } else if (event.key === 'Tab' && !event.defaultPrevented) {
      const items = controls();
      const first = items[0], last = items.at(-1);
      if (!first) { event.preventDefault(); sheet.focus({ preventScroll: true }); }
      else if (!sheet.contains(doc.activeElement) || (event.shiftKey ? doc.activeElement === first : doc.activeElement === last)) {
        event.preventDefault(); (event.shiftKey ? last! : first).focus({ preventScroll: true });
      }
    }
  }
  function detailAction(event: MouseEvent) {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('.castle-map-open-card, .wh-popup-detail, .mt-popup-detail, .ma-pin-open-details, .ma-cluster-detail')) return;
    // Leaflet may render a popup inside the fullscreen sheet. In that case
    // the detail view remains inside the same interaction surface and can
    // safely keep fullscreen; only external overlays need the exit below.
    if (sheet.matches('.wh-map-frame') && sheet.contains(target)) return;
    // Detail dialogs/cards live outside the fullscreen sheet. Leave first so
    // the sheet's inert siblings and fixed overlay cannot cover the new view.
    if (active) leave();
  }
  function enter() {
    if (disposed || !sheet.isConnected) return;
    const current = ++sequence;
    active = true;
    observeChain();
    returnFocus = doc.activeElement;
    closeList();
    className(sheet, 'is-fullscreen');
    if (!sheet.hasAttribute('tabindex')) attribute(sheet, 'tabindex', '-1');
    isolate();
    const x = win.scrollX, y = win.scrollY;
    // Fixed-body locking also works on iOS, where overflow:hidden alone does not.
    restore.push(() => win.scrollTo(x, y));
    style(doc.documentElement, 'overflow', 'hidden');
    style(doc.body, 'overflow', 'hidden');
    style(doc.body, 'position', 'fixed');
    style(doc.body, 'top', `${-y}px`);
    style(doc.body, 'left', `${-x}px`);
    style(doc.body, 'width', '100%');
    label();
    listen(doc, 'fullscreenchange', fullscreenChanged);
    listen(win, 'keydown', keydown as EventListener);
    listen(doc, 'focusin', (() => {
      if (active && !sheet.contains(doc.activeElement)) focusInside();
    }) as EventListener);
    listen(win, 'resize', onLayout);
    listen(win, 'orientationchange', onLayout);
    if (win.visualViewport) {
      listen(win.visualViewport, 'resize', onLayout);
      listen(win.visualViewport, 'scroll', onLayout);
    }
    focusInside();
    onLayout();
    // Call synchronously in the click's user activation; restrictions/rejection keep CSS mode.
    if (!sheet.requestFullscreen || requesting || exiting || (doc.fullscreenElement && doc.fullscreenElement !== sheet)) return;
    if (doc.fullscreenElement === sheet) { nativeSeen = true; return; }
    requesting = true;
    try {
      Promise.resolve(sheet.requestFullscreen()).then(() => {
        requesting = false;
        if (disposed || !active) { exitNative(); return; }
        // A surviving re-entry can adopt the native sheet, but no stale promise enters UI.
        if (current !== sequence) { nativeSeen = doc.fullscreenElement === sheet; return; }
        nativeSeen = doc.fullscreenElement === sheet;
        onLayout();
      }, () => {
        requesting = false;
        if (!disposed && active && current === sequence) onLayout();
      });
    } catch { requesting = false; }
  }
  function click() { if (active) leave(); else enter(); }
  function pageHide(event: PageTransitionEvent) {
    // An intact bfcache document returns without another mount. Leave fullscreen,
    // but keep its toggle live on a persisted page.
    if (event.persisted) leave(); else destroy();
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    leave();
    doc.removeEventListener('click', detailAction, true);
    toggle.removeEventListener('click', click);
    win.removeEventListener('pagehide', pageHide);
    win.removeEventListener('popstate', leave);
    win.removeEventListener('hashchange', leave);
    observer.disconnect();
  }
  let watchingSubtree = false;
  const observeChain = () => {
    observer.disconnect();
    if (sheet.isConnected && toggle.isConnected) {
      watchingSubtree = false;
      const roots = new Set<Node>();
      for (const start of [sheet, toggle]) {
        for (let node: Node | null = start.parentNode; node; node = node.parentNode) {
          roots.add(node);
          if (node === doc.body || node === doc.documentElement) break;
        }
      }
      for (const node of roots) observer.observe(node, { childList: true });
    } else {
      watchingSubtree = true;
      observer.observe(doc.body, { childList: true, subtree: true });
    }
  };
  const observer = new MutationObserver(() => {
    if (!sheet.isConnected || !toggle.isConnected) {
      if (!watchingSubtree) destroy();
      return;
    }
    if (watchingSubtree) observeChain();
    if (active) isolate();
  });
  observeChain();
  // Leaflet may render popup content outside the fullscreen sheet. Capture at
  // document level so those detail actions can also release the old overlay.
  doc.addEventListener('click', detailAction, true);
  toggle.addEventListener('click', click);
  win.addEventListener('pagehide', pageHide);
  win.addEventListener('popstate', leave);
  win.addEventListener('hashchange', leave);
  label();
  return destroy;
}
