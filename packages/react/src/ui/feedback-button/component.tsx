'use client';

import {
  FeedbackButtonCore,
  FeedbackButtonDataAttrs,
  type FeedbackButtonProps as CoreFeedbackButtonProps,
  type FeedbackButtonState,
} from '@videojs/core';
import { getMenuItemRoleAttrs, getPlayerFeedbackDetails, openFeedbackForm } from '@videojs/core/dom';
import { translateText } from '@videojs/core/i18n';
import { forwardRef, type ReactNode, useState } from 'react';

import { useLocale, useTranslator } from '../../i18n/context';
import { usePlayerContext } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { VERSION } from '../../version';
import { useButton } from '../hooks/use-button';

const DISPLAY_NAME = 'FeedbackButton';

/** @experimental */
export interface FeedbackButtonProps extends UIComponentProps<'button', FeedbackButtonState>, CoreFeedbackButtonProps {}

/**
 * A button that opens the Video.js feedback form in a new tab, with details about the player in the link: its version,
 * media engine and type, playback state and position, error code, locale, and the page's origin. The details are read
 * when the button is pressed, so they describe the player as it was when the viewer chose to send feedback.
 *
 * Doesn't go through `createMediaButton`, which subscribes to a single feature. This button reads several features
 * once, when pressed, so it doesn't re-render as the player changes.
 *
 * @experimental
 */
export const FeedbackButton = forwardRef<HTMLButtonElement, FeedbackButtonProps>(
  function FeedbackButton(componentProps, forwardedRef): ReactNode {
    const { render, className, style, label, disabled, ...elementProps } = componentProps;

    const { store, media } = usePlayerContext();
    const locale = useLocale();
    const translator = useTranslator();
    const [core] = useState(() => new FeedbackButtonCore());

    core.setProps({ label, disabled });

    const { getButtonProps, buttonRef } = useButton({
      displayName: DISPLAY_NAME,
      onActivate: () => {
        const details = getPlayerFeedbackDetails(store.state, { version: VERSION, platform: 'react', media, locale });

        openFeedbackForm(core.getHref(details));
      },
      isDisabled: () => !!disabled,
    });

    const state = core.getState();
    const attrs = core.getAttrs(state);
    const menuItemAttrs = getMenuItemRoleAttrs(elementProps.role, undefined);

    return renderElement(
      'button',
      { render, className, style },
      {
        state,
        stateAttrMap: FeedbackButtonDataAttrs,
        ref: [forwardedRef, buttonRef],
        props: [
          getButtonProps(),
          {
            ...attrs,
            // A menu item is named by its children, which the author writes to match the menu, unless it has a `label`.
            'aria-label': menuItemAttrs && !label ? undefined : translateText(attrs['aria-label'], translator),
            ...menuItemAttrs,
          },
          elementProps,
        ],
      }
    );
  }
);

FeedbackButton.displayName = DISPLAY_NAME;

/** @experimental */
export namespace FeedbackButton {
  export type Props = FeedbackButtonProps;
  export type State = FeedbackButtonState;
}
