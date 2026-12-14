// @vitest-environment node
import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import mountainPhotos from '../src/mountain-photos.json';
import { JAPAN_100_MOUNTAINS } from '../src/mountain-data';

type MountainPhoto={
  src:string;
  alt:string;
  caption:string;
  author:string;
  sourceUrl:string;
  license:string;
  licenseUrl?:string;
  modification?:string;
  originalTitle?:string;
};
const entries=Object.entries(mountainPhotos as Record<string,MountainPhoto>);

describe('日本百名山相片資料與歸屬',()=>{
  it('每筆相片資料均有可追溯來源、授權資訊及有效本機圖片檔',()=>{
    expect(entries.length).toBe(100);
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

  it('新增11張照片只使用已核實的作者、原作、來源、授權及修改資訊',()=>{
    const photos=mountainPhotos as Record<string,MountainPhoto>;
    const expected:Record<string,Partial<MountainPhoto>>={
      m007:{author:'我路・幌内画像倉庫',originalTitle:'Tokachidake-bogakudai 十勝岳望岳IMG_1192.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Tokachidake-bogakudai_%E5%8D%81%E5%8B%9D%E5%B2%B3%E6%9C%9B%E5%B2%B3IMG_1192.jpg',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',modification:'轉為 WebP 格式（1024 × 768，尺寸不變）'},
      m012:{author:'掬茶',originalTitle:'Peak of Mount Hachimantai, October 2023 (1).jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Peak_of_Mount_Hachimantai,_October_2023_(1).jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',modification:'縮細至 1600 × 900，並轉為 WebP 格式'},
      m030:{author:'Raita Futo (Tokyo, Japan)',originalTitle:'Mount Tanigawa (51982858582).jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Tanigawa_(51982858582).jpg',license:'CC BY 2.0',licenseUrl:'https://creativecommons.org/licenses/by/2.0/',modification:'縮細至 1600 × 1067，並轉為 WebP 格式'},
      m033:{author:'Koda6029',originalTitle:'火打山から見た妙高山.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:%E7%81%AB%E6%89%93%E5%B1%B1%E3%81%8B%E3%82%89%E8%A6%8B%E3%81%9F%E5%A6%99%E9%AB%98%E5%B1%B1.jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'},
      m034:{author:'Koda6029',originalTitle:'天狗の庭からの火打山.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:%E5%A4%A9%E7%8B%97%E3%81%AE%E5%BA%AD%E3%81%8B%E3%82%89%E3%81%AE%E7%81%AB%E6%89%93%E5%B1%B1.jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'},
      m035:{author:'Naganojmmmm',originalTitle:'Summit of Takatsuma from Gojizo.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Summit_of_Takatsuma_from_Gojizo.jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',modification:'取用 1,280 × 1,707 的 Commons 縮圖再縮細至 1,200 × 1,600，並轉為 WebP 格式'},
      m036:{author:'Raita Futo from Tokyo, Japan',originalTitle:'Sacred Mount Nantai and the Shrine (52505159472).jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Sacred_Mount_Nantai_and_the_Shrine_%2852505159472%29.jpg',license:'CC BY 2.0',licenseUrl:'https://creativecommons.org/licenses/by/2.0/'},
      m037:{author:'Qwert1234',originalTitle:'Mount Nikko-Shirane 20180804.JPG',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Nikko-Shirane_20180804.JPG',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',modification:'取用 1,280 × 960 的 Commons 縮圖並轉為 WebP 格式，尺寸不變'},
      m038:{author:'Mass Ave 975',originalTitle:'Mount Sukai & Mount Kesamaru (2009-09-09).jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Sukai_%26_Mount_Kesamaru_%282009-09-09%29.jpg',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/'},
      m039:{author:'Ski Mania',originalTitle:'Mount Joshu-Hotaka.JPG',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Joshu-Hotaka.JPG',license:'Public domain (author release)',licenseUrl:'',modification:'縮細至 1600 × 1067，並轉為 WebP 格式'},
      m040:{author:'Raita Futo from Tokyo, Japan',originalTitle:'Akagiyama hiking (39919306351).jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Akagiyama_hiking_(39919306351).jpg',license:'CC BY 2.0',licenseUrl:'https://creativecommons.org/licenses/by/2.0/'},
    };
    expect(Object.keys(photos)).toHaveLength(100);
    expect(Object.keys(expected)).toHaveLength(11);
    for(const [id,metadata] of Object.entries(expected)) expect(photos[id],id).toMatchObject(metadata);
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

  it('草津白根山改用本白根山山頂照片，地圖座標仍是本白根山',()=>{
    const photo=(mountainPhotos as Record<string,MountainPhoto>).m041;
    expect(photo).toMatchObject({
      src:'photos/mountains/m041.webp',
      alt:'由西南面本白根山展望所望向本白根山山頂，左側凸起係最高點。',
      caption:'草津白根山入面嘅本白根山山頂；左側凸起係最高點，前面係火山口窪地。',
      author:'Ys-energy',
      sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Motoshirane_2010-03-14.jpg',
      license:'Public domain (author release; PD-self)',
      licenseUrl:'',
      modification:'縮細至 1600 × 1067，並轉為 WebP 格式',
    });
    expect(photo.sourceUrl).not.toContain('Kusatsu-Shiranesan02n4272');
    expect(JAPAN_100_MOUNTAINS.find((mountain)=>mountain.id==='m041')).toMatchObject({
      name:'草津白根山',
      latitude:36.622923,
      longitude:138.531722,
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
