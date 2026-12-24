const profile = process.env.ATLAS_PERF_PROFILE || 'desktop';
if (!['desktop', 'mobile'].includes(profile)) throw new Error('ATLAS_PERF_PROFILE must be desktop or mobile');
const mobile = profile === 'mobile';
const origin = 'http://127.0.0.1:4181/Japan-live-camera/atlas/';

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm exec vite -- preview --base /Japan-live-camera/atlas/ --outDir ../dist/atlas --host 127.0.0.1 --port 4181 --strictPort',
      startServerReadyPattern: 'Local:',
      url: [origin, `${origin}mountains/`, `${origin}map/all/?pref=13#main`, `${origin}onsen/`],
      numberOfRuns: 2,
      settings: {
        formFactor: profile,
        screenEmulation: {mobile, width: mobile ? 390 : 1350, height: mobile ? 844 : 940, deviceScaleFactor: 1, disabled: false},
        throttlingMethod: 'simulate',
        throttling: mobile
          ? {rttMs:150, throughputKbps:1638.4, requestLatencyMs:562.5, downloadThroughputKbps:1638.4, uploadThroughputKbps:675, cpuSlowdownMultiplier:4}
          : {rttMs:40, throughputKbps:10240, requestLatencyMs:0, downloadThroughputKbps:10240, uploadThroughputKbps:10240, cpuSlowdownMultiplier:1.5},
        chromeFlags: '--no-sandbox --disable-dev-shm-usage',
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': ['warn', {maxNumericValue: mobile ? 15000 : 3000}],
        'first-contentful-paint': ['warn', {maxNumericValue: mobile ? 2600 : 1000}],
        'cumulative-layout-shift': ['warn', {maxNumericValue: 0.4}],
        'total-blocking-time': ['warn', {maxNumericValue: mobile ? 800 : 300}],
        'interactive': ['warn', {maxNumericValue: mobile ? 16000 : 5000}],
        'total-byte-weight': ['warn', {maxNumericValue: mobile ? 4000000 : 4500000}],
      },
    },
    upload: {target: 'filesystem', outputDir: `../performance-reports/${profile}`},
  },
};
