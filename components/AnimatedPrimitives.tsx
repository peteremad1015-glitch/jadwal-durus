import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { toArabicDigits } from '@/lib/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ScalePressable({
  children,
  onPress,
  style,
  disabled,
  haptic = false,
  scaleTo = 0.96,
  testID,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  haptic?: boolean;
  scaleTo?: number;
  testID?: string;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      testID={testID}
      disabled={disabled}
      onPressIn={() => {
        if (disabled) return;
        scale.value = withSpring(scaleTo, { damping: 16, stiffness: 360 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 14, stiffness: 300 });
      }}
      onPress={() => {
        if (haptic && Platform.OS !== 'web') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        onPress?.();
      }}
      style={[animatedStyle, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function PulseDot({
  color,
  size = 8,
  active = true,
}: {
  color: string;
  size?: number;
  active?: boolean;
}) {
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0.65);

  useEffect(() => {
    if (!active) {
      ringScale.value = 1;
      ringOpacity.value = 0;
      return;
    }
    ringScale.value = withRepeat(
      withSequence(
        withTiming(2.15, { duration: 1200, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 0 }),
      ),
      -1,
      false,
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1200, easing: Easing.out(Easing.quad) }),
        withTiming(0.65, { duration: 0 }),
      ),
      -1,
      false,
    );
  }, [active, ringOpacity, ringScale]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  return (
    <View
      style={{
        width: size * 2,
        height: size * 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          ringStyle,
        ]}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function FloatingOrb({
  size,
  color,
  style,
  duration = 5200,
  offsetX = 10,
  offsetY = 12,
  delay = 0,
}: {
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  duration?: number;
  offsetX?: number;
  offsetY?: number;
  delay?: number;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  useEffect(() => {
    tx.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(offsetX, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(-offsetX * 0.6, {
            duration: duration * 1.1,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(0, { duration: duration * 0.9, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
    ty.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-offsetY, { duration: duration * 0.95, easing: Easing.inOut(Easing.sin) }),
          withTiming(offsetY * 0.7, {
            duration: duration * 1.05,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(0, { duration, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, duration, offsetX, offsetY, tx, ty]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
        animStyle,
      ]}
    />
  );
}

export function AnimatedProgressBar({
  progress,
  color,
  trackColor,
  height = 7,
}: {
  progress: number;
  color: string;
  trackColor: string;
  height?: number;
}) {
  const clamped = Math.min(1, Math.max(0, progress));
  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = withSpring(clamped * 100, { damping: 18, stiffness: 120 });
  }, [clamped, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <View
      style={{
        height,
        borderRadius: height,
        backgroundColor: trackColor,
        overflow: 'hidden',
        alignItems: 'flex-end',
      }}
    >
      <Animated.View
        style={[
          {
            height,
            borderRadius: height,
            backgroundColor: color,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

export function SegmentedQuotaBar({
  quota,
  counted,
  extrasCompleted,
  status,
  accentColor,
}: {
  quota: number;
  counted: number;
  extrasCompleted: number;
  status:
    | 'active'
    | 'almost_due'
    | 'pay_per_class'
    | 'renewal_due'
    | 'per_class_mode'
    | 'one_off_done';
  accentColor: string;
}) {
  const colors = useColors();

  // Cap visible discrete segments at 8 to keep layout crisp; use smooth bar if quota > 8
  if (quota > 8) {
    const barColor =
      status === 'pay_per_class' || status === 'renewal_due'
        ? colors.destructive
        : status === 'almost_due'
          ? colors.warning
          : accentColor;
    return (
      <View style={{ gap: 6 }}>
        <AnimatedProgressBar
          progress={counted / quota}
          color={barColor}
          trackColor={colors.muted}
          height={8}
        />
        {extrasCompleted > 0 ? (
          <View style={styles.extraTagRow}>
            <View
              style={[
                styles.extraPill,
                { backgroundColor: colors.destructiveSoft, borderColor: colors.destructiveBorder },
              ]}
            >
              <Text style={[styles.extraPillText, { color: colors.destructive }]}>
                +{toArabicDigits(extrasCompleted)} بالحصة
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  const slotColor =
    status === 'pay_per_class' || status === 'renewal_due'
      ? colors.destructive
      : status === 'almost_due'
        ? colors.warning
        : accentColor;

  const extraSlots = Math.min(3, extrasCompleted);

  return (
    <View style={styles.segmentsRow}>
      {Array.from({ length: quota }).map((_, idx) => {
        const filled = idx < counted;
        return (
          <QuotaSegmentSlot
            key={`q-${idx}`}
            filled={filled}
            color={slotColor}
            trackColor={colors.muted}
            index={idx}
            label={toArabicDigits(idx + 1)}
          />
        );
      })}
      {Array.from({ length: extraSlots }).map((_, idx) => (
        <View
          key={`e-${idx}`}
          style={[
            styles.extraSlot,
            {
              backgroundColor: colors.destructiveSoft,
              borderColor: colors.destructive,
            },
          ]}
        >
          <Text style={[styles.extraSlotText, { color: colors.destructive }]}>
            +{toArabicDigits(idx + 1)}
          </Text>
        </View>
      ))}
      {extrasCompleted > 3 ? (
        <View
          style={[
            styles.extraSlot,
            { backgroundColor: colors.destructive, borderColor: colors.destructive },
          ]}
        >
          <Text style={[styles.extraSlotText, { color: colors.card }]}>
            +{toArabicDigits(extrasCompleted)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function QuotaSegmentSlot({
  filled,
  color,
  trackColor,
  index,
  label,
}: {
  filled: boolean;
  color: string;
  trackColor: string;
  index: number;
  label: string;
}) {
  const scale = useSharedValue(filled ? 0.85 : 1);

  useEffect(() => {
    scale.value = withDelay(
      index * 45,
      withSpring(1, { damping: 12, stiffness: 220 }),
    );
  }, [filled, index, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.quotaSlot,
        {
          backgroundColor: filled ? color : trackColor,
        },
        animStyle,
      ]}
    >
      <Text
        style={[
          styles.quotaSlotLabel,
          { color: filled ? '#FFFFFF' : 'rgba(130,138,162,0.75)' },
        ]}
      >
        {label}
      </Text>
    </Animated.View>
  );
}

export function FadeSlideCard({
  children,
  index = 0,
  style,
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index * 55, 320))
        .springify()
        .damping(18)
        .stiffness(190)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

export function AnimatedBottomSheet({
  visible,
  onClose,
  children,
  maxHeight = '92%',
  paddingBottom = 18,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxHeight?: `${number}%`;
  paddingBottom?: number;
}) {
  const colors = useColors();
  const [rendered, setRendered] = useState(visible);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      progress.value = withSpring(1, { damping: 22, stiffness: 240, mass: 0.9 });
    } else if (rendered) {
      progress.value = withTiming(0, { duration: 180, easing: Easing.in(Easing.quad) });
      const timer = setTimeout(() => setRendered(false), 190);
      return () => clearTimeout(timer);
    }
  }, [visible, rendered, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 520 }],
  }));

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.sheetRoot}>
        <Animated.View
          style={[
            styles.sheetBackdrop,
            { backgroundColor: colors.backdrop },
            backdropStyle,
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.background,
              maxHeight,
              paddingBottom,
              borderColor: colors.border,
            },
            sheetStyle,
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  segmentsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  quotaSlot: {
    flex: 1,
    minWidth: 26,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quotaSlotLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
  },
  extraSlot: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraSlotText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
  },
  extraTagRow: {
    flexDirection: 'row-reverse',
  },
  extraPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  extraPillText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContainer: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    paddingTop: 6,
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 9,
  },
  handle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
  },
});
