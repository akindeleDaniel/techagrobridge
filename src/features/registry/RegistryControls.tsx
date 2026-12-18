import { ArrowLeft, Check, ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import tokens from '@/theme/tokens.json';

export function Panel({ children }: { children: ReactNode }) {
  return (
    <View className="gap-4 rounded-xl border border-border bg-surface p-4 md:p-6">
      {children}
    </View>
  );
}

export function Heading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <View className="gap-1">
      <Text className="font-jakarta-bold text-h3 text-primary">{title}</Text>
      {description && (
        <Text className="font-jakarta-regular text-label text-muted-foreground">
          {description}
        </Text>
      )}
    </View>
  );
}

export function BackLink({
  label,
  onPress,
  inverse,
}: {
  label: string;
  onPress: () => void;
  inverse: boolean;
}) {
  const color = inverse
    ? tokens.colors.primary.foreground
    : tokens.colors.primary.DEFAULT;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-2 self-start"
    >
      <ArrowLeft size={19} color={color} />
      <Text className="font-jakarta-medium text-label" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType = 'default',
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad' | 'phone-pad';
  multiline?: boolean;
}) {
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={tokens.colors.muted.foreground}
        keyboardType={keyboardType}
        multiline={multiline}
        maxLength={multiline ? 300 : 100}
        className="min-h-[52px] rounded-lg border border-border-interactive bg-background px-4 py-3 font-jakarta-regular text-body text-foreground focus:border-primary"
        style={
          multiline ? { minHeight: 92, textAlignVertical: 'top' } : undefined
        }
      />
    </View>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View className="gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((item) => (
          <Pressable
            key={item.value}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: value === item.value }}
            onPress={() => onChange(item.value)}
            className={`min-h-12 flex-row items-center gap-2 rounded-lg border px-3 py-3 ${value === item.value ? 'border-primary bg-secondary' : 'border-border-interactive bg-background'}`}
          >
            {value === item.value && (
              <Check size={15} color={tokens.colors.primary.DEFAULT} />
            )}
            <Text className="font-jakarta-medium text-label text-foreground">
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function CheckOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      className="min-h-12 flex-row items-start gap-3 py-2"
    >
      <View
        className={`h-6 w-6 items-center justify-center rounded border ${checked ? 'border-primary bg-primary' : 'border-border-interactive bg-background'}`}
      >
        {checked && (
          <Check size={16} color={tokens.colors.primary.foreground} />
        )}
      </View>
      <Text className="flex-1 font-jakarta-regular text-body text-foreground">
        {label}
      </Text>
    </Pressable>
  );
}

export function Status({ value }: { value: string }) {
  const synced =
    value === 'synced' || value === 'active' || value === 'distinct';
  return (
    <View
      className={`self-start rounded-md px-2 py-1 ${synced ? 'bg-success-background' : value === 'queued' || value === 'pending' || value === 'clarification' ? 'bg-warning-background' : 'bg-muted'}`}
    >
      <Text
        className={`font-jakarta-medium text-caption ${synced ? 'text-success' : value === 'queued' || value === 'pending' || value === 'clarification' ? 'text-warning' : 'text-foreground'}`}
      >
        {(
          {
            synced: 'Shared locally',
            queued: 'Queued',
            active: 'Active',
            closed: 'Completed',
            pending: 'Awaiting review',
            distinct: 'Cleared as distinct',
            same: 'Confirmed duplicate',
            clarification: 'Clarification needed',
            registered: 'Registered',
          } as Record<string, string>
        )[value] ?? value}
      </Text>
    </View>
  );
}

export function RecordRow({
  title,
  subtitle,
  trailing,
  onPress,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-jakarta-semibold text-body text-foreground">
          {title}
        </Text>
        {subtitle && (
          <Text className="font-jakarta-regular text-label text-muted-foreground">
            {subtitle}
          </Text>
        )}
        {trailing}
      </View>
      {onPress && (
        <ChevronRight size={20} color={tokens.colors.primary.DEFAULT} />
      )}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      className="min-h-[64px] flex-row items-center gap-3 border-b border-border py-3 active:bg-muted"
    >
      {content}
    </Pressable>
  ) : (
    <View className="min-h-[64px] flex-row items-center gap-3 border-b border-border py-3">
      {content}
    </View>
  );
}

export function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1 border-b border-border pb-3">
      <Text className="font-jakarta-medium text-caption text-muted-foreground">
        {label}
      </Text>
      <Text className="font-jakarta-regular text-body text-foreground">
        {value}
      </Text>
    </View>
  );
}

export function Notice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  return (
    <View
      className={`rounded-lg border p-3 ${error ? 'border-error bg-error-background' : 'border-border bg-information-background'}`}
    >
      <Text
        accessibilityRole={error ? 'alert' : 'text'}
        className={`font-jakarta-medium text-label ${error ? 'text-error' : 'text-information'}`}
      >
        {message}
      </Text>
    </View>
  );
}
