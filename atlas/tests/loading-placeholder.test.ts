import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

const entryHtml=readFileSync(new URL('../index.html',import.meta.url),'utf8');

describe('Atlas 共用頁面載入提示',()=>{
  it('保留通用且可存取的載入狀態，不把百名山頁誤稱為街景目錄',()=>{
    expect(entryHtml).toContain('<p role="status" aria-live="polite">正在載入頁面…</p>');
    expect(entryHtml).not.toContain('正在載入日本街景目錄…');
  });
});
