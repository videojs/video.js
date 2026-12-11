import type { StateAttrMap } from '../types';
import type { ContainerState } from './core';

/** @internal */
export const ContainerDataAttrs = {
  /** Present when player controls are visible. */
  controlsVisible: 'data-controls-visible',
  /** Present when the viewer turned the controls off, such as from the context menu's Show controls item. */
  controlsDisabled: 'data-controls-disabled',
} as const satisfies StateAttrMap<ContainerState>;
