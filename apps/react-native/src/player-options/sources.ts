import { Platform } from 'react-native';

/**
 * Preset sources, taken from the sandbox app (`apps/sandbox/app/shared/sources.ts`). Only sources a plain URL can play
 * are here: `Video` takes a `src` string, so DRM and embed (YouTube, Player.js, …) sources are left out.
 */

export type SourcePlatform = 'android' | 'ios';

export interface PresetSource {
  id: string;
  label: string;
  url: string;
  live?: boolean;
  /** Platforms whose native player can play the source. Absent means every platform. */
  enabledPlatforms?: readonly SourcePlatform[];
}

// Read-only tokens for Mux demo assets with a `signed` playback policy, signed to expire in 2038. They grant nothing
// beyond playing these two assets. Shared with the sandbox.
const SIGNED_TOKEN =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IndGcXlSYlRjZDZSaEJkMDJ3Wnd6YTAwR0htNnFVOUlQZTFJS1kwMHgzMDE2dUhBIn0.eyJzdWIiOiJmUkw4Zk9lc2lNalFQaWVOWWJwNWZFM2d4YkxmeDMzaXlleWFUVEZrSDU0IiwiYXVkIjoidiIsImV4cCI6MjE0NzQ4MzY0N30.r89KDYdFlGidWKNFm_9SrZwVH5EK465GtlkXxs5_1rAIQU88OS9JQ2jHZTulW8ug5ThGTDg8kuWYT3XWFOoPLZGeLXxhH_-6qySdbn60FahgF20ITy4M-wGYA7jjwn-58xHAsL7giqtjepXlRuxRIQLWqiEafQ6DGNdTzULRo86nCP-cXHztfWRdynv84Of89ou8t5fO5wO7IcQnCHn97NLlLheCgI78u65W1FCsSjuDLBuiG1K1T1M4U02bn-e1GLLRBYjkOFQ6OUdc013L6m1Ou15xFbXZgX3JX7boXzmHouzj2Yj9HfzJqIwY534pQdHKoABXA6eAa7WzD3USPA';
const SIGNED_AUDIO_TOKEN =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IndGcXlSYlRjZDZSaEJkMDJ3Wnd6YTAwR0htNnFVOUlQZTFJS1kwMHgzMDE2dUhBIn0.eyJzdWIiOiJrMDFOUzUzMDIzYmlFb3pwbVJ6MmZoSWx6cVBPTFJXbmd1d2FXcDJZdkdEZnciLCJhdWQiOiJ2IiwiZXhwIjoyMTQ3NDgzNjQ3fQ.FAvBKpLUsRYRivnbmDuk40-_e9OmrwBHqPz73qWiJP-HDDjwO8I9JZjxgQv8MFLrtshaIYWOZFJMD4voldG4ZuTqiYbDRxblWysRPfAUF1nOv0yGxDM60xK1r_-DbdXdyZMmADEedxnkQr5-xrTrwpnbht_pFSqKdnBw10QvW6S68DznZgFX8kvDzHbBKmZX0PZqyhFoEwTgK4g5drGJQYB6vw_-9nUbBChPE27Wzcj9-6IAO7VH90RKw8BuSm1t0qBKIvwlzh6QaflWY8jeqHtUoYBcEDw-Wp1c--MxuoFiRUtpwz2TkAwIKs9SUbAN2BHZXwxh4Y3n1wc8Oo9MtA';

