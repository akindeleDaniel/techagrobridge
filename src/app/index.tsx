import { useState } from 'react';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import tokens from '@/theme/tokens.json';

const swatches = [
  { name: 'Deep teal', color: tokens.colors.brand.teal },
  { name: 'Electric lime', color: tokens.colors.brand.lime },
  { name: 'Light lime', color: tokens.colors.brand.lightLime },
  { name: 'Cloud white', color: tokens.colors.brand.cloud },
  { name: 'Dark slate', color: tokens.colors.brand.slate },
];

export default function FoundationScreen() {
  const [showFeedback, setShowFeedback] = useState(false);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: tokens.colors.background }}
      edges={['top', 'bottom']}
    >
      <ScrollView contentContainerClassName="flex-grow px-5 py-8 sm:items-center sm:justify-center">
        <View className="w-full max-w-2xl gap-8">
          <View className="gap-3">
            <Text className="font-jakarta-bold text-h1 text-primary">
              TechAgroBridge
            </Text>
            <Text className="font-jakarta-semibold text-h2 text-foreground">
              From Field to Insight.
            </Text>
            <Text className="font-jakarta-regular text-body text-muted-foreground">
              Agricultural Intelligence Platform
            </Text>
          </View>

          <View
            className="gap-3"
            accessible
            accessibilityLabel="Plus Jakarta Sans font weights"
          >
            <Text className="font-jakarta-semibold text-h4 text-primary">
              Typeface preview
            </Text>
            <Text className="font-jakarta-regular text-body text-foreground">
              Regular · 400
            </Text>
            <Text className="font-jakarta-medium text-body text-foreground">
              Medium · 500
            </Text>
            <Text className="font-jakarta-semibold text-body text-foreground">
              SemiBold · 600
            </Text>
            <Text className="font-jakarta-bold text-body text-foreground">
              Bold · 700
            </Text>
          </View>

          <View className="gap-3">
            <Text className="font-jakarta-semibold text-h4 text-primary">
              Approved palette
            </Text>
            <View className="flex-row flex-wrap gap-3">
              {swatches.map((swatch) => (
                <View key={swatch.name} className="items-center gap-2">
                  <View
                    className="h-12 w-12 rounded-lg border border-border"
                    style={{ backgroundColor: swatch.color }}
                    accessibilityLabel={`${swatch.name} ${swatch.color}`}
                  />
                  <Text className="font-jakarta-medium text-caption text-foreground">
                    {swatch.name}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View className="gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Check foundation control"
              onPress={() => setShowFeedback((current) => !current)}
              className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-5 active:bg-primary-pressed focus:border-2 focus:border-border-interactive"
            >
              <Text className="font-jakarta-semibold text-body text-primary-foreground">
                Check control
              </Text>
              <ArrowRight
                size={20}
                strokeWidth={tokens.controls.iconStroke}
                color={tokens.colors.primary.foreground}
              />
            </Pressable>
            {showFeedback && (
              <Text
                className="font-jakarta-medium text-label text-success"
                accessibilityRole="alert"
              >
                Foundation control is responding locally.
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
