import { Pressable, Text, View, type PressableProps } from 'react-native';
import { useContext, type ReactNode } from 'react';
import { MobileFormContext } from '@/features/registry/MobileForm';

type AppButtonProps = Pick<
  PressableProps,
  'onPress' | 'accessibilityLabel' | 'disabled'
> & {
  label: string;
  variant?: 'primary' | 'accent' | 'outline' | 'quiet';
  icon?: ReactNode;
};

const styles = {
  primary: ['bg-primary active:bg-primary-pressed', 'text-primary-foreground'],
  accent: ['bg-accent active:bg-accent-pressed', 'text-accent-foreground'],
  outline: ['border border-border-interactive bg-surface', 'text-primary'],
  quiet: ['bg-transparent', 'text-primary'],
} as const;

export function AppButton({
  label,
  variant = 'primary',
  disabled,
  icon,
  ...props
}: AppButtonProps) {
  const form = useContext(MobileFormContext);
  const appearance = form && variant === 'primary' ? 'accent' : variant;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      disabled={disabled}
      className={`min-h-12 items-center justify-center rounded-lg px-5 focus:border-2 focus:border-border-interactive ${styles[appearance][0]} ${form ? 'w-full' : ''} ${disabled ? 'opacity-50' : ''}`}
      {...props}
    >
      <View className="flex-row items-center justify-center gap-2">
        {icon}
        <Text
          className={`font-jakarta-semibold text-button ${styles[appearance][1]}`}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
