// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { getLocalGuide } from '../src/local-guide-data';
import { renderLocalGuide } from '../src/local-guide';
import { PREFECTURES } from '../src/regions';
import { searchTravel } from '../src/travel-search';
import { bindTravelTargets } from '../src/travel-target';
import { travelAnchor } from '../src/travel-anchor';

const pref = PREFECTURES.find(p => p.code === '01')!;
const guide = getLocalGuide('01')!;
afterEach(() => { document.body.replaceChildren(); history.replaceState({}, '', '/'); });
describe('Hokkaido regional visitor guide', () => {
  it('shows four named areas with direct, sourced travel guidance; each place appears only once', () => {
    const view = renderLocalGuide(pref, guide)!;
    expect(guide.areas?.map(a => a.id)).toEqual(['central', 'south', 'north', 'east']);
    expect(view.querySelectorAll('details')).toHaveLength(4);
    for (const [i, area] of guide.areas!.entries()) {
      const section = view.querySelectorAll('details')[i];
      expect(section.open).toBe(false);
      expect(section.querySelector('summary')!.textContent).toContain(area.title);
      expect(section.querySelector('.lg-area-intro a')!.getAttribute('href')).toBe(area.url);
      const assigned = guide.items.filter(item => item.area === area.id);
      expect(assigned.length).toBeGreaterThanOrEqual(2);
      expect(Array.from(section.querySelectorAll('.lg-item-title'), el => el.textContent)).toEqual(assigned.map(item => item.title));
    }
    const ids = Array.from(view.querySelectorAll('[id]'), el => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(view.querySelectorAll('.lg-item')).toHaveLength(guide.items.length);
  });
  it.each(['central','south','north','east'])('can open the exact regional travel passage or a landmark: %s', id => {
    const area = guide.areas!.find(a => a.id === id)!;
    const item = guide.items.find(i => i.area === id)!;
    const areaTarget = `travel-area-${id}`;
    expect(searchTravel(area.title).some(r => r.code === '01' && r.anchor === areaTarget)).toBe(true);
    expect(searchTravel(area.text).some(r => r.anchor === areaTarget)).toBe(true);
    for (const anchor of [areaTarget, travelAnchor('guide', item.title)]) {
      history.replaceState({}, '', '/places/01/#' + anchor);
      const view = renderLocalGuide(pref, guide)!; document.body.replaceChildren(view);
      const dispose = bindTravelTargets(document.body, view);
      expect(view.querySelectorAll('details[open]')).toHaveLength(1);
      expect(document.activeElement?.id).toBe(anchor);
      dispose();
    }
  });
});
