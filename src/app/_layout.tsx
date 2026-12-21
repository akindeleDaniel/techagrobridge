import '../../global.css';

import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import tokens from '@/theme/tokens.json';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';
import { monitorConnectivity } from '@/data/monitorConnectivity';
import { startSimulatedSync } from '@/data/simulatedSync';

export default function RootLayout() {
  const { width } = useWindowDimensions();
  const navigationBackground =
    width >= 900 ? tokens.colors.background : tokens.colors.primary.DEFAULT;
  const hydrate = useSessionStore((state) => state.hydrate);
  const hydrateAgriculture = useAgricultureStore((state) => state.hydrate);
  useEffect(() => {
    void hydrate();
    void hydrateAgriculture();
  }, [hydrate, hydrateAgriculture]);
  useEffect(monitorConnectivity, []);
  useEffect(startSimulatedSync, []);
  const [fontsLoaded, fontError] = useFonts({
    [tokens.fonts
      .regular]: require('../../assets/fonts/PlusJakartaSans-Regular.ttf'),
    [tokens.fonts
      .medium]: require('../../assets/fonts/PlusJakartaSans-Medium.ttf'),
    [tokens.fonts
      .semibold]: require('../../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    [tokens.fonts.bold]: require('../../assets/fonts/PlusJakartaSans-Bold.ttf'),
  });

  return (
    <SafeAreaProvider
      style={{ flex: 1, backgroundColor: navigationBackground }}
    >
      <ThemeProvider
        value={{
          ...DefaultTheme,
          colors: { ...DefaultTheme.colors, background: navigationBackground },
        }}
      >
        <StatusBar style="dark" />
        {fontError ? (
          <View
            className="flex-1 items-center justify-center px-5"
            style={{ backgroundColor: navigationBackground }}
          >
            <Text className="text-body text-foreground">
              TechAgroBridge could not load its fonts. Please restart the app.
            </Text>
          </View>
        ) : fontsLoaded ? (
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              animationTypeForReplace: 'push',
              contentStyle: { backgroundColor: navigationBackground },
            }}
          />
        ) : (
          <View
            className="flex-1 items-center justify-center"
            style={{ backgroundColor: navigationBackground }}
          >
            <ActivityIndicator
              color={tokens.colors.primary.DEFAULT}
              accessibilityLabel="Loading fonts"
            />
          </View>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
