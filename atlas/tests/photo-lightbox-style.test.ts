import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

const css=readFileSync('src/photo-lightbox.css','utf8');
describe('photo lightbox presentation',()=>{
  it('fills the viewport while preserving each photo aspect ratio',()=>{
    expect(css).toContain('position:fixed;inset:0');
    expect(css).toContain('height:100dvh');
    expect(css).toContain('object-fit:contain');
    expect(css).toContain('max-width:100%;max-height:100%');
  });
  it('provides a visible, touch-sized close control and a legible caption area',()=>{
    expect(css).toContain('width:52px;height:52px;min-width:52px;min-height:52px');
    expect(css).toContain('cursor:pointer;touch-action:manipulation');
    expect(css).toContain('.photo-lightbox-caption');
    expect(css).toContain('safe-area-inset-top');
  });
  it('gives the story-cover zoom control a touch-sized target and visible keyboard focus',()=>{
    expect(css).toContain('.photo-lightbox-thumbnail-zoom');
    expect(css).toContain('min-width:44px;min-height:44px');
    expect(css).toContain('.photo-lightbox-thumbnail-zoom:focus-visible');
  });
  it('keeps desktop zoom controls but removes them from the mobile image area',()=>{
    expect(css).toContain('.photo-lightbox-controls');
    expect(css).toContain('@media(max-width:600px){.photo-lightbox-controls{display:none}');
    expect(css).toContain('touch-action:none');
  });
});
