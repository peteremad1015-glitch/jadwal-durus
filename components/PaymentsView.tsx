import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { SubjectPaymentSummary } from '@/lib/payments';
import {
  ARABIC_MONTHS,
  dayFromDate,
  formatDayDate,
  formatRelativeDays,
  getDayName,
  nextMonthStart,
  toArabicDigits,
} from '@/lib/types';
import {
  AnimatedProgressBar,
  FadeSlideCard,
  PulseDot,
  ScalePressable,
  SegmentedQuotaBar,
} from './AnimatedPrimitives';

export function PaymentsView({
  summaries,
  currentDate,
  onOpenDetail,
  onPayMonthly,
  onPayNextExtra,
}: {
  summaries: SubjectPaymentSummary[];
  currentDate: Date;
  onOpenDetail: (summary: SubjectPaymentSummary) => void;
  onPayMonthly: (summary: SubjectPaymentSummary) => void;
  onPayNextExtra: (summary: SubjectPaymentSummary) => void;
}) {
  const colors = useColors();

  const urgentCount = summaries.filter(
    (s) =>
      s.status === 'renewal_due' ||
      s.status === 'pay_per_class' ||
      (s.status === 'per_class_mode' && s.extrasUnpaid > 0),
  ).length;
  const almostCount = summaries.filter((s) => s.status === 'almost_due').length;
  const activeCount = summaries.filter(
    (s) =>
      s.status === 'active' ||
      (s.status === 'per_class_mode' && s.extrasUnpaid === 0),
  ).length;

  const currentMonthName = ARABIC_MONTHS[currentDate.getMonth()];
  const nextMonth = nextMonthStart(currentDate);
  const nextMonthName = ARABIC_MONTHS[nextMonth.getMonth()];
  const daysLeft = Math.max(
    1,
    Math.ceil(
      (nextMonth.getTime() -
        new Date(
          currentDate.getFullYear(),
          currentDate.getMonth(),
          currentDate.getDate(),
        ).getTime()) /
        (24 * 60 * 60 * 1000),
    ),
  );
  const totalDays = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0,
  ).getDate();
  const monthProgress = Math.min(1, Math.max(0, currentDate.getDate() / totalDays));

  return (
    <View style={styles.container}>
      {/* Stats Row */}
      <FadeSlideCard index={0}>
        <View style={styles.statsRow}>
          <StatTile
            label="محتاجة دفع"
            value={urgentCount}
            color={colors.destructive}
            softBg={colors.destructiveSoft}
            icon="alert-circle"
          />
          <StatTile
            label="قرّبت تخلص"
            value={almostCount}
            color={colors.warning}
            softBg={colors.warningSoft}
            icon="clock"
          />
          <StatTile
            label="منتظمة"
            value={activeCount}
            color={colors.success}
            softBg={colors.successSoft}
            icon="check-circle"
          />
        </View>
      </FadeSlideCard>

      {/* Month Countdown Banner */}
      <FadeSlideCard index={1}>
        <LinearGradient
          colors={[colors.heroStart, colors.heroMid, colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.countdownCard}
        >
          <View style={styles.countdownTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.countdownEyebrow}>
                دورة شهر {currentMonthName} · يوم {toArabicDigits(currentDate.getDate())} من{' '}
                {toArabicDigits(totalDays)}
              </Text>
              <Text style={styles.countdownTitle}>
                باقي {formatRelativeDays(daysLeft)} على يوم ١ {nextMonthName}
              </Text>
            </View>
            <View style={styles.daysBadge}>
              <Text style={styles.daysBadgeNum}>{toArabicDigits(daysLeft)}</Text>
              <Text style={styles.daysBadgeLabel}>
                {daysLeft >= 3 && daysLeft <= 10 ? 'أيام' : 'يوم'}
              </Text>
            </View>
          </View>
          <AnimatedProgressBar
            progress={monthProgress}
            color={colors.coral}
            trackColor="rgba(255,255,255,0.18)"
            height={7}
          />
          <Text style={styles.countdownRule}>
            الحساب بعدد الحصص مش بالتاريخ — لما تخلص حصصك تدفع بالحصة لحد يوم ١ {nextMonthName}، ثم تجدّد كل درس في ميعاده.
          </Text>
        </LinearGradient>
      </FadeSlideCard>

      {/* Section Title */}
      <View style={styles.sectionHeading}>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            حالة كل مادة
          </Text>
          <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
            اضغط على أي مادة لتعديل الحضور أو الدفع بالحصة
          </Text>
        </View>
        <View style={[styles.countPill, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.countPillText, { color: colors.primary }]}>
            {toArabicDigits(summaries.length)} مواد
          </Text>
        </View>
      </View>

      {/* Subject Cards */}
      <View style={styles.list}>
        {summaries.map((summary, idx) => (
          <SubjectPaymentCard
            key={summary.subjectKey}
            summary={summary}
            index={idx}
            onOpenDetail={() => onOpenDetail(summary)}
            onPayMonthly={() => onPayMonthly(summary)}
            onPayNextExtra={() => onPayNextExtra(summary)}
          />
        ))}
      </View>
    </View>
  );
}

