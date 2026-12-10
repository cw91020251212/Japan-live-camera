// @vitest-environment jsdom
import {afterAll,afterEach,beforeAll,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import L from 'leaflet';

const heritage=document.createElement('style');
heritage.textContent=readFileSync('src/heritage.css','utf8');
const leaflet=document.createElement('style');
leaflet.textContent=readFileSync('node_modules/leaflet/dist/leaflet.css','utf8');
beforeAll(()=>document.head.append(heritage,leaflet));
afterEach(()=>document.body.replaceChildren());
afterAll(()=>{heritage.remove();leaflet.remove();});

function declarations(sheet:HTMLStyleElement,selector:string,property:string):CSSStyleDeclaration {
  const rule=Array.from(sheet.sheet!.cssRules).find(rule=>rule instanceof CSSStyleRule
    &&rule.selectorText.split(',').some(part=>part.trim()===selector)
    &&rule.style.getPropertyValue(property)) as CSSStyleRule|undefined;
  expect(rule,`real stylesheet rule: ${selector} (${property})`).toBeDefined();
  return rule!.style;
}
// These competing selectors contain only classes/descendant combinators, so
// class count is their specificity. Do not use this for arbitrary CSS selectors.
function classSpecificity(selector:string):number {
  expect(selector).toMatch(/^\.[\w-]+(?:\s+\.[\w-]+)*$/);
  return selector.split(/\s+/).length;
}

describe('heritage marker layout with Leaflet loaded last',()=>{
  it('reproduces the original equal-specificity display conflict',()=>{
    expect(heritage.nextElementSibling).toBe(leaflet);
    expect(declarations(leaflet,'.leaflet-marker-icon','display').display).toBe('block');
    for(const selector of ['.wh-marker','.wh-cluster']){
      expect(declarations(heritage,selector,'display').display).toBe('grid');
      expect(classSpecificity(selector)).toBe(classSpecificity('.leaflet-marker-icon'));
    }
  });

  it.each([
    {kind:'cultural',className:'wh-marker wh-cultural',badge:'wh-marker',label:'文',size:30},
    {kind:'natural',className:'wh-marker wh-natural',badge:'wh-marker',label:'自',size:30},
    {kind:'one-digit cluster',className:'wh-cluster',badge:'wh-cluster',label:'2',size:38},
    {kind:'two-digit cluster',className:'wh-cluster',badge:'wh-cluster',label:'12',size:38},
  ])('centres $kind without changing the $size px badge',({className,badge,label,size})=>{
    const map=document.createElement('div');map.className='wh-map';document.body.append(map);
    // Use Leaflet's real fixed-size div icon without mounting a map or changing
    // clustering, zoom, selection or marker coordinates.
    const icon=L.divIcon({className,html:`<span>${label}</span>`,iconSize:[size,size],
      ...(badge==='wh-marker'?{iconAnchor:[15,15] as [number,number]}:{})}).createIcon();
    map.append(icon);
    const selector=`.wh-map .${badge}`;
    expect(icon.matches(selector)).toBe(true);
    expect(icon.classList.contains('leaflet-marker-icon')).toBe(true);

    // jsdom 26 incorrectly lets later display:block beat higher specificity.
    // Assert the actual scoped CSS rule instead; the old unscoped CSS must fail.
    const layout=declarations(heritage,selector,'display');
    expect(layout.display).toBe('grid');
    expect(layout.getPropertyValue('place-items')).toBe('center');
    expect(classSpecificity(selector)).toBeGreaterThan(classSpecificity('.leaflet-marker-icon'));
    const spanSelector=selector+' > span';
    const text=declarations(heritage,spanSelector,'display');
    expect(icon.firstElementChild!.matches(spanSelector)).toBe(true);
    for(const [property,value] of Object.entries({display:'block','line-height':'1','white-space':'nowrap','text-align':'center'})){
      expect(text.getPropertyValue(property),`${label}: ${property}`).toBe(value);
    }
    expect(icon.firstElementChild!.textContent).toBe(label);
    const computed=getComputedStyle(icon);
    expect(computed.width).toBe(`${size}px`);
    expect(computed.height).toBe(`${size}px`);
    expect(computed.borderRadius).toBe('50%');
    expect(computed.marginLeft).toBe(`${-size/2}px`);
    expect(computed.marginTop).toBe(`${-size/2}px`);
  });
});
