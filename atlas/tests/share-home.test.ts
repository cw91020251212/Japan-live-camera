// @vitest-environment jsdom
import {describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {bindSiteShare,homepageShareUrl} from '../src/share-site';
import {PUBLIC_SITE_URL} from '../src/public-site';

describe('fixed homepage sharing',()=>{
  it('uses the canonical homepage URL for the dedicated share action',()=>{
    expect(homepageShareUrl()).toBe(PUBLIC_SITE_URL);
  });

  it('keeps the homepage share action separate from existing direct destinations',()=>{
    const main=readFileSync('src/main.ts','utf8');
    expect(main).toContain('shareHomeButtonMarkup');
    expect(main).toContain('url:homepageShareUrl');
    expect(main).toContain('href="/map/all"');
    expect(main).toContain('href="/heritage/"');
    expect(main).toContain('phrasebook/');
  });

  it('passes the fixed homepage URL to the system share sheet from any page',()=>{
    const button=document.createElement('button');
    document.body.append(button);
    document.title='秋田縣・景點與鏡頭｜日本在望';
    const systemShare=vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator,'share',{configurable:true,value:systemShare});

    bindSiteShare(button,()=>{},{
      url:homepageShareUrl,
      dialogTitle:'分享首頁',
      shareTitle:'日本在望',
      dialogId:'share-home-test',
    });
    button.click();

    expect(systemShare).toHaveBeenCalledWith({title:'日本在望',url:PUBLIC_SITE_URL});
  });
});
