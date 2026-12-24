// @vitest-environment jsdom
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

const stylesheet=document.createElement('style');
stylesheet.textContent=readFileSync('src/heritage.css','utf8');
beforeAll(()=>document.head.append(stylesheet));
afterAll(()=>stylesheet.remove());

function cssValue(property:string,value:string):string {
  const style=document.createElement('span').style;
  style.setProperty(property,value);
  return style.getPropertyValue(property);
}

function controlRule():CSSStyleRule {
  const rule=Array.from(stylesheet.sheet!.cssRules).find(rule=>rule instanceof CSSStyleRule
    &&['.wh-controls select','.wh-controls button','.wh-controls input'].every(selector=>
      rule.selectorText.split(',').some(part=>part.trim()===selector))
    &&rule.style.getPropertyValue('border-radius')) as CSSStyleRule|undefined;
  expect(rule,'actual stylesheet rule for select, button and input controls').toBeDefined();
  return rule!;
}

describe('heritage filter control corners',()=>{
  it('applies a modest 12px radius to selects, reset button and future inputs',()=>{
    const rule=controlRule();
    expect(rule.style.getPropertyValue('border-radius')).toBe('12px');
    expect(rule.selectorText.split(',').map(selector=>selector.trim())).toEqual([
      '.wh-controls select','.wh-controls button','.wh-controls input',
    ]);
  });

  it('preserves the existing control sizing and spacing declarations',()=>{
    const style=controlRule().style;
    expect(style.getPropertyValue('min-height')).toBe('44px');
    expect(style.getPropertyValue('padding')).toBe('9px 12px');
    expect(style.getPropertyValue('border')).toBe(cssValue('border','1px solid #83988c'));
  });
});
