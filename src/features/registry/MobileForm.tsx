import {
  useEffect,
  useRef,
  createContext,
  Children,
  useContext,
  type ReactNode,
  type ComponentRef,
} from 'react';
import { Text, TextInput, View, useWindowDimensions } from 'react-native';
import tokens from '@/theme/tokens.json';
import { useMobileListing } from './MobileListingContext';

export const MobileFormContext = createContext<{ title: string } | null>(null);
export const MobileFormValidation = createContext('');

// Associate existing validation messages with their displayed inputs; domain rules stay authoritative.
export function formFieldError(message: string, label: string, value = '') {
  const matches: [RegExp, RegExp][] = [
    [/correction/i, /Correction reason/i],
    [/review reason/i, /Decision reason/i],
    [/farmer name/i, /Full name/i],
    [/community|location/i, /Community|Location \/ community/i],
    [/contact number/i, /phone/i],
    [
      /farm.*name|unit.*name|cycle name/i,
      /Farm name|Unit name|Cycle \/ season name/i,
    ],
    [/area|hectares/i, /area/i],
    [/housing/i, /Housing/i],
    [/start date/i, /Start date/i],
    [/Expected harvest/i, /Expected harvest/i],
    [/starting flock/i, /Starting headcount/i],
    [/Flock origin/i, /Flock origin/i],
    [/visit date|output date/i, /date/i],
    [/HH:MM/i, /Time/i],
    [/kilograms|Crop harvest/i, /Harvest quantity/i],
    [/whole-number egg/i, /Individual eggs/i],
    [/trays|loose eggs/i, /Full trays|Loose eggs/i],
    [/movement|negative historical/i, /Headcount/i],
    [/each death/i, /Death reason/i],
    [/classification/i, /Type of agricultural activity/i],
    [/Select a supported product/i, /Production type/i],
    [
      /assigned|active cycle|livestock cycle/i,
      /Assigned active cycle|Destination group/i,
    ],
  ];
  if (
    /Visit type, observations and next action/.test(message) &&
    !value.trim() &&
    /Visit type|Observations|Next action/.test(label)
  )
    return message;
  if (/300 characters/.test(message) && value.length > 300) return message;
  return matches.some(
    ([errorPattern, labelPattern]) =>
      errorPattern.test(message) && labelPattern.test(label),
  )
    ? message
    : undefined;
}

export function MobileFormScope({
  active,
  title,
  error = '',
  children,
}: {
  active: boolean;
  title: string;
  error?: string;
  children: ReactNode;
}) {
  useMobileListing(active);
  return (
    <MobileFormContext.Provider value={active ? { title } : null}>
      <MobileFormValidation.Provider value={error}>
        {children}
      </MobileFormValidation.Provider>
    </MobileFormContext.Provider>
  );
}

export function FormPair({
  children,
  desktopRow = false,
  stacked = false,
}: {
  children: ReactNode;
  desktopRow?: boolean;
  stacked?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const mobile = useContext(MobileFormContext);
  return (
    <View
      className={
        mobile
          ? !stacked && width / fontScale >= 360
            ? 'flex-row gap-3'
            : 'flex-col gap-3'
          : desktopRow
            ? 'flex-row flex-wrap gap-3'
            : 'gap-4'
      }
    >
      {mobile
        ? Children.map(children, (child) =>
            child ? <View className="min-w-0 flex-1">{child}</View> : null,
          )
        : children}
    </View>
  );
}

export function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-4 border-t border-border pt-5">
      <Text className="font-jakarta-semibold text-h3 text-primary">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function FormSummary({
  label,
  value,
  inline = false,
}: {
  label: string;
  value: string;
  inline?: boolean;
}) {
  return (
    <View
      className={
        inline ? 'flex-row flex-wrap items-baseline gap-x-2 gap-y-1' : 'gap-1'
      }
    >
      <Text className="font-jakarta-regular text-label text-muted-foreground">
        {label}
      </Text>
      <Text className="font-jakarta-medium text-body text-foreground">
        {value}
      </Text>
    </View>
  );
}

export function FormInput({
  label,
  value,
  onChange,
  error,
  multiline = false,
  numeric = false,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  multiline?: boolean;
  numeric?: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad' | 'phone-pad';
}) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  return (
    <View className="min-w-0 flex-1 gap-2">
      <Text className="font-jakarta-medium text-label text-foreground">
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error}
        value={value}
        placeholder={placeholder}
        onChangeText={onChange}
        multiline={multiline}
        keyboardType={keyboardType ?? (numeric ? 'decimal-pad' : 'default')}
        maxLength={multiline ? 300 : 100}
        placeholderTextColor={tokens.colors.muted.foreground}
        className={`min-h-12 rounded-lg bg-brand-cloud px-4 py-3 font-jakarta-regular text-body text-foreground ${error ? 'border border-error' : ''}`}
        style={
          multiline ? { minHeight: 88, textAlignVertical: 'top' } : undefined
        }
      />
      {error && (
        <Text
          accessibilityRole="alert"
          className="font-jakarta-medium text-caption text-error"
        >
          {error}
        </Text>
      )}
    </View>
  );
}

export function FormTotal({ value }: { value: string }) {
  return (
    <View className="gap-1 rounded-lg bg-muted p-4">
      <Text className="font-jakarta-medium text-label text-primary">
        Accepted quantity
      </Text>
      <Text className="font-jakarta-semibold text-h2 text-primary">
        {value}
      </Text>
    </View>
  );
}
