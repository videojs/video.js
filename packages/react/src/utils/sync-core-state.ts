interface SyncableCore<Props, Media, State> {
  setProps(props: Props): void;
  setMedia(media: Media): void;
  getState(): State;
}

/**
 * Pass a core's props and media and read its state in one call.
 *
 * React Compiler treats a core held in `useState` as unchanging, so a bare `core.getState()` after `setProps()` and
 * `setMedia()` is cached for the component's lifetime. A plain call is cached on its arguments instead, so routing
 * every input through here recomputes the state whenever one of them changes.
 */
export function syncCoreState<Props, Media, State>(
  core: SyncableCore<Props, Media, State>,
  props: Props,
  media: Media
): State {
  core.setProps(props);
  core.setMedia(media);

  return core.getState();
}

interface InputCore<Props, Input, State> {
  setProps(props: Props): void;
  setInput(input: Input): void;
  getState(): State;
}

/** {@link syncCoreState} for cores driven by props and interaction input instead of media. */
export function syncCoreInputState<Props, Input, State>(
  core: InputCore<Props, Input, State>,
  props: Props,
  input: Input
): State {
  core.setProps(props);
  core.setInput(input);

  return core.getState();
}
