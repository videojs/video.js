import {
  type ComponentDefinition,
  type ComponentPartDefinition,
  type ComponentParts,
  type EmptyProps,
  hasParts,
  type InferProps,
} from './definition';

export type { EmptyProps } from './definition';

export const VIDEOJS_NODE = Symbol.for('@videojs/node');

export type ComponentType = Component<never> | typeof Fragment;

/** One canonical JSX element produced by the VJSC authoring runtime. */
export interface VjscElement {
  readonly [VIDEOJS_NODE]: true;
  readonly type: ComponentType;
  readonly props: Record<string, unknown>;
  readonly key: string | number | null;
}

/** Framework-neutral content accepted by a component child or named content slot. */
export type VjscNode = unknown;

type ClassNamePart = string | false | null | undefined;

/** Static class-name values accepted while authoring canonical components. */
export type ClassNameValue = ClassNamePart | readonly ClassNameValue[];

export interface BaseProps {
  className?: ClassNameValue;
  children?: unknown;
}

export type Props<CoreProps extends object = EmptyProps> = CoreProps & Pick<BaseProps, 'className'>;

export type PropsWithChildren<CoreProps extends object = EmptyProps> = Props<CoreProps> & Pick<BaseProps, 'children'>;

/** Props accepted by another VJSC component. Targets replace this with their public props export. */
export type PropsOf<Component extends (props: never) => unknown> = NonNullable<Parameters<Component>[0]>;

/** Compile-time props whose meaning is owned by the selected framework target. */
export type CompilerDirectives = { [Name in `$${string}`]?: unknown };

type ComponentAttributes<Props extends object> = Omit<PropsWithChildren<Props>, 'className'> &
  CompilerDirectives & {
    className?: ClassNameValue;
    /** ARIA role the rendered element takes in place of its own, such as `menuitem` for a button in a menu. */
    role?: string | undefined;
  };

export interface SlotProps {
  name?: string | undefined;
  children?: unknown;
}

export interface TemplateProps extends BaseProps {
  /** Static source key identifying this repeated subtree within its containing component. */
  name: string;
}

export interface TemplatePartProps extends BaseProps {
  /** Static source key identifying this value outlet within its containing template or component. */
  name: string;
}

export interface TextProps extends BaseProps {
  /**
   * Translation key for this text. The compiler only carries it; the selected target decides how a token is looked up
   * and what renders when it is absent, with the children as fallback text.
   */
  token?: string | undefined;
}

export type BoxProps = BaseProps;

export interface LinkProps extends BaseProps {
  /** URL the link opens. */
  href: string;
  /** Browsing context to open the URL in, as for an anchor's `target`. */
  target?: string | undefined;
  /** Relationship of the linked page, as for an anchor's `rel`. */
  rel?: string | undefined;
  /** ARIA role the link takes, such as `menuitem` for a link in a menu. */
  role?: string | undefined;
}

export interface Component<Props extends object> {
  (props: ComponentAttributes<Props>): VjscElement;
  readonly $$component: { name: string; part: string | null };
}

type InferComponentProps<Node> =
  Node extends ComponentPartDefinition<infer Props, ComponentParts | undefined> ? Props : never;

type ResolvedComponentProps<Node> = [NonNullable<InferComponentProps<Node>>] extends [never]
  ? EmptyProps
  : NonNullable<InferComponentProps<Node>>;

type CompoundComponent<Parts extends ComponentParts> = {
  [K in keyof Parts & string]: Parts[K] extends ComponentPartDefinition<object, infer ChildParts>
    ? ChildParts extends ComponentParts
      ? CompoundComponent<ChildParts>
      : Component<ResolvedComponentProps<Parts[K]>>
    : Component<ResolvedComponentProps<Parts[K]>>;
};

export type ComponentFrom<M> =
  M extends ComponentPartDefinition<object, infer Parts>
    ? Parts extends ComponentParts
      ? CompoundComponent<Parts>
      : Component<InferProps<M>>
    : Component<InferProps<M>>;

function createRuntimeComponentPart<Props extends object>(name: string, part: string | null): Component<Props> {
  const component = (_props: ComponentAttributes<Props>): VjscElement => {
    throw new Error(`vjsc/components: <${name}${part ? `.${part}` : ''}> can only be evaluated by a VJSC transform.`);
  };

  Object.assign(component, { $$component: { name, part } });

  return component as Component<Props>;
}

export const Slot = createRuntimeComponentPart<SlotProps>('Slot', null);
export const Box = createRuntimeComponentPart<BoxProps>('Box', null);
export const Link = createRuntimeComponentPart<LinkProps>('Link', null);
export const Template = Object.assign(createRuntimeComponentPart<TemplateProps>('Template', null), {
  Part: createRuntimeComponentPart<TemplatePartProps>('Template', 'Part'),
});
export const Text = createRuntimeComponentPart<TextProps>('Text', null);

export function createComponent<Props extends object>(
  definition: ComponentDefinition<Props, undefined>
): Component<Props>;
export function createComponent<const Parts extends ComponentParts>(
  definition: ComponentDefinition<object, Parts>
): CompoundComponent<Parts>;
export function createComponent(
  definition: ComponentDefinition<object, ComponentParts | undefined>
): Component<object> | Record<string, unknown> {
  if (!hasParts(definition)) {
    return createRuntimeComponentPart(definition.name, null);
  }

  return createComponentParts(definition.name, definition.parts);
}

function createComponentParts(name: string, parts: ComponentParts, prefix = ''): Record<string, unknown> {
  const compound: Record<string, unknown> = {};

  for (const part of Object.keys(parts)) {
    const partPath = prefix ? `${prefix}.${part}` : part;
    const value = parts[part]!;

    compound[part] = hasParts(value)
      ? createComponentParts(name, value.parts, partPath)
      : createRuntimeComponentPart(name, partPath);
  }

  return compound;
}

function createNode(type: ComponentType, props: Record<string, unknown>, key?: string | number | null): VjscElement {
  return {
    [VIDEOJS_NODE]: true,
    type,
    props,
    key: key ?? null,
  };
}

export function jsx(type: ComponentType, props: Record<string, unknown>, key?: string | number | null): VjscElement {
  return createNode(type, props, key);
}

export function jsxs(type: ComponentType, props: Record<string, unknown>, key?: string | number | null): VjscElement {
  return createNode(type, props, key);
}

export const Fragment: unique symbol = Symbol.for('@videojs/fragment') as never;

export namespace JSX {
  export type Element = VjscElement;

  export interface ElementChildrenAttribute {
    children: Record<string, never>;
  }

  export interface IntrinsicAttributes {
    key?: string | number | undefined;
  }

  export interface IntrinsicElements {
    readonly [intrinsicElement: string]: never;
  }
}
