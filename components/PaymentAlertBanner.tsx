import { Feather } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { SubjectPaymentSummary } from '@/lib/payments';
import { formatRelativeDays, toArabicDigits } from '@/lib/types';
import { PulseDot, ScalePressable } from './AnimatedPrimitives';

export function PaymentAlertBanner({
  summaries,
  onPress,
}: {
  summaries: SubjectPaymentSummary[];
  onPress: (targetSubject?: SubjectPaymentSummary) => void;
}) {
  const colors = useColors();
  const urgent = summaries.filter(
    (s) =>
      s.status === 'renewal_due' ||
      s.status === 'pay_per_class' ||
      (s.status === 'per_class_mode' && s.extrasUnpaid > 0),
  );
  const almost = summaries.filter((s) => s.status === 'almost_due');
  const top = urgent[0] ?? almost[0];

  const glow = useSharedValue(0);
  useEffect(() => {
    if (urgent.length === 0) {
      glow.value = 0;
      return;
    }
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [glow, urgent.length]);

  const pulseBorderStyle = useAnimatedStyle(() => ({
    opacity: urgent.length > 0 ? 0.55 + glow.value * 0.45 : 1,
  }));

  if (!top) return null;

  const isCritical = urgent.length > 0;
  const isRenewal = top.status === 'renewal_due';
  const bg = isCritical ? colors.destructiveSoft : colors.warningSoft;
  const border = isCritical ? colors.destructiveBorder : colors.warningBorder;
  const accent = isCritical ? colors.destructive : colors.warning;
  const textStrong = isCritical ? colors.destructive : colors.warningForeground;

  let title = '';
  let subtitle = '';

  if (urgent.length > 1) {
    title = `${toArabicDigits(urgent.length)} مواد محتاجة دفع الآن`;
    const names = urgent.map((u) => u.subject).join(' · ');
    const hasOnlyPerClass = urgent.every((u) => u.status === 'per_class_mode');
    subtitle = hasOnlyPerClass
      ? `${names} — حصص بالحصة غير مسجّل دفعها.`
      : isRenewal
        ? `${names} — بداية شهر جديد، ادفع في ميعاد كل درس.`
        : `${names} — راجع الحصص المستحقة أو المدفوعة بالحصة.`;
  } else if (isRenewal) {
    title = `شهر جديد! موعد دفع ${top.subject}`;
    subtitle = top.statusDetail;
  } else if (top.status === 'per_class_mode') {
    title = `${top.subject} (بالحصة) — ${top.statusHeadline}`;
    subtitle = 'المادة دي بنظام الدفع بالحصة كل مرة — اضغط لتسجيل الدفع.';
  } else if (top.status === 'pay_per_class') {
    title = `خلص شهر ${top.subject} (${toArabicDigits(top.countedClasses)}/${toArabicDigits(top.quota)}) — ادفع بالحصة`;
    subtitle = `باقي ${formatRelativeDays(top.daysUntilNextMonth)} على يوم ١ ${top.nextMonthName} وتدفع الشهر الجديد في ميعاده.`;
  } else if (almost.length > 1) {
    title = `${toArabicDigits(almost.length)} مواد قرّبت تخلص حصصها`;
    subtitle = `${almost.map((a) => a.subject).join(' · ')} — باقي حصة واحدة قبل نظام بالحصة.`;
  } else {
    title = `تنبيه: باقي حصة واحدة في ${top.subject}`;
    subtitle = top.statusDetail;
  }

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18).stiffness(180)}
      style={styles.wrap}
    >
      <ScalePressable
        haptic
        scaleTo={0.975}
        onPress={() => onPress(urgent.length === 1 || !isCritical ? top : undefined)}
      >
        <View style={[styles.card, { backgroundColor: bg, borderColor: border }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.accentStrip,
              { backgroundColor: accent },
              pulseBorderStyle,
            ]}
          />
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: colors.card }]}>
              <Feather
                name={isCritical ? 'alert-triangle' : 'clock'}
                size={18}
                color={accent}
              />
            </View>
            <View style={styles.copy}>
              <View style={styles.titleRow}>
                <PulseDot color={accent} size={6} active={isCritical} />
                <Text
                  style={[styles.title, { color: textStrong }]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
              </View>
              <Text
                style={[styles.subtitle, { color: colors.foreground }]}
                numberOfLines={2}
              >
                {subtitle}
              </Text>
            </View>
            <View style={[styles.chevronWrap, { backgroundColor: colors.card }]}>
              <Feather name="chevron-left" size={16} color={accent} />
            </View>
          </View>
        </View>
      </ScalePressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    paddingRight: 16,
    overflow: 'hidden',
  },
  accentStrip: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 4.5,
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 11,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
    textAlign: 'right',
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16.5,
    textAlign: 'right',
    opacity: 0.85,
  },
  chevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
