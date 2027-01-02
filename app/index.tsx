import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedBellButton } from '@/components/AnimatedBellButton';
import { AnimatedIntro } from '@/components/AnimatedIntro';
import {
  AnimatedBottomSheet,
  FadeSlideCard,
  FloatingOrb,
  PulseDot,
  ScalePressable,
} from '@/components/AnimatedPrimitives';
import { AppTab, FloatingTabBar } from '@/components/FloatingTabBar';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { NotificationsSheet } from '@/components/NotificationsSheet';
import { PaymentAlertBanner } from '@/components/PaymentAlertBanner';
import { PaymentsView } from '@/components/PaymentsView';
import { SmartAssistantSheet } from '@/components/SmartAssistantSheet';
import { SubjectDetailSheet } from '@/components/SubjectDetailSheet';
import { useColors, useThemeMode } from '@/hooks/useColors';
import {
  buildScheduledNotificationPreviews,
  ensureNotificationChannel,
  scheduleLessonReminders,
  sendTestNotification,
} from '@/lib/notifications';
import {
  SubjectPaymentSummary,
  TrackedOccurrence,
  buildAllSubjectSummaries,
  createDefaultCycle,
  getLessonBadgeForDate,
  migrateLegacyPayments,
} from '@/lib/payments';
import {
  buildWeeklyIntelligence,
  getHeroDayLessons,
} from '@/lib/smartAssistant';
import {
  ARABIC_MONTHS,
  COLORS,
  DAY_NUMBER_FOR_KEY,
  DAYS,
  DEFAULT_NOTIFICATION_PREFS,
  DayKey,
  INITIAL_LESSONS,
  LEGACY_PAYMENTS_STORAGE_KEY,
  LegacySubjectPayments,
  Lesson,
  LessonForm,
  NOTIFICATION_PREFS_KEY,
  NotificationPreferences,
  PAYMENT_CYCLES_STORAGE_KEY,
  PaymentMode,
  QUOTA_PRESETS,
  STORAGE_KEY,
  SubjectCycle,
  SubjectCyclesMap,
  dateKey,
  dayFromDate,
  emptyForm,
  formatDayDate,
  formatSpecialDate,
  formatTime,
  getDateForDay,
  getDayName,
  isoDateKey,
  makeDateWithTime,
  monthKey,
  normalizeSubject,
  specialDateToDate,
  startOfDay,
  startOfMonth,
  timeToMinutes,
  toArabicDigits,
} from '@/lib/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type LessonPreview = {
  lesson: Lesson;
  occurrence: Date;
  status: 'active' | 'upcoming';
};

const confirmAction = (
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
  destructive = false,
) => {
  if (Platform.OS === 'web') {
    const ok =
      typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : true;
    if (ok) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'إلغاء', style: 'cancel' },
    {
      text: confirmLabel,
      style: destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
};

const showMessage = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    Alert.alert(title, message);
    return;
  }
  Alert.alert(title, message);
};

const getNextLessonPreview = (lessons: Lesson[], now: Date): LessonPreview | null => {
  const currentDay = dayFromDate(now);
  const todayLessons = lessons
    .filter(
      (lesson) =>
        lesson.day === currentDay &&
        (!lesson.specialDate || lesson.specialDate === isoDateKey(now)),
    )
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  for (const lesson of todayLessons) {
    const start = makeDateWithTime(now, lesson.start);
    const end = makeDateWithTime(now, lesson.end);
    if (start <= now && now < end) {
      return { lesson, occurrence: start, status: 'active' };
    }
  }

  const laterToday = todayLessons.find(
    (lesson) => makeDateWithTime(now, lesson.start) > now,
  );
  if (laterToday) {
    return {
      lesson: laterToday,
      occurrence: makeDateWithTime(now, laterToday.start),
      status: 'upcoming',
    };
  }

  const until = new Date(now);
  until.setDate(now.getDate() + 14);
  const candidates: { lesson: Lesson; occurrence: Date }[] = [];

  for (const lesson of lessons) {
    if (lesson.specialDate) {
      const start = specialDateToDate(lesson.specialDate, lesson.start);
      if (start > now && start <= until) candidates.push({ lesson, occurrence: start });
      continue;
    }
    for (let offset = 1; offset <= 14; offset += 1) {
      const candidateDay = startOfDay(now);
      candidateDay.setDate(candidateDay.getDate() + offset);
      if (candidateDay.getDay() === DAY_NUMBER_FOR_KEY[lesson.day]) {
        const candidate = makeDateWithTime(candidateDay, lesson.start);
        if (candidate > now && candidate <= until) {
          candidates.push({ lesson, occurrence: candidate });
          break;
        }
      }
    }
  }

  const upcoming = candidates.sort(
    (a, b) => a.occurrence.getTime() - b.occurrence.getTime(),
  )[0];
  return upcoming ? { ...upcoming, status: 'upcoming' } : null;
};

const getPreviewLabel = (preview: LessonPreview, now: Date) => {
  if (preview.status === 'active') return 'الدرس شغّال الآن';
  const daysAway = Math.round(
    (startOfDay(preview.occurrence).getTime() - startOfDay(now).getTime()) /
      (24 * 60 * 60 * 1000),
  );
  if (daysAway === 1) return 'درس بكرا';
  if (daysAway === 0) return 'درس النهارده';
  if (daysAway === 2) return 'بعد بكرا';
  return `بعد ${toArabicDigits(daysAway)} أيام`;
};

const getCountdownText = (preview: LessonPreview, now: Date) => {
  if (preview.status === 'active') return 'مباشر الآن';
  const diffMin = Math.max(
    1,
    Math.round((preview.occurrence.getTime() - now.getTime()) / 60000),
  );
  if (diffMin < 60) return `يبدأ خلال ${toArabicDigits(diffMin)} د`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `بعد ${toArabicDigits(hours)} س`;
  const days = Math.floor(hours / 24);
  return `بعد ${toArabicDigits(days)} يوم`;
};

type ToastState = {
  text: string;
  tone: 'success' | 'info' | 'warning';
} | null;

