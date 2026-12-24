import {createRequire} from 'node:module';
import {afterEach, describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const configPath = require.resolve('../lighthouserc.cjs');
const original = process.env.ATLAS_PERF_PROFILE;
const configFor = (profile: string) => {
  process.env.ATLAS_PERF_PROFILE = profile;
  delete require.cache[configPath];
  return require(configPath).ci;
};
afterEach(() => {
  if (original === undefined) delete process.env.ATLAS_PERF_PROFILE;
  else process.env.ATLAS_PERF_PROFILE = original;
});

describe('repeatable Atlas Lighthouse collection', () => {
  it.each(['desktop', 'mobile'])('covers core routes and preserves %s reports', profile => {
    const ci = configFor(profile);
    expect(ci.collect.numberOfRuns).toBeGreaterThanOrEqual(2);
    expect(ci.collect.url).toEqual([
      'http://127.0.0.1:4181/Japan-live-camera/atlas/',
      'http://127.0.0.1:4181/Japan-live-camera/atlas/mountains/',
      'http://127.0.0.1:4181/Japan-live-camera/atlas/map/all/?pref=13#main',
      'http://127.0.0.1:4181/Japan-live-camera/atlas/onsen/',
    ]);
    expect(ci.collect.startServerCommand).toContain('vite');
    expect(ci.upload.target).toBe('filesystem');
    expect(ci.upload.outputDir).toContain(profile);
    for (const audit of ['largest-contentful-paint','first-contentful-paint','cumulative-layout-shift','total-blocking-time','interactive','total-byte-weight']) {
      expect(ci.assert.assertions[audit][0]).toBe('warn');
    }
  });
  it('sets a narrow Slow 4G and CPU 4x mobile profile', () => {
    const settings = configFor('mobile').collect.settings;
    expect(settings.formFactor).toBe('mobile');
    expect(settings.screenEmulation.width).toBe(390);
    expect(settings.throttling.cpuSlowdownMultiplier).toBe(4);
    expect(settings.throttling.throughputKbps).toBe(1638.4);
  });
  it('sets a stable desktop profile', () => {
    const settings = configFor('desktop').collect.settings;
    expect(settings.formFactor).toBe('desktop');
    expect(settings.screenEmulation.width).toBe(1350);
    expect(settings.throttling.cpuSlowdownMultiplier).toBe(1.5);
    expect(settings.throttling.throughputKbps).toBe(10240);
  });
});
