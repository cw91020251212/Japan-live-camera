// @vitest-environment jsdom
import {describe, expect, it, vi, afterEach} from 'vitest';
import {atlasPointFromGeo, bindUserLocation, isJapanCoordinate} from '../src/user-location';

describe('user location helper', () => {
  afterEach(() => vi.restoreAllMocks());

  it('maps WGS84 coordinates into the shared atlas projection', () => {
    const [x, y] = atlasPointFromGeo(35.6812, 139.7671);
    expect(x).toBeGreaterThan(300);
    expect(x).toBeLessThan(500);
    expect(y).toBeGreaterThan(200);
    expect(y).toBeLessThan(500);
  });

  it('handles a successful browser location request and restores the button', async () => {
    const button = document.createElement('button');
    button.setAttribute('aria-label', '定位我目前位置');
    const received: unknown[] = [];
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      getCurrentPosition: vi.fn((success: PositionCallback) => success({coords: {latitude: 35, longitude: 139, accuracy: 12}} as GeolocationPosition)),
    }});
    const stop = bindUserLocation(button, position => received.push(position));
    button.click();
    expect(received).toEqual([{latitude: 35, longitude: 139, accuracy: 12}]);
    expect(button.disabled).toBe(false);
    stop();
  });

  it('reports permission denial without leaving the button disabled', () => {
    const button = document.createElement('button');
    button.setAttribute('aria-label', '定位我目前位置');
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      getCurrentPosition: vi.fn((_success: PositionCallback, failure: PositionErrorCallback) => failure({code: 1, message: ''} as GeolocationPositionError)),
    }});
    const stop = bindUserLocation(button, () => undefined);
    button.click();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('定位權限被拒絕');
    stop();
  });

  it('recognizes when a GPS result is outside the prefecture-only Japan map', () => {
    expect(isJapanCoordinate({latitude: 35.6812, longitude: 139.7671})).toBe(true);
    expect(isJapanCoordinate({latitude: 51.5074, longitude: -0.1278})).toBe(false);
    expect(isJapanCoordinate({latitude: 1.3521, longitude: 103.8198})).toBe(false);
  });
});
