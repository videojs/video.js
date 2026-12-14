import { type AdapterType, parseDailymotionSource, resolveAdapterType } from '@videojs/media';

import type { UseCase } from './presets';
import { getInstallationPreset } from './presets';
import { getInstallationRenderer, type Renderer } from './renderers';

// Candidate order within an adapter type lets the selected use case choose video, audio, or background playback.
const ADAPTER_TYPE_RENDERERS: Record<AdapterType, readonly Renderer[]> = {
  youtube: ['youtube'],
  vimeo: ['vimeo'],
  wistia: ['wistia'],
  mux: ['mux-video', 'mux-audio', 'mux-background-video'],
  cloudflare: ['cloudflare'],
  soundcloud: ['soundcloud'],
  mixcloud: ['mixcloud'],
  spotify: ['spotify'],
  tiktok: ['tiktok'],
  twitch: ['twitch'],
  dailymotion: ['dailymotion'],
  // No Vidyard renderer is offered yet.
  vidyard: [],
  // No player.js renderer is offered yet.
  playerjs: [],
  hls: ['hls', 'hls-audio', 'hls-background-video'],
  dash: ['dash'],
  video: ['html5-video', 'background-video'],
  audio: ['html5-audio'],
};

/** The Dailymotion URL shape that carries the Player ID an embed needs. */
export const DAILYMOTION_PLAYER_URL_FORMAT = 'https://geo.dailymotion.com/player/<playerId>.html?video=<videoId>';

/**
 * Whether a URL is a Dailymotion link without a Player ID. Dailymotion refuses to embed without one, and only a player
 * embed URL carries it, so a video page or short link would generate code that never plays.
 */
export function isDailymotionUrlWithoutPlayer(url: string): boolean {
  return resolveAdapterType(url) === 'dailymotion' && !parseDailymotionSource(url)?.player;
}

/** Renderers whose accepted source shape matches a URL: its adapter type's, then the generic stream renderers. */
export function resolveRendererCandidates(url: string): readonly Renderer[] {
  const type = resolveAdapterType(url);
  if (!type || isDailymotionUrlWithoutPlayer(url)) return [];

  // A Mux or Cloudflare manifest, such as an `.m3u8`, also plays in the generic stream renderers. The file
  // name alone carries no host, so it resolves by extension.
  const fileName = url.split(/[?#]/, 1)[0]!.split('/').pop();
  const fileType = fileName ? resolveAdapterType(fileName) : null;

  return [...new Set([...ADAPTER_TYPE_RENDERERS[type], ...(fileType ? ADAPTER_TYPE_RENDERERS[fileType] : [])])];
}

/** The first renderer for a URL that the use case offers. */
export function resolveRenderer(url: string, useCase: UseCase): Renderer | null {
  return resolveRendererCandidates(url).find((candidate) => isRendererValidForUseCase(candidate, useCase)) ?? null;
}

export function isRendererValidForUseCase(renderer: Renderer, useCase: UseCase): boolean {
  return getInstallationPreset(useCase).renderers.includes(renderer);
}

export function articleFor(renderer: Renderer): 'a' | 'an' {
  return getInstallationRenderer(renderer).article;
}
