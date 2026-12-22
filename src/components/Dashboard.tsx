import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import tokens from '@/theme/tokens.json';
import { HeroSurface, type HeroPhoto } from './HeroSurface';

export function DashboardIntro({
  title,
  name,
  assignment,
  brand,
  photo,
}: {
  title: string;
  name: string;
  assignment: string;
  brand?: ReactNode;
  photo?: HeroPhoto;
}) {
  return (
    <HeroSurface photo={photo} className="gap-4 rounded-xl bg-primary p-4">
      {brand ?? (
        <Text className="font-jakarta-semibold text-caption uppercase text-secondary">
          TechAgroBridge
        </Text>
      )}
      <Text className="font-jakarta-semibold text-h2 text-primary-foreground">
        {title}
      </Text>
      <View className="gap-2 border-t border-border-interactive pt-4">
        <Text className="font-jakarta-semibold text-body text-primary-foreground">
          {name}
        </Text>
        <Text className="font-jakarta-regular text-label text-primary-foreground">
          {assignment}
        </Text>
      </View>
    </HeroSurface>
  );
}

export function DashboardSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-3 rounded-xl border border-border p-4">
      <Text className="font-jakarta-semibold text-h4 text-primary">
        {title}
      </Text>
      <View className="border-t border-border">{children}</View>
    </View>
  );
}

export type DashboardStatistic = {
  label: string;
  note: string;
  value: number | string;
  onPress: () => void;
};

export function DashboardStatistics({
  title,
  items,
}: {
  title: string;
  items: DashboardStatistic[];
}) {
  return (
    <DashboardSection title={title}>
      {items.map((item, index) => (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={`${item.label}, ${item.value}`}
          accessibilityHint={item.note}
          onPress={item.onPress}
          className={`min-h-20 flex-row items-center gap-3 py-4 active:bg-muted focus:border-2 focus:border-border-interactive ${index > 0 ? 'border-t border-border' : ''}`}
          style={({ pressed }) => ({
            backgroundColor: pressed
              ? tokens.colors.muted.DEFAULT
              : 'transparent',
          })}
        >
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-jakarta-semibold text-label text-foreground">
              {item.label}
            </Text>
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              {item.note}
            </Text>
          </View>
          <Text
            className="max-w-[45%] text-right font-jakarta-semibold text-h2 text-primary"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {typeof item.value === 'number'
              ? new Intl.NumberFormat('en-NG').format(item.value)
              : item.value}
          </Text>
          <ChevronRight size={16} color={tokens.colors.muted.foreground} />
        </Pressable>
      ))}
    </DashboardSection>
  );
}
