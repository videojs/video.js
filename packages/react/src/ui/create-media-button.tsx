'use client';

import type { InferComponentState, InferMediaState, MediaButtonComponent, StateAttrMap } from '@videojs/core';
import { getMenuItemRoleAttrs, logMissingFeature } from '@videojs/core/dom';
import { isText, type Text, translateText } from '@videojs/core/i18n';
import type { Selector } from '@videojs/store';
import { isFunction, isUndefined } from '@videojs/utils/predicate';
import type { CSSProperties, ForwardedRef, ForwardRefExoticComponent, RefAttributes } from 'react';
import { forwardRef, useLayoutEffect, useState } from 'react';

import { useTranslator } from '../i18n/context';
import { useContainer, usePlayer } from '../player/context';
import type { renderElement as renderElementFn } from '../utils/use-render';
import { renderElement } from '../utils/use-render';
import { useButton } from './hooks/use-button';
import { useHotkeyShortcut } from './hotkey/use-hotkey-shortcut';
import { useOptionalMenuTriggerChildContext } from './menu/context';
import { useOptionalTooltipContext } from './tooltip/context';

interface MediaButtonConfig<Core extends Required<MediaButtonComponent>> {
  displayName: string;
  core: { new (): Core; defaultProps: Record<string, unknown> };
  stateAttrMap: StateAttrMap<InferComponentState<Core>>;
  selector: Selector<object, InferMediaState<Core> | undefined>;
  action: (core: Core, state: InferMediaState<Core>) => void | Promise<void>;
  hotkeyAction?: string;
  /**
   * The state that is on while what the button toggles is on, such as `muted`. A button given `role="menuitemcheckbox"`
   * reports it as `aria-checked`; a button without one can only be a plain `menuitem`.
   */
  checkedState?: CheckedKey<InferComponentState<Core>>;
  hotkeyValue?: (props: Record<string, unknown>) => number | undefined;
  /** Returns `false` to render `null` (e.g., when the underlying feature is unsupported). */
  isSupported?: (state: InferComponentState<Core>) => boolean;
  /** Whether pointer activation should move focus back to the player container. */
  focusContainerOnPointerActivation?: boolean;
}

type LabelParams = Record<string, string | number>;

/** The keys of a state whose values say whether something is on: `true`, `false`, or partly on as `mixed`. */
type CheckedKey<State> = {
  [Key in keyof State]-?: State[Key] extends boolean | 'mixed' ? Key : never;
}[keyof State];
type LabelParamsCore<State> = {
  getLabelParams?: (state: State) => LabelParams | undefined;
};
type TooltipLabelCore<State> = {
  /** Shorter text for the tooltip than the accessible name, when the two differ. */
  getTooltipLabel?: (state: State) => Text | string;
};

type ButtonStyle<Core extends MediaButtonComponent> = renderElementFn.ComponentProps<
  InferComponentState<Core>
>['style'];
type CSSVarsCore<State> = {
  /** CSS custom properties the button publishes for skins. */
  getCSSVars?: (state: State) => Record<string, string>;
};

function getLabelParams<Core extends MediaButtonComponent>(
  core: Core,
  state: InferComponentState<Core>
): LabelParams | undefined {
  return (core as LabelParamsCore<InferComponentState<Core>>).getLabelParams?.(state);
}

function getTooltipLabel<Core extends MediaButtonComponent>(
  core: Core,
  state: InferComponentState<Core>
): Text | string | undefined {
  return (core as TooltipLabelCore<InferComponentState<Core>>).getTooltipLabel?.(state);
}

/** Adds the core's CSS custom properties to the consumer's style, whether an object or a function of state. */
function withCSSVars<Core extends MediaButtonComponent>(
  core: Core,
  state: InferComponentState<Core>,
  style: ButtonStyle<Core>
): ButtonStyle<Core> {
  const vars = (core as CSSVarsCore<InferComponentState<Core>>).getCSSVars?.(state) as CSSProperties | undefined;
  if (!vars) return style;

  if (isFunction(style)) return (nextState) => ({ ...style(nextState), ...vars });

  return { ...style, ...vars };
}

/**
 * Creates a media button React component from a core class and config.
 *
 * To use the button as an item in a menu, give it `role="menuitem"`, or `role="menuitemcheckbox"` for a toggle, which
 * then reports its state as `aria-checked`. Its children name it unless it has a `label`. The menu handles the rest,
 * such as keyboard navigation and closing after a plain item.
 */