export default function HomeScreen() {
  const colors = useColors();
  const { scheme, cycleTheme } = useThemeMode();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [lessons, setLessons] = useState<Lesson[]>(INITIAL_LESSONS);
  const [cycles, setCycles] = useState<SubjectCyclesMap>({});
  const [selectedDay, setSelectedDay] = useState<DayKey>(dayFromDate());
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [isLoaded, setIsLoaded] = useState(false);

  const [isEditorVisible, setIsEditorVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [form, setForm] = useState<LessonForm>(emptyForm(selectedDay));

  const [detailSubjectKey, setDetailSubjectKey] = useState<string | null>(null);

  const [notificationPermission, setNotificationPermission] =
    useState<Notifications.NotificationPermissionsStatus | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS,
  );
  const [isNotifSheetOpen, setIsNotifSheetOpen] = useState(false);
  const [isAiSheetOpen, setIsAiSheetOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [toast, setToast] = useState<ToastState>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPhoneDate = useRef(dateKey(new Date()));
  const didMountLessons = useRef(false);
  const didMountCycles = useRef(false);
  const didMountPrefs = useRef(false);
  const lastScheduleSig = useRef<string | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'warning' = 'success') => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ text, tone });
      toastTimer.current = setTimeout(() => setToast(null), 2600);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  // Load all persisted stores in ONE parallel native bridge call (multiGet)
  useEffect(() => {
    const loadData = async () => {
      try {
        const entries = await AsyncStorage.multiGet([
          STORAGE_KEY,
          PAYMENT_CYCLES_STORAGE_KEY,
          LEGACY_PAYMENTS_STORAGE_KEY,
          NOTIFICATION_PREFS_KEY,
        ]);
        const savedLessons = entries[0]?.[1];
        const savedCycles = entries[1]?.[1];
        const legacyRaw = entries[2]?.[1];
        const savedNotifPrefs = entries[3]?.[1];

        if (savedLessons) {
          const parsed = JSON.parse(savedLessons) as Lesson[];
          setLessons(
            parsed.map((lesson) => ({
              ...lesson,
              monthlyClasses: Math.max(1, lesson.monthlyClasses ?? 4),
              paymentMode: lesson.paymentMode === 'per_class' ? 'per_class' : 'monthly',
            })),
          );
        }

        if (savedCycles) {
          setCycles(JSON.parse(savedCycles) as SubjectCyclesMap);
        } else if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw) as LegacySubjectPayments;
          setCycles(migrateLegacyPayments(legacy, new Date()));
        }

        if (savedNotifPrefs) {
          setNotifPrefs({
            ...DEFAULT_NOTIFICATION_PREFS,
            ...(JSON.parse(savedNotifPrefs) as Partial<NotificationPreferences>),
          });
        }
      } catch {
        setLessons(INITIAL_LESSONS);
      } finally {
        setIsLoaded(true);
      }
    };
    void loadData();
  }, []);

  // Targeted persistence effects — avoid re-writing unchanged keys or echoing initial hydration
  useEffect(() => {
    if (!isLoaded) return;
    if (!didMountLessons.current) {
      didMountLessons.current = true;
      return;
    }
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lessons));
  }, [isLoaded, lessons]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!didMountCycles.current) {
      didMountCycles.current = true;
      return;
    }
    void AsyncStorage.setItem(PAYMENT_CYCLES_STORAGE_KEY, JSON.stringify(cycles));
  }, [isLoaded, cycles]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!didMountPrefs.current) {
      didMountPrefs.current = true;
      return;
    }
    void AsyncStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(notifPrefs));
  }, [isLoaded, notifPrefs]);

  // Check notification permissions on native (non-blocking)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          await ensureNotificationChannel();
          const permission = await Notifications.getPermissionsAsync();
          setNotificationPermission(permission);
        } catch {
          setNotificationPermission(null);
        }
      })();
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  // Keep clock and current phone date in sync
  useEffect(() => {
    const syncPhoneDay = () => {
      const nextDate = new Date();
      setCurrentDate(nextDate);
      const nextKey = dateKey(nextDate);
      if (lastPhoneDate.current !== nextKey) {
        lastPhoneDate.current = nextKey;
        setSelectedDay(dayFromDate(nextDate));
      }
    };
    const interval = setInterval(syncPhoneDay, 60 * 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncPhoneDay();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  const currentMonthKey = monthKey(currentDate);

  // Defer & fingerprint notification rescheduling so startup/animations stay buttery smooth
  useEffect(() => {
    if (!isLoaded || Platform.OS === 'web' || !notificationPermission?.granted) {
      return;
    }
    const sig = `${currentMonthKey}|${JSON.stringify(lessons)}|${JSON.stringify(cycles)}|${JSON.stringify(notifPrefs)}`;
    if (lastScheduleSig.current === sig) return;
    const timer = setTimeout(() => {
      lastScheduleSig.current = sig;
      void scheduleLessonReminders(lessons, cycles, notifPrefs);
    }, 1100);
    return () => clearTimeout(timer);
  }, [isLoaded, lessons, cycles, notifPrefs, currentMonthKey, notificationPermission?.granted]);

  const summaries = useMemo(
    () => buildAllSubjectSummaries(lessons, cycles, currentDate),
    [lessons, cycles, currentDate],
  );

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [s.subjectKey, s])),
    [summaries],
  );

  const urgentSummaries = useMemo(
    () =>
      summaries.filter(
        (s) =>
          s.status === 'renewal_due' ||
          s.status === 'pay_per_class' ||
          (s.status === 'per_class_mode' && s.extrasUnpaid > 0),
      ),
    [summaries],
  );

  const alertCount = urgentSummaries.length;

  const overridesBySubject = useMemo(() => {
    const map: Record<string, Record<string, string>> = {};
    for (const [k, c] of Object.entries(cycles)) {
      map[k] = c.sessionOverrides;
    }
    return map;
  }, [cycles]);

  const heroDayGroup = useMemo(
    () => getHeroDayLessons(lessons, overridesBySubject, currentDate),
    [lessons, overridesBySubject, currentDate],
  );

  const intelligence = useMemo(
    () => buildWeeklyIntelligence(lessons, summaries, currentDate),
    [lessons, summaries, currentDate],
  );

  // Lazy-compute scheduled notification list only when the Notifications Center sheet is open
  const notificationPreviews = useMemo(
    () =>
      isNotifSheetOpen
        ? buildScheduledNotificationPreviews(lessons, cycles, notifPrefs, currentDate)
        : [],
    [isNotifSheetOpen, lessons, cycles, notifPrefs, currentDate],
  );

  const selectedDetailSummary = detailSubjectKey
    ? summaryMap.get(detailSubjectKey) ?? null
    : null;

  const selectedDayDate = useMemo(
    () => getDateForDay(currentDate, selectedDay),
    [currentDate, selectedDay],
  );

  const selectedDayLessons = useMemo(
    () =>
      lessons
        .filter((lesson) => lesson.day === selectedDay)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [lessons, selectedDay],
  );

  const today = DAYS.find((day) => day.key === selectedDay) ?? DAYS[0];
  const isTodaySelected = selectedDay === dayFromDate(currentDate);
  const nextLessonPreview = useMemo(
    () => getNextLessonPreview(lessons, currentDate),
    [lessons, currentDate],
  );

  const nextLessonBadge = useMemo(() => {
    if (!nextLessonPreview) return null;
    const summary = summaryMap.get(normalizeSubject(nextLessonPreview.lesson.title));
    return getLessonBadgeForDate(
      summary,
      nextLessonPreview.lesson,
      nextLessonPreview.occurrence,
      currentDate,
    );
  }, [nextLessonPreview, summaryMap, currentDate]);

  const hapticLight = () => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const hapticSuccess = () => {
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  // Cycle mutation helper
  const updateSubjectCycle = useCallback(
    (subjectKey: string, updater: (prev: SubjectCycle) => SubjectCycle) => {
      setCycles((current) => {
        const prev = current[subjectKey] ?? createDefaultCycle(new Date());
        return {
          ...current,
          [subjectKey]: updater(prev),
        };
      });
    },
    [],
  );

  const handlePayMonthly = (summary: SubjectPaymentSummary) => {
    confirmAction(
      'تأكيد دفع الاشتراك الشهري',
      `هل دفعت اشتراك مادة «${summary.subject}» لشهر ${summary.currentMonthName} (${toArabicDigits(summary.quota)} حصص)؟`,
      'تم الدفع',
      () => {
        const now = new Date();
        const mKey = monthKey(now);
        updateSubjectCycle(summary.subjectKey, (prev) => {
          const isSameMonth = prev.cycleMonthKey === mKey;
          return {
            ...prev,
            cycleMonthKey: mKey,
            cycleStartDate: isSameMonth
              ? prev.cycleStartDate
              : startOfMonth(now).toISOString(),
            paidAt: now.toISOString(),
            sessionOverrides: isSameMonth ? prev.sessionOverrides : {},
            singlePaidKeys: isSameMonth ? prev.singlePaidKeys : {},
            manualAdjustment: isSameMonth ? prev.manualAdjustment : 0,
            history: [
              {
                id: `${Date.now()}-monthly`,
                kind: 'monthly',
                date: now.toISOString(),
                monthKey: mKey,
                note: `اشتراك شهر ${ARABIC_MONTHS[now.getMonth()]} (${toArabicDigits(summary.quota)} حصص)`,
              },
              ...prev.history.slice(0, 14),
            ],
          };
        });
        hapticSuccess();
        showToast(`تم تسجيل دفع شهر ${summary.currentMonthName} لـ ${summary.subject}`, 'success');
      },
    );
  };

  const handleStartEarlyCycle = (summary: SubjectPaymentSummary) => {
    confirmAction(
      'بدء باقة جديدة من الآن؟',
      `هيتم تصفير عدّاد «${summary.subject}» من لحظة دي عشان تعدّ ${toArabicDigits(summary.quota)} حصص جديدة (بدل الانتظار ليوم ١ ${summary.nextMonthName}).`,
      'ابدأ الآن',
      () => {
        const now = new Date();
        const mKey = monthKey(now);
        updateSubjectCycle(summary.subjectKey, (prev) => ({
          cycleMonthKey: mKey,
          cycleStartDate: now.toISOString(),
          paidAt: now.toISOString(),
          sessionOverrides: {},
          singlePaidKeys: {},
          manualAdjustment: 0,
          history: [
            {
              id: `${Date.now()}-early`,
              kind: 'early_reset',
              date: now.toISOString(),
              monthKey: mKey,
              note: `بدء باقة جديدة بدري (${toArabicDigits(summary.quota)} حصص)`,
            },
            ...prev.history.slice(0, 14),
          ],
        }));
        hapticSuccess();
        showToast(`بدأت باقة جديدة لمادة ${summary.subject}`, 'info');
      },
    );
  };

  const handleSetOccurrenceStatus = (
    subjectKey: string,
    occ: TrackedOccurrence,
    status: 'absent' | 'canceled' | null,
  ) => {
    updateSubjectCycle(subjectKey, (prev) => {
      const nextOverrides = { ...prev.sessionOverrides };
      if (status === null) {
        delete nextOverrides[occ.key];
      } else {
        nextOverrides[occ.key] = status;
      }
      return { ...prev, sessionOverrides: nextOverrides };
    });
    hapticLight();
    showToast(
      status === 'canceled'
        ? 'تم تسجيل «الدرس اتلغى» — مش محسوب عليك'
        : status === 'absent'
          ? 'تم تسجيل غياب — مش محسوب عليك'
          : 'تم استرجاع الحصة للعدّاد',
      status === null ? 'info' : 'warning',
    );
  };

  const handleQuickCancelToggle = (
    subjectKey: string,
    occurrenceKey: string,
    isCurrentlyCanceled: boolean,
    isCurrentlySkipped: boolean,
  ) => {
    updateSubjectCycle(subjectKey, (prev) => {
      const nextOverrides = { ...prev.sessionOverrides };
      if (isCurrentlyCanceled || isCurrentlySkipped) {
        delete nextOverrides[occurrenceKey];
      } else {
        nextOverrides[occurrenceKey] = 'canceled';
      }
      return { ...prev, sessionOverrides: nextOverrides };
    });
    hapticLight();
    showToast(
      isCurrentlyCanceled || isCurrentlySkipped
        ? 'تم استرجاع الحصة للجدول والعدّاد'
        : 'تم إلغاء الحصة — مش محسوبة عليك وتوقف تنبيهها',
      isCurrentlyCanceled || isCurrentlySkipped ? 'info' : 'warning',
    );
  };

  const handleUpdateNotifPrefs = (patch: Partial<NotificationPreferences>) => {
    setNotifPrefs((prev) => ({ ...prev, ...patch }));
    hapticLight();
    showToast('تم تحديث إعدادات التنبيهات', 'info');
  };

  const handleSendTestNotif = async () => {
    if (Platform.OS === 'web') {
      showMessage('إشعار تجريبي', 'إرسال الإشعار التجريبي يعمل على تطبيق أندرويد.');
      return;
    }
    try {
      await sendTestNotification();
      hapticSuccess();
      showToast('هيوصلك إشعار تجريبي خلال ثانيتين ✨', 'success');
    } catch {
      showMessage('تعذر إرسال الإشعار', 'تأكد إن الإشعارات مسموح بها للتطبيق.');
    }
  };

  const handleToggleSinglePaid = (subjectKey: string, occ: TrackedOccurrence) => {
    const now = new Date();
    const subjectName = summaryMap.get(subjectKey)?.subject ?? '';
    updateSubjectCycle(subjectKey, (prev) => {
      const nextSingle = { ...prev.singlePaidKeys };
      let nextHistory = prev.history;
      if (occ.isSinglePaid) {
        delete nextSingle[occ.key];
      } else {
        nextSingle[occ.key] = now.toISOString();
        nextHistory = [
          {
            id: `${Date.now()}-single`,
            kind: 'single' as const,
            date: now.toISOString(),
            monthKey: monthKey(now),
            note: `حصة إضافية بالحصة (${formatDayDate(occ.start)})`,
          },
          ...prev.history.slice(0, 14),
        ];
      }
      return { ...prev, singlePaidKeys: nextSingle, history: nextHistory };
    });
    hapticSuccess();
    showToast(
      occ.isSinglePaid
        ? 'تم إلغاء تسجيل دفع الحصة'
        : `تم تسجيل دفع حصة ${subjectName} (${formatDayDate(occ.start)})`,
      occ.isSinglePaid ? 'warning' : 'success',
    );
  };

  const handlePayNextExtra = (summary: SubjectPaymentSummary) => {
    const firstUnpaid = summary.allExtraOccurrences.find(
      (occ) => !occ.isSinglePaid && !occ.isSkipped,
    );
    if (!firstUnpaid) {
      setDetailSubjectKey(summary.subjectKey);
      return;
    }
    handleToggleSinglePaid(summary.subjectKey, firstUnpaid);
  };

  const handleAdjustManual = (subjectKey: string, delta: number) => {
    updateSubjectCycle(subjectKey, (prev) => ({
      ...prev,
      manualAdjustment: Math.max(-10, Math.min(20, prev.manualAdjustment + delta)),
    }));
    hapticLight();
  };

  const handleUpdateQuota = (subjectKey: string, quota: number) => {
    const cleanQuota = Math.max(1, Math.min(31, quota));
    setLessons((current) =>
      current.map((lesson) =>
        normalizeSubject(lesson.title) === subjectKey
          ? { ...lesson, monthlyClasses: cleanQuota }
          : lesson,
      ),
    );
    hapticLight();
    showToast(`تم تعديل باقة الشهر إلى ${toArabicDigits(cleanQuota)} حصص`, 'info');
  };

  const handleUpdatePaymentMode = (subjectKey: string, mode: PaymentMode) => {
    setLessons((current) =>
      current.map((lesson) =>
        normalizeSubject(lesson.title) === subjectKey
          ? { ...lesson, paymentMode: mode }
          : lesson,
      ),
    );
    hapticLight();
    showToast(
      mode === 'per_class'
        ? 'تم التحويل إلى نظام بالحصة كل مرة'
        : 'تم التحويل إلى نظام الاشتراك الشهري',
      'info',
    );
  };

  const openTimePicker = (field: 'start' | 'end') => {
    if (Platform.OS !== 'android') return;
    const [hours, minutes] = form[field].split(':').map(Number);
    const value = new Date();
    value.setHours(hours || 0, minutes || 0, 0, 0);

    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      is24Hour: false,
      onChange: (event, selectedDate) => {
        if (event.type === 'dismissed' || !selectedDate) return;
        const nextValue = `${String(selectedDate.getHours()).padStart(2, '0')}:${String(
          selectedDate.getMinutes(),
        ).padStart(2, '0')}`;
        updateForm(field, nextValue);
      },
    });
  };

  const enableNotifications = async () => {
    if (Platform.OS === 'web') {
      showMessage(
        'الإشعارات',
        'الإشعارات والتنبيهات المجدولة تعمل على تطبيق أندرويد على هاتفك.',
      );
      return;
    }

    setNotificationBusy(true);
    try {
      await ensureNotificationChannel();
      let permission = notificationPermission;
      if (!permission?.granted) {
        permission = await Notifications.requestPermissionsAsync();
        setNotificationPermission(permission);
      }

      if (permission.granted) {
        const scheduledCount = await scheduleLessonReminders(
          lessons,
          cycles,
          notifPrefs,
        );
        hapticSuccess();
        showToast(
          scheduledCount > 0
            ? `تم جدولة ${toArabicDigits(scheduledCount)} تنبيه للمواعيد والمصاريف`
            : 'تم السماح بالإشعارات بنجاح',
          'success',
        );
      } else if (!permission.canAskAgain) {
        Alert.alert(
          'الإشعارات مغلقة',
          'افتح إعدادات الهاتف واسمح للتطبيق بإرسال الإشعارات.',
          [
            { text: 'ليس الآن', style: 'cancel' },
            { text: 'فتح الإعدادات', onPress: () => void Linking.openSettings() },
          ],
        );
      }
    } catch {
      showMessage('تعذر تفعيل الإشعارات', 'حاول مرة أخرى من زر الجرس.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const openNewLesson = () => {
    hapticLight();
    setEditingLesson(null);
    setForm(emptyForm(selectedDay));
    setIsEditorVisible(true);
  };

  const openEditLesson = (lesson: Lesson) => {
    hapticLight();
    setEditingLesson(lesson);
    setForm({
      title: lesson.title,
      teacher: lesson.teacher === '—' ? '' : lesson.teacher,
      day: lesson.day,
      start: lesson.start,
      end: lesson.end,
      room: lesson.room === '—' ? '' : lesson.room,
      color: lesson.color,
      specialDate: lesson.specialDate,
      monthlyClasses: String(lesson.monthlyClasses ?? 4),
      paymentMode: lesson.paymentMode === 'per_class' ? 'per_class' : 'monthly',
    });
    setIsEditorVisible(true);
  };

  const closeEditor = () => setIsEditorVisible(false);

  const updateForm = (field: keyof LessonForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const saveLesson = () => {
    if (!form.title.trim()) {
      showMessage('بيانات ناقصة', 'اكتب اسم الدرس أولًا.');
      return;
    }
    if (!form.start.trim() || !form.end.trim()) {
      showMessage('بيانات ناقصة', 'أضف وقت بداية ونهاية الدرس.');
      return;
    }

    const cleanQuota = Math.max(1, Math.min(31, Number(form.monthlyClasses) || 4));
    const nextLesson: Lesson = {
      ...form,
      monthlyClasses: cleanQuota,
      paymentMode: form.paymentMode,
      title: form.title.trim(),
      teacher: form.teacher.trim() || '—',
      room: form.room.trim() || '—',
      specialDate: editingLesson?.specialDate,
      id:
        editingLesson?.id ??
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };

    setLessons((current) =>
      editingLesson
        ? current.map((lesson) => {
            if (lesson.id === editingLesson.id) return nextLesson;
            if (
              normalizeSubject(lesson.title) === normalizeSubject(nextLesson.title)
            ) {
              return {
                ...lesson,
                monthlyClasses: cleanQuota,
                paymentMode: form.paymentMode,
              };
            }
            return lesson;
          })
        : [...current, nextLesson],
    );

    setSelectedDay(form.day);
    setActiveTab('schedule');
    setIsEditorVisible(false);
    hapticSuccess();
    showToast(
      editingLesson ? 'تم حفظ تعديلات الدرس' : 'تمت إضافة الدرس للجدول',
      'success',
    );
  };

  const deleteLesson = (lesson: Lesson) => {
    confirmAction(
      'حذف الدرس؟',
      `سيتم حذف «${lesson.title}» من جدولك.`,
      'حذف',
      () => {
        setLessons((current) => current.filter((item) => item.id !== lesson.id));
        hapticSuccess();
        showToast(`تم حذف ${lesson.title}`, 'warning');
      },
      true,
    );
  };

  const specialDateNotes = selectedDayLessons
    .filter((l) => l.specialDate)
    .map((l) => formatSpecialDate(l.specialDate!));

  const tonePalette = {
    lavender: { bg: colors.lavender, text: colors.primary },
    coral: { bg: colors.accent, text: colors.accentForeground },
    mint: { bg: colors.mint, text: colors.mintForeground },
    sky: { bg: colors.sky, text: colors.skyForeground },
    amber: { bg: colors.amber, text: colors.amberForeground },
  };

  const orderedDays = useMemo(() => {
    const todayIdx = DAYS.findIndex((d) => d.key === dayFromDate(currentDate));
    if (todayIdx <= 0) return DAYS;
    return [...DAYS.slice(todayIdx), ...DAYS.slice(0, todayIdx)];
  }, [currentDate]);

  const formatSubjectsAlertText = (count: number) => {
    if (count === 1) return 'مادة واحدة خلص شهرها أو محتاجة تجديد — اضغط للتفاصيل';
    if (count === 2) return 'مادتان خلص شهرهما أو محتاجتان تجديدًا — اضغط للتفاصيل';
    if (count <= 10) return `${toArabicDigits(count)} مواد خلص شهرها أو محتاجة تجديد — اضغط للتفاصيل`;
    return `${toArabicDigits(count)} مادة خلص شهرها أو محتاجة تجديد — اضغط للتفاصيل`;
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 144,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View
          entering={FadeInDown.duration(380)}
          style={styles.header}
        >
          <View style={styles.headerTitleBox}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              {intelligence.greeting} · {getDayName(dayFromDate(currentDate))}{' '}
              {formatDayDate(currentDate)}
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {activeTab === 'schedule' ? 'جدول دروسي' : 'المصاريف والحصص'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <ScalePressable
              testID="ai-assistant-btn"
              haptic
              scaleTo={0.9}
              onPress={() => setIsAiSheetOpen(true)}
            >
              <LinearGradient
                colors={['#6452DC', '#9F5BE6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.aiHeaderBtn}
              >
                <Feather name="zap" size={17} color="#FFFFFF" />
              </LinearGradient>
            </ScalePressable>

            <ScalePressable
              testID="theme-toggle"
              haptic
              onPress={() => {
                cycleTheme();
                showToast(
                  scheme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن',
                  'info',
                );
              }}
              style={[
                styles.iconBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Feather
                name={scheme === 'dark' ? 'sun' : 'moon'}
                size={17}
                color={scheme === 'dark' ? colors.warning : colors.foreground}
              />
            </ScalePressable>

            <AnimatedBellButton
              alertCount={alertCount}
              isGranted={Boolean(notificationPermission?.granted)}
              onPress={() => setIsNotifSheetOpen(true)}
            />
          </View>
        </Animated.View>

        {/* Global Urgent Payment Banner — never miss finishing a month! */}
        <PaymentAlertBanner
          summaries={summaries}
          onPress={(target) => {
            if (target) {
              setDetailSubjectKey(target.subjectKey);
            } else {
              setActiveTab('payments');
            }
          }}
        />

        {activeTab === 'schedule' ? (
          <Animated.View
            key="tab-schedule-view"
            entering={FadeIn.duration(140)}
            exiting={FadeOut.duration(90)}
          >
            {/* Gradient Animated Multi-Lesson Hero Card */}
            <FadeSlideCard index={0}>
              <LinearGradient
                colors={[colors.heroStart, colors.heroMid, colors.heroEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                <FloatingOrb
                  size={150}
                  color="rgba(242, 125, 106, 0.22)"
                  style={{ top: -48, left: -34 }}
                  duration={5800}
                  offsetX={12}
                  offsetY={10}
                />
                <FloatingOrb
                  size={110}
                  color="rgba(169, 156, 255, 0.22)"
                  style={{ bottom: -42, right: 32 }}
                  duration={6400}
                  offsetX={-10}
                  offsetY={8}
                  delay={400}
                />

                <View style={styles.heroTopRow}>
                  <View style={styles.heroLabelChip}>
                    <PulseDot
                      color={
                        heroDayGroup?.items.some((i) => i.status === 'active')
                          ? '#4AD3A4'
                          : colors.coral
                      }
                      size={5}
                      active
                    />
                    <Text style={styles.heroLabelText}>
                      {heroDayGroup ? heroDayGroup.label : 'جدولك هادئ'}
                    </Text>
                  </View>

                  {heroDayGroup ? (
                    <View style={styles.heroCountdownChip}>
                      <Feather name="calendar" size={11} color="#FFFFFF" />
                      <Text style={styles.heroCountdownText}>
                        {heroDayGroup.dayName} · {formatDayDate(heroDayGroup.date)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {!heroDayGroup ? (
                  <>
                    <Text style={styles.heroTitle}>لا توجد مواعيد قريبة</Text>
                    <Text style={styles.heroMeta}>
                      أضف أول درس عشان يظهر هنا بالتنبيهات والذكاء الديناميكي
                    </Text>
                  </>
                ) : heroDayGroup.items.length === 1 ? (
                  (() => {
                    const item = heroDayGroup.items[0];
                    const subjKey = normalizeSubject(item.lesson.title);
                    const badge = getLessonBadgeForDate(
                      summaryMap.get(subjKey),
                      item.lesson,
                      heroDayGroup.date,
                      currentDate,
                    );
                    return (
                      <>
                        <View
                          style={{
                            flexDirection: 'row-reverse',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <Text
                            style={[styles.heroTitle, { flex: 1 }]}
                            numberOfLines={2}
                          >
                            {item.lesson.title}
                          </Text>
                          <View style={styles.heroCountdownChip}>
                            <Feather name="clock" size={11} color="#FFFFFF" />
                            <Text style={styles.heroCountdownText}>
                              {item.countdown}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.heroMeta}>
                          {formatTime(item.lesson.start)} –{' '}
                          {formatTime(item.lesson.end)}
                          {item.lesson.room && item.lesson.room !== '—'
                            ? ` · ${item.lesson.room}`
                            : ''}
                        </Text>

                        {badge.kind !== 'one_off' ? (
                          <ScalePressable
                            haptic
                            onPress={() => setDetailSubjectKey(subjKey)}
                            style={[
                              styles.heroPaymentPill,
                              {
                                backgroundColor:
                                  badge.tone === 'danger'
                                    ? 'rgba(217, 67, 79, 0.92)'
                                    : badge.tone === 'amber'
                                      ? 'rgba(217, 134, 23, 0.92)'
                                      : badge.tone === 'success'
                                        ? 'rgba(31, 158, 120, 0.92)'
                                        : 'rgba(255, 255, 255, 0.16)',
                              },
                            ]}
                          >
                            <Feather
                              name={
                                badge.tone === 'danger'
                                  ? 'alert-circle'
                                  : badge.tone === 'amber'
                                    ? 'clock'
                                    : 'check-circle'
                              }
                              size={12}
                              color="#FFFFFF"
                            />
                            <Text style={styles.heroPaymentText}>
                              {badge.label}
                            </Text>
                          </ScalePressable>
                        ) : null}
                      </>
                    );
                  })()
                ) : (
                  <View style={{ gap: 9, marginTop: 2 }}>
                    {heroDayGroup.items.map((item) => {
                      const subjKey = normalizeSubject(item.lesson.title);
                      const badge = getLessonBadgeForDate(
                        summaryMap.get(subjKey),
                        item.lesson,
                        heroDayGroup.date,
                        currentDate,
                      );
                      return (
                        <ScalePressable
                          key={item.lesson.id}
                          haptic
                          onPress={() => setDetailSubjectKey(subjKey)}
                          style={{
                            borderRadius: 16,
                            backgroundColor:
                              item.status === 'done'
                                ? 'rgba(255,255,255,0.07)'
                                : 'rgba(255,255,255,0.13)',
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.14)',
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            flexDirection: 'row-reverse',
                            alignItems: 'center',
                            gap: 10,
                            opacity: item.status === 'done' ? 0.65 : 1,
                          }}
                        >
                          <PulseDot
                            color={
                              item.status === 'active'
                                ? '#4AD3A4'
                                : item.status === 'done'
                                  ? 'rgba(255,255,255,0.4)'
                                  : colors.coral
                            }
                            size={4}
                            active={item.status === 'active'}
                          />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={{
                                fontFamily: 'Inter_700Bold',
                                fontSize: 15.5,
                                color: '#FFFFFF',
                                textAlign: 'right',
                              }}
                              numberOfLines={1}
                            >
                              {item.lesson.title}
                            </Text>
                            <Text
                              style={{
                                fontFamily: 'Inter_500Medium',
                                fontSize: 11,
                                color: 'rgba(255,255,255,0.78)',
                                textAlign: 'right',
                                marginTop: 1,
                              }}
                            >
                              {formatTime(item.lesson.start)} –{' '}
                              {formatTime(item.lesson.end)} · {item.countdown}
                            </Text>
                          </View>
                          {badge.kind !== 'one_off' ? (
                            <View
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor:
                                  badge.tone === 'danger'
                                    ? 'rgba(217, 67, 79, 0.9)'
                                    : badge.tone === 'amber'
                                      ? 'rgba(217, 134, 23, 0.9)'
                                      : badge.tone === 'success'
                                        ? 'rgba(31, 158, 120, 0.9)'
                                        : 'rgba(255,255,255,0.16)',
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: 'Inter_700Bold',
                                  fontSize: 9.5,
                                  color: '#FFFFFF',
                                }}
                              >
                                {badge.label}
                              </Text>
                            </View>
                          ) : null}
                        </ScalePressable>
                      );
                    })}
                  </View>
                )}
              </LinearGradient>
            </FadeSlideCard>

            {/* Dynamic Smart AI Strip */}
            <FadeSlideCard index={1} style={{ marginTop: -12, marginBottom: 20 }}>
              <ScalePressable
                testID="smart-ai-strip"
                haptic
                scaleTo={0.98}
                onPress={() => setIsAiSheetOpen(true)}
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor:
                    intelligence.conflicts.length > 0
                      ? colors.destructiveBorder
                      : colors.isDark
                        ? 'rgba(159, 144, 255, 0.30)'
                        : 'rgba(100, 82, 220, 0.22)',
                  backgroundColor:
                    intelligence.conflicts.length > 0
                      ? colors.destructiveSoft
                      : colors.primarySoft,
                  paddingVertical: 11,
                  paddingHorizontal: 13,
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <LinearGradient
                  colors={['#6452DC', '#9F5BE6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Feather name="zap" size={15} color="#FFFFFF" />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: 'Inter_700Bold',
                      fontSize: 12,
                      color:
                        intelligence.conflicts.length > 0
                          ? colors.destructive
                          : colors.primary,
                      textAlign: 'right',
                    }}
                    numberOfLines={1}
                  >
                    {intelligence.smartHeadline}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_400Regular',
                      fontSize: 10.5,
                      color: colors.foreground,
                      opacity: 0.78,
                      textAlign: 'right',
                      marginTop: 1,
                    }}
                    numberOfLines={1}
                  >
                    اسأل المساعد الذكي أو شوف تحليل الأسبوع والتعارضات
                  </Text>
                </View>
                <Feather
                  name="chevron-left"
                  size={16}
                  color={colors.primary}
                />
              </ScalePressable>
            </FadeSlideCard>

            {/* Week Days Selector */}
            <View style={styles.sectionHeading}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                أيام الأسبوع
              </Text>
              <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
                {selectedDay === dayFromDate(currentDate)
                  ? 'اليوم المحدد هو النهارده'
                  : `اخترت ${today.name}`}
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.daysRow}
              style={styles.daysScroll}
            >
              {orderedDays.map((day) => {
                const isSelected = day.key === selectedDay;
                const dDate = getDateForDay(currentDate, day.key);
                const dayLessons = lessons.filter((l) => l.day === day.key);
                const hasUrgent = dayLessons.some((l) => {
                  const b = getLessonBadgeForDate(
                    summaryMap.get(normalizeSubject(l.title)),
                    l,
                    dDate,
                    currentDate,
                  );
                  return b.tone === 'danger';
                });
                const isRealToday = day.key === dayFromDate(currentDate);

                return (
                  <ScalePressable
                    key={day.key}
                    testID={`day-${day.key}`}
                    haptic
                    scaleTo={0.93}
                    onPress={() => setSelectedDay(day.key)}
                  >
                    <View
                      style={[
                        styles.dayPill,
                        {
                          backgroundColor: isSelected
                            ? colors.primary
                            : colors.card,
                          borderColor: isSelected
                            ? colors.primary
                            : isRealToday
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayName,
                          {
                            color: isSelected
                              ? colors.primaryForeground
                              : colors.foreground,
                          },
                        ]}
                      >
                        {day.name}
                      </Text>
                      <Text
                        style={[
                          styles.dayDate,
                          {
                            color: isSelected
                              ? 'rgba(255,255,255,0.85)'
                              : colors.mutedForeground,
                          },
                        ]}
                      >
                        {formatDayDate(dDate)}
                      </Text>
                      <View style={styles.dayDotsRow}>
                        {dayLessons.length > 0 ? (
                          dayLessons.slice(0, 3).map((l) => (
                            <View
                              key={l.id}
                              style={[
                                styles.dayDot,
                                {
                                  backgroundColor: isSelected
                                    ? '#FFFFFF'
                                    : hasUrgent
                                      ? colors.destructive
                                      : colors.primary,
                                },
                              ]}
                            />
                          ))
                        ) : (
                          <View style={[styles.dayDot, { opacity: 0 }]} />
                        )}
                      </View>
                    </View>
                  </ScalePressable>
                );
              })}
            </ScrollView>

            {/* Day Schedule Header */}
            <View style={styles.sectionHeading}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  مواعيد {today.name}
                  {isTodaySelected ? ' (النهارده)' : ''}
                </Text>
                <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
                  {selectedDayLessons.length
                    ? `${toArabicDigits(selectedDayLessons.length)} ${
                        selectedDayLessons.length === 1 ? 'موعد' : 'مواعيد'
                      }${specialDateNotes.length ? ` · ${specialDateNotes[0]}` : ''}`
                    : 'إجازة — يوم رايق'}
                </Text>
              </View>
              <ScalePressable
                testID="add-lesson"
                haptic
                onPress={openNewLesson}
                style={[styles.addButton, { backgroundColor: colors.coralSoft }]}
              >
                <Feather name="plus" size={16} color={colors.coral} />
                <Text style={[styles.addButtonText, { color: colors.coral }]}>
                  إضافة
                </Text>
              </ScalePressable>
            </View>

            {/* Lessons List */}
            {selectedDayLessons.length === 0 ? (
              <FadeSlideCard key={`empty-${selectedDay}`} index={0}>
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[styles.emptyIcon, { backgroundColor: colors.lavender }]}
                  >
                    <Feather name="coffee" size={24} color={colors.primary} />
                  </View>
                  <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                    مفيش دروس يوم {today.name}
                  </Text>
                  <Text
                    style={[styles.emptyText, { color: colors.mutedForeground }]}
                  >
                    استمتع بيوم هادئ أو أضف موعدًا جديدًا لو عندك حصة إضافية.
                  </Text>
                  <ScalePressable
                    testID="empty-add-lesson"
                    haptic
                    onPress={openNewLesson}
                    style={[
                      styles.emptyBtn,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text style={[styles.emptyLink, { color: colors.primary }]}>
                      أضف أول درس
                    </Text>
                  </ScalePressable>
                </View>
              </FadeSlideCard>
            ) : (
              <View style={styles.scheduleList} key={`list-${selectedDay}`}>
                {selectedDayLessons.map((lesson, index) => {
                  const tone = tonePalette[lesson.color];
                  const subjKey = normalizeSubject(lesson.title);
                  const summary = summaryMap.get(subjKey);
                  const badge = getLessonBadgeForDate(
                    summary,
                    lesson,
                    selectedDayDate,
                    currentDate,
                  );

                  const badgeBg =
                    badge.tone === 'danger'
                      ? colors.destructiveSoft
                      : badge.tone === 'amber'
                        ? colors.warningSoft
                        : badge.tone === 'success'
                          ? colors.successSoft
                          : badge.tone === 'primary'
                            ? colors.primarySoft
                            : colors.muted;
                  const badgeText =
                    badge.tone === 'danger'
                      ? colors.destructive
                      : badge.tone === 'amber'
                        ? colors.warningForeground
                        : badge.tone === 'success'
                          ? colors.success
                          : badge.tone === 'primary'
                            ? colors.primary
                            : colors.mutedForeground;

                  const duration = Math.max(
                    15,
                    timeToMinutes(lesson.end) - timeToMinutes(lesson.start),
                  );

                  return (
                    <FadeSlideCard key={lesson.id} index={index}>
                      <ScalePressable
                        testID={`lesson-${lesson.id}`}
                        haptic
                        scaleTo={0.98}
                        onPress={() => openEditLesson(lesson)}
                      >
                        <View
                          style={[
                            styles.lessonCard,
                            {
                              backgroundColor: colors.card,
                              borderColor:
                                badge.tone === 'danger'
                                  ? colors.destructiveBorder
                                  : badge.tone === 'amber'
                                    ? colors.warningBorder
                                    : colors.border,
                              opacity: badge.isSkipped ? 0.65 : 1,
                            },
                          ]}
                        >
                          <View style={styles.timeColumn}>
                            <Text
                              style={[
                                styles.startTime,
                                { color: colors.foreground },
                              ]}
                            >
                              {formatTime(lesson.start)}
                            </Text>
                            <View
                              style={[
                                styles.timeLine,
                                { backgroundColor: colors.border },
                              ]}
                            />
                            <Text
                              style={[
                                styles.endTime,
                                { color: colors.mutedForeground },
                              ]}
                            >
                              {formatTime(lesson.end)}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.lessonAccent,
                              { backgroundColor: tone.text },
                            ]}
                          />

                          <View style={styles.lessonInfo}>
                            <View style={styles.lessonTopRow}>
                              <Text
                                style={[
                                  styles.lessonTitle,
                                  {
                                    color: colors.foreground,
                                    textDecorationLine: badge.isSkipped
                                      ? 'line-through'
                                      : 'none',
                                  },
                                ]}
                                numberOfLines={1}
                              >
                                {lesson.title}
                              </Text>
                              <View
                                style={[
                                  styles.colorTag,
                                  { backgroundColor: tone.bg },
                                ]}
                              >
                                <Feather
                                  name="book-open"
                                  size={13}
                                  color={tone.text}
                                />
                              </View>
                            </View>

                            {lesson.teacher && lesson.teacher !== '—' ? (
                              <Text
                                style={[
                                  styles.teacher,
                                  { color: colors.mutedForeground },
                                ]}
                              >
                                {lesson.teacher}
                              </Text>
                            ) : null}

                            <View style={styles.lessonMetaRow}>
                              {lesson.room && lesson.room !== '—' ? (
                                <View style={styles.metaItem}>
                                  <Feather
                                    name="map-pin"
                                    size={12}
                                    color={colors.mutedForeground}
                                  />
                                  <Text
                                    style={[
                                      styles.metaText,
                                      { color: colors.mutedForeground },
                                    ]}
                                  >
                                    {lesson.room}
                                  </Text>
                                </View>
                              ) : null}
                              <View style={styles.metaItem}>
                                <Feather
                                  name={lesson.specialDate ? 'calendar' : 'clock'}
                                  size={12}
                                  color={colors.mutedForeground}
                                />
                                <Text
                                  style={[
                                    styles.metaText,
                                    { color: colors.mutedForeground },
                                  ]}
                                >
                                  {lesson.specialDate
                                    ? formatSpecialDate(lesson.specialDate)
                                    : `${toArabicDigits(duration)} دقيقة`}
                                </Text>
                              </View>
                            </View>

                            {/* Interactive Payment/Cycle Badge + Quick Cancel Button */}
                            {badge.kind !== 'one_off' ? (
                              <View
                                style={[
                                  styles.lessonBadgeRow,
                                  { flexWrap: 'wrap', gap: 6 },
                                ]}
                              >
                                <Pressable
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    hapticLight();
                                    setDetailSubjectKey(subjKey);
                                  }}
                                  style={[
                                    styles.lessonPaymentBadge,
                                    { backgroundColor: badgeBg },
                                  ]}
                                >
                                  {badge.tone === 'danger' ? (
                                    <PulseDot
                                      color={badgeText}
                                      size={3.5}
                                      active
                                    />
                                  ) : (
                                    <Feather
                                      name={
                                        badge.isCanceled
                                          ? 'slash'
                                          : badge.isSinglePaid
                                            ? 'check-circle'
                                            : badge.isSkipped
                                              ? 'x-circle'
                                              : badge.tone === 'amber'
                                                ? 'alert-circle'
                                                : 'layers'
                                      }
                                      size={11}
                                      color={badgeText}
                                    />
                                  )}
                                  <Text
                                    style={[
                                      styles.lessonPaymentBadgeText,
                                      { color: badgeText },
                                    ]}
                                  >
                                    {badge.label}
                                  </Text>
                                </Pressable>

                                <Pressable
                                  testID={`quick-cancel-${lesson.id}`}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    handleQuickCancelToggle(
                                      subjKey,
                                      badge.occurrenceKey,
                                      Boolean(badge.isCanceled),
                                      badge.isSkipped,
                                    );
                                  }}
                                  style={[
                                    styles.lessonPaymentBadge,
                                    {
                                      backgroundColor: badge.isSkipped
                                        ? colors.primarySoft
                                        : colors.muted,
                                      borderWidth: 1,
                                      borderColor: badge.isSkipped
                                        ? colors.primary
                                        : colors.border,
                                    },
                                  ]}
                                >
                                  <Feather
                                    name={badge.isSkipped ? 'rotate-ccw' : 'slash'}
                                    size={10.5}
                                    color={
                                      badge.isSkipped
                                        ? colors.primary
                                        : colors.mutedForeground
                                    }
                                  />
                                  <Text
                                    style={[
                                      styles.lessonPaymentBadgeText,
                                      {
                                        color: badge.isSkipped
                                          ? colors.primary
                                          : colors.mutedForeground,
                                      },
                                    ]}
                                  >
                                    {badge.isSkipped ? 'استرجاع' : 'الدرس اتلغى؟'}
                                  </Text>
                                </Pressable>
                              </View>
                            ) : null}
                          </View>

                          <Feather
                            name="chevron-left"
                            size={16}
                            color={colors.mutedForeground}
                          />
                        </View>
                      </ScalePressable>
                    </FadeSlideCard>
                  );
                })}
              </View>
            )}

            {/* Mini Summary Card linking to Payments Tab */}
            <FadeSlideCard index={3} style={{ marginTop: 22 }}>
              <ScalePressable
                haptic
                scaleTo={0.98}
                onPress={() => setActiveTab('payments')}
              >
                <View
                  style={[
                    styles.paymentsPreviewCard,
                    {
                      backgroundColor: colors.card,
                      borderColor:
                        alertCount > 0
                          ? colors.destructiveBorder
                          : colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.previewIconBox,
                      {
                        backgroundColor:
                          alertCount > 0
                            ? colors.destructiveSoft
                            : colors.primarySoft,
                      },
                    ]}
                  >
                    <Feather
                      name="credit-card"
                      size={18}
                      color={alertCount > 0 ? colors.destructive : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.previewTitle,
                        { color: colors.foreground },
                      ]}
                    >
                      متابعة المصاريف والحصص
                    </Text>
                    <Text
                      style={[
                        styles.previewSub,
                        {
                          color:
                            alertCount > 0
                              ? colors.destructive
                              : colors.mutedForeground,
                        },
                      ]}
                    >
                      {alertCount > 0
                        ? formatSubjectsAlertText(alertCount)
                        : 'كل المواد منتظمة — اضغط لعرض العدّاد لكل مادة'}
                    </Text>
                  </View>
                  <Feather
                    name="chevron-left"
                    size={17}
                    color={colors.mutedForeground}
                  />
                </View>
              </ScalePressable>
            </FadeSlideCard>
          </Animated.View>
        ) : (
          <Animated.View
            key="tab-payments-view"
            entering={FadeIn.duration(140)}
            exiting={FadeOut.duration(90)}
          >
            <PaymentsView
              summaries={summaries}
              currentDate={currentDate}
              onOpenDetail={(summary) => setDetailSubjectKey(summary.subjectKey)}
              onPayMonthly={handlePayMonthly}
              onPayNextExtra={handlePayNextExtra}
            />
          </Animated.View>
        )}
      </ScrollView>

      {/* Floating Snackbar Toast positioned cleanly above the bottom dock */}
      {toast ? (
        <Animated.View
          entering={FadeInDown.duration(220)}
          exiting={FadeOutUp.duration(160)}
          pointerEvents="none"
          style={[
            styles.toastWrap,
            { bottom: Math.max(insets.bottom, 14) + 78 },
          ]}
        >
          <View
            style={[
              styles.toastPill,
              {
                backgroundColor:
                  toast.tone === 'success'
                    ? colors.success
                    : toast.tone === 'warning'
                      ? colors.warning
                      : colors.navy,
              },
            ]}
          >
            <Feather
              name={
                toast.tone === 'success'
                  ? 'check-circle'
                  : toast.tone === 'warning'
                    ? 'info'
                    : 'bell'
              }
              size={15}
              color="#FFFFFF"
            />
            <Text style={styles.toastText}>{toast.text}</Text>
          </View>
        </Animated.View>
      ) : null}

      {/* Floating Animated Bottom Tab Bar + Add FAB */}
      <FloatingTabBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onAddLesson={openNewLesson}
        alertCount={alertCount}
        bottomInset={insets.bottom}
      />

      {/* Subject Payment & Attendance Detail Sheet */}
      <SubjectDetailSheet
        visible={Boolean(selectedDetailSummary)}
        summary={selectedDetailSummary}
        bottomInset={insets.bottom}
        onClose={() => setDetailSubjectKey(null)}
        onSetOccurrenceStatus={handleSetOccurrenceStatus}
        onToggleSinglePaid={handleToggleSinglePaid}
        onAdjustManual={handleAdjustManual}
        onUpdateQuota={handleUpdateQuota}
        onUpdatePaymentMode={handleUpdatePaymentMode}
        onPayMonthly={handlePayMonthly}
        onStartEarlyCycle={handleStartEarlyCycle}
      />

      {/* In-App Notifications & Alerts Center */}
      <NotificationsSheet
        visible={isNotifSheetOpen}
        onClose={() => setIsNotifSheetOpen(false)}
        bottomInset={insets.bottom}
        isGranted={Boolean(notificationPermission?.granted)}
        busy={notificationBusy}
        prefs={notifPrefs}
        previews={notificationPreviews}
        urgentSummaries={urgentSummaries}
        onEnableNotifications={() => void enableNotifications()}
        onSendTest={() => void handleSendTestNotif()}
        onUpdatePrefs={handleUpdateNotifPrefs}
        onOpenSubject={(key) => setDetailSubjectKey(key)}
      />

      {/* Offline Dynamic Smart Schedule AI Assistant */}
      <SmartAssistantSheet
        visible={isAiSheetOpen}
        onClose={() => setIsAiSheetOpen(false)}
        bottomInset={insets.bottom}
        intelligence={intelligence}
        lessons={lessons}
        summaries={summaries}
        currentDate={currentDate}
        onSelectDay={(day) => {
          setActiveTab('schedule');
          setSelectedDay(day);
        }}
        onOpenSubject={(key) => setDetailSubjectKey(key)}
      />

      {/* Add / Edit Lesson Bottom Sheet */}
      <AnimatedBottomSheet
        visible={isEditorVisible}
        onClose={closeEditor}
        paddingBottom={Math.max(insets.bottom, 18)}
      >
        <View style={styles.sheetHeader}>
          <View>
            <Text style={[styles.sheetEyebrow, { color: colors.primary }]}>
              {editingLesson ? 'تعديل الموعد' : 'موعد جديد'}
            </Text>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              {editingLesson ? 'حدّث تفاصيل الدرس' : 'أضف درسًا لجدولك'}
            </Text>
          </View>
          <ScalePressable
            testID="close-editor"
            haptic
            onPress={closeEditor}
            style={[
              styles.closeButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Feather name="x" size={19} color={colors.foreground} />
          </ScalePressable>
        </View>

        <KeyboardAwareScrollViewCompat
          contentContainerStyle={styles.formContent}
          showsVerticalScrollIndicator={false}
          bottomOffset={24}
        >
          <Field
            label="اسم المادة / الدرس"
            value={form.title}
            placeholder="مثل: فيزياء"
            onChangeText={(value) => updateForm('title', value)}
          />
          <Field
            label="اسم المدرس (اختياري)"
            value={form.teacher}
            placeholder="مثل: أ. أحمد"
            onChangeText={(value) => updateForm('teacher', value)}
          />

          <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
            اليوم
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.formDays}
          >
            {DAYS.map((day) => {
              const active = form.day === day.key;
              return (
                <ScalePressable
                  key={day.key}
                  haptic
                  onPress={() => updateForm('day', day.key)}
                  style={[
                    styles.formDay,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.formDayText,
                      {
                        color: active
                          ? colors.primaryForeground
                          : colors.foreground,
                      },
                    ]}
                  >
                    {day.short}
                  </Text>
                </ScalePressable>
              );
            })}
          </ScrollView>

          <View style={styles.timeFields}>
            <View style={styles.halfField}>
              <TimeField
                label="من"
                value={form.start}
                onPress={() => openTimePicker('start')}
                onChangeText={(value) => updateForm('start', value)}
              />
            </View>
            <View style={styles.halfField}>
              <TimeField
                label="إلى"
                value={form.end}
                onPress={() => openTimePicker('end')}
                onChangeText={(value) => updateForm('end', value)}
              />
            </View>
          </View>

          <Field
            label="المكان أو السنتر (اختياري)"
            value={form.room}
            placeholder="اسم السنتر أو القاعة"
            onChangeText={(value) => updateForm('room', value)}
          />

          <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
            نظام الدفع
          </Text>
          <View style={{ flexDirection: 'row-reverse', gap: 9, marginBottom: 15 }}>
            <ScalePressable
              testID="editor-mode-monthly"
              haptic
              onPress={() => updateForm('paymentMode', 'monthly')}
              style={{
                flex: 1,
                paddingVertical: 11,
                paddingHorizontal: 10,
                borderRadius: 15,
                borderWidth: 1.5,
                backgroundColor:
                  form.paymentMode === 'monthly' ? colors.primarySoft : colors.card,
                borderColor:
                  form.paymentMode === 'monthly' ? colors.primary : colors.border,
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Feather
                name="calendar"
                size={16}
                color={
                  form.paymentMode === 'monthly'
                    ? colors.primary
                    : colors.mutedForeground
                }
              />
              <Text
                style={{
                  fontFamily: 'Inter_700Bold',
                  fontSize: 12.5,
                  color:
                    form.paymentMode === 'monthly'
                      ? colors.primary
                      : colors.foreground,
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
                باقة حصص ثم بالحصة
              </Text>
            </ScalePressable>

            <ScalePressable
              testID="editor-mode-per-class"
              haptic
              onPress={() => updateForm('paymentMode', 'per_class')}
              style={{
                flex: 1,
                paddingVertical: 11,
                paddingHorizontal: 10,
                borderRadius: 15,
                borderWidth: 1.5,
                backgroundColor:
                  form.paymentMode === 'per_class' ? colors.primarySoft : colors.card,
                borderColor:
                  form.paymentMode === 'per_class' ? colors.primary : colors.border,
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Feather
                name="dollar-sign"
                size={16}
                color={
                  form.paymentMode === 'per_class'
                    ? colors.primary
                    : colors.mutedForeground
                }
              />
              <Text
                style={{
                  fontFamily: 'Inter_700Bold',
                  fontSize: 12.5,
                  color:
                    form.paymentMode === 'per_class'
                      ? colors.primary
                      : colors.foreground,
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

          {form.paymentMode === 'monthly' ? (
            <>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                عدد الحصص في الشهر (قبل نظام بالحصة)
              </Text>
              <View style={styles.quotaPresetRow}>
                {QUOTA_PRESETS.map((preset) => {
                  const selected = Number(form.monthlyClasses) === preset;
                  return (
                    <ScalePressable
                      key={preset}
                      haptic
                      onPress={() => updateForm('monthlyClasses', String(preset))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: selected ? colors.primary : colors.card,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          {
                            color: selected
                              ? colors.primaryForeground
                              : colors.foreground,
                          },
                        ]}
                      >
                        {toArabicDigits(preset)} حصص
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
              <TextInput
                value={form.monthlyClasses}
                placeholder="مثال: 4"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                onChangeText={(value) =>
                  updateForm('monthlyClasses', value.replace(/[^0-9]/g, ''))
                }
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    marginBottom: 16,
                  },
                ]}
                textAlign="right"
              />
            </>
          ) : (
            <View
              style={{
                backgroundColor: colors.sky,
                borderRadius: 14,
                padding: 12,
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 8,
                marginBottom: 16,
              }}
            >
              <Feather name="info" size={16} color={colors.skyForeground} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 11.5,
                  lineHeight: 17,
                  color: colors.skyForeground,
                  textAlign: 'right',
                }}
              >
                المادة دي هتتحاسب بالحصة في كل مرة بدون اشتراك شهري أو تنبيهات تجديد يوم ١.
              </Text>
            </View>
          )}

          <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
            لون البطاقة
          </Text>
          <View style={styles.colorChoices}>
            {COLORS.map((color) => {
              const selected = form.color === color;
              const choiceColors = {
                lavender: colors.primary,
                coral: colors.coral,
                mint: colors.success,
                sky: colors.skyForeground,
                amber: colors.amberForeground,
              };
              return (
                <ScalePressable
                  key={color}
                  testID={`color-${color}`}
                  haptic
                  onPress={() => updateForm('color', color)}
                  style={[
                    styles.colorChoice,
                    {
                      backgroundColor: choiceColors[color],
                      borderColor: selected ? colors.foreground : 'transparent',
                      opacity: selected ? 1 : 0.55,
                    },
                  ]}
                >
                  {selected ? (
                    <Feather name="check" size={16} color="#FFFFFF" />
                  ) : null}
                </ScalePressable>
              );
            })}
          </View>

          <ScalePressable
            testID="save-lesson"
            haptic
            onPress={saveLesson}
            style={{ borderRadius: 18, overflow: 'hidden' }}
          >
            <LinearGradient
              colors={[colors.primary, '#4F3EC7']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.saveButton}
            >
              <Text style={styles.saveButtonText}>
                {editingLesson ? 'حفظ التعديلات' : 'إضافة إلى الجدول'}
              </Text>
              <Feather name="arrow-left" size={18} color="#FFFFFF" />
            </LinearGradient>
          </ScalePressable>

          {editingLesson ? (
            <ScalePressable
              testID="delete-lesson"
              haptic
              onPress={() => {
                closeEditor();
                deleteLesson(editingLesson);
              }}
              style={styles.deleteButton}
            >
              <Feather name="trash-2" size={16} color={colors.destructive} />
              <Text style={[styles.deleteText, { color: colors.destructive }]}>
                حذف هذا الموعد
              </Text>
            </ScalePressable>
          ) : null}
        </KeyboardAwareScrollViewCompat>
      </AnimatedBottomSheet>

      {/* Animated Launch Intro Screen */}
      <AnimatedIntro
        visible={showIntro}
        onFinish={() => setShowIntro(false)}
      />
    </View>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'numbers-and-punctuation';
}) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
        {label}
      </Text>
      <TextInput
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.foreground,
          },
        ]}
        textAlign="right"
      />
    </View>
  );
}

function TimeField({
  label,
  value,
  onPress,
  onChangeText,
}: {
  label: string;
  value: string;
  onPress: () => void;
  onChangeText: (value: string) => void;
}) {
  const colors = useColors();

  if (Platform.OS !== 'android') {
    return (
      <Field
        label={label}
        value={value}
        placeholder="09:00"
        onChangeText={onChangeText}
        keyboardType="numbers-and-punctuation"
      />
    );
  }

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
        {label}
      </Text>
      <ScalePressable
        testID={`time-picker-${label}`}
        haptic
        onPress={onPress}
        style={[
          styles.timePickerButton,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Feather name="clock" size={16} color={colors.primary} />
        <Text style={[styles.timePickerText, { color: colors.foreground }]}>
          {formatTime(value)}
        </Text>
      </ScalePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18 },
  toastWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 999,
  },
  toastPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
      },
      android: { elevation: 8 },
      web: { boxShadow: '0 8px 22px rgba(0,0,0,0.22)' } as object,
    }),
  },
  toastText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitleBox: { flex: 1 },
  eyebrow: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    textAlign: 'right',
    marginBottom: 3,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    letterSpacing: -0.6,
    textAlign: 'right',
  },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  aiHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6452DC',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellPulse: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  heroCard: {
    borderRadius: 26,
    padding: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  heroTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroLabelChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.13)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroLabelText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  heroCountdownChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroCountdownText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  heroTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 27,
    color: '#FFFFFF',
    textAlign: 'right',
    letterSpacing: -0.4,
  },
  heroMeta: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.78)',
    textAlign: 'right',
    marginTop: 6,
  },
  heroPaymentPill: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 14,
  },
  heroPaymentText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  sectionHeading: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
    textAlign: 'right',
  },
  sectionHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    textAlign: 'right',
    marginTop: 3,
  },
  daysScroll: {
    marginHorizontal: -18,
    marginBottom: 24,
  },
  daysRow: {
    paddingHorizontal: 18,
    gap: 8,
  },
  dayPill: {
    width: 82,
    height: 76,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dayName: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  dayDate: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10,
  },
  dayDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
    height: 5,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  addButton: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 12,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  addButtonText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  scheduleList: {
    gap: 11,
  },
  lessonCard: {
    borderRadius: 21,
    borderWidth: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 13,
    gap: 11,
  },
  timeColumn: {
    width: 52,
    alignItems: 'center',
  },
  startTime: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    textAlign: 'center',
  },
  endTime: {
    fontFamily: 'Inter_400Regular',
    fontSize: 9.5,
    textAlign: 'center',
  },
  timeLine: {
    width: 1.5,
    height: 16,
    borderRadius: 1,
    marginVertical: 4,
  },
  lessonAccent: {
    width: 3.5,
    alignSelf: 'stretch',
    minHeight: 54,
    borderRadius: 2,
  },
  lessonInfo: {
    flex: 1,
    minWidth: 0,
  },
  lessonTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lessonTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    flex: 1,
    textAlign: 'right',
  },
  colorTag: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacher: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    textAlign: 'right',
    marginTop: 3,
  },
  lessonMetaRow: {
    flexDirection: 'row-reverse',
    gap: 12,
    marginTop: 7,
  },
  metaItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 10.5,
  },
  lessonBadgeRow: {
    flexDirection: 'row-reverse',
    marginTop: 9,
  },
  lessonPaymentBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  lessonPaymentBadgeText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10.5,
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 34,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
  },
  emptyText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  emptyBtn: {
    marginTop: 15,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyLink: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  paymentsPreviewCard: {
    borderRadius: 21,
    borderWidth: 1,
    padding: 15,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  previewIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    textAlign: 'right',
  },
  previewSub: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    textAlign: 'right',
    marginTop: 3,
  },
  sheetHeader: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 14,
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetEyebrow: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    textAlign: 'right',
    marginBottom: 3,
  },
  sheetTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 21,
    textAlign: 'right',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formContent: {
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  field: { marginBottom: 15 },
  fieldLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    textAlign: 'right',
    marginBottom: 7,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  timePickerButton: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timePickerText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  formDays: { gap: 8, paddingBottom: 16 },
  formDay: {
    height: 38,
    minWidth: 48,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formDayText: { fontFamily: 'Inter_600SemiBold', fontSize: 11.5 },
  timeFields: { flexDirection: 'row-reverse', gap: 10 },
  halfField: { flex: 1 },
  quotaPresetRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginBottom: 9,
  },
  presetChip: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  colorChoices: {
    flexDirection: 'row-reverse',
    gap: 13,
    marginTop: 2,
    marginBottom: 22,
  },
  colorChoice: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButton: {
    height: 52,
    borderRadius: 17,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  saveButtonText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  deleteButton: {
    height: 44,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row-reverse',
    gap: 7,
  },
  deleteText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12.5,
  },
});