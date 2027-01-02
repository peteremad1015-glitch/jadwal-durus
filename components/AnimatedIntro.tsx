import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { FloatingOrb } from './AnimatedPrimitives';

export function AnimatedIntro({
  visible,
  onFinish,
}: {
  visible: boolean;
  onFinish: () => void;
}) {
  const doneRef = useRef(false);
  const exitProgress = useSharedValue(0);
  const logoScale = useSharedValue(0.55);
  const logoOpacity = useSharedValue(0);
  const ring1 = useSharedValue(0.8);
  const ring1Op = useSharedValue(0.55);
  const ring2 = useSharedValue(0.8);
  const ring2Op = useSharedValue(0.35);
  const titleY = useSharedValue(28);
  const titleOp = useSharedValue(0);
  const subY = useSharedValue(20);
  const subOp = useSharedValue(0);
  const chipsOp = useSharedValue(0);
  const barWidth = useSharedValue(0);

  const dismiss = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    exitProgress.value = withTiming(1, {
      duration: 240,
      easing: Easing.inOut(Easing.cubic),
    });
    setTimeout(() => {
      onFinish();
    }, 250);
  };

  useEffect(() => {
    if (!visible) return;

    // Fast elastic pop-in picking up straight from native Android AVD splash
    logoOpacity.value = withTiming(1, { duration: 200 });
    logoScale.value = withSpring(1, { damping: 14, stiffness: 220 });

    // Expanding pulse rings
    ring1.value = withRepeat(
      withSequence(
        withTiming(1.85, { duration: 1050, easing: Easing.out(Easing.quad) }),
        withTiming(0.8, { duration: 0 }),
      ),
      -1,
      false,
    );
    ring1Op.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1050, easing: Easing.out(Easing.quad) }),
        withTiming(0.55, { duration: 0 }),
      ),
      -1,
      false,
    );
    ring2.value = withDelay(
      340,
      withRepeat(
        withSequence(
          withTiming(2.15, { duration: 1050, easing: Easing.out(Easing.quad) }),
          withTiming(0.8, { duration: 0 }),
        ),
        -1,
        false,
      ),
    );
    ring2Op.value = withDelay(
      340,
      withRepeat(
        withSequence(
          withTiming(0, { duration: 1050, easing: Easing.out(Easing.quad) }),
          withTiming(0.35, { duration: 0 }),
        ),
        -1,
        false,
      ),
    );

    // Crisp staggered text entrance
    titleOp.value = withDelay(80, withTiming(1, { duration: 260 }));
    titleY.value = withDelay(80, withSpring(0, { damping: 18, stiffness: 240 }));

    subOp.value = withDelay(180, withTiming(1, { duration: 260 }));
    subY.value = withDelay(180, withSpring(0, { damping: 18, stiffness: 240 }));

    chipsOp.value = withDelay(280, withTiming(1, { duration: 300 }));

    // Fast progress shimmer bar
    barWidth.value = withTiming(100, {
      duration: 920,
      easing: Easing.out(Easing.cubic),
    });

    const timer = setTimeout(() => {
      dismiss();
    }, 980);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: 1 - exitProgress.value,
    transform: [{ scale: 1 + exitProgress.value * 0.06 }],
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const ring1Style = useAnimatedStyle(() => ({
    opacity: ring1Op.value,
    transform: [{ scale: ring1.value }],
  }));

  const ring2Style = useAnimatedStyle(() => ({
    opacity: ring2Op.value,
    transform: [{ scale: ring2.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOp.value,
    transform: [{ translateY: titleY.value }],
  }));

  const subStyle = useAnimatedStyle(() => ({
    opacity: subOp.value,
    transform: [{ translateY: subY.value }],
  }));

  const chipsStyle = useAnimatedStyle(() => ({
    opacity: chipsOp.value,
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value}%`,
  }));

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, rootStyle]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss}>
        <LinearGradient
          colors={['#070B16', '#161D3E', '#3A2E8C']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.fill}
        >
          {/* Ambient Floating Orbs */}
          <FloatingOrb
            size={230}
            color="rgba(242, 125, 106, 0.22)"
            style={{ top: -60, left: -70 }}
            duration={4400}
            offsetX={18}
            offsetY={16}
          />
          <FloatingOrb
            size={210}
            color="rgba(159, 144, 255, 0.24)"
            style={{ bottom: -50, right: -60 }}
            duration={5000}
            offsetX={-16}
            offsetY={18}
            delay={250}
          />
          <FloatingOrb
            size={110}
            color="rgba(74, 211, 164, 0.14)"
            style={{ top: '42%', right: 16 }}
            duration={4600}
            offsetX={-10}
            offsetY={-12}
            delay={400}
          />

          <View style={styles.center}>
            {/* Pulsing Rings + Brand Logo */}
            <View style={styles.logoWrap}>
              <Animated.View style={[styles.pulseRing, ring1Style]} />
              <Animated.View style={[styles.pulseRingSoft, ring2Style]} />
              <Animated.View style={[styles.logoFrame, logoStyle]}>
                <Image
                  source={require('@/assets/images/icon.png')}
                  style={styles.logoImg}
                  resizeMode="cover"
                />
              </Animated.View>
            </View>

            {/* Staggered Title & Subtitle */}
            <Animated.Text style={[styles.title, titleStyle]}>
              جدول دروسي
            </Animated.Text>
            <Animated.Text style={[styles.subtitle, subStyle]}>
              مواعيدك · حصصك · مصاريفك بذكاء
            </Animated.Text>

            {/* Feature Glass Chips */}
            <Animated.View style={[styles.chipsRow, chipsStyle]}>
              <View style={styles.chip}>
                <Feather name="bell" size={12} color="#FFB3A4" />
                <Text style={styles.chipText}>تنبيهات ذكية</Text>
              </View>
              <View style={styles.chip}>
                <Feather name="layers" size={12} color="#B8AEFF" />
                <Text style={styles.chipText}>بالشهر أو بالحصة</Text>
              </View>
              <View style={styles.chip}>
                <Feather name="zap" size={12} color="#82DFBF" />
                <Text style={styles.chipText}>ذكاء ديناميكي</Text>
              </View>
            </Animated.View>
          </View>

          {/* Bottom Progress Bar */}
          <View style={styles.bottomArea}>
            <View style={styles.track}>
              <Animated.View style={[styles.trackFill, barStyle]}>
                <LinearGradient
                  colors={['#F27D6A', '#9F90FF', '#4AD3A4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>
            <Text style={styles.skipHint}>اضغط في أي مكان للتخطي</Text>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  fill: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 64,
    paddingHorizontal: 26,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  pulseRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: 'rgba(159, 144, 255, 0.55)',
  },
  pulseRingSoft: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 36,
    borderWidth: 1.5,
    borderColor: 'rgba(242, 125, 106, 0.45)',
  },
  logoFrame: {
    width: 112,
    height: 112,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: '#0B152D',
    shadowColor: '#9F90FF',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.42,
    shadowRadius: 28,
    elevation: 18,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 34,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13.5,
    color: 'rgba(220, 224, 245, 0.85)',
    textAlign: 'center',
    marginTop: 8,
  },
  chipsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 26,
  },
  chip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  chipText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  bottomArea: {
    alignItems: 'center',
    gap: 12,
  },
  track: {
    width: 164,
    height: 4.5,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 99,
    overflow: 'hidden',
  },
  skipHint: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.45)',
  },
});
