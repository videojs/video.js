import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { Platform, Pressable, StatusBar, Text, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { RootStackParamList, RootStackScreenProps } from './navigation';
import { PlayerOptionsProvider } from './player-options/context';
import { OptionsScreen } from './screens/options-screen';
import { PlayerScreen } from './screens/player-screen';
import { SetupScreen } from './screens/setup-screen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App(): ReactNode {
  const isDark = useColorScheme() === 'dark';
  const theme = isDark ? DarkTheme : DefaultTheme;

  return (
    <SafeAreaProvider>
      <PlayerOptionsProvider>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <NavigationContainer theme={theme}>
          <Stack.Navigator>
            <Stack.Screen name="Setup" component={SetupScreen} options={{ title: '@videojs/react-native' }} />
            <Stack.Screen
              name="Player"
              component={PlayerScreen}
              options={({ navigation }: RootStackScreenProps<'Player'>) => ({
                title: 'Player',
                headerBackButtonDisplayMode: 'minimal',
                headerRight: () => (
                  <Pressable onPress={() => navigation.navigate('Options')} accessibilityRole="button" hitSlop={8}>
                    <Text style={{ color: theme.colors.primary, fontSize: 17 }}>Options</Text>
                  </Pressable>
                ),
              })}
            />
            <Stack.Screen
              name="Options"
              component={OptionsScreen}
              options={{
                title: 'Options',
                // On iOS, a sheet over the lower part of the screen, so the player above shows changes as they are
                // made. Android gets a full-screen modal: react-native-screens' Android form sheet never becomes
                // visible when pushed above another pushed screen (Setup → Player → Options), though it shows when
                // pushed straight from Setup.
                presentation: Platform.OS === 'android' ? 'modal' : 'formSheet',
                sheetAllowedDetents: [0.6, 1],
                sheetGrabberVisible: true,
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
              }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </PlayerOptionsProvider>
    </SafeAreaProvider>
  );
}
