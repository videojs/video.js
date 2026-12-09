import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { Pressable, StatusBar, Text, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { RootStackParamList, RootStackScreenProps } from './navigation';
import { PlayerOptionsProvider } from './player-options/context';
import { PlayerFlow } from './screens/player-flow';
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
              component={PlayerFlow}
              options={({ navigation }: RootStackScreenProps<'Player'>) => ({
                title: 'Player',
                headerBackButtonDisplayMode: 'minimal',
                headerRight: () => (
                  <Pressable
                    onPress={() => navigation.navigate('Player', { screen: 'Options' })}
                    accessibilityRole="button"
                    hitSlop={8}
                  >
                    <Text style={{ color: theme.colors.primary, fontSize: 17 }}>Options</Text>
                  </Pressable>
                ),
              })}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </PlayerOptionsProvider>
    </SafeAreaProvider>
  );
}
