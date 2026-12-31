'use client';

import { FCastExtension, type FCastExtensionProps } from '@videojs/fcast';
import type { ReactNode } from 'react';

import { usePlayerExtension } from '../../utils/use-player-extension';
import { useSyncProps } from '../../utils/use-sync-props';

/** @experimental */
export type FCastProps = Partial<FCastExtensionProps>;

/** Adds FCast v4 to the surrounding player through an application-owned sender. @experimental */
export function FCast(props: FCastProps): ReactNode {
  const extension = usePlayerExtension(FCastExtension);

  useSyncProps(extension, props, FCastExtension.defaultProps);

  return null;
}

/** @experimental */
export namespace FCast {
  export type Props = FCastProps;
}
