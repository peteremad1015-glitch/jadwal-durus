import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { toArabicDigits } from '@/lib/types';
import { ScalePressable } from './AnimatedPrimitives';

export function AnimatedBellButton({
  alertCount,
  isGranted,
  onPress,
}: {
  alertCount: number;
  isGranted: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (alertCount <= 0 && isGranted) {
      tilt.value = 0;
      return;
    }
    tilt.value = withRepeat(
      withSequence(
        withDelay(
          2600,
          withSequence(
            withTiming(-16, { duration: 110, easing: Easing.out(Easing.quad) }),
            withTiming(14, { duration: 140, easing: Easing.inOut(Easing.quad) }),
            withTiming(-10, { duration: 120, easing: Easing.inOut(Easing.quad) }),
            withTiming(6, { duration: 100, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 120, easing: Easing.inOut(Easing.quad) }),
          ),
        ),
      ),
      -1,
      false,
    );
  }, [alertCount, isGranted, tilt]);

  const bellStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value}deg` }],
  }));

  const hasAlerts = alertCount > 0;

  return (
    <ScalePressable
      testID="notification-settings"
      haptic
      scaleTo={0.9}
      onPress={onPress}
      style={styles.outer}
    >
      {hasAlerts ? (
        <LinearGradient
          colors={[colors.coral, '#E04B5A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBtn}
        >
          <Animated.View style={bellStyle}>
            <Feather name="bell" size={18} color="#FFFFFF" />
          </Animated.View>
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.plainBtn,
            {
              backgroundColor: isGranted ? colors.successSoft : colors.card,
              borderColor: isGranted ? colors.successBorder : colors.border,
            },
          ]}
        >
          <Animated.View style={bellStyle}>
            <Feather
              name={isGranted ? 'bell' : 'bell-off'}
              size={18}
              color={isGranted ? colors.success : colors.mutedForeground}
            />
          </Animated.View>
        </View>
      )}

      {hasAlerts ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.navy, borderColor: colors.background },
          ]}
        >
          <Text style={styles.badgeText}>
            {toArabicDigits(Math.min(alertCount, 9))}
          </Text>
        </View>
      ) : isGranted ? (
        <View
          style={[
            styles.statusDot,
            { backgroundColor: colors.success, borderColor: colors.background },
          ]}
        />
      ) : null}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
  },
  gradientBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E04B5A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 5,
  },
  plainBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    left: -5,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9.5,
    color: '#FFFFFF',
  },
  statusDot: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
});
