import { ProtoVideoSkin, VideoSkin, type VideoSkinProps } from '@videojs/react-native';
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
    id: 'proto',
    label: 'Prototype',
    description: 'A starting point for custom skins, close to the web Minimal skin.',
    Component: ProtoVideoSkin,
  },
];

export const DEFAULT_SKIN_ID = SKINS[0]!.id;
