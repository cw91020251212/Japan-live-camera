import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

const css=readFileSync('src/map-zoom-controls.css','utf8');
const mobileRule=css.match(/@media\s*\(max-width:\s*760px\)\s*\{([\s\S]*?)\n\}/);

describe('Atlas map zoom controls',()=>{
  it('hides Leaflet and custom plus/minus buttons on phones only',()=>{
    expect(mobileRule).toBeDefined();
    for(const selector of [
      '.leaflet-container .leaflet-control-zoom',
      '.pa-atlas .pa-sheet .pa-toolbar .pa-actions .pa-zoom',
      '.hm-page .hm-map-frame .hm-zoom-controls',
    ])expect(mobileRule![1]).toContain(selector);
    expect(mobileRule![1]).toMatch(/display:\s*none\s*!important/);
    expect(css.replace(mobileRule![0],'')).not.toMatch(/display:\s*none/);
    expect(readFileSync('src/main.ts','utf8')).toContain("import './map-zoom-controls.css';");
  });
});