export const PRESET_SOURCES: readonly PresetSource[] = [
  {
    // Seven audio renditions and thirteen subtitle tracks: the richest multi-track source here.
    id: 'hls-multi-audio',
    label: 'HLS - Multi-language audio',
    url: 'https://stream.mux.com/s41JYeqIpBMBzE4OzxDyGR2yrp2hD1CQ6gJN9SlVGDQ.m3u8',
  },
  {
    id: 'hls-1',
    label: 'HLS - Big Buck Bunny',
    url: 'https://stream.mux.com/VcmKA6aqzIzlg3MayLJDnbF55kX00mds028Z65QxvBYaA.m3u8',
  },
  {
    id: 'hls-2',
    label: 'HLS - Elephants Dream',
    url: 'https://stream.mux.com/Sc89iWAyNkhJ3P1rQ02nrEdCFTnfT01CZ2KmaEcxXfB008.m3u8',
  },
  {
    id: 'hls-3',
    label: 'HLS - Dancing Dude',
    url: 'https://stream.mux.com/lhnU49l1VGi3zrTAZhDm9LUUxSjpaPW9BL4jY25Kwo4.m3u8',
  },
  {
    id: 'hls-4',
    label: 'HLS - View From A Blue Moon Trailer',
    url: 'https://stream.mux.com/lyrKpPcGfqyzeI00jZAfW6MvP6GNPrkML.m3u8',
  },
  {
    id: 'hls-5',
    label: 'HLS - Mad Max Fury Road Trailer',
    url: 'https://stream.mux.com/JX01bG8eB4uaoV3OpDuK602rBfvdSgrMObjwuUOBn4JrQ.m3u8',
  },
  {
    id: 'hls-6',
    label: 'HLS - Tailwind (portrait)',
    url: 'https://stream.mux.com/vth873zxidmhBVVRWBKcPTxnSQ302QqUm.m3u8',
  },
  {
    id: 'hls-7',
    label: 'HLS - Dahlback Golf RSI',
    url: 'https://stream.mux.com/yH00b01Lj2z023hUQdEf6EpURPROSsvE1qWPnR8ShnbnI8.m3u8',
  },
  {
    id: 'mux-cosmic-dawn',
    label: 'HLS - NASA Cosmic Dawn Trailer',
    url: 'https://stream.mux.com/83EzHOvVzVN01AsrD01BCpiH02Pj3S8mfzBOu101w2nHC5s.m3u8',
  },
  {
    // The multi-audio asset clipped to 60s–600s, so its media timestamps start near 60s rather than 0.
    id: 'hls-instant-clip',
    label: 'HLS - Instant Clip (non-zero PTS)',
    url: 'https://stream.mux.com/s41JYeqIpBMBzE4OzxDyGR2yrp2hD1CQ6gJN9SlVGDQ.m3u8?asset_start_time=60&asset_end_time=600',
  },
  {
    id: 'hls-4k',
    label: 'HLS - Short 4K UHD 2160p',
    url: 'https://stream.mux.com/SfAaZ9InpM8FMfky7DkNBuTpxEDqU8Jchpa49urOWcs.m3u8',
  },
  {
    id: 'hls-mixed-codec',
    label: 'HLS - Apple bipbop (HEVC + AVC)',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_adv_example_hevc/master.m3u8',
  },
  {
    id: 'hls-bipbop-ts',
    label: 'HLS - Apple bipbop (TS, 608 captions)',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8',
  },
  {
    id: 'hls-audio-only-cmaf',
    label: 'HLS - Audio only (CMAF/fmp4)',
    url: 'https://stream.mux.com/2NEjLyf6ETnskbfAtbM00Vdzb97B00OKUUQcRD6LZpBRw.m3u8',
  },
  {
    id: 'hls-audio-only-ts',
    label: 'HLS - Audio only (MPEG-TS)',
    url: 'https://stream.mux.com/3zd01ukbq5UaSPrfGnZ2eYBcMXuf3Uc5Rc5XINRcHA00g.m3u8',
  },
  {
    id: 'mux-signed',
    label: 'HLS - Signed playback (Mux token)',
    url: `https://stream.mux.com/fRL8fOesiMjQPieNYbp5fE3gxbLfx33iyeyaTTFkH54.m3u8?token=${SIGNED_TOKEN}`,
  },
  {
    id: 'mux-signed-audio',
    label: 'HLS - Signed audio only (Mux token)',
    url: `https://stream.mux.com/k01NS53023biEozpmRz2fhIlzqPOLRWnguwaWp2YvGDfw.m3u8?token=${SIGNED_AUDIO_TOKEN}`,
  },
  {
    id: 'mp4-1',
    label: 'MP4 - Dancing Dude',
    url: 'https://stream.mux.com/lhnU49l1VGi3zrTAZhDm9LUUxSjpaPW9BL4jY25Kwo4/highest.mp4',
  },
  {
    // DASH is Android-only: AVPlayer plays HLS and progressive media, not DASH.
    id: 'dash-1',
    label: 'DASH - Big Buck Bunny',
    url: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd',
    enabledPlatforms: ['android'],
  },
  {
    id: 'dash-2',
    label: 'DASH - Envivio Test Stream',
    url: 'https://dash.akamaized.net/envivio/EnvivioDash3/manifest.mpd',
    enabledPlatforms: ['android'],
  },
  {
    id: 'hls-live',
    label: 'HLS - Live Stream Big Buck Bunny',
    url: 'https://stream.mux.com/v69RSHhFelSm4701snP22dYz2jICy4E4FUyk02rW4gxRM.m3u8',
    live: true,
  },
];

/** The presets this platform can play. */
export const PLATFORM_SOURCES: readonly PresetSource[] = PRESET_SOURCES.filter(
  ({ enabledPlatforms }) => !enabledPlatforms || enabledPlatforms.some((platform) => platform === Platform.OS)
);

export const DEFAULT_SOURCE_ID = PLATFORM_SOURCES[0]!.id;

/** An `http:` or `https:` URL, which is what the native players can load. */
export function isPlayableUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}
