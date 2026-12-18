import '../../global.css';

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import tokens from '@/theme/tokens.json';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';

export default function RootLayout() {
  const hydrate = useSessionStore((state) => state.hydrate);
  const hydrateAgriculture = useAgricultureStore((state) => state.hydrate);
  useEffect(() => {
    void hydrate();
    void hydrateAgriculture();
  }, [hydrate, hydrateAgriculture]);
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
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {fontError ? (
        <View className="flex-1 items-center justify-center bg-background px-5">
          <Text className="text-body text-foreground">
            TechAgroBridge could not load its fonts. Please restart the app.
          </Text>
        </View>
      ) : fontsLoaded ? (
        <Stack screenOptions={{ headerShown: false }} />
      ) : (
        <View className="flex-1 items-center justify-center bg-background">
          <ActivityIndicator
            color={tokens.colors.primary.DEFAULT}
            accessibilityLabel="Loading fonts"
          />
        </View>
      )}
    </SafeAreaProvider>
  );
}
