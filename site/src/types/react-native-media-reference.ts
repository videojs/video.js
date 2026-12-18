/** Zod schema for the React Native media component API reference JSON files. */
import { z } from 'astro/zod';

import { PropDefSchema } from './component-reference';

export const ReactNativeMediaReferenceSchema = z.object({
  /** The component's export name from `@videojs/react-native`, e.g. `Video`. */
  name: z.string(),
  /** Props the component writes to its media adapter. Every other prop goes to the native view. */
  props: z.record(z.string(), PropDefSchema.omit({ frameworks: true, required: true })),
  /** Whether the remaining props are React Native's `ViewProps`. */
  acceptsViewProps: z.boolean(),
  /** False when the props type declares `children` as `never`. */
  acceptsChildren: z.boolean(),
});

export type ReactNativeMediaReference = z.infer<typeof ReactNativeMediaReferenceSchema>;
