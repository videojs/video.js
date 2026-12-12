interface NativeState {
  playing: boolean;
}

/** Select playback state from a native player store. */
export function selectPlayback(state: NativeState): boolean {
  return state.playing;
}
