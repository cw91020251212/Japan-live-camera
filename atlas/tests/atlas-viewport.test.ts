// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { bindAtlasViewport, type AtlasView } from '../src/atlas-viewport';

let svg: SVGSVGElement;
let anchor: SVGAElement;
let controller: ReturnType<typeof bindAtlasViewport>;
type ViewChange = (view: AtlasView, continuous?: boolean) => void;
type ViewCommit = (view: AtlasView) => void;
let change: Mock<ViewChange>, commit: Mock<ViewCommit>;
let captures: Set<number>;
function pointer(type: string, id: number, x: number, y: number, target: EventTarget = svg) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: id });
  target.dispatchEvent(event);
  return event;
}
function click(detail = 1, id?: number) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail });
  if (id !== undefined) Object.defineProperty(event, 'pointerId', { value: id });
  // A prevented test-navigation listener avoids jsdom's asynchronous navigation.
  anchor.dispatchEvent(event);
  return event;
}
function world(x: number, y: number) {
  const v = controller.getView();
  return { x: v.cx + (x - 340) / v.k, y: v.cy + (y - 350) / v.k };
}
beforeEach(() => {
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  anchor = document.createElementNS('http://www.w3.org/2000/svg', 'a');
  anchor.setAttribute('href', '#prefecture');
  svg.append(anchor); document.body.append(svg);
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 680, bottom: 700, width: 680, height: 700, toJSON() {} });
  captures = new Set();
  Object.defineProperties(svg, {
    setPointerCapture: { value: vi.fn((id: number) => captures.add(id)), configurable: true },
    hasPointerCapture: { value: (id: number) => captures.has(id), configurable: true },
    releasePointerCapture: { value: vi.fn((id: number) => {
      captures.delete(id);
      pointer('lostpointercapture', id, 0, 0);
    }), configurable: true },
  });
  change = vi.fn<ViewChange>(); commit = vi.fn<ViewCommit>();
  controller = bindAtlasViewport(svg, { onChange: change, onCommit: commit });
  controller.setFrame(680, 700, 1, 8);
});
afterEach(() => { controller.destroy(); svg.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('atlas viewport geometry and event contract', () => {
  it('sets the viewBox frame without fixing responsive CSS and renders without persistence', () => {
    svg.style.width = '100%'; svg.style.height = '100%';
    controller.setFrame(680, 700, 1, 8);
    controller.setView({ k: 2, cx: 300, cy: 400 });
    expect(svg.getAttribute('viewBox')).toBe('0 0 680 700');
    expect(svg.style.width).toBe('100%');
    expect(svg.style.height).toBe('100%');
    expect(change).toHaveBeenLastCalledWith({ k: 2, cx: 300, cy: 400 });
    expect(commit).not.toHaveBeenCalled();
  });
  it('anchors zoom in and zoom out to the same geography point', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    const before = world(440, 430);
    controller.zoomBy(2, { x: 440, y: 430 });
    expect(world(440, 430)).toEqual(before);
    controller.zoomBy(0.5, { x: 440, y: 430 });
    expect(world(440, 430)).toEqual(before);
    expect(controller.getView()).toEqual({ k: 2, cx: 340, cy: 350 });
    expect(commit).toHaveBeenCalledTimes(2);
  });
  it('limits scale and constrains map visibility on all edges', () => {
    controller.setView({ k: 99, cx: -999, cy: 9999 });
    expect(controller.getView()).toEqual({ k: 8, cx: 680 / 8 / 4, cy: 700 - 700 / 8 / 4 });
    controller.setView({ k: 0.1, cx: 0, cy: 0 });
    expect(controller.getView()).toEqual({ k: 1, cx: 170, cy: 175 });
    controller.zoomBy(0.001);
    expect(commit).not.toHaveBeenCalled();
  });
  it('allows a specific map to opt into an extended geographic extent', () => {
    controller.destroy();
    controller = bindAtlasViewport(svg, { onChange: change, extent: { width: 960, height: 960 } });
    controller.setFrame(680, 700, 1, 8);
    controller.setView({ k: 8, cx: 914, cy: 932 });
    expect(controller.getView()).toEqual({ k: 8, cx: 914, cy: 932 });
  });
  it('opts into a focused center outside shared bounds and preserves it through resize and manual pan', () => {
    const focused = { k: 4, cx: 1120, cy: -90 };
    controller.setView(focused, { allowCenterOutside: true });
    expect(controller.getView()).toEqual(focused);
    controller.setFrame(800, 700, 1, 8);
    expect(controller.getView()).toEqual(focused);
    vi.mocked(svg.getBoundingClientRect).mockReturnValue({ x: 0, y: 0, left: 0, top: 0,
      right: 800, bottom: 700, width: 800, height: 700, toJSON() {} });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 320, 320, window);
    expect(controller.getView()).toEqual({ k: 4, cx: 1115, cy: -95 });
    pointer('pointerup', 1, 320, 320, window);
    expect(commit).toHaveBeenCalledOnce();
  });
  it('allows local fit to zoom out without snapping, and an explicit country reset', () => {
    controller.setView({ k: 5, cx: 450, cy: 500 });
    controller.zoomBy(0.01);
    expect(controller.getView()).toEqual({ k: 1, cx: 450, cy: 500 });
    controller.setView({ k: 4, cx: 500, cy: 500 });
    controller.setView({ k: 1, cx: 340, cy: 350 });
    expect(controller.getView()).toEqual({ k: 1, cx: 340, cy: 350 });
    expect(commit).toHaveBeenCalledTimes(1);
  });
  it('allows bounded movement on letterboxed axes rather than locking them', () => {
    controller.setFrame(800, 350, 0.5, 8);
    controller.setView({ k: 0.5, cx: 650, cy: 100 });
    expect(controller.getView()).toEqual({ k: 0.5, cx: 510, cy: 175 });
    controller.setView({ k: 0.5, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 320, 330, window);
    expect(controller.getView().cx).toBeCloseTo(340 - 20 * 800 / 680 / 0.5);
    expect(controller.getView()).toMatchObject({ k: 0.5, cy: 320 });
  });
  it.each([1, 1.25, 2])('follows a diagonal drag at overview/ordinary scale %s', (k) => {
    controller.setView({ k, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 340, 330, window);
    expect(controller.getView()).toEqual({ k, cx: 340 - 40 / k, cy: 350 - 30 / k });
    pointer('pointerup', 1, 340, 330, window);
    expect(commit).toHaveBeenCalledOnce();
  });
  it.each([1, 1.25, 2, 8])('retains geography at every extreme edge at scale %s', (k) => {
    for (const cx of [-1e6, 1e6]) for (const cy of [-1e6, 1e6]) {
      controller.setView({ k, cx, cy });
      const v = controller.getView();
      const overlap = (center: number, extent: number, pixels: number) =>
        Math.min(extent, center + pixels / (2 * k)) - Math.max(0, center - pixels / (2 * k));
      expect(overlap(v.cx, 680, 680)).toBeGreaterThanOrEqual(Math.min(680, 680 / k) * 0.75);
      expect(overlap(v.cy, 700, 700)).toBeGreaterThanOrEqual(Math.min(700, 700 / k) * 0.75);
    }
  });
  it('ignores invalid frames/views and returns a defensive view copy', () => {
    controller.setFrame(0, 700, 1, 8);
    controller.setFrame(680, 700, -1, 8);
    controller.setFrame(680, 700, 2, 1);
    controller.setView({ k: NaN, cx: 340, cy: 350 });
    controller.zoomBy(Infinity);
    controller.zoomBy(-1);
    const v = controller.getView(); v.cx = 0;
    expect(controller.getView()).toEqual({ k: 1, cx: 340, cy: 350 });
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('pointer gestures and SVG anchor navigation', () => {
  it.each(['path', 'a'])('keeps land %s capture transfer alive through one/two/surviving fingers', (tag) => {
    const land = tag === 'a' ? anchor : document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (land !== anchor) anchor.append(land);
    Object.defineProperty(svg, 'setPointerCapture', { value: vi.fn((id: number) => {
      captures.add(id); // New owner/pending owner is already SVG at the loss event.
      pointer('lostpointercapture', id, 0, 0, land);
    }), configurable: true });
    controller.setView({ k: 1, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 290, 350, land);
    pointer('pointermove', 1, 310, 370, window);
    expect(controller.getView()).toEqual({ k: 1, cx: 320, cy: 330 });
    // Also model the browser's deferred transfer event after the triggering move.
    pointer('lostpointercapture', 1, 310, 370, land);
    pointer('pointermove', 1, 320, 370, window);
    expect(controller.getView().cx).toBe(310);
    const focus = world(370, 370);
    pointer('pointerdown', 2, 420, 370, land);
    pointer('pointermove', 2, 520, 370, window);
    expect(controller.getView().k).toBe(2);
    expect(world(420, 370)).toEqual(focus);
    expect(captures.size).toBe(2);
    expect(commit).not.toHaveBeenCalled();
    pointer('pointerup', 2, 520, 370, window);
    const previous = controller.getView();
    pointer('pointermove', 1, 340, 390, window);
    expect(controller.getView()).toEqual({ ...previous, cx: previous.cx - 10, cy: previous.cy - 10 });
    pointer('pointerup', 1, 340, 390, window);
    expect(captures.size).toBe(0);
    expect(commit).toHaveBeenCalledOnce();
    const ended = controller.getView();
    pointer('pointermove', 1, 500, 500, window);
    expect(controller.getView()).toEqual(ended);
  });
  it('transfers both land contacts when a pinch starts before any one-finger drag', () => {
    const land = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    anchor.append(land);
    Object.defineProperty(svg, 'setPointerCapture', { value: vi.fn((id: number) => {
      captures.add(id);
      pointer('lostpointercapture', id, 0, 0, land);
    }), configurable: true });
    const focus = world(340, 350);
    pointer('pointerdown', 1, 290, 350, land);
    pointer('pointerdown', 2, 390, 350, land);
    expect(captures.size).toBe(2);
    pointer('pointermove', 2, 490, 350, window);
    expect(controller.getView().k).toBe(2);
    expect(world(390, 350)).toEqual(focus);
    pointer('pointerup', 1, 290, 350, window);
    const previous = controller.getView();
    pointer('pointermove', 2, 510, 370, window);
    expect(controller.getView()).toEqual({ ...previous, cx: previous.cx - 10, cy: previous.cy - 10 });
    pointer('pointerup', 2, 510, 370, window);
    expect(commit).toHaveBeenCalledOnce();
    expect(captures.size).toBe(0);
  });
  it.each(['pointercancel', 'lostpointercapture'])('clears a truly ended %s contact while its partner survives', (type) => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 290, 350, anchor);
    pointer('pointerdown', 2, 390, 350, anchor);
    pointer('pointermove', 2, 490, 350, window);
    if (type === 'lostpointercapture') captures.delete(2);
    pointer(type, 2, 490, 350, type === 'lostpointercapture' ? svg : window);
    const previous = controller.getView();
    pointer('pointermove', 2, 600, 500, window);
    expect(controller.getView()).toEqual(previous);
    pointer('pointermove', 1, 310, 370, window);
    expect(controller.getView()).toEqual({ ...previous, cx: previous.cx - 20 / previous.k, cy: previous.cy - 20 / previous.k });
    expect(commit).not.toHaveBeenCalled();
    pointer('pointerup', 1, 310, 370, window);
    expect(commit).toHaveBeenCalledOnce();
    expect(captures.size).toBe(0);
  });
  it('leaves taps and small pointer jitter uncaptured and navigable', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    expect(pointer('pointerdown', 1, 200, 200, anchor).defaultPrevented).toBe(false);
    pointer('pointermove', 1, 202, 201, window);
    expect(captures.size).toBe(0);
    pointer('pointerup', 1, 202, 201, window);
    click();
    expect(navigation).toHaveBeenCalledOnce();
    expect(commit).not.toHaveBeenCalled();
  });
  it('translates in world units, capturing only after threshold and committing once', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    expect(captures.size).toBe(0);
    const move = pointer('pointermove', 1, 320, 310, window);
    expect(move.defaultPrevented).toBe(true);
    expect(captures.has(1)).toBe(true);
    expect(controller.getView()).toEqual({ k: 2, cx: 330, cy: 345 });
    expect(commit).not.toHaveBeenCalled();
    pointer('pointerup', 1, 320, 310, window);
    expect(captures.size).toBe(0);
    expect(commit).toHaveBeenCalledOnce();
  });
  it('blocks the gesture click but allows the next genuine tap and keyboard activation', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 330, 300, window);
    pointer('pointerup', 1, 330, 300, window);
    click(0);
    expect(navigation).toHaveBeenCalledOnce();
    navigation.mockClear();
    expect(click(1, 1).defaultPrevented).toBe(true);
    expect(navigation).not.toHaveBeenCalled();
    pointer('pointerdown', 2, 300, 300, anchor);
    pointer('pointerup', 2, 300, 300, window);
    click(1, 2);
    click(0);
    expect(navigation).toHaveBeenCalledTimes(2);
  });
  it('a new tap is not blocked even if the previous browser emitted no synthetic click', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 330, 300, window);
    pointer('pointerup', 1, 330, 300, window);
    pointer('pointerdown', 2, 300, 300, anchor);
    pointer('pointerup', 2, 300, 300, window);
    click();
    expect(navigation).toHaveBeenCalledOnce();
  });
  it('keeps the geography beneath a moving pinch midpoint anchored', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    const before = world(340, 350);
    pointer('pointerdown', 1, 290, 350, anchor);
    pointer('pointerdown', 2, 390, 350, anchor);
    pointer('pointermove', 2, 490, 350, window);
    expect(controller.getView().k).toBe(4);
    expect(world(390, 350)).toEqual(before);
    pointer('pointermove', 1, 340, 350, window);
    expect(controller.getView().k).toBe(3);
    expect(world(415, 350)).toEqual(before);
    pointer('pointerup', 2, 490, 350, window);
    expect(commit).not.toHaveBeenCalled();
    const previous = controller.getView();
    pointer('pointermove', 1, 370, 380, window);
    expect(controller.getView().cx).toBeCloseTo(previous.cx - 10);
    expect(controller.getView().cy).toBeCloseTo(previous.cy - 10);
    pointer('pointerup', 1, 370, 380, window);
    expect(commit).toHaveBeenCalledOnce();
    expect(captures.size).toBe(0);
  });
  it('handles cancel/lost capture without stranded gestures or duplicate commits', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300);
    pointer('pointermove', 1, 320, 300, window);
    pointer('pointercancel', 1, 320, 300, window);
    pointer('lostpointercapture', 1, 320, 300);
    expect(commit).toHaveBeenCalledOnce();
    const ended = controller.getView();
    pointer('pointermove', 1, 400, 300, window);
    expect(controller.getView()).toEqual(ended);
  });
  it('falls back to window listeners if capture is unavailable', () => {
    Object.defineProperty(svg, 'setPointerCapture', { value: () => { throw Error('not available'); } });
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300);
    pointer('pointermove', 1, 320, 300, window);
    pointer('pointerup', 1, 320, 300, window);
    expect(controller.getView().cx).toBe(330);
    expect(commit).toHaveBeenCalledOnce();
  });
  it('terminates an unexpected capture loss and blocks its synthetic navigation', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 320, 300, window);
    captures.delete(1);
    pointer('lostpointercapture', 1, 320, 300);
    pointer('pointerup', 1, 320, 300, window);
    click(1, 1);
    expect(navigation).not.toHaveBeenCalled();
    expect(commit).toHaveBeenCalledOnce();
  });
  it('suppresses primary-finger compatibility clicks after the other finger releases last', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 290, 350, anchor);
    pointer('pointerdown', 2, 390, 350, anchor);
    pointer('pointermove', 2, 490, 350, window);
    pointer('pointerup', 1, 290, 350, window);
    pointer('pointerup', 2, 490, 350, window);
    click(1, 1); click(1, 2);
    expect(navigation).not.toHaveBeenCalled();
    click(0);
    expect(navigation).toHaveBeenCalledOnce();
  });
  it('suppresses navigation during an ongoing pinch and finger replacement', () => {
    const navigation = vi.fn((e: Event) => e.preventDefault());
    anchor.addEventListener('click', navigation);
    pointer('pointerdown', 1, 290, 350, anchor);
    pointer('pointerdown', 2, 390, 350, anchor);
    click(1, 1);
    pointer('pointerup', 2, 390, 350, window);
    pointer('pointerdown', 3, 390, 350, anchor);
    click(1, 2);
    expect(navigation).not.toHaveBeenCalled();
    click(0);
    expect(navigation).toHaveBeenCalledOnce();
  });
  it('a programmatic preset cancels a live gesture without persisting or late-event clobbering', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 320, 300, window);
    controller.setView({ k: 4, cx: 450, cy: 450 });
    pointer('pointermove', 1, 400, 300, window);
    pointer('pointerup', 1, 400, 300, window);
    expect(controller.getView()).toEqual({ k: 4, cx: 450, cy: 450 });
    expect(captures.size).toBe(0);
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('coordinate mapping and continuous samples', () => {
  it('measures once for land down, many moves, pinch and surviving finger; refreshes for the next gesture', () => {
    vi.mocked(svg.getBoundingClientRect).mockClear();
    pointer('pointerdown', 1, 290, 350, anchor);
    for (let x = 300; x <= 340; x += 10) pointer('pointermove', 1, x, 350, window);
    pointer('pointerdown', 2, 440, 350, anchor);
    pointer('pointermove', 2, 490, 350, window);
    pointer('pointerup', 2, 490, 350, window);
    pointer('pointermove', 1, 350, 360, window);
    expect(svg.getBoundingClientRect).toHaveBeenCalledOnce();
    pointer('pointerup', 1, 350, 360, window);
    pointer('pointerdown', 3, 300, 300, anchor);
    expect(svg.getBoundingClientRect).toHaveBeenCalledTimes(2);
  });
  it.each(['scroll', 'resize'])('invalidates on %s without phantom motion, and reuses the refreshed mapping', (type) => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    vi.mocked(svg.getBoundingClientRect).mockClear();
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 320, 320, window);
    const previous = controller.getView();
    vi.mocked(svg.getBoundingClientRect).mockReturnValue({ x: 20, y: 40, left: 20, top: 40,
      width: 340, height: 350, right: 360, bottom: 390, toJSON() {} });
    // Nested scrolling doesn't bubble but the capture-phase listener sees it.
    (type === 'scroll' ? anchor : window).dispatchEvent(new Event(type));
    expect(svg.getBoundingClientRect).toHaveBeenCalledOnce();
    pointer('pointermove', 1, 320, 320, window);
    expect(controller.getView()).toEqual(previous);
    pointer('pointermove', 1, 330, 330, window);
    expect(controller.getView()).toEqual({ ...previous, cx: previous.cx - 10, cy: previous.cy - 10 });
    expect(svg.getBoundingClientRect).toHaveBeenCalledTimes(2);
  });
  it('refreshes on mobile visual viewport changes and SVG resize, with listener cleanup', () => {
    controller.destroy();
    const viewport = new EventTarget();
    const remove = vi.spyOn(viewport, 'removeEventListener');
    vi.stubGlobal('visualViewport', viewport);
    let resized: (() => void) | undefined;
    const observe = vi.fn(), disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resized = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    controller = bindAtlasViewport(svg, { onChange: change, onCommit: commit });
    controller.setFrame(680, 700, 1, 8);
    expect(observe.mock.calls.length).toBe(1);
    vi.mocked(svg.getBoundingClientRect).mockClear();
    pointer('pointerdown', 1, 300, 300, anchor);
    for (const type of ['scroll', 'resize']) {
      viewport.dispatchEvent(new Event(type));
      pointer('pointermove', 1, 300, 300, window);
    }
    resized?.();
    pointer('pointermove', 1, 300, 300, window);
    expect(vi.mocked(svg.getBoundingClientRect).mock.calls.length).toBe(4);
    controller.destroy();
    expect(disconnect.mock.calls.length).toBe(1);
    expect(remove.mock.calls.map(([type]) => type)).toEqual(['scroll', 'resize']);
  });
  it('keeps pinch focus after layout changes rebase both fingers', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 290, 350, anchor);
    pointer('pointerdown', 2, 390, 350, anchor);
    vi.mocked(svg.getBoundingClientRect).mockReturnValue({ x: 0, y: 0, left: 0, top: 0,
      width: 340, height: 350, right: 340, bottom: 350, toJSON() {} });
    window.dispatchEvent(new Event('resize'));
    pointer('pointermove', 1, 290, 350, window);
    expect(controller.getView()).toEqual({ k: 2, cx: 340, cy: 350 });
    const before = world(680, 700);
    pointer('pointermove', 2, 440, 350, window);
    expect(controller.getView().k).toBe(3);
    expect(world(730, 700)).toEqual(before);
  });
  it('keeps synchronous sample callbacks and marks only pointer/wheel changes continuous', () => {
    change.mockClear();
    pointer('pointerdown', 1, 300, 300, anchor);
    pointer('pointermove', 1, 310, 310, window);
    expect(change).toHaveBeenLastCalledWith(controller.getView(), true);
    pointer('pointermove', 1, 320, 320, window);
    expect(change).toHaveBeenCalledTimes(2);
    expect(commit).not.toHaveBeenCalled();
    pointer('pointerup', 1, 320, 320, window);
    expect(commit).toHaveBeenLastCalledWith(controller.getView());
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    expect(change).toHaveBeenLastCalledWith(controller.getView(), true);
    controller.zoomBy(1.1);
    expect(change).toHaveBeenLastCalledWith(controller.getView());
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(change).toHaveBeenLastCalledWith(controller.getView());
    controller.setView({ k: 2, cx: 340, cy: 350 });
    expect(change).toHaveBeenLastCalledWith(controller.getView());
    controller.setFrame(680, 700, 1, 8);
    expect(change).toHaveBeenLastCalledWith(controller.getView());
  });
  it('caches a wheel burst, invalidates on scroll, and expires the cache with its transaction', () => {
    vi.useFakeTimers();
    vi.mocked(svg.getBoundingClientRect).mockClear();
    const wheel = () => svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -50, cancelable: true, clientX: 340, clientY: 350 }));
    wheel(); wheel(); wheel();
    expect(svg.getBoundingClientRect).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('scroll'));
    wheel(); wheel();
    expect(svg.getBoundingClientRect).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(160);
    expect(commit).toHaveBeenCalledOnce();
    wheel();
    expect(svg.getBoundingClientRect).toHaveBeenCalledTimes(3);
  });
});

