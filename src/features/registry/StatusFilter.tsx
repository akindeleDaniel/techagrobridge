import { ScrollView, Pressable, Text, View } from 'react-native';

export function StatusFilter({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        Status
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 pb-1"
      >
        {options.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: value === option.value }}
            onPress={() => onChange(option.value)}
            className={`min-h-12 items-center justify-center rounded-lg border px-4 ${value === option.value ? 'border-primary bg-secondary' : 'border-border-interactive bg-background'}`}
          >
            <Text className="font-jakarta-medium text-label text-foreground">
              {option.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
