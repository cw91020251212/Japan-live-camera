import {describe,expect,it} from 'vitest';
import {googleMapsStreetViewUrl} from '../src/place-locations-ui';

describe('Google Maps Street View URL',()=>{
  it('uses the coordinate deep link used by LIVE CAM without credentials',()=>{
    expect(googleMapsStreetViewUrl(35.7,139.7)).toBe('https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.7%2C139.7');
  });
});
