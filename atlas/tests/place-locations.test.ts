import { describe, expect, it } from 'vitest';
import { getPlaceLocation, googleMapsPlaceUrl, normalizePlaceLocations } from '../src/place-locations';

const valid = {
  id: 'guide:13:4', name: '皇居東御苑', kind: 'entrance', label: '一般公開入口', address: '東京都千代田區千代田1-1',
  latitude: 35.685175, longitude: 139.75393,
  sources: [{ label: '宮內廳', url: 'https://www.kunaicho.go.jp/event/higashigyoen/higashigyoen.html' }],
};

describe('verified place locations', () => {
  it('keeps only named, sourced Japan locations with a stable record ID and an address or coordinate', () => {
    const data = normalizePlaceLocations({ asOf: '2026-12-13', locations: [valid,
      { ...valid, id: 'sight:99:1' },
      { ...valid, id: 'guide:13:5', latitude: 51 },
      { ...valid, id: 'guide:13:6', sources: [] },
      { ...valid, id: 'guide:13:7', address: '', latitude: undefined, longitude: undefined },
      { ...valid, id: 'guide:13:8', sources: [{ label: '恶意來源', url: 'javascript:alert(1)' }] },
    ] });
    expect(data.locations.map(item => item.id)).toEqual(['guide:13:4']);
  });

  it('fails closed on ambiguous duplicate IDs and expected-name mismatches', () => {
    const data = normalizePlaceLocations({ locations: [valid, { ...valid }] });
    expect(data.locations).toEqual([]);
    const single = normalizePlaceLocations({ locations: [valid] });
    expect(getPlaceLocation(valid.id, valid.name, single)?.label).toBe('一般公開入口');
    expect(getPlaceLocation(valid.id, '別的景點', single)).toBeNull();
  });

  it('builds Google Maps links from exact coordinates or the sourced address', () => {
    expect(googleMapsPlaceUrl(valid)).toContain(encodeURIComponent('35.685175,139.75393'));
    const addressOnly = normalizePlaceLocations({ locations: [{ ...valid, latitude: undefined, longitude: undefined }] }).locations[0];
    expect(googleMapsPlaceUrl(addressOnly)).toContain(encodeURIComponent(valid.address));
  });

  it('uses a verified map query when neither a postal address nor precise coordinate is available', () => {
    const mapOnly = normalizePlaceLocations({locations:[{...valid,address:undefined,latitude:undefined,longitude:undefined,mapQuery:'芦津渓谷入口駐車場・芦津森林セラピーロード'}]}).locations[0];
    expect(mapOnly?.mapQuery).toContain('芦津渓谷入口駐車場');
    expect(googleMapsPlaceUrl(mapOnly)).toContain(encodeURIComponent(mapOnly.mapQuery!));
  });
});
