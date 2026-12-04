'use client';

import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { VERSION } from '../../version';

export interface VideoJsVersionProps extends UIComponentProps<'span', object> {}

/** Text of the Video.js version, such as `10.0.0`, for an about item in a menu. */
export const VideoJsVersion = forwardRef<HTMLSpanElement, VideoJsVersionProps>(function VideoJsVersion(
  { render, className, style, ...elementProps },
  forwardedRef
) {
  return renderElement(
    'span',
    { render, className, style },
    { state: {}, ref: [forwardedRef], props: [elementProps, { children: VERSION }] }
  );
});

export namespace VideoJsVersion {
  export type Props = VideoJsVersionProps;
}
