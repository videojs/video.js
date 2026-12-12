import type { PlayerTheme } from '@videojs/react-native';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import { DEFAULT_FONT_ID, FONTS } from './fonts';
import { DEFAULT_SKIN_ID, SKINS, type SkinOption } from './skins';
import { DEFAULT_SOURCE_ID, PRESET_SOURCES } from './sources';

export type SourceSelection = { kind: 'preset'; id: string } | { kind: 'custom' };

/** What the user picked. Everything else in `PlayerOptions` derives from it. */
interface PlayerOptionsState {
  source: SourceSelection;
  /**
   * The last custom URL entered, kept while a preset is selected so the user can switch back to it. `undefined` until
   * one is entered, even with the custom source selected.
   */
  customUrl: string | undefined;
  /** The URL being typed into the custom source field, which becomes `customUrl` once loaded. */
  customUrlDraft: string;
  skinId: string;
  accentColor: string | undefined;
  accentTextColor: string | undefined;
  fontId: string;
  /** Show the skin's controls before playback starts, rather than only the center play button. */
  controlsBeforeStart: boolean;
}

export interface PlayerOptions extends PlayerOptionsState {
  sourceUrl: string;
  sourceLabel: string;
  isLive: boolean;
  skin: SkinOption;
  /** Ready to pass to a skin's `theme` prop. */
  theme: PlayerTheme;
}

export interface PlayerOptionsActions {
  selectPreset: (id: string) => void;
  /** Selects a custom URL, replacing the previous one. */
  selectCustomUrl: (url: string) => void;
  /** Selects the custom source, playing the last custom URL entered, or nothing until one is. */
  selectCustom: () => void;
  setCustomUrlDraft: (url: string) => void;
  setSkin: (id: string) => void;
  setAccentColor: (color: string | undefined) => void;
  setAccentTextColor: (color: string | undefined) => void;
  setFont: (id: string) => void;
  setControlsBeforeStart: (visible: boolean) => void;
  resetTheme: () => void;
}

const DEFAULT_THEME = {
  accentColor: undefined,
  accentTextColor: undefined,
  fontId: DEFAULT_FONT_ID,
  controlsBeforeStart: false,
} satisfies Pick<PlayerOptionsState, 'accentColor' | 'accentTextColor' | 'fontId' | 'controlsBeforeStart'>;

const INITIAL_STATE: PlayerOptionsState = {
  source: { kind: 'preset', id: DEFAULT_SOURCE_ID },
  customUrl: undefined,
  customUrlDraft: '',
  skinId: DEFAULT_SKIN_ID,
  ...DEFAULT_THEME,
};

const OptionsContext = createContext<PlayerOptions | null>(null);
// Separate from the values so components that only change options don't re-render when they change.
const ActionsContext = createContext<PlayerOptionsActions | null>(null);

/** Holds the source, skin, and theme the app's screens read and change. */
export function PlayerOptionsProvider({ children }: { children: ReactNode }): ReactNode {
  const [state, setState] = useState(INITIAL_STATE);

  const actions = useMemo<PlayerOptionsActions>(
    () => ({
      selectPreset: (id) => setState((s) => ({ ...s, source: { kind: 'preset', id } })),
      selectCustomUrl: (url) =>
        setState((s) => ({ ...s, source: { kind: 'custom' }, customUrl: url.trim(), customUrlDraft: url.trim() })),
      selectCustom: () => setState((s) => ({ ...s, source: { kind: 'custom' } })),
      setCustomUrlDraft: (customUrlDraft) => setState((s) => ({ ...s, customUrlDraft })),
      setSkin: (skinId) => setState((s) => ({ ...s, skinId })),
      setAccentColor: (accentColor) => setState((s) => ({ ...s, accentColor })),
      setAccentTextColor: (accentTextColor) => setState((s) => ({ ...s, accentTextColor })),
      setFont: (fontId) => setState((s) => ({ ...s, fontId })),
      setControlsBeforeStart: (controlsBeforeStart) => setState((s) => ({ ...s, controlsBeforeStart })),
      resetTheme: () => setState((s) => ({ ...s, ...DEFAULT_THEME })),
    }),
    []
  );

  const options = useMemo(() => resolveOptions(state), [state]);

  return (
    <ActionsContext.Provider value={actions}>
      <OptionsContext.Provider value={options}>{children}</OptionsContext.Provider>
    </ActionsContext.Provider>
  );
}

/** The current source, skin, and theme. */
export function usePlayerOptions(): PlayerOptions {
  const options = useContext(OptionsContext);
  if (!options) throw new Error('usePlayerOptions must be used inside a PlayerOptionsProvider.');

  return options;
}

/** Setters for the source, skin, and theme. Stable for the provider's lifetime. */
export function useSetPlayerOptions(): PlayerOptionsActions {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error('useSetPlayerOptions must be used inside a PlayerOptionsProvider.');

  return actions;
}

function resolveOptions(state: PlayerOptionsState): PlayerOptions {
  const { source } = state;
  const preset = source.kind === 'preset' ? PRESET_SOURCES.find(({ id }) => id === source.id) : undefined;
  const isCustom = source.kind === 'custom';
  const skin = SKINS.find((option) => option.id === state.skinId) ?? SKINS[0]!;
  const font = FONTS.find((option) => option.id === state.fontId);

  return {
    ...state,
    sourceUrl: isCustom ? (state.customUrl ?? '') : (preset?.url ?? ''),
    sourceLabel: isCustom ? 'Custom URL' : (preset?.label ?? 'No source'),
    isLive: !isCustom && !!preset?.live,
    skin,
    theme: {
      accentColor: state.accentColor,
      accentTextColor: state.accentTextColor,
      fontFamily: font?.fontFamily,
      controlsBeforeStart: state.controlsBeforeStart ? 'visible' : 'hidden',
    },
  };
}
