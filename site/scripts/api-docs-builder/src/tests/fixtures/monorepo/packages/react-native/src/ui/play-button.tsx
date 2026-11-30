/**
 * Mock React Native control.
 *
 * Exercises: exclusion from media discovery. It forwards a ref but syncs no
 * props to a media adapter.
 */
declare function forwardRef<Ref, Props>(render: (props: Props, ref: Ref) => unknown): unknown;

export const PlayButton = forwardRef<object, { disabled?: boolean }>(function PlayButton(props, ref) {
  return { props, ref };
});
