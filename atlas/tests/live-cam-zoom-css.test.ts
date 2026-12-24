// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

const selector='.ma-map-page .ma-map-canvas .leaflet-control-zoom.leaflet-bar';
const workspace=readFileSync('src/map-workspace.css','utf8');
const style=document.createElement('style');
style.textContent=workspace;
document.head.append(style);
const rules=Array.from(style.sheet!.cssRules);
function cssValue(property:string,value:string):string {
  const style=document.createElement('span').style;
  style.setProperty(property,value);
  return style.getPropertyValue(property);
}
function declarations(suffix=''):CSSStyleDeclaration {
  const rule=rules.find(rule=>rule instanceof CSSStyleRule&&rule.selectorText===selector+suffix) as CSSStyleRule|undefined;
  expect(rule,`camera-only zoom rule: ${selector+suffix}`).toBeDefined();
  return rule!.style;
}
afterEach(()=>document.body.replaceChildren());

describe('compact camera Leaflet zoom CSS',()=>{
  it('bounds the wrapper without oversized padding, border or clipped keyboard focus',()=>{
    const css=declarations();
    for(const [name,value] of Object.entries({display:'grid',gap:'2px',width:'32px',height:'auto',margin:'6px',padding:'0',border:'0',background:'transparent','box-shadow':'none',overflow:'visible'})){
      expect(css.getPropertyValue(name),name).toBe(cssValue(name,value));
    }
  });
  it('keeps non-overlapping 32px targets with 28px visible faces in standard and XL',()=>{
    const target=declarations(' a'),face=declarations(' a::before');
    for(const name of ['width','min-width','max-width','height','min-height','max-height'])expect(target.getPropertyValue(name),name).toBe('32px');
    for(const name of ['margin','padding','border'])expect(target.getPropertyValue(name),name).toBe(cssValue(name,'0'));
    expect(target.background).toBe('transparent');
    expect(workspace).toMatch(/\.ma-map-page \.ma-map-canvas \.leaflet-control-zoom\.leaflet-bar a\s*\{[^}]*font-size:\s*clamp\(20px,\s*1\.05rem,\s*24px\)/);
    expect(face.getPropertyValue('inset')).toBe('2px');
    expect(face.getPropertyValue('pointer-events')).toBe('none');
    expect(face.getPropertyValue('border')).toBe('1px solid var(--ma-line)');
    expect(face.getPropertyValue('background')).toBe('var(--ma-paper)');
    // No mobile override can reintroduce the former 48px camera zoom controls.
    for(const rule of rules.filter(rule=>rule instanceof CSSMediaRule))expect(rule.cssText).not.toContain('leaflet-control-zoom');
  });
  it('guards Leaflet touch/base-bar conflicts and cannot match SVG atlas controls',()=>{
    document.body.innerHTML='<section class="ma-map-page"><div class="ma-map-canvas leaflet-container leaflet-touch"><div class="leaflet-control-zoom leaflet-bar"><a>+</a></div></div></section><div class="atlas-map"><button class="atlas-zoom-in">+</button></div>';
    expect(document.querySelector(selector+' a')).not.toBeNull();
    expect(document.querySelector('.atlas-zoom-in')!.matches(selector+' a')).toBe(false);
    // Four class guards outrank the existing base-bar and Leaflet touch anchor rules.
    expect((selector.match(/\./g)||[]).length).toBe(4);
    expect(declarations(' a.leaflet-disabled').getPropertyValue('color')).toBe(cssValue('color','#626b60'));
    expect(declarations(' a.leaflet-disabled::before').getPropertyValue('background')).toBe(cssValue('background','#e6e9e0'));
  });
});
