import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from '@react-navigation/native';
import { Platform, type TextStyle, useColorScheme } from 'react-native';

/**
 * Design tokens for the app's own chrome (not the player's): iOS system styling on iOS, Material 3 on Android.
 * Components share one tree and read these; only leaf controls whose form differs, such as the selection mark, have
 * per-platform files.
 *
 * Colors are fixed values rather than `PlatformColor`, because React Navigation parses its theme colors and rejects
 * platform color objects. Android uses the Material 3 baseline palette rather than the user's dynamic colors.
 */
export interface AppTheme {
  dark: boolean;
  colors: {
    primary: string;
    onPrimary: string;
    /** Screen background. */
    background: string;
    /** Cards and grouped lists. */
    surface: string;
    /** Bottom sheets and bars. */
    surfaceRaised: string;
    onSurface: string;
    /** Secondary text, such as subtitles and placeholders. */
    onSurfaceVariant: string;
    /** Text field and control outlines. */
    outline: string;
    /** Dividers between rows. */
    divider: string;
    /** Section headers: secondary grey on iOS, primary on Material. */
    sectionTitle: string;
    /** Selected segment of a segmented control. */
    selectedContainer: string;
    onSelectedContainer: string;
    error: string;
    /** Android touch ripple, or the iOS pressed-row highlight. */
    pressed: string;
  };
  /** Corner radii, in points. */
  radii: {
    card: number;
    field: number;
    button: number;
    segmented: number;
  };
  type: {
    sectionTitle: TextStyle;
    rowTitle: TextStyle;
    rowSubtitle: TextStyle;
    body: TextStyle;
    button: TextStyle;
  };
  /** Whether a selectable row marks its selection before its label (Material radio) or after it (iOS checkmark). */
  selectionPlacement: 'leading' | 'trailing';
  /** Whether selected segments show a leading checkmark, as Material 3 segmented buttons do. */
  segmentedCheckmark: boolean;
  navigation: NavigationTheme;
}

const IOS_TYPE: AppTheme['type'] = {
  sectionTitle: { fontSize: 13, fontWeight: '400', textTransform: 'uppercase', letterSpacing: 0.3 },
  rowTitle: { fontSize: 17 },
  rowSubtitle: { fontSize: 13 },
  body: { fontSize: 17 },
  button: { fontSize: 17, fontWeight: '600' },
};

// Material 3 type scale: title small, body large, body medium, label large.
const MATERIAL_TYPE: AppTheme['type'] = {
  sectionTitle: { fontSize: 14, fontWeight: '500', letterSpacing: 0.1 },
  rowTitle: { fontSize: 16, letterSpacing: 0.5 },
  rowSubtitle: { fontSize: 14, letterSpacing: 0.25 },
  body: { fontSize: 16, letterSpacing: 0.5 },
  button: { fontSize: 14, fontWeight: '500', letterSpacing: 0.1 },
};

const IOS_LIGHT: AppTheme['colors'] = {
  primary: '#007aff',
  onPrimary: '#ffffff',
  background: '#f2f2f7',
  surface: '#ffffff',
  surfaceRaised: '#f2f2f7',
  onSurface: '#000000',
  onSurfaceVariant: '#8e8e93',
  outline: '#c6c6c8',
  divider: '#c6c6c8',
  sectionTitle: '#6d6d72',
  selectedContainer: '#007aff',
  onSelectedContainer: '#ffffff',
  error: '#ff3b30',
  pressed: '#d1d1d6',
};

const IOS_DARK: AppTheme['colors'] = {
  primary: '#0a84ff',
  onPrimary: '#ffffff',
  background: '#000000',
  surface: '#1c1c1e',
  surfaceRaised: '#1c1c1e',
  onSurface: '#ffffff',
  onSurfaceVariant: '#8e8e93',
  outline: '#38383a',
  divider: '#38383a',
  sectionTitle: '#8d8d93',
  selectedContainer: '#0a84ff',
  onSelectedContainer: '#ffffff',
  error: '#ff453a',
  pressed: '#3a3a3c',
};

// Material 3 baseline scheme. Rows sit on surface-container cards over the surface background.
const MATERIAL_LIGHT: AppTheme['colors'] = {
  primary: '#6750a4',
  onPrimary: '#ffffff',
  background: '#fef7ff',
  surface: '#f3edf7',
  surfaceRaised: '#f7f2fa',
  onSurface: '#1d1b20',
  onSurfaceVariant: '#49454f',
  outline: '#79747e',
  divider: '#cac4d0',
  sectionTitle: '#6750a4',
  selectedContainer: '#e8def8',
  onSelectedContainer: '#1d192b',
  error: '#b3261e',
  pressed: 'rgba(29, 27, 32, 0.1)',
};

const MATERIAL_DARK: AppTheme['colors'] = {
  primary: '#d0bcff',
  onPrimary: '#381e72',
  background: '#141218',
  surface: '#211f26',
  surfaceRaised: '#1d1b20',
  onSurface: '#e6e0e9',
  onSurfaceVariant: '#cac4d0',
  outline: '#938f99',
  divider: '#49454f',
  sectionTitle: '#d0bcff',
  selectedContainer: '#4a4458',
  onSelectedContainer: '#e8def8',
  error: '#f2b8b5',
  pressed: 'rgba(230, 224, 233, 0.1)',
};

function createTheme(dark: boolean): AppTheme {
  const isAndroid = Platform.OS === 'android';
  const colors = isAndroid ? (dark ? MATERIAL_DARK : MATERIAL_LIGHT) : dark ? IOS_DARK : IOS_LIGHT;
  const base = dark ? DarkTheme : DefaultTheme;

  return {
    dark,
    colors,
    radii: isAndroid
      ? { card: 12, field: 4, button: 20, segmented: 20 }
      : { card: 10, field: 8, button: 12, segmented: 8 },
    type: isAndroid ? MATERIAL_TYPE : IOS_TYPE,
    selectionPlacement: isAndroid ? 'leading' : 'trailing',
    segmentedCheckmark: isAndroid,
    navigation: {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        // Header and tab bar background.
        card: isAndroid ? colors.background : colors.surface,
        text: colors.onSurface,
        border: colors.divider,
        notification: colors.error,
      },
    },
  };
}

const THEMES = { light: createTheme(false), dark: createTheme(true) };

/** The app's design tokens for the current platform and color scheme. */
export function useAppTheme(): AppTheme {
  return useColorScheme() === 'dark' ? THEMES.dark : THEMES.light;
}
