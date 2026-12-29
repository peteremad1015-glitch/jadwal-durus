import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useColors } from '@/hooks/useColors';
import { ScheduledNotificationPreview } from '@/lib/notifications';
import { SubjectPaymentSummary } from '@/lib/payments';
import {
  NotificationPreferences,
  dayFromDate,
  formatDayDate,
  formatTime,
  getDayName,
  toArabicDigits,
} from '@/lib/types';
import { AnimatedBottomSheet, PulseDot, ScalePressable } from './AnimatedPrimitives';

const WAKE_OPTIONS = [0, 15, 30, 45, 60];

export function NotificationsSheet({
  visible,
  onClose,
  bottomInset,
  isGranted,
  busy,
  prefs,
  previews,
  urgentSummaries,
  onEnableNotifications,
  onSendTest,
  onUpdatePrefs,
  onOpenSubject,
}: {
  visible: boolean;
  onClose: () => void;
  bottomInset: number;
  isGranted: boolean;
  busy: boolean;
  prefs: NotificationPreferences;
  previews: ScheduledNotificationPreview[];
  urgentSummaries: SubjectPaymentSummary[];
  onEnableNotifications: () => void;
  onSendTest: () => void;
  onUpdatePrefs: (patch: Partial<NotificationPreferences>) => void;
  onOpenSubject: (subjectKey: string) => void;
}) {
  const colors = useColors();

  const iconForKind = (
    kind: ScheduledNotificationPreview['kind'],
  ): 'moon' | 'sunrise' | 'alert-triangle' | 'dollar-sign' | 'calendar' | 'bell' => {
    switch (kind) {
      case 'tomorrow':
        return 'moon';
      case 'wake-up':
        return 'sunrise';
      case 'quota-reached':
        return 'alert-triangle';
      case 'extra-class':
        return 'dollar-sign';
      case 'subject-renewal-due':
      case 'monthly-tuition-due':
        return 'calendar';
      default:
        return 'bell';
    }
  };

  const formatNotifDate = (date: Date) => {
    const h = date.getHours();
    const m = date.getMinutes();
    const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return `${getDayName(dayFromDate(date))} ${formatDayDate(date)} · ${formatTime(hhmm)}`;
  };

  return (
    <AnimatedBottomSheet
      visible={visible}
      onClose={onClose}
      paddingBottom={Math.max(bottomInset, 16)}
      maxHeight="92%"
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRight}>
          <LinearGradient
            colors={[colors.primary, '#4F3EC7']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerIcon}
          >
            <Feather name="bell" size={19} color="#FFFFFF" />
          </LinearGradient>
          <View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              الإشعارات والتنبيهات
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {toArabicDigits(previews.length)} تنبيه قادم مجدول
            </Text>
          </View>
        </View>
        <ScalePressable
          haptic
          onPress={onClose}
          style={[
            styles.closeBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Feather name="x" size={19} color={colors.foreground} />
        </ScalePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Banner */}
        <LinearGradient
          colors={
            isGranted
              ? [colors.success, '#167D5E']
              : [colors.heroStart, colors.heroEnd]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.statusCard}
        >
          <View style={styles.statusRow}>
            <View style={styles.statusIconBox}>
              <Feather
                name={isGranted ? 'check-circle' : 'bell-off'}
                size={20}
                color="#FFFFFF"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.statusTitle}>
                {isGranted ? 'التنبيهات شغّالة على هاتفك' : 'فعّل التنبيهات عشان ما تنساش'}
              </Text>
              <Text style={styles.statusDesc}>
                {isGranted
                  ? 'الأيقونة المخصّصة هتظهر في شريط الإشعارات باللون البنفسجي مع كل درس وحصة.'
                  : Platform.OS === 'web'
                    ? 'معاينة الويب للعرض فقط — الإشعارات بتشتغل فعليًا في تطبيق أندرويد.'
                    : 'اسمح بالإشعارات عشان التطبيق يصحيك قبل الدرس وينبّهك بمصاريف الشهر.'}
              </Text>
            </View>
          </View>
          <View style={styles.statusActions}>
            <ScalePressable
              haptic
              disabled={busy}
              onPress={onEnableNotifications}
              style={[styles.statusBtnPrimary, { opacity: busy ? 0.65 : 1 }]}
            >
              <Feather
                name={isGranted ? 'refresh-cw' : 'bell'}
                size={14}
                color="#141B2D"
              />
              <Text style={styles.statusBtnPrimaryText}>
                {isGranted ? 'إعادة جدولة التنبيهات' : 'تفعيل التنبيهات الآن'}
              </Text>
            </ScalePressable>
            {isGranted ? (
              <ScalePressable
                haptic
                onPress={onSendTest}
                style={styles.statusBtnGhost}
              >
                <Feather name="send" size={14} color="#FFFFFF" />
                <Text style={styles.statusBtnGhostText}>جرّب إشعار</Text>
              </ScalePressable>
            ) : null}
          </View>
        </LinearGradient>

        {/* Active Payment Alerts */}
        {urgentSummaries.length > 0 ? (
          <View
            style={[
              styles.cardBox,
              {
                backgroundColor: colors.destructiveSoft,
                borderColor: colors.destructiveBorder,
              },
            ]}
          >
            <View style={styles.cardTitleRow}>
              <PulseDot color={colors.destructive} size={5} active />
              <Text style={[styles.cardTitle, { color: colors.destructive }]}>
                تنبيهات حالية محتاجة انتباهك ({toArabicDigits(urgentSummaries.length)})
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              {urgentSummaries.map((s) => (
                <ScalePressable
                  key={s.subjectKey}
                  haptic
                  onPress={() => {
                    onClose();
                    onOpenSubject(s.subjectKey);
                  }}
                  style={[
                    styles.alertItem,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Feather name="alert-circle" size={15} color={colors.destructive} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.alertTitle, { color: colors.foreground }]}>
                      {s.subject} · {s.statusLabel}
                    </Text>
                    <Text style={[styles.alertBody, { color: colors.mutedForeground }]}>
                      {s.statusHeadline}
                    </Text>
                  </View>
                  <Feather name="chevron-left" size={15} color={colors.mutedForeground} />
                </ScalePressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* Notification Preferences */}
        <View
          style={[
            styles.cardBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            تخصيص التنبيهات
          </Text>

          <PrefToggleRow
            icon="moon"
            label="تذكير بالليل (١١:٠٠ م)"
            sub="يفكّرك بدروس بكرا وحالة الدفع"
            value={prefs.nightBeforeEnabled}
            onChange={(v) => onUpdatePrefs({ nightBeforeEnabled: v })}
          />

          <View style={styles.wakeBlock}>
            <View style={styles.wakeHead}>
              <Feather name="sunrise" size={16} color={colors.primary} />
              <Text style={[styles.prefLabel, { color: colors.foreground }]}>
                منبّه الاستيقاظ قبل الدرس
              </Text>
            </View>
            <View style={styles.wakeChips}>
              {WAKE_OPTIONS.map((mins) => {
                const active = prefs.wakeUpMinutesBefore === mins;
                return (
                  <ScalePressable
                    key={mins}
                    haptic
                    onPress={() => onUpdatePrefs({ wakeUpMinutesBefore: mins })}
                    style={[
                      styles.wakeChip,
                      {
                        backgroundColor: active ? colors.primary : colors.muted,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.wakeChipText,
                        { color: active ? colors.primaryForeground : colors.foreground },
                      ]}
                    >
                      {mins === 0 ? 'مغلق' : `${toArabicDigits(mins)} د`}
                    </Text>
                  </ScalePressable>
                );
              })}
            </View>
          </View>

          <PrefToggleRow
            icon="dollar-sign"
            label="تنبيهات الحصص والدفع بالحصة"
            sub="لما تخلص الباقة أو قبل الحصص الإضافية"
            value={prefs.paymentAlertsEnabled}
            onChange={(v) => onUpdatePrefs({ paymentAlertsEnabled: v })}
          />

          <PrefToggleRow
            icon="calendar"
            label="تذكير يوم ١ من الشهر الجديد"
            sub="تجديد كل مادة في ميعاد أول درس"
            value={prefs.dayOneReminderEnabled}
            onChange={(v) => onUpdatePrefs({ dayOneReminderEnabled: v })}
          />
        </View>

        {/* Upcoming Scheduled Notifications Preview */}
        <View
          style={[
            styles.cardBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.previewHead}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              التنبيهات القادمة المجدولة
            </Text>
            <View style={[styles.countPill, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.countPillText, { color: colors.primary }]}>
                {toArabicDigits(Math.min(previews.length, 15))}
              </Text>
            </View>
          </View>

          {previews.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              مفيش تنبيهات مجدولة حاليًا — فعّل خيارات التذكير فوق أو أضف درسًا.
            </Text>
          ) : (
            <View style={{ gap: 9 }}>
              {previews.slice(0, 15).map((item) => {
                const accent =
                  item.urgency === 'danger'
                    ? colors.destructive
                    : item.urgency === 'warning'
                      ? colors.warning
                      : colors.primary;
                const soft =
                  item.urgency === 'danger'
                    ? colors.destructiveSoft
                    : item.urgency === 'warning'
                      ? colors.warningSoft
                      : colors.primarySoft;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.notifRow,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    <View style={[styles.notifIcon, { backgroundColor: soft }]}>
                      <Feather name={iconForKind(item.kind)} size={15} color={accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.notifTitle, { color: colors.foreground }]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[styles.notifBody, { color: colors.mutedForeground }]}
                        numberOfLines={2}
                      >
                        {item.body}
                      </Text>
                      <Text style={[styles.notifTime, { color: accent }]}>
                        {formatNotifDate(item.date)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </AnimatedBottomSheet>
  );
}

function PrefToggleRow({
  icon,
  label,
  sub,
  value,
  onChange,
}: {
  icon: 'moon' | 'dollar-sign' | 'calendar';
  label: string;
  sub: string;
  value: boolean;
  onChange: (val: boolean) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.prefRow}>
      <View style={[styles.prefIconBox, { backgroundColor: colors.primarySoft }]}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.prefLabel, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.prefSub, { color: colors.mutedForeground }]}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.muted, true: colors.primary }}
        thumbColor="#FFFFFF"
      />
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
  },
  headerRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 11,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 19,
    textAlign: 'right',
  },
  subtitle: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11.5,
    textAlign: 'right',
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 13,
  },
  statusCard: {
    borderRadius: 22,
    padding: 16,
    gap: 13,
  },
  statusRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 11,
  },
  statusIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
    textAlign: 'right',
  },
  statusDesc: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16.5,
    color: 'rgba(255,255,255,0.84)',
    textAlign: 'right',
    marginTop: 2,
  },
  statusActions: {
    flexDirection: 'row-reverse',
    gap: 8,
  },
  statusBtnPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  statusBtnPrimaryText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11.5,
    color: '#141B2D',
  },
  statusBtnGhost: {
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.18)',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  statusBtnGhostText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  cardBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  cardTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  cardTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13.5,
    textAlign: 'right',
  },
  alertItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 9,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  alertTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    textAlign: 'right',
  },
  alertBody: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10.5,
    textAlign: 'right',
    marginTop: 1,
  },
  prefRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  prefIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12.5,
    textAlign: 'right',
  },
  prefSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10.5,
    textAlign: 'right',
    marginTop: 1,
  },
  wakeBlock: {
    gap: 8,
    paddingVertical: 4,
  },
  wakeHead: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
  },
  wakeChips: {
    flexDirection: 'row-reverse',
    gap: 6,
  },
  wakeChip: {
    flex: 1,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wakeChipText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
  },
  previewHead: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countPillText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
  },
  emptyText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 14,
  },
  notifRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 15,
    borderWidth: 1,
  },
  notifIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  notifTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    textAlign: 'right',
  },
  notifBody: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'right',
    marginTop: 2,
  },
  notifTime: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10.5,
    textAlign: 'right',
    marginTop: 5,
  },
});
