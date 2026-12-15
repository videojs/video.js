import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppTheme } from './app-theme';
import { AppButton } from './components/app-button';
import type { RootStackParamList, RootStackScreenProps } from './navigation';
import { PlayerOptionsProvider } from './player-options/context';
import { PlayerFlow } from './screens/player-flow';
import { SetupScreen } from './screens/setup-screen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App(): ReactNode {
  const theme = useAppTheme();

  return (
    <SafeAreaProvider>
      <PlayerOptionsProvider>
        <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
        <NavigationContainer theme={theme.navigation}>
          <Stack.Navigator>
            <Stack.Screen name="Setup" component={SetupScreen} options={{ title: '@videojs/react-native' }} />
            <Stack.Screen
              name="Player"
              component={PlayerFlow}
              options={({ navigation }: RootStackScreenProps<'Player'>) => ({
                title: 'Player',
                headerBackButtonDisplayMode: 'minimal',
                // From iOS 26 a rightward drag anywhere on the screen goes back, taking over time slider drags. Back
                // stays an edge swipe instead.
                fullScreenGestureEnabled: false,
                headerRight: () => (
                  <AppButton
                    label="Options"
                    variant="text"
                    onPress={() => navigation.navigate('Player', { screen: 'Options' })}
                  />
                ),
              })}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </PlayerOptionsProvider>
    </SafeAreaProvider>
  );
}
