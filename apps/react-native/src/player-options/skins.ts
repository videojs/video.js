import { NeutralVideoSkin, ScaffoldVideoSkin, VideoSkin, type VideoSkinProps } from '@videojs/react-native';
import type { ComponentType } from 'react';

export interface SkinOption {
  id: string;
  label: string;
  description: string;
  Component: ComponentType<VideoSkinProps>;
}

export const SKINS: readonly SkinOption[] = [
  {
    id: 'default',
    label: 'Default',
    description: "Full controls with a frosted-glass bar. Matches the web's Default skin.",
    Component: VideoSkin,
  },
  {
    id: 'neutral',
    label: 'Neutral',
    description: "A compact bar of plain controls over a gradient. Matches the web's Neutral skin.",
    Component: NeutralVideoSkin,
  },
  {
    id: 'scaffold',
    label: 'Scaffold',
    description: 'A starting point for custom skins, styled only enough to stay legible.',
    Component: ScaffoldVideoSkin,
  },
];

export const DEFAULT_SKIN_ID = SKINS[0]!.id;
