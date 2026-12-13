export type AtlasView = { k: number; cx: number; cy: number };

type Point = { x: number; y: number };
type Contact = Point & { startX: number; startY: number; captured: boolean };
type Mapping = { left: number; top: number; sx: number; sy: number };
type SetViewOptions = { allowCenterOutside?: boolean };

/**
 * Coordinates are CSS pixels relative to the SVG; geography is 680 × 700 units.
 * onChange synchronously reports every changed view (and initialization).
 * Continuous pointer/wheel samples pass true so the renderer can batch painting.
 * Only user actions commit: pointer gesture end, debounced wheel, keyboard,
 * or zoomBy (also intended for buttons). setView/setFrame never onCommit.
 * Render geography with translate(w/2,h/2) scale(k) translate(-cx,-cy).
 */
export function bindAtlasViewport(
  svg: SVGSVGElement,
  options: { onChange: (v: AtlasView, continuous?: boolean) => void; onCommit?: (v: AtlasView) => void; extent?: { width: number; height: number } },
): {
  setFrame(w: number, h: number, minK: number, maxK: number): void;
  setView(v: AtlasView, options?: SetViewOptions): void;
  getView(): AtlasView;
  zoomBy(factor: number, at?: Point): void;
  destroy(): void;
} {
  let width = 680, height = 700, min = 1, max = 16;
  let view: AtlasView = { k: 1, cx: 340, cy: 350 };
  let focusCenter: Point | undefined;
  let destroyed = false;
  let gesturing = false, gestureChanged = false;
  let wheelTimer: ReturnType<typeof setTimeout> | undefined;
  const contacts = new Map<number, Contact>();
  let mapping: Mapping | undefined, mappingDirty = false;
  let suppressedClick: { until: number } | undefined;
  const originalTouchAction = svg.style.touchAction;
  const originalTabindex = svg.getAttribute('tabindex');
  svg.style.touchAction = 'none';
  if (originalTabindex === null) svg.setAttribute('tabindex', '0');
  const win = svg.ownerDocument.defaultView ?? window;
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
  const copy = () => ({ ...view });
  const extentWidth = options.extent?.width || 680, extentHeight = options.extent?.height || 700;
  const center = (n: number, extent: number, pixels: number, k: number, focus?: number) => {
    const half = pixels / (2 * k);
    // Permit a quarter of the visible geography as overscroll, even at fit.
    // At an edge at least 75% of the smaller map/viewport axis remains visible.
    const margin = Math.min(extent, pixels / k) / 4;
    const minCenter = Math.min(half, extent / 2) - margin;
    const maxCenter = Math.max(extent - half, extent / 2) + margin;
    if (focus === undefined) return clamp(n, minCenter, maxCenter);
    const focusMargin = Math.min(extent, pixels / k) / 2;
    return clamp(n, Math.min(minCenter, focus - focusMargin), Math.max(maxCenter, focus + focusMargin));
  };
  function apply(next: AtlasView, force = false, continuous = false): boolean {
    if (destroyed || ![next.k, next.cx, next.cy].every(Number.isFinite)) return false;
    const k = clamp(next.k, min, max);
    const bounded = { k, cx: center(next.cx, extentWidth, width, k, focusCenter?.x),
      cy: center(next.cy, extentHeight, height, k, focusCenter?.y) };
    const changed = bounded.k !== view.k || bounded.cx !== view.cx || bounded.cy !== view.cy;
    view = bounded;
    if (changed || force) {
      if (continuous) options.onChange(copy(), true);
      else options.onChange(copy());
    }
    return changed;
  }
  function commit() { if (!destroyed) options.onCommit?.(copy()); }
  function flushWheel() {
    if (wheelTimer !== undefined) {
      clearTimeout(wheelTimer);
      wheelTimer = undefined;
      commit();
      if (!contacts.size) mapping = undefined;
    }
  }
  function invalidateMapping() { mappingDirty = true; }
  function point(e: { clientX: number; clientY: number }): Point {
    if (!mapping || mappingDirty) {
      const rect = svg.getBoundingClientRect();
      const next = { left: rect.left, top: rect.top,
        sx: rect.width ? width / rect.width : 1, sy: rect.height ? height / rect.height : 1 };
      // Rebase existing samples after scroll/layout so a stationary finger
      // doesn't spuriously pan or pinch when the coordinate origin changes.
      if (mapping) {
        const old = mapping;
        for (const p of contacts.values()) {
          p.x = (p.x / old.sx + old.left - next.left) * next.sx;
          p.y = (p.y / old.sy + old.top - next.top) * next.sy;
          p.startX = (p.startX / old.sx + old.left - next.left) * next.sx;
          p.startY = (p.startY / old.sy + old.top - next.top) * next.sy;
        }
      }
      mapping = next; mappingDirty = false;
    }
    return { x: (e.clientX - mapping.left) * mapping.sx,
      y: (e.clientY - mapping.top) * mapping.sy };
  }
  function zoom(factor: number, at: Point = { x: width / 2, y: height / 2 }, continuous = false) {
    if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return false;
    const k = clamp(view.k * factor, min, max);
    return apply({ k, cx: view.cx + (at.x - width / 2) * (1 / view.k - 1 / k),
      cy: view.cy + (at.y - height / 2) * (1 / view.k - 1 / k) }, false, continuous);
  }
  function capture(id: number, p: Contact) {
    if (p.captured) return;
    p.captured = true;
    try { svg.setPointerCapture(id); } catch {
      p.captured = false; // Window listeners remain the fallback.
    }
  }
  function release(id: number, p: Contact) {
    if (!p.captured) return;
    try { if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id); } catch { /* Already released by the browser. */ }
  }
  function down(e: PointerEvent) {
    if (destroyed || e.button !== 0 || contacts.has(e.pointerId)) return;
    flushWheel();
    if (!contacts.size) suppressedClick = undefined; // Only a new gesture/tap resets suppression.
    const p = point(e);
    contacts.set(e.pointerId, { ...p, startX: p.x, startY: p.y, captured: false });
    if (contacts.size >= 2) {
      gesturing = true;
      for (const [id, contact] of contacts) capture(id, contact);
    }
    // No preventDefault, focus or capture on a normal down: SVG anchors keep taps.
  }
  function move(e: PointerEvent) {
    const p = contacts.get(e.pointerId);
    if (!p || destroyed) return;
    const next = point(e);
    const pair = Array.from(contacts.values()).slice(0, 2);
    if (contacts.size >= 2) {
      if (!pair.includes(p)) { p.x = next.x; p.y = next.y; return; }
      const [a, b] = pair;
      const oldMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const oldDistance = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = next.x; p.y = next.y;
      const newMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const k = oldDistance > 1 && distance > 1 ? clamp(view.k * distance / oldDistance, min, max) : view.k;
      gestureChanged = apply({ k,
        cx: view.cx + (oldMid.x - width / 2) / view.k - (newMid.x - width / 2) / k,
        cy: view.cy + (oldMid.y - height / 2) / view.k - (newMid.y - height / 2) / k,
      }, false, true) || gestureChanged;
    } else {
      if (!gesturing && Math.hypot(next.x - p.startX, next.y - p.startY) < 5) return;
      gesturing = true;
      capture(e.pointerId, p);
      gestureChanged = apply({ ...view, cx: view.cx - (next.x - p.x) / view.k,
        cy: view.cy - (next.y - p.y) / view.k }, false, true) || gestureChanged;
      p.x = next.x; p.y = next.y;
    }
    if (e.cancelable) e.preventDefault();
  }
  function end(e: PointerEvent) {
    const p = contacts.get(e.pointerId);
    if (!p) return;
    contacts.delete(e.pointerId); // Delete first: release can dispatch lostpointercapture.
    if (gesturing) suppressedClick = { until: Date.now() + 700 };
    release(e.pointerId, p);
    if (contacts.size === 0) {
      const changed = gestureChanged;
      gesturing = false; gestureChanged = false;
      if (wheelTimer === undefined) mapping = undefined;
      if (changed) commit();
    } else {
      // Surviving finger continues from its current location without a jump.
      for (const contact of contacts.values()) {
        contact.startX = contact.x; contact.startY = contact.y;
      }
    }
  }
  function lostCapture(e: PointerEvent) {
    // Touch implicitly captures a land path/anchor. Its loss bubbles during
    // transfer to the SVG; hasPointerCapture includes the pending new owner.
    // That is a hand-off, not the end of the contact. Genuine loss still ends it.
    try { if (svg.hasPointerCapture(e.pointerId)) return; } catch { /* No capture API. */ }
    end(e);
  }
  function click(e: MouseEvent) {
    if (e.detail === 0 || (!gesturing && (!suppressedClick || Date.now() > suppressedClick.until))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // Pinch compatibility clicks can identify the primary rather than last finger.
    // Keep suppression until expiry or the next genuine pointerdown.
  }
  function wheel(e: WheelEvent) {
    if (destroyed || !Number.isFinite(e.deltaY) || e.deltaY === 0) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
    if (zoom(Math.exp(clamp(-delta * 0.002, -1, 1)), point(e), true)) {
      if (wheelTimer !== undefined) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        wheelTimer = undefined;
        if (!contacts.size) mapping = undefined;
        commit();
      }, 160);
    }
    if (!contacts.size && wheelTimer === undefined) mapping = undefined;
  }
  function key(e: KeyboardEvent) {
    // Listener is SVG-local; links retain Enter/Space and page shortcuts elsewhere.
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element &&
      e.target.closest('input,textarea,select,[contenteditable="true"]'))) return;
    let changed = false;
    if (['+', '=', '-', '_', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      flushWheel();
      if (e.key === '+' || e.key === '=') changed = zoom(1.25);
      else if (e.key === '-' || e.key === '_') changed = zoom(1 / 1.25);
      else {
        const step = (e.shiftKey ? 120 : 40) / view.k;
        changed = apply({ ...view, cx: view.cx + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
          cy: view.cy + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0) });
      }
      if (changed) commit();
    }
  }
  function stopGesture(notify: boolean) {
    const changed = gestureChanged;
    const entries = Array.from(contacts.entries());
    if (gesturing && entries.length) suppressedClick = { until: Date.now() + 700 };
    contacts.clear();
    gesturing = false; gestureChanged = false;
    mapping = undefined;
    for (const [id, p] of entries) release(id, p);
    if (changed && notify) commit();
  }
  function abort() { stopGesture(true); }
  svg.addEventListener('pointerdown', down);
  win.addEventListener('pointermove', move, { passive: false });
  win.addEventListener('pointerup', end);
  win.addEventListener('pointercancel', end);
  svg.addEventListener('lostpointercapture', lostCapture);
  svg.addEventListener('click', click, true);
  svg.addEventListener('wheel', wheel, { passive: false });
  svg.addEventListener('keydown', key);
  win.addEventListener('blur', abort);
  win.addEventListener('scroll', invalidateMapping, true);
  win.addEventListener('resize', invalidateMapping);
  win.visualViewport?.addEventListener('scroll', invalidateMapping);
  win.visualViewport?.addEventListener('resize', invalidateMapping);
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(invalidateMapping) : undefined;
  resizeObserver?.observe(svg);
  return {
    setFrame(w, h, minK, maxK) {
      if (destroyed || ![w, h, minK, maxK].every(Number.isFinite) || w <= 0 || h <= 0 || minK <= 0 || maxK < minK) return;
      if (wheelTimer !== undefined) clearTimeout(wheelTimer);
      wheelTimer = undefined;
      stopGesture(false);
      width = w; height = h; min = minK; max = maxK;
      // The parent owns responsive CSS width/height; frame only sets pixel coordinates.
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      apply(view, true);
    },
    setView(v, setOptions) {
      if (destroyed || ![v.k, v.cx, v.cy].every(Number.isFinite)) return;
      if (wheelTimer !== undefined) clearTimeout(wheelTimer);
      wheelTimer = undefined;
      stopGesture(false);
      if (setOptions?.allowCenterOutside) focusCenter = { x: v.cx, y: v.cy };
      apply(v, true);
    },
    getView: copy,
    zoomBy(factor, at) { if (destroyed) return; flushWheel(); if (zoom(factor, at)) commit(); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (wheelTimer !== undefined) clearTimeout(wheelTimer);
      wheelTimer = undefined;
      stopGesture(false);
      suppressedClick = undefined;
      svg.removeEventListener('pointerdown', down);
      win.removeEventListener('pointermove', move);
      win.removeEventListener('pointerup', end);
      win.removeEventListener('pointercancel', end);
      svg.removeEventListener('lostpointercapture', lostCapture);
      svg.removeEventListener('click', click, true);
      svg.removeEventListener('wheel', wheel);
      svg.removeEventListener('keydown', key);
      win.removeEventListener('blur', abort);
      win.removeEventListener('scroll', invalidateMapping, true);
      win.removeEventListener('resize', invalidateMapping);
      win.visualViewport?.removeEventListener('scroll', invalidateMapping);
      win.visualViewport?.removeEventListener('resize', invalidateMapping);
      resizeObserver?.disconnect();
      svg.style.touchAction = originalTouchAction;
      if (originalTabindex === null) svg.removeAttribute('tabindex');
    },
  };
}
