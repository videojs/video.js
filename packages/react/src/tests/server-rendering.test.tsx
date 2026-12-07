// @vitest-environment node
import { globSync } from 'node:fs';
import { resolve } from 'node:path';

import { isFunction, isObject } from '@videojs/utils/predicate';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';

import { AudioPlayer } from '../presets/audio';
import { Video, VideoPlayer } from '../presets/video';

type Component = ComponentType<{ children?: ReactNode }>;
type Module = Record<string, Component | object>;

const SRC_DIR = resolve(import.meta.dirname, '..');

async function importAll(pattern: string[]): Promise<[string, Module][]> {
  const paths = globSync(pattern, { cwd: SRC_DIR }).sort();

  return Promise.all(
    paths.map(async (path): Promise<[string, Module]> => [path, await import(resolve(SRC_DIR, path))])
  );
}

const presets = await importAll(['presets/*/index.ts']);
const medias = await importAll(['media/*/index.ts', 'media/*/spf.tsx', 'media/audio.tsx', 'media/video.tsx']);
const extensions = await importAll(['extensions/*/index.ts']);

function isComponent(entry: [string, Component | object]): entry is [string, Component] {
  const [name, value] = entry;

  return /^[A-Z]/.test(name) && (isFunction(value) || (isObject(value) && '$$typeof' in value));
}

interface Case {
  name: string;
  element: ReactElement;
}

const presetCases: Case[] = presets.flatMap(([path, module]) => {
  const components = Object.entries(module).filter(isComponent);
  const [, Player] = components.find(([name]) => name.endsWith('Player'))!;
  const [, Media] = components.find(([name]) => !name.endsWith('Player') && !name.endsWith('Skin'))!;

  return components
    .filter(([name]) => name.endsWith('Skin'))
    .map(([name, Skin]) => ({
      name: `${name} (${path})`,
      element: (
        <Player>
          <Skin>
            <Media />
          </Skin>
        </Player>
      ),
    }));
});

const mediaCases: Case[] = medias.flatMap(([path, module]) => {
  const Player = path.includes('audio') ? AudioPlayer : VideoPlayer;

  return Object.entries(module)
    .filter(isComponent)
    .map(([name, Media]) => ({
      name: `${name} (${path})`,
      element: (
        <Player>
          <Media />
        </Player>
      ),
    }));
});

const extensionCases: Case[] = extensions.flatMap(([path, module]) =>
  Object.entries(module)
    .filter(isComponent)
    .map(([name, Extension]) => ({
      name: `${name} (${path})`,
      element: (
        <VideoPlayer>
          <Video />
          <Extension />
        </VideoPlayer>
      ),
    }))
);

/** Mirrors the globals Next.js instruments to reject unstable reads in a Cache Components prerender. */
function unstableReadsDuring(render: () => void): string[] {
  const reads: string[] = [];
  const spies = [
    ['Date.now()', vi.spyOn(Date, 'now')],
    ['Math.random()', vi.spyOn(Math, 'random')],
    ['crypto.randomUUID()', vi.spyOn(crypto, 'randomUUID')],
    ['crypto.getRandomValues()', vi.spyOn(crypto, 'getRandomValues')],
  ] as const;

  vi.stubGlobal(
    'Date',
    new Proxy(Date, {
      apply(target) {
        reads.push('Date()');

        return target();
      },
      construct(target, args, newTarget) {
        if (args.length === 0) reads.push('new Date()');

        return Reflect.construct(target, args, newTarget);
      },
    })
  );

  try {
    render();
  } finally {
    vi.unstubAllGlobals();

    for (const [label, spy] of spies) {
      reads.push(...spy.mock.calls.map(() => label));
      spy.mockRestore();
    }
  }

  return reads;
}

describe('server rendering', () => {
  it.each([...presetCases, ...mediaCases, ...extensionCases])(
    'renders $name without reading the clock or randomness',
    ({ element }) => {
      expect(unstableReadsDuring(() => renderToString(element))).toEqual([]);
    }
  );
});
