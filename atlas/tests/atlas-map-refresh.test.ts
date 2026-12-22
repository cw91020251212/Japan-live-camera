// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindAtlasMapRefresh, createAtlasMapRefreshButton } from '../src/atlas-map-refresh';

afterEach(() => { document.body.replaceChildren(); });

describe('shared map refresh control', () => {
  it('creates an accessible 34px-ready icon button', () => {
    const button=createAtlasMapRefreshButton();
    expect(button.type).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('更新地圖');
    expect(button.title).toBe('更新地圖');
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('reloads once on activation and removes its handler during cleanup', () => {
    const button=createAtlasMapRefreshButton(),reload=vi.fn();
    const unbind=bindAtlasMapRefresh(button,reload);
    button.click();
    expect(reload).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(true);
    unbind();
    button.disabled=false;
    button.click();
    expect(reload).toHaveBeenCalledOnce();
  });
});
