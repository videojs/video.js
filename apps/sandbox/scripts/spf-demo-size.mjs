// Measures the sizes on /spf-mux-demo/'s "Under the hood" view: each entry bundled with its dependencies,
// minified, gzipped, `__DEV__` off. Build the packages first, then run from packages/html:
//
//   cd packages/html && node ../../apps/sandbox/scripts/spf-demo-size.mjs
import { createRequire } from 'node:module';

const { build } = createRequire(`${process.cwd()}/../../package.json`)('esbuild');

import { gzipSync } from 'node:zlib';

const feats = {
  initialLoadFeature: 'initial-load',
  hlsLoadingFeature: 'hls-loading',
  multiCdnFeature: 'multi-cdn',
  errorFeature: 'error',
  calculateDurationFeature: 'calculate-duration',
  mediaSourceFeature: 'media-source',
  videoFeature: 'video',
  audioFeature: 'audio',
  textTracksFeature: 'text-tracks',
  airPlayFairPlayFeature: 'airplay-fairplay',
  drmFeature: 'drm',
  shiftTimestampsFeature: 'shift-timestamps',
  shiftTextTimestampsFeature: 'shift-text-timestamps',
  airPlayFeature: 'airplay',
  currentTimeFeature: 'current-time',
  startPositionFeature: 'start-position',
  monitorPlayerSizeFeature: 'monitor-player-size',
  liveFeature: 'live',
  endStallRecoveryFeature: 'end-stall-recovery',
  chaptersFeature: 'chapters',
  mpegTsTransmuxFeature: 'mpeg-ts-transmux',
};
const engineFrom = (names) => `
import { defineCompositionFactory, flattenFeatures } from '@videojs/spf';
${names.map((n) => `import { ${n} } from '@videojs/spf/features/${feats[n]}';`).join('\n')}
const c = flattenFeatures([${names.join(',')}]);
export const createEngine = defineCompositionFactory(c.behaviors, { defaultConfig: c.defaultConfig, initialState: c.initialState });`;

async function size(contents, dir = process.cwd()) {
  const r = await build({
    stdin: { contents, resolveDir: dir, loader: 'js' },
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    conditions: ['default'],
    define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });

  return gzipSync(r.outputFiles[0].contents, { level: 9 }).length;
}
const kb = (b) => +(b / 1024).toFixed(1);
const out = {};

out['html <mux-video> spf (define)'] = await size(`import '@videojs/html/media/mux-video/spf';`);
out['html <mux-video> hls.js (define)'] = await size(`import '@videojs/html/media/mux-video/hls-js';`);
out['adapter mux-video spf'] = await size(`export * from '@videojs/mux-video/spf';`);
out['adapter mux-video hls.js'] = await size(`export * from '@videojs/mux-video';`);
out['engine hls-video'] = await size(`export * from '@videojs/spf/engines/hls-video';`);
out['engine hls-video-mpeg-ts'] = await size(`export { createEngine } from '@videojs/spf/engines/hls-video-mpeg-ts';`);
out['hls.js alone'] = await size(`export { default } from 'hls.js';`, '../adapters/hlsjs-video');
const all = Object.keys(feats);
const full = await size(engineFrom(all));

out['composed all features'] = full;
const loo = {};

for (const n of all) loo[n] = full - (await size(engineFrom(all.filter((x) => x !== n))));

console.log(
  JSON.stringify(
    { kb: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, kb(v)])), bytes: out, leaveOneOutBytes: loo },
    null,
    2
  )
);