function StatTile({
  label,
  value,
  color,
  softBg,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  softBg: string;
  icon: 'alert-circle' | 'clock' | 'check-circle';
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statTile,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={[styles.statIcon, { backgroundColor: softBg }]}>
        <Feather name={icon} size={15} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>
        {toArabicDigits(value)}
      </Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
    </View>
  );
}

function SubjectPaymentCard({
  summary,
  index,
  onOpenDetail,
  onPayMonthly,
  onPayNextExtra,
}: {
  summary: SubjectPaymentSummary;
  index: number;
  onOpenDetail: () => void;
  onPayMonthly: () => void;
  onPayNextExtra: () => void;
}) {
  const colors = useColors();
  const toneMap = {
    lavender: { bg: colors.lavender, text: colors.primary },
    coral: { bg: colors.accent, text: colors.accentForeground },
    mint: { bg: colors.mint, text: colors.mintForeground },
    sky: { bg: colors.sky, text: colors.skyForeground },
    amber: { bg: colors.amber, text: colors.amberForeground },
  };
  const tone = toneMap[summary.color];

  const isPerClassMode = summary.status === 'per_class_mode';
  const isCritical =
    summary.status === 'renewal_due' ||
    summary.status === 'pay_per_class' ||
    (isPerClassMode && summary.extrasUnpaid > 0);
  const isAlmost = summary.status === 'almost_due';

  const borderColor = isCritical
    ? colors.destructiveBorder
    : isAlmost
      ? colors.warningBorder
      : colors.border;

  const badgeBg = isCritical
    ? colors.destructiveSoft
    : isAlmost
      ? colors.warningSoft
      : isPerClassMode
        ? colors.sky
        : summary.isPaidThisMonth
          ? colors.successSoft
          : colors.primarySoft;

  const badgeColor = isCritical
    ? colors.destructive
    : isAlmost
      ? colors.warningForeground
      : isPerClassMode
        ? colors.skyForeground
        : summary.isPaidThisMonth
          ? colors.success
          : colors.primary;

  const firstUnpaidExtra = summary.allExtraOccurrences.find(
    (occ) => !occ.isSinglePaid && !occ.isSkipped,
  );

  return (
    <FadeSlideCard index={index + 2}>
      <ScalePressable
        haptic
        scaleTo={0.98}
        onPress={onOpenDetail}
        testID={`payment-card-${summary.subjectKey}`}
      >
        <View
          style={[
            styles.subjectCard,
            { backgroundColor: colors.card, borderColor },
          ]}
        >
          {/* Header Row */}
          <View style={styles.cardTop}>
            <View style={[styles.subjectIconBox, { backgroundColor: tone.bg }]}>
              <Feather
                name={isPerClassMode ? 'dollar-sign' : 'book-open'}
                size={18}
                color={tone.text}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.titleRow}>
                <Text
                  style={[styles.subjectTitle, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {summary.subject}
                </Text>
                <View style={[styles.statusPill, { backgroundColor: badgeBg }]}>
                  {isCritical ? (
                    <PulseDot color={badgeColor} size={4} active />
                  ) : null}
                  <Text style={[styles.statusPillText, { color: badgeColor }]}>
                    {summary.statusLabel}
                  </Text>
                </View>
              </View>
              <Text
                style={[styles.subjectMeta, { color: colors.mutedForeground }]}
                numberOfLines={1}
              >
                {summary.statusHeadline}
              </Text>
            </View>
            <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
          </View>

          {/* Segmented Class Slots (monthly) OR Per-Class Summary Chips */}
          {summary.status !== 'one_off_done' ? (
            isPerClassMode ? (
              <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.muted,
                    borderRadius: 12,
                    paddingVertical: 8,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 13.5,
                      color: colors.foreground,
                    }}
                  >
                    {toArabicDigits(summary.countedClasses)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10,
                      color: colors.mutedForeground,
                    }}
                  >
                    حضرت
                  </Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.successSoft,
                    borderRadius: 12,
                    paddingVertical: 8,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 13.5,
                      color: colors.success,
                    }}
                  >
                    {toArabicDigits(summary.extrasPaid)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10,
                      color: colors.success,
                    }}
                  >
                    مدفوعة
                  </Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    backgroundColor:
                      summary.extrasUnpaid > 0
                        ? colors.destructiveSoft
                        : colors.muted,
                    borderRadius: 12,
                    paddingVertical: 8,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 13.5,
                      color:
                        summary.extrasUnpaid > 0
                          ? colors.destructive
                          : colors.mutedForeground,
                    }}
                  >
                    {toArabicDigits(summary.extrasUnpaid)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10,
                      color:
                        summary.extrasUnpaid > 0
                          ? colors.destructive
                          : colors.mutedForeground,
                    }}
                  >
                    غير مدفوعة
                  </Text>
                </View>
              </View>
            ) : (
              <SegmentedQuotaBar
                quota={summary.quota}
                counted={summary.countedClasses}
                extrasCompleted={summary.extrasCompleted}
                status={summary.status}
                accentColor={tone.text}
              />
            )
          ) : null}

          {/* Detail Hint */}
          <Text style={[styles.detailCopy, { color: colors.mutedForeground }]}>
            {summary.statusDetail}
          </Text>

          {/* Next Month First Class Chip (monthly only) */}
          {summary.status !== 'one_off_done' &&
          !isPerClassMode &&
          summary.nextMonthFirstLesson ? (
            <View style={styles.footerInfoRow}>
              <Feather name="calendar" size={12} color={colors.primary} />
              <Text style={[styles.footerInfoText, { color: colors.mutedForeground }]}>
                أول حصة في {summary.nextMonthName}:{' '}
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold' }}>
                  {`${getDayName(dayFromDate(summary.nextMonthFirstLesson))} ${formatDayDate(summary.nextMonthFirstLesson)}`}
                </Text>
              </Text>
            </View>
          ) : null}

          {/* Action Buttons */}
          {summary.status === 'renewal_due' ? (
            <ScalePressable
              haptic
              onPress={onPayMonthly}
              style={{ borderRadius: 13, overflow: 'hidden' }}
            >
              <LinearGradient
                colors={[colors.coral, '#D94B57']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.cardActionBtn}
              >
                <Feather name="check-circle" size={15} color="#FFFFFF" />
                <Text style={styles.cardActionBtnText}>
                  دفعت اشتراك شهر {summary.currentMonthName} ({toArabicDigits(summary.quota)} حصص)
                </Text>
              </LinearGradient>
            </ScalePressable>
          ) : (summary.status === 'pay_per_class' || isPerClassMode) &&
            firstUnpaidExtra ? (
            <View style={styles.dualActions}>
              <ScalePressable
                haptic
                onPress={onPayNextExtra}
                style={[
                  styles.inlineAction,
                  {
                    backgroundColor: isCritical
                      ? colors.destructive
                      : colors.primary,
                    flex: 1,
                  },
                ]}
              >
                <Feather name="dollar-sign" size={14} color="#FFFFFF" />
                <Text style={styles.cardActionBtnText}>
                  دفعت حصة {formatDayDate(firstUnpaidExtra.start)}
                </Text>
              </ScalePressable>
              <ScalePressable
                haptic
                onPress={onOpenDetail}
                style={[
                  styles.inlineAction,
                  {
                    backgroundColor: colors.muted,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 14,
                  },
                ]}
              >
                <Text
                  style={[styles.secondaryBtnText, { color: colors.foreground }]}
                >
                  التفاصيل
                </Text>
              </ScalePressable>
            </View>
          ) : summary.status !== 'one_off_done' &&
            !isPerClassMode &&
            !summary.isPaidThisMonth ? (
            <ScalePressable
              haptic
              onPress={onPayMonthly}
              style={[
                styles.inlineAction,
                {
                  backgroundColor: isAlmost
                    ? colors.warningSoft
                    : colors.secondary,
                  borderWidth: 1,
                  borderColor: isAlmost
                    ? colors.warningBorder
                    : 'transparent',
                },
              ]}
            >
              <Feather
                name="check"
                size={14}
                color={isAlmost ? colors.warningForeground : colors.secondaryForeground}
              />
              <Text
                style={[
                  styles.secondaryBtnText,
                  {
                    color: isAlmost
                      ? colors.warningForeground
                      : colors.secondaryForeground,
                  },
                ]}
              >
                تأكيد دفع اشتراك شهر {summary.currentMonthName}
              </Text>
            </ScalePressable>
          ) : null}
        </View>
      </ScalePressable>
    </FadeSlideCard>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  statsRow: {
    flexDirection: 'row-reverse',
    gap: 9,
  },
  statTile: {
    flex: 1,
    borderRadius: 19,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 5,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    lineHeight: 24,
  },
  statLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10.5,
  },
  countdownCard: {
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  countdownTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  countdownEyebrow: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'right',
    marginBottom: 3,
  },
  countdownTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    color: '#FFFFFF',
    textAlign: 'right',
  },
  daysBadge: {
    minWidth: 52,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
  },
  daysBadgeNum: {
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
    lineHeight: 22,
  },
  daysBadgeLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10,
    color: 'rgba(255,255,255,0.78)',
  },
  countdownRule: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 17,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'right',
  },
  sectionHeading: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
    textAlign: 'right',
  },
  sectionHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    textAlign: 'right',
    marginTop: 2,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  countPillText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
  },
  list: {
    gap: 12,
  },
  subjectCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 11,
  },
  subjectIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subjectTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15.5,
    textAlign: 'right',
    flexShrink: 1,
  },
  statusPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
  },
  subjectMeta: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11.5,
    textAlign: 'right',
    marginTop: 3,
  },
  detailCopy: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16.5,
    textAlign: 'right',
  },
  footerInfoRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  footerInfoText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    textAlign: 'right',
  },
  dualActions: {
    flexDirection: 'row-reverse',
    gap: 8,
  },
  cardActionBtn: {
    minHeight: 41,
    borderRadius: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  inlineAction: {
    minHeight: 40,
    borderRadius: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  cardActionBtnText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  secondaryBtnText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11.5,
  },
});
