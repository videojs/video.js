import type { RemotePlaybackConnectionState } from '@videojs/media';

/** A single v4 media item. Times on this interface are in seconds. @experimental */
export interface FCastLoadRequest {
  url: string;
  contentType: string;
  time: number;
  volume: number;
  speed: number;
  paused: boolean;
  title?: string | undefined;
}

/** Complete receiver state published before each sender `change` event. @experimental */
export interface FCastSnapshot {
  available: boolean;
  connection: RemotePlaybackConnectionState;
  /** Negotiated protocol after TLS authentication and receiver introduction. Required while connected. */
  protocolVersion?: number | undefined;
  playbackState: 'idle' | 'buffering' | 'playing' | 'paused' | 'ended';
  /** Preserve the playback intent during buffering. */
  paused: boolean;
  currentTime: number;
  /** Seconds, NaN if unknown. */
  duration: number;
  /** Linear level in [0, 1]. FCast represents mute as zero. */
  volume: number;
  speed: number;
}

/**
 * Application-owned sender for one player. The native host handles discovery, selection, fingerprint pinning, TLS 1.3,
 * v4 FlatBuffers and heartbeats. Refuse downgrades. Serialize commands in call order and reject failures. Publish
 * immutable snapshots on `change`, including on connection loss, and report asynchronous errors on `error`.
 *
 * @experimental
 */
export interface FCastSender extends EventTarget {
  readonly snapshot: FCastSnapshot;
  /** Select and connect a receiver. Reject cancellation with AbortError. */
  prompt(): Promise<void>;
  /** Cancel selection and queued commands, stop playback and close the connection. */
  disconnect(): Promise<void>;
  load(request: FCastLoadRequest): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  seek(seconds: number): Promise<void>;
  setVolume(volume: number): Promise<void>;
  setSpeed(speed: number): Promise<void>;
}
