import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeOut,
  ReduceMotion,
  SlideInLeft,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { motion, useMotionPreference } from './Motion';

type Direction = -1 | 1;
export const NavigationMotionContext = createContext<
  ((direction: Direction) => void) | null
>(null);

// Feature state remains authoritative. Only committed screen changes animate;
// typing, filters and store updates do not replay the transition.
export function useNavigationMotion(screen: string, depth: number) {
  const animate = useContext(NavigationMotionContext);
  const previous = useRef({ screen, depth });
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { screen, depth };
    if (before.screen !== screen) animate?.(depth < before.depth ? -1 : 1);
  }, [screen, depth, animate]);
}

export function NavigationTransition({
  screen,
  position,
  backgroundColor,
  children,
}: {
  screen: string;
  position: number;
  backgroundColor: string;
  children: ReactNode;
}) {
  const reduced = useMotionPreference();
  const offset = useSharedValue(0);
  const [tab, setTab] = useState({
    screen,
    position,
    direction: 1 as Direction,
    changed: false,
  });
  if (tab.screen !== screen) {
    setTab({
      screen,
      position,
      direction: position < tab.position ? -1 : 1,
      changed: true,
    });
  }
  const entering = useMemo(
    () =>
      (tab.direction === 1 ? SlideInRight : SlideInLeft)
        .duration(motion.navigation)
        .easing(Easing.out(Easing.cubic))
        .reduceMotion(ReduceMotion.System),
    [tab.direction],
  );
  // Retain the outgoing native view beneath the entering pane. React unmounts
  // its subscriptions normally; there is no second live feature or blank frame.
  const exiting = useMemo(
    () =>
      FadeOut.duration(motion.navigation)
        .withTargetValues({ opacity: 1 })
        .reduceMotion(ReduceMotion.System),
    [],
  );
  const animate = useCallback(
    (direction: Direction) => {
      // Interrupt immediately; no deferred navigation or completion callbacks can
      // restore an obsolete screen after another press. Keep content opaque.
      cancelAnimation(offset);
      offset.set(reduced ? 0 : direction * 24);
      if (!reduced)
        offset.set(
          withTiming(0, {
            duration: motion.navigation,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          }),
        );
    },
    [offset, reduced],
  );
  useLayoutEffect(() => {
    // A tab swap must not inherit an interrupted detail/form offset.
    cancelAnimation(offset);
    offset.set(0);
  }, [screen, reduced, offset]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() }],
  }));
  return (
    <View
      collapsable={false}
      style={{ flex: 1, overflow: 'hidden', backgroundColor }}
    >
      <NavigationMotionContext.Provider value={animate}>
        <Animated.View
          key={screen}
          testID="workspace-tab-content"
          collapsable={false}
          entering={!reduced && tab.changed ? entering : undefined}
          exiting={reduced ? undefined : exiting}
          style={{ flex: 1, backgroundColor }}
        >
          <Animated.View style={[{ flex: 1, backgroundColor }, style]}>
            {children}
          </Animated.View>
        </Animated.View>
      </NavigationMotionContext.Provider>
    </View>
  );
}