export function createMediaButton<Core extends Required<MediaButtonComponent>, Props extends object>(
  config: MediaButtonConfig<Core>
): ForwardRefExoticComponent<Props & RefAttributes<HTMLButtonElement>> {
  const {
    displayName,
    core: CoreClass,
    stateAttrMap,
    selector,
    action,
    hotkeyAction,
    checkedState,
    hotkeyValue,
    isSupported,
    focusContainerOnPointerActivation,
  } = config;

  // Props that exist in the core's defaultProps are routed to setProps; the rest go to the DOM element.
  const corePropKeys = new Set(Object.keys(CoreClass.defaultProps));

  const Component = forwardRef(function MediaButton(
    componentProps: Record<string, unknown>,
    forwardedRef: ForwardedRef<HTMLButtonElement>
  ) {
    const { render, className, style, ...rest } = componentProps;

    const coreProps: Record<string, unknown> = {};
    const elementProps: Record<string, unknown> = {};

    for (const key of Object.keys(rest)) {
      if (corePropKeys.has(key)) {
        coreProps[key] = rest[key];
      } else {
        elementProps[key] = rest[key];
      }
    }

    const tooltipCtx = useOptionalTooltipContext();
    const menuTriggerChild = useOptionalMenuTriggerChildContext();
    const setTooltipContent = tooltipCtx?.setContent;

    const feature = usePlayer(selector);
    const container = useContainer();
    const shortcut = useHotkeyShortcut(hotkeyAction, hotkeyValue?.(coreProps));
    const translator = useTranslator();

    const [core] = useState(() => new CoreClass());

    if (corePropKeys.has('menuTrigger') && isUndefined(coreProps.menuTrigger)) {
      coreProps.menuTrigger = menuTriggerChild;
    }

    core.setProps(coreProps);

    const { getButtonProps, buttonRef } = useButton({
      displayName,
      // `useButton` invokes `onActivate` synchronously from click/keyup
      // handlers, so any rejection here would be unhandled. Log in dev for
      // visibility but absorb the failure at this UI boundary.
      onActivate: (_event, source) => {
        if (focusContainerOnPointerActivation && source === 'pointer') {
          container?.focus({ preventScroll: true });
        }

        Promise.resolve(action(core, feature!)).catch((error) => {
          if (__DEV__) console.error(`[${displayName}]`, error);
        });
      },
      isDisabled: () => !!coreProps.disabled || !feature,
    });

    // Derive state and label before the hooks boundary so the
    // useLayoutEffect below (called unconditionally) can reference them.
    type State = InferComponentState<Core>;

    if (feature) core.setMedia(feature);

    const state = feature ? (core.getState() as State) : null;
    const supported = state ? (isSupported?.(state) ?? true) : false;
    const label =
      state && supported ? translateText(core.getLabel(state), translator, getLabelParams(core, state)) : undefined;
    const tooltipLabel = state && supported ? getTooltipLabel(core, state) : undefined;
    const tooltipText = isUndefined(tooltipLabel) ? label : translateText(tooltipLabel, translator);

    // Forward label to tooltip popup content when inside a Tooltip.Root.
    useLayoutEffect(() => {
      if (!setTooltipContent) return;

      setTooltipContent(tooltipText ? { label: tooltipText, shortcut: shortcut.shortcut } : undefined);
      return () => setTooltipContent(undefined);
    }, [setTooltipContent, tooltipText, shortcut.shortcut]);

    if (!feature || !state) {
      if (__DEV__) logMissingFeature(displayName, selector.displayName ?? displayName);

      return null;
    }

    if (!supported) return null;

    const attrs = core.getAttrs(state) as Record<string, unknown>;
    const ariaLabel = attrs['aria-label'];
    const resolvedAttrs = {
      ...attrs,
      ...(isText(ariaLabel)
        ? { 'aria-label': translateText(ariaLabel, translator, getLabelParams(core, state)) }
        : undefined),
      'aria-keyshortcuts': shortcut.aria,
    };

    const menuItemAttrs = getMenuItemRoleAttrs(
      elementProps.role as string | undefined,
      checkedState && (state[checkedState] as boolean | 'mixed')
    );

    if (menuItemAttrs) {
      // A menu item is named by its children, which the author writes to match the menu, unless it has a `label`.
      if (!coreProps.label) delete resolvedAttrs['aria-label'];

      Object.assign(resolvedAttrs, menuItemAttrs);
    }

    return renderElement(
      'button',
      {
        render,
        className,
        style: withCSSVars(core, state, style as ButtonStyle<Core>),
      } as renderElementFn.ComponentProps<InferComponentState<Core>>,
      {
        state,
        stateAttrMap,
        ref: [forwardedRef, buttonRef],
        props: [{ type: 'button' as const }, getButtonProps(), resolvedAttrs, elementProps],
      }
    );
  });

  Component.displayName = displayName;

  return Component as unknown as ForwardRefExoticComponent<Props & RefAttributes<HTMLButtonElement>>;
}
