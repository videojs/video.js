import type { EventLike, EventTargetLike } from '@videojs/media';

// RN has polyfills for Event and Event Target, but the type definitions are empty interfaces,
// so we need to provide our own types in order to use them in TypeScript. It's safe to assume
// they exist, since we require React Native v0.86+
// SAFETY: `InitializeCore` runs RN's `setUpDOM`, which polyfills both globals, before any app module loads; the
// `react-native` peer range starts at the first release that does.
const polyfills = globalThis as typeof globalThis & {
  EventTarget: new <
    Events extends { [K in keyof Events]: EventLike } = Record<string, never>,
  >() => EventTargetLike<Events>;
  Event: new (type: string) => EventLike;
};

/** @internal */
export const { EventTarget, Event } = polyfills;
