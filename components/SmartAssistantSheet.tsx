import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useColors } from '@/hooks/useColors';
import { SubjectPaymentSummary } from '@/lib/payments';
import {
  SmartInsight,
  WeeklyIntelligence,
  answerSmartQuery,
} from '@/lib/smartAssistant';
import { DayKey, Lesson, toArabicDigits } from '@/lib/types';
import { AnimatedBottomSheet, ScalePressable } from './AnimatedPrimitives';

const QUICK_QUESTIONS = [
  'إيه اللي عليه دفع؟',
  'فاضي امتى؟',
  'فيه تعارض؟',
  'بكرا إيه؟',
  'توقع الشهر',
  'ملخص',
];

export function SmartAssistantSheet({
  visible,
  onClose,
  bottomInset,
  intelligence,
  lessons,
  summaries,
  currentDate,
  onSelectDay,
  onOpenSubject,
}: {
  visible: boolean;
  onClose: () => void;
  bottomInset: number;
  intelligence: WeeklyIntelligence;
  lessons: Lesson[];
  summaries: SubjectPaymentSummary[];
  currentDate: Date;
  onSelectDay: (day: DayKey) => void;
  onOpenSubject: (subjectKey: string) => void;
}) {
  const colors = useColors();
  const [question, setQuestion] = useState('');
  const [lastAnswer, setLastAnswer] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);

  const ask = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setLastQuestion(clean);
    setLastAnswer(answerSmartQuery(clean, lessons, summaries, currentDate));
    setQuestion('');
  };

  const hours = Math.round((intelligence.totalWeeklyMinutes / 60) * 10) / 10;

  const toneColors = (tone: SmartInsight['tone']) => {
    switch (tone) {
      case 'danger':
        return { bg: colors.destructiveSoft, fg: colors.destructive, border: colors.destructiveBorder };
      case 'warning':
        return { bg: colors.warningSoft, fg: colors.warningForeground, border: colors.warningBorder };
      case 'sky':
        return { bg: colors.sky, fg: colors.skyForeground, border: colors.border };
      case 'success':
        return { bg: colors.successSoft, fg: colors.success, border: colors.successBorder };
      default:
        return { bg: colors.primarySoft, fg: colors.primary, border: colors.border };
    }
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
            colors={['#6452DC', '#9F5BE6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerIcon}
          >
            <Feather name="zap" size={19} color="#FFFFFF" />
          </LinearGradient>
          <View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              المساعد الذكي للجدول
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              تحليل ديناميكي فوري · شغّال أوفلاين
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
        keyboardShouldPersistTaps="handled"
      >
        {/* Interactive Smart Q&A Box */}
        <LinearGradient
          colors={[colors.heroStart, colors.heroMid, colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.askCard}
        >
          <Text style={styles.askTitle}>اسأل جدولك أي حاجة</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              onSubmitEditing={() => ask(question)}
              placeholder="مثال: إيه اللي عليه دفع؟ أو امتى الفيزياء؟"
              placeholderTextColor="rgba(255,255,255,0.5)"
              textAlign="right"
              style={styles.askInput}
            />
            <ScalePressable
              haptic
              onPress={() => ask(question)}
              style={styles.sendBtn}
            >
              <Feather name="arrow-up" size={18} color="#FFFFFF" />
            </ScalePressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickRow}
          >
            {QUICK_QUESTIONS.map((q) => (
              <ScalePressable
                key={q}
                haptic
                onPress={() => ask(q)}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>{q}</Text>
              </ScalePressable>
            ))}
          </ScrollView>

          {lastAnswer ? (
            <View style={styles.answerBox}>
              {lastQuestion ? (
                <Text style={styles.answerQuestion}>{lastQuestion}</Text>
              ) : null}
              <Text style={styles.answerText}>{lastAnswer}</Text>
            </View>
          ) : null}
        </LinearGradient>

        {/* Weekly Smart Summary Tiles */}
        <View style={styles.metricsRow}>
          <MetricTile
            label="حصص/أسبوع"
            value={toArabicDigits(intelligence.totalWeeklyClasses)}
            icon="calendar"
            color={colors.primary}
            bg={colors.primarySoft}
          />
          <MetricTile
            label="ساعات"
            value={toArabicDigits(hours)}
            icon="clock"
            color={colors.skyForeground}
            bg={colors.sky}
          />
          <MetricTile
            label="تعارضات"
            value={toArabicDigits(intelligence.conflicts.length)}
            icon={intelligence.conflicts.length > 0 ? 'alert-triangle' : 'check-circle'}
            color={
              intelligence.conflicts.length > 0
                ? colors.destructive
                : colors.success
            }
            bg={
              intelligence.conflicts.length > 0
                ? colors.destructiveSoft
                : colors.successSoft
            }
          />
        </View>

        {/* Dynamic Insights List */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            توصيات وتنبيهات ذكية
          </Text>
          <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>
            مبنية على جدولك الفعلي
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          {intelligence.insights.map((insight) => {
            const palette = toneColors(insight.tone);
            return (
              <ScalePressable
                key={insight.id}
                haptic
                disabled={!insight.targetDay && !insight.targetSubjectKey}
                onPress={() => {
                  if (insight.targetSubjectKey) {
                    onClose();
                    onOpenSubject(insight.targetSubjectKey);
                  } else if (insight.targetDay) {
                    onClose();
                    onSelectDay(insight.targetDay);
                  }
                }}
                style={[
                  styles.insightCard,
                  {
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={[styles.insightIcon, { backgroundColor: colors.card }]}>
                  <Feather name={insight.icon} size={16} color={palette.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.insightTitle, { color: palette.fg }]}>
                    {insight.title}
                  </Text>
                  <Text style={[styles.insightBody, { color: colors.foreground }]}>
                    {insight.body}
                  </Text>
                </View>
                {insight.actionLabel ? (
                  <View style={[styles.actionPill, { backgroundColor: colors.card }]}>
                    <Text style={[styles.actionPillText, { color: palette.fg }]}>
                      {insight.actionLabel}
                    </Text>
                  </View>
                ) : null}
              </ScalePressable>
            );
          })}
        </View>

        {/* Quota Forecast Card */}
        {intelligence.subjectsForecast.length > 0 ? (
          <View
            style={[
              styles.forecastCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              توقع نهاية الباقات الشهرية
            </Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {intelligence.subjectsForecast.map((f) => (
                <ScalePressable
                  key={f.subjectKey}
                  haptic
                  onPress={() => {
                    onClose();
                    onOpenSubject(f.subjectKey);
                  }}
                  style={styles.forecastItem}
                >
                  <View style={[styles.forecastDot, { backgroundColor: colors.primary }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.forecastSubject, { color: colors.foreground }]}>
                      {f.subject}
                    </Text>
                    <Text style={[styles.forecastMsg, { color: colors.mutedForeground }]}>
                      {f.message}
                    </Text>
                  </View>
                  <Feather name="chevron-left" size={14} color={colors.mutedForeground} />
                </ScalePressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </AnimatedBottomSheet>
  );
}

function MetricTile({
  label,
  value,
  icon,
  color,
  bg,
}: {
  label: string;
  value: string;
  icon: 'calendar' | 'clock' | 'alert-triangle' | 'check-circle';
  color: string;
  bg: string;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.metricTile,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={[styles.metricIcon, { backgroundColor: bg }]}>
        <Feather name={icon} size={14} color={color} />
      </View>
      <Text style={[styles.metricValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{label}</Text>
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
    fontSize: 11,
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
  askCard: {
    borderRadius: 22,
    padding: 16,
    gap: 11,
  },
  askTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
    textAlign: 'right',
  },
  inputRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  askInput: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 13,
    fontFamily: 'Inter_500Medium',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F27D6A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRow: {
    gap: 7,
  },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  quickChipText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  answerBox: {
    borderRadius: 15,
    backgroundColor: 'rgba(11, 16, 29, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 12,
    gap: 4,
  },
  answerQuestion: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    color: '#FFB3A4',
    textAlign: 'right',
  },
  answerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 19,
    color: '#FFFFFF',
    textAlign: 'right',
  },
  metricsRow: {
    flexDirection: 'row-reverse',
    gap: 9,
  },
  metricTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  metricIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
  },
  metricLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10,
  },
  sectionHead: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    textAlign: 'right',
  },
  sectionSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
  },
  insightCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  insightIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
    textAlign: 'right',
  },
  insightBody: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16.5,
    textAlign: 'right',
    marginTop: 2,
    opacity: 0.88,
  },
  actionPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  actionPillText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
  },
  forecastCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  forecastItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 3,
  },
  forecastDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  forecastSubject: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12.5,
    textAlign: 'right',
  },
  forecastMsg: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    textAlign: 'right',
    marginTop: 1,
  },
});
