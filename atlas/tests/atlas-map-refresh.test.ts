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

  it('runs reset once on activation, restores availability and removes its handler during cleanup', () => {
    const button=createAtlasMapRefreshButton(),reset=vi.fn();
    const unbind=bindAtlasMapRefresh(button,reset);
    button.click();
    expect(reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    unbind();
    button.disabled=false;
    button.click();
    expect(reset).toHaveBeenCalledOnce();
  });
});
