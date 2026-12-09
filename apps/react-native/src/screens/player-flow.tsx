import { createTrueSheetNavigator } from '@lodev09/react-native-true-sheet/navigation';
import { useTheme } from '@react-navigation/native';
import type { ReactNode } from 'react';

import type { PlayerFlowParamList } from '../navigation';
import { OptionsScreen } from './options-screen';
import { PlayerScreen } from './player-screen';

const Sheet = createTrueSheetNavigator<PlayerFlowParamList>();

/**
 * The player with the Options sheet above it. TrueSheet renders the first route as the base screen and every later
 * route as a native bottom sheet.
 */
export function PlayerFlow(): ReactNode {
  const { colors } = useTheme();

  return (
    <Sheet.Navigator>
      <Sheet.Screen name="PlayerMain" component={PlayerScreen} />
      <Sheet.Screen
        name="Options"
        component={OptionsScreen}
        options={{
          // Opens over the lower part of the screen, so the player above shows changes as they are made.
          detents: [0.6, 1],
          grabber: true,
          // Dim only when expanded to full height, where the sheet covers the player anyway.
          dimmedDetentIndex: 1,
          backgroundColor: colors.background,
        }}
      />
    </Sheet.Navigator>
  );
}
