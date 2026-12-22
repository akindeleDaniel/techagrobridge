import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Pressable,
  type PressableProps,
  type ViewProps,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

// Approved Balanced Motion timings; ambient motion only animates a transform.
export const motion = {
  press: 80,
  micro: 120,
  component: 180,
  screen: 240,
  navigation: 220,
  brand: 500,
  stagger: 40,
  ambient: 9000,
} as const;

export function useMotionPreference() {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduced,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

export function MotionEntrance({
  order = 0,
  brand = false,
  ...props
}: ViewProps & { className?: string; order?: number; brand?: boolean }) {
  const reduced = useMotionPreference();
  const entrance = (
    brand
      ? FadeIn.duration(motion.brand)
      : FadeInDown.duration(motion.component).withInitialValues({
          opacity: 0,
          transform: [{ translateY: 8 }],
        })
  )
    .delay(order * motion.stagger)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.System);
  return <Animated.View {...props} entering={reduced ? undefined : entrance} />;
}

export function MotionPressable({
  onPressIn,
  onPressOut,
  ...props
}: PressableProps & { className?: string }) {
  const reduced = useMotionPreference();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  useEffect(() => {
    if (reduced || props.disabled) {
      cancelAnimation(scale);
      scale.set(1);
    }
  }, [reduced, props.disabled, scale]);
  return (
    <Animated.View style={style}>
      <Pressable
        {...props}
        onPressIn={(event) => {
          if (!reduced)
            scale.set(
              withTiming(0.985, {
                duration: motion.press,
                reduceMotion: ReduceMotion.System,
              }),
            );
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.set(
            withTiming(1, {
              duration: motion.micro,
              reduceMotion: ReduceMotion.System,
            }),
          );
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}

export function useContourMotion() {
  const reduced = useMotionPreference();
  const offset = useSharedValue(0);
  useEffect(() => {
    const update = (active: boolean) => {
      cancelAnimation(offset);
      offset.set(0);
      if (active && !reduced) {
        offset.set(
          withRepeat(
            withTiming(1, {
              duration: motion.ambient,
              easing: Easing.inOut(Easing.sin),
              reduceMotion: ReduceMotion.System,
            }),
            -1,
            true,
            undefined,
            ReduceMotion.System,
          ),
        );
      }
    };
    update(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (state) =>
      update(state === 'active'),
    );
    return () => {
      subscription.remove();
      cancelAnimation(offset);
    };
  }, [reduced, offset]);
  return useAnimatedStyle(() => ({
    transform: [
      { translateX: offset.get() * 4 },
      { translateY: offset.get() * 2 },
    ],
  }));
}
