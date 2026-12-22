import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { BrandLogo } from './BrandLogo';
import { MotionEntrance } from './Motion';
import tokens from '@/theme/tokens.json';

export function StartupScreen({
  label = 'Loading TechAgroBridge',
  error,
  children,
  onReady,
}: {
  label?: string;
  error?: string;
  children?: ReactNode;
  onReady?: () => void;
}) {
  const { width } = useWindowDimensions();
  return (
    <View
      className="flex-1 items-center justify-center gap-6 px-6"
      style={{ backgroundColor: tokens.colors.primary.DEFAULT }}
    >
      <MotionEntrance brand>
        <BrandLogo
          variant="stacked"
          color="reversed"
          size={Math.min(width * 0.72, 300)}
          onLoadEnd={onReady}
        />
      </MotionEntrance>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{
            color: tokens.colors.primary.foreground,
            fontSize: 16,
            lineHeight: 24,
            textAlign: 'center',
          }}
        >
          {error}
        </Text>
      ) : (
        <ActivityIndicator
          color={tokens.colors.accent.DEFAULT}
          accessibilityLabel={label}
        />
      )}
      {children}
    </View>
  );
}
