/// <reference path="../node_modules/mux-embed/dist/types/mux-embed.d.ts" preserve="true" />
import type { Mux, Options } from 'mux-embed';

/** The Mux Data SDK (`mux-embed`) that monitors the player's media. */
export type MuxDataSdk = Mux;

/** Options the Mux Data SDK takes when it starts monitoring, including the view `data` (metadata). */
export type MuxDataOptions = Options;
