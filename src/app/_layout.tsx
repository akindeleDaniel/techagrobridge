import '../../global.css';

import { useFonts } from 'expo-font';
import { isRunningInExpoGo } from 'expo';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import tokens from '@/theme/tokens.json';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';
import { monitorConnectivity } from '@/data/monitorConnectivity';
import { startSimulatedSync } from '@/data/simulatedSync';
import { StartupScreen } from '@/components/StartupScreen';
import { motion, useMotionPreference } from '@/components/Motion';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
const hideNativeSplash = () => {
  void SplashScreen.hideAsync().catch(() => undefined);
};

export default function RootLayout() {
  const reducedMotion = useMotionPreference();
  useEffect(() => {
    if (!isRunningInExpoGo())
      SplashScreen.setOptions({
        fade: !reducedMotion,
        duration: reducedMotion ? 0 : motion.screen,
      });
  }, [reducedMotion]);
  const { width } = useWindowDimensions();
  const navigationBackground =
    width >= 900 ? tokens.colors.background : tokens.colors.primary.DEFAULT;
  const hydrate = useSessionStore((state) => state.hydrate);
  const hydrateAgriculture = useAgricultureStore((state) => state.hydrate);
  const sessionReady = useSessionStore((state) => state.ready);
  const agricultureReady = useAgricultureStore((state) => state.ready);
  const storageError = useAgricultureStore((state) => state.storageError);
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
  const appReady =
    fontsLoaded && sessionReady && (agricultureReady || !!storageError);
  const background = appReady
    ? navigationBackground
    : tokens.colors.primary.DEFAULT;

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: background }}>
      <ThemeProvider
        value={{
          ...DefaultTheme,
          colors: { ...DefaultTheme.colors, background },
        }}
      >
        <StatusBar style={appReady && width >= 900 ? 'dark' : 'light'} />
        {fontError ? (
          <StartupScreen
            onReady={hideNativeSplash}
            error="TechAgroBridge could not load its fonts. Please restart the app."
          />
        ) : appReady ? (
          <View
            style={{ flex: 1, backgroundColor: navigationBackground }}
            onLayout={hideNativeSplash}
          >
            <Stack
              screenOptions={{
                headerShown: false,
                animation: reducedMotion ? 'none' : 'slide_from_right',
                animationTypeForReplace: 'push',
                contentStyle: { backgroundColor: navigationBackground },
              }}
            />
          </View>
        ) : (
          <StartupScreen onReady={hideNativeSplash} />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
