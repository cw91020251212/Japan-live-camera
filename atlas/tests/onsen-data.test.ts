import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {CONFIRMED_FREE_BATHS,ONSEN_AREAS,ONSEN_LOCATIONS,ONSEN_PHOTOS,findOnsenArea,filterOnsenAreas,onsenPhotosForArea,onsenVisualForArea,youtubeVideoId} from '../src/onsen-data';

	describe('the integrated onsen atlas data',()=>{
	  it('preserves all 79 source entries, their prefectures, source links, ranking claims and videos',()=>{
	    expect(ONSEN_AREAS).toHaveLength(79);
	    expect(new Set(ONSEN_AREAS.map(area=>area.prefecture_code)).size).toBe(47);
    expect(ONSEN_AREAS.every(area=>/^https:\/\//.test(area.source_url))).toBe(true);
    expect(ONSEN_AREAS.every(area=>area.youtube_videos.length>0)).toBe(true);
    expect(ONSEN_AREAS.reduce((n,area)=>n+area.youtube_videos.length,0)).toBe(82);
	    expect(ONSEN_AREAS.filter(area=>area.ranking_claims.length>0)).toHaveLength(63);
	  });

  it('shows a matching licensed outdoor photo or an explicit photo slot for every onsen area',()=>{
    const visuals=ONSEN_AREAS.map(onsenVisualForArea);
    expect(ONSEN_PHOTOS).toHaveLength(215);
    const photoKeys=ONSEN_PHOTOS.map(photo=>`${photo.prefecture_code}:${photo.name_ja}`);
    expect(new Set(photoKeys).size).toBe(71);
    expect(new Set(ONSEN_PHOTOS.map(photo=>photo.src)).size).toBe(ONSEN_PHOTOS.length);
    expect(ONSEN_PHOTOS.every(photo=>findOnsenArea(photo.prefecture_code,photo.name_ja))).toBe(true);
    expect(ONSEN_PHOTOS.every(photo=>existsSync(resolve(process.cwd(),'public',photo.src)))).toBe(true);
	    expect(visuals.filter(visual=>visual?.kind==='photo')).toHaveLength(71);
	    expect(visuals.filter(visual=>visual?.kind==='pending-photo')).toHaveLength(8);
	    expect(ONSEN_AREAS.filter(area=>onsenPhotosForArea(area).length>1).length).toBeGreaterThan(1);
	    for(const [index,visual] of visuals.entries()){
	      const area=ONSEN_AREAS[index];
	      const matchingPhotos=onsenPhotosForArea(area);
	      const matchingPhoto=matchingPhotos[0];
	      expect(visual?.kind, `${area.prefecture_code} ${area.name_ja}`).toBe(matchingPhoto?'photo':'pending-photo');
	      if(visual?.kind!=='photo'){
	        if(visual?.kind==='pending-photo')expect([visual.prefecture_code,visual.name_ja]).toEqual([area.prefecture_code,area.name_ja]);
	        continue;
	      }
	      const photo=visual.photo;
	      expect(photo).toEqual(matchingPhoto);
	      expect([photo.prefecture_code,photo.name_ja]).toEqual([area.prefecture_code,area.name_ja]);
	      for(const item of matchingPhotos){
	        expect(item.historical).toBeFalsy();
	        expect(item.src).toMatch(/^photos\/[^/]+\.webp$/);
	        expect(existsSync(resolve(process.cwd(),'public',item.src)),item.src).toBe(true);
	        expect(item.alt && item.caption && item.author).toBeTruthy();
	        expect(item.source_url).toMatch(/^https:\/\//);
	        expect(item.license_url).toMatch(/^https:\/\//);
	        expect(item.license).toBeTruthy();
	      }
	    }
	  });

	  it('filters by prefecture and text without hiding the rest of a prefecture',()=>{
	    expect(filterOnsenAreas('01','')).toHaveLength(2);
	    expect(filterOnsenAreas('47','')).toHaveLength(2);
	    expect(filterOnsenAreas('', '修善寺').some(area=>area.name_ja==='修善寺温泉')).toBe(true);
  });

  it('keeps every map coordinate attached to its exact source record and source URL',()=>{
    expect(ONSEN_LOCATIONS.length).toBeGreaterThanOrEqual(52);
    for(const point of ONSEN_LOCATIONS){
      expect(findOnsenArea(point.prefecture_code,point.name_ja)).toBeTruthy();
      expect(Number.isFinite(point.lat)&&point.lat>=24&&point.lat<=46).toBe(true);
      expect(Number.isFinite(point.lon)&&point.lon>=122&&point.lon<=149).toBe(true);
      expect(/^https:\/\//.test(point.source_url)).toBe(true);
      expect(['wikipedia-article','wikidata-entity','openstreetmap-feature']).toContain(point.source_kind);
    }
  });

  it('lists only the ten confirmed-free footbaths and extracts real YouTube video ids',()=>{
    expect(CONFIRMED_FREE_BATHS).toHaveLength(10);
    for(const area of ONSEN_AREAS)for(const video of area.youtube_videos){
      expect(youtubeVideoId(video.url)).toMatch(/^[A-Za-z0-9_-]{11}$/);
    }
    expect(youtubeVideoId('https://www.youtube.com/watch?v=x')).toBeNull();
  });
});
