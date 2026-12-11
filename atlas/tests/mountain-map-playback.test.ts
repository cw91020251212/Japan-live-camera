// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {bindMountainPlayer} from '../src/mountain-map';
import {createStaticYoutubeThumbnail} from '../src/youtube-poster';

describe('mountain YouTube preview playback',()=>{
  it('shows only a static cover until the user clicks, then creates one player',()=>{
    const videoId='abcdefghijk';
    const button=document.createElement('button');
    button.type='button';
    const poster=createStaticYoutubeThumbnail(videoId,'登山紀錄')!;
    button.append(poster);
    const slot=document.createElement('div');
    bindMountainPlayer(button,slot,videoId,'登山紀錄');

    expect(button.querySelector('img')?.src).toBe(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
    expect(slot.querySelector('iframe')).toBeNull();
    expect(slot.querySelectorAll('iframe')).toHaveLength(0);

    button.click();
    expect(slot.querySelectorAll('iframe')).toHaveLength(1);
    const player=slot.querySelector<HTMLIFrameElement>('iframe')!;
    expect(player.src).toBe(`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`);
    expect(player.title).toBe('登山紀錄 登山影片');

    button.click();
    expect(slot.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('keeps multiple mountain videos independent until each matching cover is clicked',()=>{
    const videos=[['abcdefghijk','第一支登山影片'],['lmnopqrstuv','第二支登山影片']] as const;
    const entries=videos.map(([videoId,title])=>{
      const button=document.createElement('button');
      button.append(createStaticYoutubeThumbnail(videoId,title)!);
      const slot=document.createElement('div');
      bindMountainPlayer(button,slot,videoId,title);
      return {button,slot,videoId,title};
    });
    expect(entries.map(entry=>entry.button.querySelector('img')?.src)).toEqual(videos.map(([id])=>`https://i.ytimg.com/vi/${id}/hqdefault.jpg`));
    expect(entries.every(entry=>entry.slot.querySelector('iframe')===null)).toBe(true);
    entries[1].button.click();
    expect(entries[0].slot.querySelector('iframe')).toBeNull();
    expect(entries[1].slot.querySelector<HTMLIFrameElement>('iframe')?.src).toBe(`https://www.youtube-nocookie.com/embed/${entries[1].videoId}?autoplay=1`);
    entries[0].button.click();
    expect(entries[0].slot.querySelector<HTMLIFrameElement>('iframe')?.title).toBe(`${entries[0].title} 登山影片`);
    expect(entries.every(entry=>entry.slot.querySelectorAll('iframe').length===1)).toBe(true);
  });

  it('does not create a player for an invalid video ID',()=>{
    const button=document.createElement('button');
    const slot=document.createElement('div');
    bindMountainPlayer(button,slot,'not-a-valid-id','無效影片');
    button.click();
    expect(slot.querySelector('iframe')).toBeNull();
  });
});
