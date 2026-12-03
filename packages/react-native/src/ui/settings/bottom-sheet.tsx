import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  Animated,
  type ColorValue,
  Modal,
  Platform,
  PlatformColor,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFadePresence } from '../utils/use-fade-presence';

const DURATION = 250;

export interface SheetColors {
  background: ColorValue;
  label: ColorValue;
  secondaryLabel: ColorValue;
  separator: ColorValue;
}

const IOS_COLORS: SheetColors = {
  background: PlatformColor('systemBackground'),
  label: PlatformColor('label'),
  secondaryLabel: PlatformColor('secondaryLabel'),
  separator: PlatformColor('separator'),
};

// Android's text color attributes (`textColorPrimary`, `textColorSecondary`) are color state lists, which
// `PlatformColor` cannot resolve: it reads the attribute's raw value, which comes out transparent. So only the
// background, a plain color, comes from the theme; text and dividers use Material's on-surface values for the scheme.
const ANDROID_BACKGROUND = PlatformColor('?android:attr/colorBackground');

const ANDROID_LIGHT: SheetColors = {
  background: ANDROID_BACKGROUND,
  label: 'rgba(0, 0, 0, 0.87)',
  secondaryLabel: 'rgba(0, 0, 0, 0.6)',
  separator: 'rgba(0, 0, 0, 0.12)',
};

const ANDROID_DARK: SheetColors = {
  background: ANDROID_BACKGROUND,
  label: 'rgba(255, 255, 255, 0.87)',
  secondaryLabel: 'rgba(255, 255, 255, 0.6)',
  separator: 'rgba(255, 255, 255, 0.12)',
};

/**
 * The app's own background and text colors, so the sheet reads as app UI rather than player chrome. iOS uses its
 * semantic colors outright; Android follows the light or dark color scheme.
 *
 * @internal
 */
export function useSheetColors(): SheetColors {
  const scheme = useColorScheme();

  if (Platform.OS === 'ios') return IOS_COLORS;

  return scheme === 'dark' ? ANDROID_DARK : ANDROID_LIGHT;
}

export interface BottomSheetProps extends Omit<ViewProps, 'children'> {
  open: boolean;
  /** Called when the user dismisses the sheet: a tap outside it, Android back, or the VoiceOver escape gesture. */
  onClose: () => void;
  children?: ReactNode | undefined;
}

/**
 * A modal sheet that slides up from the bottom of the screen over a dimmed backdrop: the touch-friendly stand-in for
 * the web's popup menus. Fixed to its content's height; it does not scroll or snap between sizes.
 *
 * @internal
 */
export function BottomSheet({ open, onClose, children, style, ...props }: BottomSheetProps): ReactNode {
  const window = useWindowDimensions();
  const [height, setHeight] = useState<number>();
  const { opacity: progress, rendered } = useFadePresence(open, DURATION);
  const colors = useSheetColors();

  // Until measured, start a full window below so the first frame is off screen.
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height ?? window.height, 0] });

  return (
    <Modal
      transparent
      visible={rendered}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      // Without these, iOS rotates a landscape app to portrait to present the modal.
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right']}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        {/* Dismisses on touch; screen readers use the escape gesture or back instead, so it is not announced. */}
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        style={[styles.sheet, { backgroundColor: colors.background, transform: [{ translateY }] }, style]}
        {...props}
      >
        {/* Measures its insets natively, so it needs no provider and works inside the modal's own window. */}
        <SafeAreaView edges={['bottom', 'left', 'right']} mode="padding" style={styles.content}>
          <View style={[styles.grabber, { backgroundColor: colors.separator }]} />
          {children}
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

/**
 * A sheet's title: small, uppercase, in the secondary color, and announced as a heading.
 *
 * @internal
 */
export function SheetHeading({ children }: { children: string }): ReactNode {
  const colors = useSheetColors();

  return (
    <Text role="heading" style={[styles.heading, { color: colors.secondaryLabel }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: {
    paddingVertical: 12,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  // Room below the last row, on top of the home indicator or gesture bar inset.
  content: {
    paddingBottom: 12,
  },
  // A visual affordance only: the sheet does not drag.
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    marginTop: 6,
    marginBottom: 4,
    borderRadius: 2.5,
  },
});
