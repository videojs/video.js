/**
 * Zod schemas for API reference JSON files.
 *
 * This is the single source of truth for the shape of generated API reference data. Both the builder
 * (scripts/api-docs-builder) and Astro components import from here.
 */
import { z } from 'astro/zod';

const PropDefFieldsSchema = z.object({
  type: z.string(),
  detailedType: z.string().optional(),
  description: z.string().optional(),
  default: z.string().optional(),
  required: z.boolean().optional(),
});

export const PropDefSchema = PropDefFieldsSchema.extend({
  /** Frameworks that accept the prop. Left out when every framework the component is built for accepts it. */
  frameworks: z.array(z.enum(['html', 'react', 'react-native'])).optional(),
  /**
   * The React Native component's own definition, when it declares the prop under the same name with another type or
   * documents it in its own words. React Native then reads this row in place of the web one, whatever `frameworks`
   * lists.
   */
  reactNative: PropDefFieldsSchema.optional(),
});

export const StateDefSchema = z.object({
  type: z.string(),
  detailedType: z.string().optional(),
  description: z.string().optional(),
});

export const DataAttrDefSchema = z.object({
  description: z.string(),
  type: z.string().optional(),
  detailedType: z.string().optional(),
});

export const CSSVarDefSchema = z.object({
  description: z.string(),
});

export const ComponentEventDefSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
});

export const PartReferenceSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  props: z.record(z.string(), PropDefSchema),
  state: z.record(z.string(), StateDefSchema),
  dataAttributes: z.record(z.string(), DataAttrDefSchema),
  cssCustomProperties: z.record(z.string(), CSSVarDefSchema),
  platforms: z.object({
    html: z
      .object({
        tagName: z.string(),
        /** The element class's own description, when its wording differs from the React part's. */
        description: z.string().optional(),
        events: z.array(ComponentEventDefSchema).optional(),
      })
      .optional(),
    react: z.object({}).optional(),
    'react-native': z
      .object({
        /** The component's export name, when one React Native component stands for a part of a compound web one. */
        name: z.string().optional(),
        /** The opening paragraph of the React Native component's own description. */
        description: z.string().optional(),
        /**
         * Set when the component's namespace exports `State`, which is how a React Native component declares that it
         * hands its state to consumers. Without it the State table is hidden for React Native.
         */
        exposesState: z.literal(true).optional(),
      })
      .optional(),
  }),
});

export const ComponentReferenceSchema = PartReferenceSchema.extend({
  parts: z.record(z.string(), PartReferenceSchema).optional(),
});

export type PropDef = z.infer<typeof PropDefSchema>;
export type StateDef = z.infer<typeof StateDefSchema>;
export type DataAttrDef = z.infer<typeof DataAttrDefSchema>;
export type CSSVarDef = z.infer<typeof CSSVarDefSchema>;
export type ComponentEventDef = z.infer<typeof ComponentEventDefSchema>;
export type PartReference = z.infer<typeof PartReferenceSchema>;
export type ComponentReference = z.infer<typeof ComponentReferenceSchema>;
