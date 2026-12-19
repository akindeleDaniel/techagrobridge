import { Pressable, Text, View, type PressableProps } from 'react-native';
import type { ReactNode } from 'react';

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      disabled={disabled}
      className={`min-h-12 items-center justify-center rounded-lg px-5 focus:border-2 focus:border-border-interactive ${styles[variant][0]} ${disabled ? 'opacity-50' : ''}`}
      {...props}
    >
      <View className="flex-row items-center justify-center gap-2">
        {icon}
        <Text
          className={`font-jakarta-semibold text-button ${styles[variant][1]}`}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
