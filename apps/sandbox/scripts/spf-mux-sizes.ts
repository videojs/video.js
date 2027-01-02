import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * What the `/spf-mux-demo/` page's "Under the hood" view shows, measured from the packages' built `dist`: each entry
 * bundled with every dependency, minified, `__DEV__` off, then gzipped. Run the package builds first; the numbers move
 * with the code.
 */
export interface SpfMuxSizes {
  /** Bytes for importing each `<mux-video>` flavor's define entry, and hls.js alone for scale. */
  elements: { spf: number; hlsJs: number; hlsJsAlone: number };
  /** Bytes for the Mux engine's features composed, and composed without the MPEG-TS feature. */
  engine: { withMpegTs: number; withoutMpegTs: number };
  /**
   * Each feature of the Mux engine, in composition order, with the bytes leaving it out saves. Features share code, so
   * these don't sum to the engine.
   */
  features: { name: string; bytes: number }[];
}

export type SpfMuxSizesResult = ({ ok: true } & SpfMuxSizes) | { ok: false; error: string };

const ROOT = resolve(__dirname, '../../..');
const ENGINE_SOURCE = resolve(ROOT, 'packages/spf/src/playback/engines/hls-video-mpeg-ts.ts');
const MPEG_TS_FEATURE = 'mpegTsTransmuxFeature';

interface EngineFeature {
  name: string;
  /** Subpath under `@videojs/spf/features/`. */
  module: string;
}

/** The Mux engine's features, read from its source so the list can't drift from what it composes. */
function readEngineFeatures(): EngineFeature[] {
  const source = readFileSync(ENGINE_SOURCE, 'utf8');
  const modules = new Map(
    [...source.matchAll(/import \{ (\w+Feature) \} from '\.\.\/features\/([\w-]+)';/g)].map(([, name, module]) => [
      name!,
      module!,
    ])
  );
  const list = source.match(/export const features = \[([\s\S]*?)\] as const;/)?.[1];
  if (!list) throw new Error(`No \`features\` list in ${ENGINE_SOURCE}`);

  return list
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      const module = modules.get(name);
      if (!module) throw new Error(`No import for ${name} in ${ENGINE_SOURCE}`);

      return { name, module };
    });
}

function composeEntry(features: readonly EngineFeature[]): string {
  return [
    `import { defineCompositionFactory, flattenFeatures } from '@videojs/spf';`,
    ...features.map(({ name, module }) => `import { ${name} } from '@videojs/spf/features/${module}';`),
    `const c = flattenFeatures([${features.map(({ name }) => name).join(', ')}]);`,
    `export const createEngine = defineCompositionFactory(c.behaviors, { defaultConfig: c.defaultConfig, initialState: c.initialState });`,
  ].join('\n');
}

export async function measureSpfMuxSizes(): Promise<SpfMuxSizes> {
  const { build } = await import('esbuild');

  async function gzipped(contents: string, resolveDir = resolve(ROOT, 'packages/html')): Promise<number> {
    const result = await build({
      stdin: { contents, resolveDir, loader: 'js' },
      bundle: true,
      minify: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      conditions: ['default'],
      define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
      logLevel: 'silent',
    });

    return gzipSync(result.outputFiles[0]!.contents, { level: 9 }).length;
  }

  const features = readEngineFeatures();
  const withMpegTs = await gzipped(composeEntry(features));
  const leftOut = await Promise.all(
    features.map(async (feature) => ({
      name: feature.name,
      bytes: withMpegTs - (await gzipped(composeEntry(features.filter((other) => other !== feature)))),
    }))
  );

  const [spf, hlsJs, hlsJsAlone] = await Promise.all([
    gzipped(`import '@videojs/html/media/mux-video/spf';`),
    gzipped(`import '@videojs/html/media/mux-video/hls-js';`),
    // hls.js is a dependency of the hls.js adapter, not of the html package.
    gzipped(`export { default } from 'hls.js';`, resolve(ROOT, 'packages/adapters/hlsjs-video')),
  ]);

  return {
    elements: { spf, hlsJs, hlsJsAlone },
    engine: {
      withMpegTs,
      withoutMpegTs: withMpegTs - (leftOut.find(({ name }) => name === MPEG_TS_FEATURE)?.bytes ?? 0),
    },
    features: leftOut,
  };
}

/** {@link measureSpfMuxSizes}, with a failure (the packages not built yet, say) reported rather than thrown. */
export async function readSpfMuxSizes(): Promise<SpfMuxSizesResult> {
  try {
    return { ok: true, ...(await measureSpfMuxSizes()) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
