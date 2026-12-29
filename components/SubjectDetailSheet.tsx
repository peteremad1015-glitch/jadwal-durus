import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useColors } from '@/hooks/useColors';
import { SubjectPaymentSummary, TrackedOccurrence } from '@/lib/payments';
import {
  PaymentMode,
  QUOTA_PRESETS,
  formatDayDate,
  formatRelativeDays,
  formatTime,
  getDayName,
  toArabicDigits,
} from '@/lib/types';
import {
  AnimatedBottomSheet,
  PulseDot,
  ScalePressable,
  SegmentedQuotaBar,
} from './AnimatedPrimitives';

export function SubjectDetailSheet({
  visible,
  summary,
  bottomInset,
  onClose,
  onSetOccurrenceStatus,
  onToggleSinglePaid,
  onAdjustManual,
  onUpdateQuota,
  onUpdatePaymentMode,
  onPayMonthly,
  onStartEarlyCycle,
}: {
  visible: boolean;
  summary: SubjectPaymentSummary | null;
  bottomInset: number;
  onClose: () => void;
  onSetOccurrenceStatus: (
    subjectKey: string,
    occ: TrackedOccurrence,
    status: 'absent' | 'canceled' | null,
  ) => void;
  onToggleSinglePaid: (subjectKey: string, occ: TrackedOccurrence) => void;
  onAdjustManual: (subjectKey: string, delta: number) => void;
  onUpdateQuota: (subjectKey: string, quota: number) => void;
  onUpdatePaymentMode: (subjectKey: string, mode: PaymentMode) => void;
  onPayMonthly: (summary: SubjectPaymentSummary) => void;
  onStartEarlyCycle: (summary: SubjectPaymentSummary) => void;
}) {
  const colors = useColors();
  const [customQuota, setCustomQuota] = useState('4');

  useEffect(() => {
    if (summary) setCustomQuota(String(summary.quota));
  }, [summary]);

  if (!summary) {
    return (
      <AnimatedBottomSheet visible={false} onClose={onClose}>
        <View />
      </AnimatedBottomSheet>
    );
  }

  const toneMap = {
    lavender: { bg: colors.lavender, text: colors.primary },
    coral: { bg: colors.accent, text: colors.accentForeground },
    mint: { bg: colors.mint, text: colors.mintForeground },
    sky: { bg: colors.sky, text: colors.skyForeground },
    amber: { bg: colors.amber, text: colors.amberForeground },
  };
  const tone = toneMap[summary.color];
  const isPerClassMode = summary.paymentMode === 'per_class';
  const isCritical =
    summary.status === 'pay_per_class' ||
    summary.status === 'renewal_due' ||
    (isPerClassMode && summary.extrasUnpaid > 0);

  const statusColor = isCritical
    ? colors.destructive
    : summary.status === 'almost_due'
      ? colors.warning
      : isPerClassMode
        ? colors.skyForeground
        : summary.status === 'active'
          ? colors.primary
          : colors.mutedForeground;

  const statusSoft = isCritical
    ? colors.destructiveSoft
    : summary.status === 'almost_due'
      ? colors.warningSoft
      : isPerClassMode
        ? colors.sky
        : colors.primarySoft;

  return (
    <AnimatedBottomSheet
      visible={visible}
      onClose={onClose}
      paddingBottom={Math.max(bottomInset, 16)}
      maxHeight="92%"
    >
      <View style={styles.header}>
        <View style={styles.headerRight}>
          <View style={[styles.subjectIcon, { backgroundColor: tone.bg }]}>
            <Feather
              name={isPerClassMode ? 'dollar-sign' : 'book-open'}
              size={19}
              color={tone.text}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {summary.subject}
            </Text>
            <View style={styles.badgeRow}>
              <View style={[styles.statusBadge, { backgroundColor: statusSoft }]}>
                <PulseDot color={statusColor} size={4} active={isCritical} />
                <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                  {summary.statusLabel}
                </Text>
              </View>
              {!isPerClassMode && summary.isPaidThisMonth ? (
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: colors.successSoft },
                  ]}
                >
                  <Feather name="check" size={11} color={colors.success} />
                  <Text style={[styles.statusBadgeText, { color: colors.success }]}>
                    اشتراك مدفوع
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
        <ScalePressable
          haptic
          onPress={onClose}
          style={[
            styles.closeButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Feather name="x" size={19} color={colors.foreground} />
        </ScalePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Payment Mode Switcher: Monthly vs Per-Class */}
        {summary.status !== 'one_off_done' ? (
          <View
            style={[
              styles.sectionBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              نظام الدفع لهذه المادة
            </Text>
            <View style={{ flexDirection: 'row-reverse', gap: 9 }}>
              <ScalePressable
                testID="detail-mode-monthly"
                haptic
                onPress={() => onUpdatePaymentMode(summary.subjectKey, 'monthly')}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  paddingHorizontal: 10,
                  borderRadius: 15,
                  borderWidth: 1.5,
                  backgroundColor: !isPerClassMode ? colors.primarySoft : colors.muted,
                  borderColor: !isPerClassMode ? colors.primary : colors.border,
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Feather
                  name="calendar"
                  size={16}
                  color={!isPerClassMode ? colors.primary : colors.mutedForeground}
                />
                <Text
                  style={{
                    fontFamily: 'Inter_700Bold',
                    fontSize: 12.5,
                    color: !isPerClassMode ? colors.primary : colors.foreground,
                  }}
                >
                  بالشهر
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 9.5,
                    color: colors.mutedForeground,
                  }}
                >
                  عدد حصص ثم بالحصة
                </Text>
              </ScalePressable>

              <ScalePressable
                testID="detail-mode-per-class"
                haptic
                onPress={() => onUpdatePaymentMode(summary.subjectKey, 'per_class')}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  paddingHorizontal: 10,
                  borderRadius: 15,
                  borderWidth: 1.5,
                  backgroundColor: isPerClassMode ? colors.primarySoft : colors.muted,
                  borderColor: isPerClassMode ? colors.primary : colors.border,
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Feather
                  name="dollar-sign"
                  size={16}
                  color={isPerClassMode ? colors.primary : colors.mutedForeground}
                />
                <Text
                  style={{
                    fontFamily: 'Inter_700Bold',
                    fontSize: 12.5,
                    color: isPerClassMode ? colors.primary : colors.foreground,
                  }}
                >
                  بالحصة
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 9.5,
                    color: colors.mutedForeground,
                  }}
                >
                  كل حصة لوحدها
                </Text>
              </ScalePressable>
            </View>
          </View>
        ) : null}

        {/* Status Summary Card */}
        <View
          style={[
            styles.summaryBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {isPerClassMode ? (
            <>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={[styles.counterLabel, { color: colors.mutedForeground }]}>
                  ملخص حصص شهر {summary.currentMonthName} (بالحصة)
                </Text>
                <Text style={[styles.headline, { color: colors.foreground }]}>
                  {summary.statusHeadline}
                </Text>
              </View>
              <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.muted,
                    borderRadius: 14,
                    paddingVertical: 10,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 18,
                      color: colors.foreground,
                    }}
                  >
                    {toArabicDigits(summary.countedClasses)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10.5,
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
                    borderRadius: 14,
                    paddingVertical: 10,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 18,
                      color: colors.success,
                    }}
                  >
                    {toArabicDigits(summary.extrasPaid)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10.5,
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
                    borderRadius: 14,
                    paddingVertical: 10,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 18,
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
                      fontSize: 10.5,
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
              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                {summary.statusDetail}
              </Text>
            </>
          ) : (
            <>
              <View style={styles.counterRow}>
                <View style={{ alignItems: 'flex-end', flex: 1 }}>
                  <Text style={[styles.counterLabel, { color: colors.mutedForeground }]}>
                    عدد الحصص المحسوبة هذا الشهر
                  </Text>
                  <Text style={[styles.headline, { color: colors.foreground }]}>
                    {summary.statusHeadline}
                  </Text>
                </View>
                <View style={[styles.bigCountBadge, { backgroundColor: statusSoft }]}>
                  <Text style={[styles.bigCountNum, { color: statusColor }]}>
                    {toArabicDigits(summary.countedClasses)}/{toArabicDigits(summary.quota)}
                  </Text>
                </View>
              </View>

              <SegmentedQuotaBar
                quota={summary.quota}
                counted={summary.countedClasses}
                extrasCompleted={summary.extrasCompleted}
                status={summary.status}
                accentColor={tone.text}
              />

              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                {summary.statusDetail}
              </Text>

              {/* Manual Adjustment Row */}
              <View
                style={[
                  styles.adjustRow,
                  { backgroundColor: colors.muted, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.adjustTitle, { color: colors.foreground }]}>
                    تعديل يدوي للحصص
                  </Text>
                  <Text style={[styles.adjustHint, { color: colors.mutedForeground }]}>
                    {summary.cycle.manualAdjustment === 0
                      ? 'لو أخدت حصة تعويضية أو عاوز تضبط العدّاد'
                      : `تعديل حالي: ${summary.cycle.manualAdjustment > 0 ? '+' : ''}${toArabicDigits(summary.cycle.manualAdjustment)}`}
                  </Text>
                </View>
                <View style={styles.adjustControls}>
                  <ScalePressable
                    haptic
                    onPress={() => onAdjustManual(summary.subjectKey, -1)}
                    style={[styles.adjustBtn, { backgroundColor: colors.card }]}
                  >
                    <Feather name="minus" size={16} color={colors.foreground} />
                  </ScalePressable>
                  <Text style={[styles.adjustValue, { color: colors.foreground }]}>
                    {summary.cycle.manualAdjustment > 0
                      ? `+${toArabicDigits(summary.cycle.manualAdjustment)}`
                      : toArabicDigits(summary.cycle.manualAdjustment)}
                  </Text>
                  <ScalePressable
                    haptic
                    onPress={() => onAdjustManual(summary.subjectKey, 1)}
                    style={[styles.adjustBtn, { backgroundColor: colors.primary }]}
                  >
                    <Feather name="plus" size={16} color={colors.primaryForeground} />
                  </ScalePressable>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Next Month Info Card (monthly only) */}
        {summary.status !== 'one_off_done' && !isPerClassMode ? (
          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.isDark ? colors.border : 'rgba(100,82,220,0.18)',
              },
            ]}
          >
            <Feather name="calendar" size={17} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoTitle, { color: colors.primary }]}>
                موعد تجديد الشهر القادم: ١ {summary.nextMonthName}
              </Text>
              <Text style={[styles.infoSub, { color: colors.foreground }]}>
                باقي {formatRelativeDays(summary.daysUntilNextMonth)}
                {summary.nextMonthFirstLesson
                  ? ` · أول حصة في ${summary.nextMonthName}: ${formatDayDate(summary.nextMonthFirstLesson)}`
                  : ''}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Quota Settings (monthly only) */}
        {summary.status !== 'one_off_done' && !isPerClassMode ? (
          <View
            style={[
              styles.sectionBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              عدد الحصص في الباقة الشهرية
            </Text>
            <View style={styles.quotaRow}>
              {QUOTA_PRESETS.map((preset) => {
                const active = summary.quota === preset;
                return (
                  <ScalePressable
                    key={preset}
                    haptic
                    onPress={() => {
                      setCustomQuota(String(preset));
                      onUpdateQuota(summary.subjectKey, preset);
                    }}
                    style={[
                      styles.quotaChip,
                      {
                        backgroundColor: active ? colors.primary : colors.muted,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.quotaChipText,
                        { color: active ? colors.primaryForeground : colors.foreground },
                      ]}
                    >
                      {toArabicDigits(preset)}
                    </Text>
                  </ScalePressable>
                );
              })}
              <TextInput
                value={customQuota}
                keyboardType="number-pad"
                onChangeText={(val) => {
                  const digits = val.replace(/[^0-9]/g, '');
                  setCustomQuota(digits);
                }}
                onEndEditing={() => {
                  const parsed = Math.max(1, Math.min(31, Number(customQuota) || summary.quota));
                  setCustomQuota(String(parsed));
                  if (parsed !== summary.quota) {
                    onUpdateQuota(summary.subjectKey, parsed);
                  }
                }}
                placeholder="مخصص"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.quotaInput,
                  {
                    backgroundColor: colors.muted,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}

        {/* Monthly Sessions List */}
        {summary.occurrencesInCycleMonth.length > 0 ? (
          <View
            style={[
              styles.sectionBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.sessionsHead}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                حصص شهر {summary.currentMonthName}
              </Text>
              <Text style={[styles.sessionsHint, { color: colors.mutedForeground }]}>
                بتتحسب «حضرت» تلقائي
              </Text>
            </View>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 10.5,
                color: colors.mutedForeground,
                textAlign: 'right',
                marginTop: -4,
              }}
            >
              لو ما دستش حاجة بتتحسب حضرت — دوس بس «اتلغت» أو «غبت» لو ما أخدتهاش.
            </Text>
            <View style={styles.occurrencesList}>
              {summary.occurrencesInCycleMonth.map((occ) => (
                <OccurrenceRow
                  key={occ.key}
                  occ={occ}
                  quota={summary.quota}
                  perClassMode={isPerClassMode}
                  onSetStatus={(status) =>
                    onSetOccurrenceStatus(summary.subjectKey, occ, status)
                  }
                  onToggleSinglePaid={() => onToggleSinglePaid(summary.subjectKey, occ)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Primary Payment Actions (monthly only) */}
        {summary.status !== 'one_off_done' && !isPerClassMode ? (
          <View style={styles.actionsBox}>
            {summary.status === 'renewal_due' || !summary.isPaidThisMonth ? (
              <ScalePressable
                haptic
                onPress={() => onPayMonthly(summary)}
                style={{ borderRadius: 16, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={
                    summary.status === 'renewal_due'
                      ? [colors.coral, '#D94B57']
                      : [colors.primary, '#4F3EC7']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryAction}
                >
                  <Feather name="check-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryActionText}>
                    {summary.status === 'renewal_due'
                      ? `دفعت اشتراك شهر ${summary.currentMonthName} (${toArabicDigits(summary.quota)} حصص)`
                      : `تأكيد دفع اشتراك شهر ${summary.currentMonthName}`}
                  </Text>
                </LinearGradient>
              </ScalePressable>
            ) : null}

            {summary.status === 'pay_per_class' ? (
              <ScalePressable
                haptic
                onPress={() => onStartEarlyCycle(summary)}
                style={[
                  styles.secondaryAction,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Feather name="refresh-cw" size={15} color={colors.primary} />
                <Text style={[styles.secondaryActionText, { color: colors.primary }]}>
                  بدء باقة جديدة من الآن (تصفير العدّاد)
                </Text>
              </ScalePressable>
            ) : null}
          </View>
        ) : null}

        {/* Payment History */}
        {summary.cycle.history.length > 0 ? (
          <View
            style={[
              styles.sectionBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              سجل الدفع الأخير
            </Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {summary.cycle.history.slice(0, 5).map((entry) => (
                <View key={entry.id} style={styles.historyItem}>
                  <View
                    style={[
                      styles.historyDot,
                      {
                        backgroundColor:
                          entry.kind === 'single'
                            ? colors.coral
                            : entry.kind === 'early_reset'
                              ? colors.warning
                              : colors.success,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.historyNote, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {entry.note ??
                      (entry.kind === 'single' ? 'دفع حصة إضافية' : 'دفع اشتراك شهري')}
                  </Text>
                  <Text style={[styles.historyDate, { color: colors.mutedForeground }]}>
                    {formatDayDate(new Date(entry.date))}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </AnimatedBottomSheet>
  );
}

function OccurrenceRow({
  occ,
  quota,
  perClassMode,
  onSetStatus,
  onToggleSinglePaid,
}: {
  occ: TrackedOccurrence;
  quota: number;
  perClassMode: boolean;
  onSetStatus: (status: 'absent' | 'canceled' | null) => void;
  onToggleSinglePaid: () => void;
}) {
  const colors = useColors();

  const rowBg = occ.isCanceled
    ? colors.warningSoft
    : occ.isSkipped
      ? colors.muted
      : occ.isExtra
        ? occ.isSinglePaid
          ? colors.successSoft
          : colors.destructiveSoft
        : occ.isLastOfQuota
          ? colors.warningSoft
          : occ.isCounted
            ? colors.primarySoft
            : colors.background;

  const badgeText = occ.isCanceled
    ? 'الدرس اتلغى'
    : occ.isSkipped
      ? 'غبت'
      : perClassMode
        ? occ.isSinglePaid
          ? 'مدفوعة بالحصة'
          : occ.isCounted
            ? 'حضرت تلقائي · غير مدفوعة'
            : 'بالحصة (قادمة)'
        : occ.isExtra
          ? `بالحصة #${toArabicDigits(occ.extraNumber)}`
          : occ.isLastOfQuota
            ? `آخر حصة (${toArabicDigits(occ.ordinal ?? quota)}/${toArabicDigits(quota)})`
            : occ.ordinal !== null
              ? `حصة ${toArabicDigits(occ.ordinal)}${occ.isCounted ? ' · حضرت' : ''}`
              : 'مجدولة';

  const badgeColor = occ.isCanceled
    ? colors.warningForeground
    : occ.isSkipped
      ? colors.mutedForeground
      : occ.isExtra
        ? occ.isSinglePaid
          ? colors.success
          : colors.destructive
        : occ.isLastOfQuota
          ? colors.warningForeground
          : occ.isCounted
            ? colors.primary
            : colors.mutedForeground;

  return (
    <View
      style={[
        styles.occRow,
        {
          backgroundColor: rowBg,
          borderColor: occ.isCanceled ? colors.warningBorder : colors.border,
          opacity: occ.isSkipped ? 0.78 : 1,
        },
      ]}
    >
      <View style={styles.occMainTap}>
        <View
          style={[
            styles.occStatusCircle,
            {
              backgroundColor: occ.isCanceled
                ? colors.warning
                : occ.isSkipped
                  ? colors.card
                  : occ.isExtra
                    ? occ.isSinglePaid
                      ? colors.success
                      : colors.destructive
                    : occ.isCounted
                      ? colors.primary
                      : colors.card,
              borderColor:
                occ.isCounted || occ.isExtra || occ.isCanceled
                  ? 'transparent'
                  : colors.border,
            },
          ]}
        >
          <Feather
            name={
              occ.isCanceled
                ? 'slash'
                : occ.isSkipped
                  ? 'x'
                  : occ.isExtra
                    ? occ.isSinglePaid
                      ? 'check'
                      : 'dollar-sign'
                    : occ.isCounted
                      ? 'check'
                      : 'clock'
            }
            size={13}
            color={
              occ.isCanceled
                ? '#FFFFFF'
                : occ.isSkipped
                  ? colors.mutedForeground
                  : occ.isExtra || occ.isCounted
                    ? '#FFFFFF'
                    : colors.mutedForeground
            }
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.occDate,
              {
                color: colors.foreground,
                textDecorationLine: occ.isSkipped ? 'line-through' : 'none',
              },
            ]}
          >
            {getDayName(occ.lesson.day)} {formatDayDate(occ.start)}
          </Text>
          <Text style={[styles.occSub, { color: badgeColor }]}>
            {formatTime(occ.lesson.start)} · {badgeText}
          </Text>
        </View>
      </View>

      <View style={[styles.occActions, { gap: 5 }]}>
        {occ.isSkipped ? (
          <ScalePressable
            haptic
            onPress={() => onSetStatus(null)}
            style={[
              styles.occPillBtn,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.occPillBtnText, { color: colors.primary }]}>
              استرجاع
            </Text>
          </ScalePressable>
        ) : (
          <>
            {occ.isExtra ? (
              <ScalePressable
                haptic
                onPress={onToggleSinglePaid}
                style={[
                  styles.occPillBtn,
                  {
                    backgroundColor: occ.isSinglePaid
                      ? colors.success
                      : colors.destructive,
                  },
                ]}
              >
                <Text style={styles.occPillBtnText}>
                  {occ.isSinglePaid ? 'مدفوعة ✓' : 'ادفع'}
                </Text>
              </ScalePressable>
            ) : null}
            <ScalePressable
              haptic
              onPress={() => onSetStatus('canceled')}
              style={[
                styles.occPillBtn,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.warningBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.occPillBtnText,
                  { color: colors.warningForeground },
                ]}
              >
                اتلغت؟
              </Text>
            </ScalePressable>
            <ScalePressable
              haptic
              onPress={() => onSetStatus('absent')}
              style={[
                styles.occPillBtn,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.occPillBtnText,
                  { color: colors.mutedForeground },
                ]}
              >
                غبت؟
              </Text>
            </ScalePressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 14,
    gap: 10,
  },
  headerRight: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  subjectIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    textAlign: 'right',
  },
  badgeRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10.5,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 13,
  },
  summaryBox: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  counterRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  counterLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    textAlign: 'right',
  },
  headline: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
    textAlign: 'right',
    marginTop: 2,
  },
  bigCountBadge: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
  },
  bigCountNum: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
  },
  detailText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    lineHeight: 18,
    textAlign: 'right',
  },
  adjustRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 15,
    borderWidth: 1,
    gap: 10,
  },
  adjustTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    textAlign: 'right',
  },
  adjustHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10.5,
    textAlign: 'right',
    marginTop: 2,
  },
  adjustControls: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  adjustBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    minWidth: 22,
    textAlign: 'center',
  },
  infoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  infoTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
    textAlign: 'right',
  },
  infoSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    textAlign: 'right',
    marginTop: 2,
    opacity: 0.86,
  },
  sectionBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13.5,
    textAlign: 'right',
  },
  quotaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  quotaChip: {
    flex: 1,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quotaChipText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  quotaInput: {
    width: 64,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    textAlign: 'center',
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  sessionsHead: {
    flexDirection: 'row-reverse',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionsHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10.5,
  },
  occurrencesList: {
    gap: 8,
  },
  occRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 15,
    borderWidth: 1,
    gap: 8,
  },
  occMainTap: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  occStatusCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  occDate: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12.5,
    textAlign: 'right',
  },
  occSub: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10.5,
    textAlign: 'right',
    marginTop: 2,
  },
  occActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  occPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  occPillBtnText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  actionsBox: {
    gap: 9,
  },
  primaryAction: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  secondaryAction: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  historyItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  historyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  historyNote: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 11.5,
    textAlign: 'right',
  },
  historyDate: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10.5,
  },
});
