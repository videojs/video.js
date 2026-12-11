import type { EngineAdapter } from '@videojs/media';
import { HTMLVideoAdapter } from '@videojs/media/dom';
import { MediaTracksMixin } from '@videojs/media/media-tracks';
import { deepEqual } from '@videojs/utils/object';
import * as dashjs from 'dashjs';

import { DashMediaTracksMixin } from './media-tracks';

/**
 * Structured DASH source: which source to play, plus how to play it.
 *
 * @experimental
 */
export interface DashSource {
  /** MPD URL. Mirrors the host's `src` property. */
  src?: string | undefined;
  /** Playback options, keyed by the engine that reads them. */
  engine?: DashEngineConfig | undefined;
}

/**
 * The engines a DASH source can configure.
 *
 * @experimental
 */
export interface DashEngineConfig {
  /** Dash.js's own settings, passed through untouched. Replacing them resets any previously applied settings. */
  dashJs?: dashjs.MediaPlayerSettingClass | undefined;
}

/** @experimental */
export interface DashAdapterProps {
  src: string;
  source: DashSource | null;
}

class DashAdapterCore
  extends MediaTracksMixin(HTMLVideoAdapter)
  implements EngineAdapter<dashjs.MediaPlayerClass, HTMLVideoElement>, DashAdapterProps
{
  static readonly defaultProps: DashAdapterProps = {
    src: '',
    source: null,
  };

  /** Engine this media plays through, reported to analytics such as Mux Data. */
  static readonly engineName: string = 'dashjs';

  #engine: dashjs.MediaPlayerClass;
  #src = DashAdapterCore.defaultProps.src;
  #source: DashSource | null = DashAdapterCore.defaultProps.source;

  constructor() {
    super();
    this.#engine = dashjs.MediaPlayer().create();
    this.#engine.initialize(undefined, undefined, false);
  }

  attach(target: HTMLVideoElement) {
    super.attach(target);
    this.#engine.attachView(target);

    // A source assigned while detached is waiting for this.
    if (this.#src) this.#engine.attachSource(this.#src);
  }

  detach() {
    // `destroy()` detaches before tearing down dash.js, then the base teardown detaches again.
    if (!this.target) return;

    super.detach();

    // Tear playback down while dash.js still holds the element. It removes its media element listeners through the
    // view, so `attachView(null)` alone strands them on the element, where the next `progress` event throws into the
    // reset player.
    // SAFETY: dash.js accepts null to clear the source; its types omit it.
    if (this.#src) this.#engine.attachSource(null as unknown as string);

    // SAFETY: dash.js accepts null to detach the view; its types omit it.
    this.#engine.attachView(null as unknown as HTMLVideoElement);
  }

  destroy() {
    this.detach();
    this.#engine.destroy();
    super.destroy();
  }

  /**
   * Underlying playback engine — the dash.js `MediaPlayerClass` instance. An advanced escape hatch for direct engine
   * access; normal playback is driven through this element's own properties and methods.
   */
  get engine() {
    return this.#engine;
  }

  /**
   * Dash.js's average video throughput, in bits per second, once a source loads.
   *
   * @internal
   */
  get bandwidthEstimate(): number | undefined {
    // dash.js measures throughput in kilobits per second.
    return this.#engine.isReady() ? known(this.#engine.getAverageThroughput('video') * 1000) : undefined;
  }

  /**
   * Seconds behind the live edge, while a live stream plays.
   *
   * @internal
   */
  get liveLatency(): number | undefined {
    const engine = this.#engine;

    return engine.isReady() && engine.isDynamic() ? known(engine.getCurrentLiveLatency()) : undefined;
  }

  get src() {
    return this.#src;
  }

  /** MPD URL. Setting it re-derives `source`, carrying its settings over. */
  set src(value) {
    const { engine } = this.#source ?? {};
    const next: DashSource = { ...(engine && { engine }), ...(value && { src: value }) };

    // Everything happens in the `source` setter, so there is one path for
    // storing it, telling the engine, and dispatching `sourcechange`.
    this.source = Object.keys(next).length > 0 ? next : null;
  }

  /**
   * Structured source: the MPD URL in `src`, plus dash.js settings in `engine.dashJs`. Replacing it re-derives `src`.
   *
   * Dash.js takes settings on a live player, so changing `engine.dashJs` re-applies them in place instead of recreating
   * the engine.
   */
  get source(): DashSource | null {
    return this.#source;
  }

  set source(value: DashSource | null) {
    const source = value ?? null;
    // Changing anything takes a new object, so handing the same one back costs
    // nothing.
    if (source === this.#source) return;

    const src = source?.src ?? '';

    // Assigning is always a source change, so it is always announced. Only the
    // engine calls are guarded, so re-assigning an equivalent source — an inline
    // React prop, say — never disturbs what is already playing.
    const configChanged = !deepEqual(this.#source?.engine?.dashJs ?? null, source?.engine?.dashJs ?? null);
    const srcChanged = this.#src !== src;

    this.#source = source;
    this.#src = src;

    if (configChanged) this.#applyEngineConfig(source?.engine?.dashJs);

    // Nothing to load into yet — `attach()` loads what is waiting.
    if (srcChanged && this.target) this.#engine.attachSource(src);

    this.dispatchEvent(new Event('sourcechange'));
  }

  // `engine.dashJs` is replaced, not merged, but dash.js merges every
  // `updateSettings()` call into the current settings — reset first so dropping
  // a key clears it instead of leaving the previous value behind.
  #applyEngineConfig(settings?: dashjs.MediaPlayerSettingClass) {
    this.#engine.resetSettings();

    if (settings) this.#engine.updateSettings(settings);
  }
}

/**
 * @fires sourcechange - Fired when `source` changes, either directly or by resolving a new `src`. Read `source` for the
 *   new value.
 * @experimental
 */
export class DashAdapter extends DashMediaTracksMixin(DashAdapterCore) {}

/** Dash.js reports a figure it hasn't measured as `NaN` or `0`. */
function known(value: number): number | undefined {
  return Number.isFinite(value) && value > 0 ? value : undefined;
}
