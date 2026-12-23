// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {mountMapLoadStatus} from '../src/map-load-status';

class FakeLayer {
  handlers = new Map<string, Set<Function>>();
  redraw = vi.fn();
  on(name:string, handler:Function) { (this.handlers.get(name) ?? this.handlers.set(name,new Set()).get(name)!).add(handler); return this; }
  off(name:string, handler:Function) { this.handlers.get(name)?.delete(handler); return this; }
  emit(name:string) { for (const handler of this.handlers.get(name) ?? []) handler(); }
}

describe('map load status', () => {
  afterEach(() => vi.useRealTimers());

  it('shows loading and hides after the first tile succeeds', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    const layer = new FakeLayer();
    const controller = mountMapLoadStatus(host);
    controller.track(layer as never);
    expect(host.textContent).toContain('地圖載入中');
    layer.emit('tileload');
    expect(host.querySelector('[data-state="ready"]')).not.toBeNull();
    vi.advanceTimersByTime(1200);
    expect((host.querySelector('.atlas-map-load-status') as HTMLElement | null)?.hidden).toBe(true);
    controller.destroy();
    expect(host.querySelector('.atlas-map-load-status')).toBeNull();
  });

  it('reports a partial error without retrying automatically and coalesces errors', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    const layer = new FakeLayer();
    const controller = mountMapLoadStatus(host);
    controller.track(layer as never);
    layer.emit('tileerror');
    layer.emit('tileerror');
    expect(host.textContent).toContain('部分地圖圖磚未能載入');
    expect(layer.redraw).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('retries only after the user activates the retry button', () => {
    const host = document.createElement('div');
    const layer = new FakeLayer();
    const retry = vi.fn();
    const controller = mountMapLoadStatus(host, retry);
    controller.track(layer as never);
    layer.emit('tileerror');
    host.querySelector<HTMLButtonElement>('.atlas-map-load-retry')!.click();
    expect(retry).toHaveBeenCalledOnce();
    expect(layer.redraw).toHaveBeenCalledOnce();
    expect(host.textContent).toContain('正在重新載入地圖');
    controller.destroy();
  });

  it('allows an inactive layer error to be dismissed when the mode changes', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    const layer = new FakeLayer();
    const controller = mountMapLoadStatus(host);
    controller.track(layer as never);
    layer.emit('tileerror');
    expect(host.querySelector('[data-state="partial-error"]')).not.toBeNull();
    controller.setStatus('ready');
    vi.advanceTimersByTime(1200);
    expect((host.querySelector('.atlas-map-load-status') as HTMLElement).hidden).toBe(true);
    controller.destroy();
  });
});
