/// <reference path="../node_modules/mux-embed/dist/types/mux-embed.d.ts" preserve="true" />
import type { Mux, Options } from 'mux-embed';

// Declared locally rather than re-exported from `mux-embed` so the API stability check can resolve and classify them.

/** The Mux Data SDK (`mux-embed`) that monitors the player's media. */
export interface MuxDataSdk extends Mux {}

/** Options the Mux Data SDK takes when it starts monitoring, including the view `data` (metadata). */
export type MuxDataOptions = Options;
