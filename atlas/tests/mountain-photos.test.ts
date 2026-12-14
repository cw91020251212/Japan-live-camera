// @vitest-environment node
import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import mountainPhotos from '../src/mountain-photos.json';

type MountainPhoto={
  src:string;
  alt:string;
  caption:string;
  author:string;
  sourceUrl:string;
  license:string;
  licenseUrl?:string;
  modification?:string;
};
const entries=Object.entries(mountainPhotos as Record<string,MountainPhoto>);

describe('日本百名山相片資料與歸屬',()=>{
  it('每筆相片資料均有可追溯來源、授權資訊及有效本機圖片檔',()=>{
    expect(entries.length).toBeGreaterThan(0);
    for(const [id,photo] of entries){
      expect(id).toMatch(/^m\d{3}$/);
      for(const key of ['src','alt','caption','author','sourceUrl','license'] as const){
        expect(photo[key].trim(),`${id}.${key}`).not.toBe('');
      }
      expect(photo.src).toMatch(/^photos\/mountains\/[\w.-]+\.(?:webp|jpg)$/);
      expect(photo.sourceUrl).toMatch(/^https:\/\//);
      expect(existsSync(new URL(`../public/${photo.src}`,import.meta.url)),`${id} local image`).toBe(true);
      if(photo.license.startsWith('CC BY-SA')){
        expect(photo.licenseUrl).toMatch(/creativecommons\.org\/licenses\/by-sa\//);
        expect(photo.modification?.trim()).not.toBe('');
      }
      if(photo.license.startsWith('CC BY')) expect(photo.licenseUrl).toMatch(/^https:\/\//);
      if(photo.license.startsWith('CC0')) expect(photo.licenseUrl).toMatch(/creativecommons\.org\/publicdomain\/zero\//);
    }
  });

  it('熊野岳使用由 PAKUTASO 官方下載控制取得的本機照片並連結原始條款',()=>{
    const photo=(mountainPhotos as Record<string,MountainPhoto>).m018;
    expect(photo).toMatchObject({
      src:'photos/mountains/m018.jpg',
      author:'Redsugar',
      sourceUrl:'https://www.pakutaso.com/20210612180post-35449.html',
      license:'PAKUTASO 使用條款',
      licenseUrl:'https://www.pakutaso.com/userpolicy.html',
      modification:'沒有修改',
    });
  });

  it('草津白根山的多重授權候選採用指定的 CC BY 2.5',()=>{
    const photo=(mountainPhotos as Record<string,MountainPhoto>).m041;
    expect(photo).toMatchObject({
      src:'photos/mountains/m041.webp',
      author:'663highland',
      sourceUrl:'https://commons.wikimedia.org/wiki/File:Kusatsu-Shiranesan02n4272.jpg',
      license:'CC BY 2.5',
      licenseUrl:'https://creativecommons.org/licenses/by/2.5/',
      modification:'縮細至 1600 × 1067，並轉為 WebP 格式',
    });
  });

  it('大山保留指定攝影者、CC BY-SA 3.0 來源及 WebP 修改聲明',()=>{
    const photo=(mountainPhotos as Record<string,MountainPhoto>).m092;
    expect(photo).toMatchObject({
      src:'photos/mountains/m092.webp',
      author:'Hiroaki Kaneko',
      sourceUrl:'https://commons.wikimedia.org/wiki/File:%E9%81%A5%E3%81%8B%E8%87%A8%E3%82%80%E5%A4%A7%E5%B1%B1_(Tottori_Hanakairo_Flower_Park_in_summer)_15_Jul,_2012_-_panoramio.jpg',
      license:'CC BY-SA 3.0',
      licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',
      modification:'縮細至 1600 × 1200，並轉為 WebP 格式',
    });
  });

  it('美ヶ原保留 CC BY-SA 署名，霧ヶ峰則明確標示作者釋出的公有領域',()=>{
    const photos=mountainPhotos as Record<string,MountainPhoto>;
    expect(photos.m061).toMatchObject({
      src:'photos/mountains/m061.webp',
      author:'Hadge',
      sourceUrl:'https://commons.wikimedia.org/wiki/File:Top_of_the_ogato-2034M.jpg',
      license:'CC BY-SA 3.0',
      licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',
      modification:'轉為 WebP 格式（480 × 640，尺寸不變）',
    });
    expect(photos.m062).toMatchObject({
      src:'photos/mountains/m062.webp',
      author:'ys-energy',
      sourceUrl:'https://commons.wikimedia.org/wiki/File:2010.01.24kurumayama_top.JPG',
      license:'Public domain (author release; PD-self)',
      licenseUrl:'',
      modification:'縮細至 1600 × 1200，並轉為 WebP 格式',
    });
  });
});
