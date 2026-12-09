import { Platform } from 'react-native';

export interface FontOption {
  id: string;
  label: string;
  /** `undefined` keeps the player's default font. */
  fontFamily: string | undefined;
}

// iOS and Android name their bundled serif and monospace families differently.
export const FONTS: readonly FontOption[] = [
  { id: 'system', label: 'System', fontFamily: undefined },
  { id: 'serif', label: 'Serif', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }) },
  { id: 'mono', label: 'Mono', fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
];

export const DEFAULT_FONT_ID = FONTS[0]!.id;
