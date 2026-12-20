import { useContext, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Field } from './RegistryControls';
import {
  MobileFormContext,
  MobileFormValidation,
  formFieldError,
} from './MobileForm';

export function CycleSelector({
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const form = useContext(MobileFormContext);
  const message = useContext(MobileFormValidation);
  const [search, setSearch] = useState('');
  const selected = options.find((option) => option.value === value);
  const matching = options.filter((option) =>
    option.label.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'Select'}`}
        onPress={() => setOpen(!open)}
        className={
          compact || form
            ? 'min-h-12 flex-row items-center gap-3 rounded-lg bg-brand-cloud px-4 py-4'
            : 'min-h-12 flex-row items-center rounded-lg border border-border-interactive bg-background px-4 py-3'
        }
      >
        <Text className="min-w-0 flex-1 flex-shrink font-jakarta-medium text-label text-foreground">
          {selected?.label ??
            (compact ? 'Select source output' : 'Select a cycle')}
        </Text>
        <Text className="font-jakarta-medium text-label text-primary">
          {open ? 'Close' : 'Change'}
        </Text>
      </Pressable>
      {form && formFieldError(message, label) && (
        <Text
          accessibilityRole="alert"
          className="font-jakarta-medium text-caption text-error"
        >
          {message}
        </Text>
      )}
      {open && (
        <View className="gap-1 rounded-lg border border-border bg-background p-3">
          <Field label="Search cycles" value={search} onChange={setSearch} />
          {matching.length ? (
            matching.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                  setSearch('');
                }}
                className="min-h-12 justify-center border-b border-border py-2"
              >
                <Text className="min-w-0 flex-shrink font-jakarta-medium text-label text-foreground">
                  {option.label}
                </Text>
              </Pressable>
            ))
          ) : (
            <Text className="font-jakarta-regular text-label text-muted-foreground">
              No matching cycles.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
