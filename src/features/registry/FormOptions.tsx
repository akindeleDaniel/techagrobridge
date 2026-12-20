import { useContext, useState } from 'react';
import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import tokens from '@/theme/tokens.json';
import { MobileFormContext } from './MobileForm';

type Option<T extends string> = { value: T; label: string };

export function SegmentedChoice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
}) {
  const form = useContext(MobileFormContext);
  if (form)
    return (
      <OptionDropdown
        compact
        label={label}
        value={value}
        options={options}
        onChange={onChange}
      />
    );
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <View className="flex-row gap-1 rounded-lg border border-border-interactive p-1">
        {options.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: value === option.value }}
            onPress={() => onChange(option.value)}
            className={`min-h-12 min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-md px-2 py-2 ${value === option.value ? 'bg-secondary' : ''}`}
          >
            {value === option.value && (
              <Check size={15} color={tokens.colors.primary.DEFAULT} />
            )}
            <Text className="min-w-0 flex-shrink text-center font-jakarta-medium text-label text-foreground">
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function OptionDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const form = useContext(MobileFormContext);
  const selected = options.find((option) => option.value === value);
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'Select'}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        className={
          compact || form
            ? 'min-h-12 flex-row items-center rounded-lg bg-brand-cloud px-4 py-3'
            : 'min-h-12 flex-row items-center rounded-lg border border-border-interactive bg-background px-4 py-2'
        }
      >
        <Text className="min-w-0 flex-1 flex-shrink font-jakarta-medium text-label text-foreground">
          {selected?.label ?? 'Select'}
        </Text>
        <Text className="font-jakarta-medium text-label text-primary">
          {open ? 'Close' : 'Choose'}
        </Text>
      </Pressable>
      {open && (
        <View className="rounded-lg border border-border bg-background px-3">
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
              className="min-h-12 justify-center border-b border-border py-2"
            >
              <Text className="min-w-0 flex-shrink font-jakarta-medium text-label text-foreground">
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
