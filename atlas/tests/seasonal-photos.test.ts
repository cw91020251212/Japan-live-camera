// @vitest-environment jsdom
import {existsSync, readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it} from 'vitest';
import {seasonalPhotos} from '../src/seasonal-photos';
import {clearMemory, getGalleryPreferences, saveGalleryPaused, saveGallerySeason, setMemoryEnabled} from '../src/memory';

describe('seasonal photo curation and privacy',()=>{
  beforeEach(()=>{localStorage.clear();});
  it('offers an actual photo series for every season and one Mount Fuji view per season',()=>{
    const seasons=['spring','summer','autumn','winter'];
    for(const season of seasons)expect(seasonalPhotos.filter(photo=>photo.season===season).length).toBeGreaterThanOrEqual(2);
    expect(seasonalPhotos.filter(photo=>photo.fuji).map(photo=>photo.season)).toEqual(seasons);
    expect(seasonalPhotos[0].desktop).toContain('hero-shinjuku');
    for(const photo of seasonalPhotos){
      for(const file of [photo.mobile, photo.desktop]){
        expect(existsSync(`public${file}`)).toBe(true);
        expect(readFileSync(`public${file}`).subarray(8,12).toString()).toBe('WEBP');
      }
    }
  });
  it('remembers only the chosen theme and explicit pause, and clears them with the existing privacy control',()=>{
    expect(getGalleryPreferences()).toEqual({season:'all',paused:false});
    saveGallerySeason('fuji');saveGalleryPaused(true);
    expect(getGalleryPreferences()).toEqual({season:'fuji',paused:true});
    clearMemory();expect(getGalleryPreferences()).toEqual({season:'all',paused:false});
    setMemoryEnabled(false);saveGallerySeason('summer');saveGalleryPaused(true);
    expect(getGalleryPreferences()).toEqual({season:'all',paused:false});
  });
});
