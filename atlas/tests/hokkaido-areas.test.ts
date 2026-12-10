// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { getLocalGuide } from '../src/local-guide-data';
import { renderLocalGuide } from '../src/local-guide';
import { PREFECTURES } from '../src/regions';
import { searchTravel } from '../src/travel-search';
import { mountPrefecture } from '../src/prefecture-page';
import { bindTravelTargets } from '../src/travel-target';
import { travelAnchor } from '../src/travel-anchor';

const pref = PREFECTURES.find(p => p.code === '01')!;
const guide = getLocalGuide('01')!;
afterEach(() => { document.body.replaceChildren(); history.replaceState({}, '', '/'); });
describe('Hokkaido regional visitor guide', () => {
  it('shows four named areas with direct, sourced travel guidance; each place appears only once', () => {
    const view = renderLocalGuide(pref, guide)!;
    expect(guide.areas?.map(a => a.id)).toEqual(['central', 'south', 'north', 'east']);
    const categories = view.querySelectorAll<HTMLDetailsElement>('details.lg-category');
    expect(categories).toHaveLength(4);
    for (const [i, area] of guide.areas!.entries()) {
      const section = categories[i];
      expect(section.open).toBe(true);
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
  it('links to Odori Park itself, separately from the snow festival, from the sights directory', () => {
    const root = document.createElement('main'); document.body.append(root);
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    const link = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-destination-link')).find(a => a.textContent?.includes('大通公園'))!;
    const article = document.getElementById(link.hash.slice(1))!;
    expect(article.matches('article.lg-item')).toBe(true);
    expect(article.querySelector('h3')!.textContent).toContain('大通公園');
    expect(article.closest('details')!.querySelector('summary')!.textContent).toContain('道央');
    expect(searchTravel('大通公園').some(hit => hit.anchor === article.id && hit.match === 'title')).toBe(true);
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
      // Exercise a manually collapsed guide, not the default-open reading view.
      view.querySelectorAll<HTMLDetailsElement>('details.lg-category').forEach(details => { details.open = false; });
      const dispose = bindTravelTargets(document.body, view);
      expect(view.querySelectorAll('details.lg-category[open]')).toHaveLength(1);
      expect(view.querySelector(`#travel-area-${id}`)!.closest<HTMLDetailsElement>('details.lg-category')!.open).toBe(true);
      expect(document.activeElement?.id).toBe(anchor);
      dispose();
    }
  });
});
