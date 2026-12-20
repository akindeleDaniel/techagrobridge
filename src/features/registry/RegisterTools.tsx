import { useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react-native';
import { Pressable, Text, TextInput, View } from 'react-native';
import tokens from '@/theme/tokens.json';

// Shared mobile register controls, taken from the approved Collections layout.
export function RegisterTools({
  title,
  search,
  onSearch,
  searchLabel,
  placeholder,
  value,
  options,
  onChange,
  filterLabel = 'Status',
  allLabel = 'All statuses',
}: {
  title: string;
  search: string;
  onSearch: (value: string) => void;
  searchLabel: string;
  placeholder: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  filterLabel?: string;
  allLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected =
    value === 'all'
      ? allLabel
      : (options.find((option) => option.value === value)?.label ?? allLabel);
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="min-h-12 min-w-0 flex-1 flex-row items-center gap-3 rounded-lg bg-brand-cloud px-4">
          <Search
            size={19}
            color={tokens.colors.muted.foreground}
            strokeWidth={1.8}
          />
          <TextInput
            accessibilityLabel={searchLabel}
            value={search}
            onChangeText={onSearch}
            placeholder={placeholder}
            placeholderTextColor={tokens.colors.muted.foreground}
            className="min-h-12 min-w-0 flex-1 py-3 font-jakarta-regular text-label text-foreground"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Filter ${title.toLowerCase()} by ${filterLabel.toLowerCase()}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          className="min-h-12 w-12 self-stretch items-center justify-center rounded-lg bg-brand-cloud"
        >
          <SlidersHorizontal
            size={20}
            color={tokens.colors.primary.DEFAULT}
            strokeWidth={1.8}
          />
        </Pressable>
      </View>
      <View className="min-h-12 flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 font-jakarta-semibold text-h4 text-primary">
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${filterLabel} filter: ${selected}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          className="min-h-12 flex-row items-center gap-1 rounded-lg px-2"
        >
          <Text className="font-jakarta-medium text-label text-muted-foreground">
            {selected}
          </Text>
          <ChevronDown size={15} color={tokens.colors.muted.foreground} />
        </Pressable>
      </View>
      {open && (
        <View className="rounded-lg bg-brand-cloud px-2 py-1">
          {options.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: value === option.value }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`min-h-12 justify-center rounded-md px-3 ${value === option.value ? 'bg-secondary' : ''}`}
            >
              <Text className="font-jakarta-medium text-label text-foreground">
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