describe('wheel, keyboard and teardown', () => {
  it('anchors regular wheel and ctrl-trackpad wheel and debounces persistence', () => {
    vi.useFakeTimers();
    controller.setView({ k: 2, cx: 340, cy: 350 });
    const before = world(400, 400);
    const wheel = (ctrlKey: boolean) => {
      const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 400, clientY: 400, deltaY: -50, ctrlKey });
      svg.dispatchEvent(e); expect(e.defaultPrevented).toBe(true);
    };
    wheel(false); wheel(true);
    expect(world(400, 400).x).toBeCloseTo(before.x);
    expect(world(400, 400).y).toBeCloseTo(before.y);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(160);
    expect(commit).toHaveBeenCalledOnce();
  });
  it('a programmatic reset cancels stale wheel persistence', () => {
    vi.useFakeTimers();
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    controller.setView({ k: 1, cx: 340, cy: 350 });
    vi.runAllTimers();
    expect(commit).not.toHaveBeenCalled();
    expect(controller.getView()).toEqual({ k: 1, cx: 340, cy: 350 });
  });
  it('handles zoom and arrow keys only within SVG without intercepting link Enter', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    const outside = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true });
    document.body.dispatchEvent(outside);
    expect(controller.getView().k).toBe(2);
    const plus = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true });
    svg.dispatchEvent(plus);
    expect(plus.defaultPrevented).toBe(true);
    expect(controller.getView().k).toBe(2.5);
    anchor.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(controller.getView().cx).toBe(356);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    anchor.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    expect(commit).toHaveBeenCalledTimes(2);
  });
  it('releases capture on blur and restores owned behavior on destroy', () => {
    controller.setView({ k: 2, cx: 340, cy: 350 });
    pointer('pointerdown', 1, 300, 300);
    pointer('pointermove', 1, 320, 300, window);
    window.dispatchEvent(new Event('blur'));
    expect(captures.size).toBe(0);
    expect(commit).toHaveBeenCalledOnce();
    controller.destroy(); controller.destroy();
    expect(svg.hasAttribute('tabindex')).toBe(false);
    const saved = controller.getView();
    controller.zoomBy(2); controller.setView({ k: 7, cx: 340, cy: 350 });
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    expect(controller.getView()).toEqual(saved);
  });
  it('cancels outstanding wheel commits and capture without callbacks on destroy', () => {
    vi.useFakeTimers();
    controller.setView({ k: 2, cx: 340, cy: 350 });
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    pointer('pointerdown', 1, 300, 300);
    // Starting a pointer flushes the earlier wheel transaction.
    expect(commit).toHaveBeenCalledOnce();
    pointer('pointermove', 1, 320, 300, window);
    controller.destroy();
    expect(captures.size).toBe(0);
    vi.runAllTimers();
    expect(commit).toHaveBeenCalledOnce();
  });
});
