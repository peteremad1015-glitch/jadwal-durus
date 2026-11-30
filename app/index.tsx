import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Alert,
  Linking,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';

const NOTIFICATION_CHANNEL_ID = 'lesson-reminders';
const REMINDER_WINDOW_DAYS = 14;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type DayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

type Lesson = {
  id: string;
  title: string;
  teacher: string;
  day: DayKey;
  start: string;
  end: string;
  room: string;
  color: 'lavender' | 'coral' | 'mint' | 'sky' | 'amber';
  specialDate?: string;
  monthlyClasses?: number;
};

type LessonForm = Omit<Lesson, 'id' | 'monthlyClasses'> & { monthlyClasses: string };
type SubjectPayments = Record<string, string>; // normalized subject name -> last payment timestamp

const STORAGE_KEY = '@jadwal-durus/lessons-v2';
const PAYMENTS_STORAGE_KEY = '@jadwal-durus/subject-payments-v1';

const DAYS: { key: DayKey; name: string; short: string }[] = [
  { key: 'sat', name: 'السبت', short: 'سبت' },
  { key: 'sun', name: 'الأحد', short: 'أحد' },
  { key: 'mon', name: 'الإثنين', short: 'إثن' },
  { key: 'tue', name: 'الثلاثاء', short: 'ثلا' },
  { key: 'wed', name: 'الأربعاء', short: 'أرب' },
  { key: 'thu', name: 'الخميس', short: 'خمي' },
  { key: 'fri', name: 'الجمعة', short: 'جمع' },
];

const COLORS: Lesson['color'][] = ['lavender', 'coral', 'mint', 'sky', 'amber'];

const INITIAL_LESSONS: Lesson[] = [
  {
    id: 'chemistry',
    title: 'كيمياء',
    teacher: '—',
    day: 'sat',
    start: '09:00',
    end: '10:00',
    room: '—',
    color: 'lavender',
    monthlyClasses: 4,
  },
  {
    id: 'arabic',
    title: 'عربي',
    teacher: '—',
    day: 'sat',
    start: '17:30',
    end: '18:30',
    room: '—',
    color: 'coral',
    monthlyClasses: 4,
  },
  {
    id: 'sunday-lesson',
    title: 'درس',
    teacher: '—',
    day: 'sun',
    start: '10:00',
    end: '11:00',
    room: '—',
    color: 'mint',
    monthlyClasses: 4,
  },
  {
    id: 'physics',
    title: 'فيزياء',
    teacher: '—',
    day: 'tue',
    start: '09:30',
    end: '10:30',
    room: '—',
    color: 'sky',
    monthlyClasses: 4,
  },
  {
    id: 'sports',
    title: 'رياضة',
    teacher: '—',
    day: 'wed',
    start: '10:00',
    end: '11:00',
    room: '—',
    color: 'amber',
    monthlyClasses: 4,
  },
  {
    id: 'statistics-september-4',
    title: 'الإحصاء',
    teacher: '—',
    day: 'fri',
    start: '07:30',
    end: '08:30',
    room: '—',
    color: 'coral',
    specialDate: '2026-09-04',
    monthlyClasses: 4,
  },
];

const SPECIAL_DATE_LABELS: Record<string, string> = {
  '2026-09-04': '٤ سبتمبر فقط',
};

const emptyForm = (day: DayKey): LessonForm => ({
  title: '',
  teacher: '',
  day,
  start: '09:00',
  end: '10:00',
  room: '',
  color: 'lavender',
  monthlyClasses: '4',
});

const dayFromDate = (date: Date = new Date()): DayKey => {
  const day = date.getDay();
  const map: Record<number, DayKey> = {
    0: 'sun',
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
    6: 'sat',
  };
  return map[day] ?? 'sat';
};

const timeToMinutes = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

const formatTime = (value: string) => {
  const [rawHours, rawMinutes] = value.split(':').map(Number);
  const hours = rawHours || 0;
  const minutes = rawMinutes || 0;
  const displayHours = hours % 12 || 12;
  const suffix = hours >= 12 ? 'م' : 'ص';
  return `${displayHours}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

const dayNumberForKey: Record<DayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const toArabicDigits = (value: string | number) =>
  String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? digit);

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

const isoDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const startOfDay = (date: Date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

const formatDayDate = (date: Date) =>
  `${toArabicDigits(date.getDate())} ${ARABIC_MONTHS[date.getMonth()]}`;

const getDateForDay = (referenceDate: Date, day: DayKey) => {
  const nextDate = startOfDay(referenceDate);
  const daysUntilDay = (dayNumberForKey[day] - referenceDate.getDay() + 7) % 7;
  nextDate.setDate(referenceDate.getDate() + daysUntilDay);
  return nextDate;
};

const makeDateWithTime = (date: Date, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const result = new Date(date);
  result.setHours(hours || 0, minutes || 0, 0, 0);
  return result;
};

const specialDateToDate = (date: string, time: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(year, (month || 1) - 1, day || 1);
  return makeDateWithTime(result, time);
};

const getLessonOccurrences = (lesson: Lesson, from: Date, until: Date) => {
  const occurrences: Date[] = [];
  if (lesson.specialDate) {
    const date = specialDateToDate(lesson.specialDate, lesson.start);
    if (date > from && date <= until) occurrences.push(date);
    return occurrences;
  }

  for (let offset = 0; offset <= REMINDER_WINDOW_DAYS; offset += 1) {
    const candidateDay = new Date(from);
    candidateDay.setDate(from.getDate() + offset);
    if (candidateDay.getDay() === dayNumberForKey[lesson.day]) {
      const candidate = makeDateWithTime(candidateDay, lesson.start);
      if (candidate > from && candidate <= until) occurrences.push(candidate);
    }
  }
  return occurrences;
};

const normalizeSubject = (value: string) => value.trim().toLocaleLowerCase('ar');

const getSubjectLessons = (lessons: Lesson[], subject: string) =>
  lessons.filter((lesson) => normalizeSubject(lesson.title) === normalizeSubject(subject));

const subjectQuota = (lessons: Lesson[]) =>
  Math.max(1, lessons[0]?.monthlyClasses ?? 4);

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const getMonthOccurrences = (lessons: Lesson[], dateInMonth: Date) => {
  const occurrences: Date[] = [];
  const start = new Date(dateInMonth.getFullYear(), dateInMonth.getMonth(), 1);
  const end = new Date(dateInMonth.getFullYear(), dateInMonth.getMonth() + 1, 0, 23, 59, 59, 999);
  for (const lesson of lessons) {
    if (lesson.specialDate) {
      const occurrence = specialDateToDate(lesson.specialDate, lesson.end);
      if (occurrence >= start && occurrence <= end) occurrences.push(occurrence);
      continue;
    }
    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() === dayNumberForKey[lesson.day]) {
        occurrences.push(makeDateWithTime(cursor, lesson.end));
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return occurrences.sort((a, b) => a.getTime() - b.getTime());
};

const getCompletedClassCount = (lessons: Lesson[], now: Date) =>
  getMonthOccurrences(lessons, now).filter((occurrence) => occurrence <= now).length;

const getQuotaCompletionDate = (lessons: Lesson[], dateInMonth: Date, quota: number) =>
  getMonthOccurrences(lessons, dateInMonth)[quota - 1] ?? null;

type LessonPreview = {
  lesson: Lesson;
  occurrence: Date;
  status: 'active' | 'upcoming';
};

const getNextLessonPreview = (lessons: Lesson[], now: Date): LessonPreview | null => {
  const currentDay = dayFromDate(now);
  const todayLessons = lessons
    .filter(
      (lesson) =>
        lesson.day === currentDay && (!lesson.specialDate || lesson.specialDate === isoDateKey(now)),
    )
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  for (const lesson of todayLessons) {
    const start = makeDateWithTime(now, lesson.start);
    const end = makeDateWithTime(now, lesson.end);
    if (start <= now && now < end) {
      return { lesson, occurrence: start, status: 'active' };
    }
  }

  const laterToday = todayLessons.find((lesson) => makeDateWithTime(now, lesson.start) > now);
  if (laterToday) {
    return {
      lesson: laterToday,
      occurrence: makeDateWithTime(now, laterToday.start),
      status: 'upcoming',
    };
  }

  const until = new Date(now);
  until.setDate(now.getDate() + 8);
  const upcoming = lessons
    .flatMap((lesson) =>
      getLessonOccurrences(lesson, now, until).map((occurrence) => ({ lesson, occurrence })),
    )
    .sort((a, b) => a.occurrence.getTime() - b.occurrence.getTime())[0];

  return upcoming ? { ...upcoming, status: 'upcoming' } : null;
};

const getPreviewLabel = (preview: LessonPreview, now: Date) => {
  if (preview.status === 'active') return 'الدرس الآن';
  const daysAway = Math.round(
    (startOfDay(preview.occurrence).getTime() - startOfDay(now).getTime()) / (24 * 60 * 60 * 1000),
  );
  if (daysAway === 1) return 'درس بكرا';
  if (daysAway === 0) return 'درس اليوم';
  return 'الدرس القادم';
};

const ensureNotificationChannel = async () => {
  if (Platform.OS !== 'android') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'تنبيهات الدروس',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#F28C79',
    });
  }
};

const scheduleLessonReminders = async (lessons: Lesson[], payments: SubjectPayments = {}) => {
  if (Platform.OS === 'web') return 0;

  await ensureNotificationChannel();

  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  const until = new Date(now);
  until.setDate(now.getDate() + REMINDER_WINDOW_DAYS);
  const tuitionReminderUntil = new Date(now);
  tuitionReminderUntil.setDate(now.getDate() + 120);
  let scheduledCount = 0;

  for (const lesson of lessons) {
    const occurrences = getLessonOccurrences(lesson, now, until);
    for (const occurrence of occurrences) {
      const reminderDate = new Date(occurrence);
      reminderDate.setDate(occurrence.getDate() - 1);
      reminderDate.setHours(23, 0, 0, 0);

      if (reminderDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'درس غدًا',
            body: `${lesson.title} غدًا الساعة ${formatTime(lesson.start)}`,
            sound: 'default',
            data: { lessonId: lesson.id, kind: 'tomorrow' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminderDate,
            channelId: NOTIFICATION_CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }

      const wakeDate = new Date(occurrence.getTime() - 30 * 60 * 1000);
      if (wakeDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'موعد الاستيقاظ',
            body: `اصحَ الآن — درس ${lesson.title} يبدأ الساعة ${formatTime(lesson.start)}`,
            sound: 'default',
            data: { lessonId: lesson.id, kind: 'wake-up' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: wakeDate,
            channelId: NOTIFICATION_CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }
    }
  }

  const subjects = [...new Set(lessons.map((lesson) => lesson.title.trim()).filter(Boolean))];
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1, 9, 0, 0, 0);
  for (const subject of subjects) {
    const group = getSubjectLessons(lessons, subject);
    const quota = subjectQuota(group);
    const occurrences = getMonthOccurrences(group, now);
    for (let index = quota - 1; index < occurrences.length; index += 1) {
      const occurrence = occurrences[index];
      if (occurrence <= now || occurrence >= monthEnd) continue;
      const extraClassNumber = index - quota + 1;
      const isQuotaReached = extraClassNumber === 0;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: isQuotaReached ? 'اكتملت حصص الشهر' : 'حصة إضافية بالحصة',
          body: isQuotaReached
            ? `اكتمل عدد ${quota} حصة لمادة ${subject}. أي حصة أخرى هذا الشهر تُحاسب بالحصة.`
            : `موعد حصة إضافية لمادة ${subject} (رقم ${extraClassNumber} بعد العدد الشهري) — تُحاسب بالحصة.`,
          sound: 'default',
          data: { kind: isQuotaReached ? 'quota-reached' : 'extra-class', subject },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: occurrence, channelId: NOTIFICATION_CHANNEL_ID },
      });
      scheduledCount += 1;
    }
  }

  if (nextMonthStart > now && nextMonthStart.getTime() <= tuitionReminderUntil.getTime()) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'موعد دفع مصاريف الشهر',
        body: 'تذكير: موعد دفع مصاريف المواد في اليوم الأول من الشهر.',
        sound: 'default',
        data: { kind: 'monthly-tuition-due', month: monthKey(nextMonthStart) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nextMonthStart, channelId: NOTIFICATION_CHANNEL_ID },
    });
    scheduledCount += 1;
  }
  return scheduledCount;
};

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [lessons, setLessons] = useState<Lesson[]>(INITIAL_LESSONS);
  const [payments, setPayments] = useState<SubjectPayments>({});
  const [selectedDay, setSelectedDay] = useState<DayKey>(dayFromDate());
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditorVisible, setIsEditorVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [form, setForm] = useState<LessonForm>(emptyForm(selectedDay));
  const [notificationPermission, setNotificationPermission] =
    useState<Notifications.NotificationPermissionsStatus | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const lastPhoneDate = useRef(dateKey(new Date()));

  useEffect(() => {
    const loadLessons = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (saved) setLessons((JSON.parse(saved) as Lesson[]).map((lesson) => ({ ...lesson, monthlyClasses: lesson.monthlyClasses ?? 4 })));
        const savedPayments = await AsyncStorage.getItem(PAYMENTS_STORAGE_KEY);
        if (savedPayments) setPayments(JSON.parse(savedPayments) as SubjectPayments);
      } catch {
        setLessons(INITIAL_LESSONS);
      } finally {
        setIsLoaded(true);
      }
    };
    void loadLessons();
  }, []);

  useEffect(() => {
    if (isLoaded) {
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lessons));
      void AsyncStorage.setItem(PAYMENTS_STORAGE_KEY, JSON.stringify(payments));
    }
  }, [isLoaded, lessons, payments]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const loadNotificationPermission = async () => {
      try {
        await ensureNotificationChannel();
        const permission = await Notifications.getPermissionsAsync();
        setNotificationPermission(permission);
      } catch {
        setNotificationPermission(null);
      }
    };
    void loadNotificationPermission();
  }, []);

  useEffect(() => {
    const syncPhoneDay = () => {
      const nextDate = new Date();
      setCurrentDate(nextDate);
      const nextDateKey = dateKey(nextDate);
      if (lastPhoneDate.current !== nextDateKey) {
        lastPhoneDate.current = nextDateKey;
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

  useEffect(() => {
    if (!isLoaded || Platform.OS === 'web' || !notificationPermission?.granted) return;
    void scheduleLessonReminders(lessons, payments);
  }, [isLoaded, lessons, payments, monthKey(currentDate), notificationPermission?.granted]);

  const selectedDayLessons = useMemo(
    () =>
      lessons
        .filter((lesson) => lesson.day === selectedDay)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [lessons, selectedDay],
  );

  const today = DAYS.find((day) => day.key === selectedDay) ?? DAYS[0];
  const isHoliday = selectedDay === 'mon' || selectedDay === 'thu' || selectedDay === 'fri';
  const nextLessonPreview = useMemo(
    () => getNextLessonPreview(lessons, currentDate),
    [lessons, currentDate],
  );

  const pulse = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
      Alert.alert('الإشعارات', 'الإشعارات تعمل من تطبيق أندرويد على الهاتف.');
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
        const scheduledCount = await scheduleLessonReminders(lessons, payments);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (scheduledCount > 0) {
          Alert.alert(
            'تم تفعيل التنبيهات',
            `تم جدولة ${scheduledCount} تنبيهًا للمواعيد والحصص الإضافية، مع تذكير بموعد مصاريف الشهر.`,
          );
        } else {
          Alert.alert(
            'تم السماح بالإشعارات',
            'لا توجد تنبيهات قادمة لجدول الدروس أو المصاريف حاليًا.',
          );
        }
      } else if (!permission.canAskAgain) {
        Alert.alert('الإشعارات مغلقة', 'افتح إعدادات الهاتف واسمح للتطبيق بإرسال الإشعارات.', [
          { text: 'ليس الآن', style: 'cancel' },
          { text: 'فتح الإعدادات', onPress: () => void Linking.openSettings() },
        ]);
      }
    } catch {
      Alert.alert('تعذر تفعيل الإشعارات', 'حاول مرة أخرى من زر الجرس.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const openNewLesson = () => {
    void pulse();
    setEditingLesson(null);
    setForm(emptyForm(selectedDay));
    setIsEditorVisible(true);
  };

  const openEditLesson = (lesson: Lesson) => {
    void pulse();
    setEditingLesson(lesson);
    setForm({
      title: lesson.title,
      teacher: lesson.teacher,
      day: lesson.day,
      start: lesson.start,
      end: lesson.end,
      room: lesson.room,
      color: lesson.color,
      monthlyClasses: String(lesson.monthlyClasses ?? 4),
    });
    setIsEditorVisible(true);
  };

  const closeEditor = () => setIsEditorVisible(false);

  const saveLesson = () => {
    if (!form.title.trim()) {
      Alert.alert('بيانات ناقصة', 'اكتب اسم الدرس أولًا.');
      return;
    }
    if (!form.start.trim() || !form.end.trim()) {
      Alert.alert('بيانات ناقصة', 'أضف وقت بداية ونهاية الدرس.');
      return;
    }
    const nextLesson: Lesson = {
      ...form,
      monthlyClasses: Math.max(1, Number(form.monthlyClasses) || 4),
      title: form.title.trim(),
      teacher: form.teacher.trim() || 'بدون اسم مدرس',
      room: form.room.trim() || '—',
      id: editingLesson?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
    setLessons((current) =>
      editingLesson
        ? current.map((lesson) =>
            lesson.id === editingLesson.id || normalizeSubject(lesson.title) === normalizeSubject(nextLesson.title)
              ? { ...lesson, ...(lesson.id === editingLesson.id ? nextLesson : {}), monthlyClasses: nextLesson.monthlyClasses }
              : lesson,
          )
        : [...current, nextLesson],
    );
    setSelectedDay(form.day);
    setIsEditorVisible(false);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const deleteLesson = (lesson: Lesson) => {
    Alert.alert('حذف الدرس؟', `سيتم حذف «${lesson.title}» من جدولك.`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => {
          setLessons((current) => current.filter((item) => item.id !== lesson.id));
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    ]);
  };

  const recordSubjectPayment = (subject: string) => {
    Alert.alert('تسجيل الدفع', `تأكيد تسجيل دفع مصاريف مادة «${subject}»؟ العدّ الشهري للحصص يبدأ من أول الشهر.`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'تم الدفع',
        onPress: () => {
          setPayments((current) => ({ ...current, [normalizeSubject(subject)]: new Date().toISOString() }));
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    ]);
  };

  const updateForm = (field: keyof LessonForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.background === '#0E1320' ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 18,
            paddingBottom: insets.bottom + 116,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>الجدول الأسبوعي</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>جدول دروسي</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              testID="notification-settings"
              onPress={() => void enableNotifications()}
              disabled={notificationBusy}
              style={({ pressed }) => [
                styles.notificationButton,
                {
                  backgroundColor: colors.card,
                  borderColor: notificationPermission?.granted ? colors.success : colors.border,
                  opacity: pressed || notificationBusy ? 0.65 : 1,
                },
              ]}
            >
              <Feather
                name={notificationPermission?.granted ? 'bell' : 'bell-off'}
                size={17}
                color={notificationPermission?.granted ? colors.success : colors.mutedForeground}
              />
              <View
                style={[
                  styles.notificationDot,
                  { backgroundColor: notificationPermission?.granted ? colors.success : colors.coral },
                ]}
              />
            </Pressable>
            <View style={[styles.headerMark, { backgroundColor: colors.navy }]}>
              <Feather name="calendar" size={21} color={colors.coral} />
            </View>
          </View>
        </View>

        <View style={[styles.summaryCard, { backgroundColor: colors.navy }]}>
          <View style={styles.summaryCopy}>
            <View style={styles.summaryLabelRow}>
              <View style={[styles.liveDot, { backgroundColor: colors.coral }]} />
              <Text style={[styles.summaryLabel, { color: colors.coral }]}>
                {nextLessonPreview ? getPreviewLabel(nextLessonPreview, currentDate) : 'مواعيدك القادمة'}
              </Text>
            </View>
            <Text style={[styles.summaryTitle, { color: colors.summaryForeground }]} numberOfLines={2}>
              {nextLessonPreview?.lesson.title ?? 'جدولك هادئ'}
            </Text>
            <Text style={[styles.summaryMeta, { color: colors.summaryMuted }]}>
              {nextLessonPreview
                ? `${getPreviewLabel(nextLessonPreview, currentDate)} · ${
                    DAYS.find((day) => day.key === nextLessonPreview.lesson.day)?.name ?? ''
                  } · ${formatDayDate(nextLessonPreview.occurrence)} · ${formatTime(nextLessonPreview.lesson.start)}`
                : 'لا توجد مواعيد قريبة'}
            </Text>
          </View>
          <View style={styles.summaryShape}>
            <View style={[styles.shapeLine, { backgroundColor: colors.coral }]} />
            <View style={[styles.shapeLine, styles.shapeLineShort, { backgroundColor: colors.primary }]} />
            <View style={[styles.shapeDot, { backgroundColor: colors.summaryDot }]} />
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>أيام الأسبوع</Text>
          <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>اختر يومًا</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysRow}
          style={styles.daysScroll}
        >
          {DAYS.map((day) => {
            const isSelected = day.key === selectedDay;
            return (
              <Pressable
                key={day.key}
                testID={`day-${day.key}`}
                onPress={() => {
                  void pulse();
                  setSelectedDay(day.key);
                }}
                style={({ pressed }) => [
                   styles.dayPill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                 <Text style={[styles.dayName, { color: isSelected ? colors.primaryForeground : colors.foreground }]}>
                   {day.name}
                 </Text>
                 <Text style={[styles.dayDate, { color: isSelected ? colors.primaryForeground : colors.mutedForeground }]}>
                   {formatDayDate(getDateForDay(currentDate, day.key))}
                 </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>مواعيد {today.name}</Text>
            <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
              {selectedDay === 'fri'
                ? 'إجازة · استثناء ٤ سبتمبر'
                : selectedDayLessons.length
                  ? `${selectedDayLessons.length} مواعيد اليوم`
                  : 'إجازة'}
            </Text>
          </View>
          <Pressable
            testID="add-lesson"
            onPress={openNewLesson}
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: colors.coral, opacity: pressed ? 0.76 : 1 },
            ]}
          >
            <Feather name="plus" size={18} color={colors.card} />
            <Text style={[styles.addButtonText, { color: colors.card }]}>إضافة</Text>
          </Pressable>
        </View>

        {selectedDayLessons.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.lavender }]}>
              <Feather name="coffee" size={23} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {isHoliday ? 'إجازة' : 'لا توجد دروس اليوم'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {isHoliday ? 'استمتع بيوم هادئ.' : 'أضف موعدًا جديدًا ليظهر هنا.'}
            </Text>
            {!isHoliday ? (
              <Pressable onPress={openNewLesson} testID="empty-add-lesson">
                <Text style={[styles.emptyLink, { color: colors.primary }]}>أضف أول درس</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.scheduleList}>
            {selectedDayLessons.map((lesson, index) => {
              const tone = {
                lavender: { bg: colors.lavender, text: colors.primary },
                coral: { bg: colors.accent, text: colors.accentForeground },
                mint: { bg: colors.mint, text: colors.mintForeground },
                sky: { bg: colors.sky, text: colors.skyForeground },
                amber: { bg: colors.amber, text: colors.amberForeground },
              }[lesson.color];
              return (
                <Pressable
                  key={lesson.id}
                  testID={`lesson-${lesson.id}`}
                  onPress={() => openEditLesson(lesson)}
                  style={({ pressed }) => [
                    styles.lessonCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: pressed ? colors.primary : colors.border,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <View style={styles.timeColumn}>
                    <Text style={[styles.startTime, { color: colors.foreground }]}>{formatTime(lesson.start)}</Text>
                    <View style={[styles.timeLine, { backgroundColor: index === selectedDayLessons.length - 1 ? 'transparent' : colors.border }]} />
                    <Text style={[styles.endTime, { color: colors.mutedForeground }]}>{formatTime(lesson.end)}</Text>
                  </View>
                  <View style={[styles.lessonAccent, { backgroundColor: tone.text }]} />
                  <View style={styles.lessonInfo}>
                    <View style={styles.lessonTopRow}>
                      <Text style={[styles.lessonTitle, { color: colors.foreground }]} numberOfLines={1}>
                        {lesson.title}
                      </Text>
                      <View style={[styles.colorTag, { backgroundColor: tone.bg }]}>
                        <Feather name="book-open" size={13} color={tone.text} />
                      </View>
                    </View>
                    <Text style={[styles.teacher, { color: colors.mutedForeground }]}>{lesson.teacher}</Text>
                    <View style={styles.lessonMetaRow}>
                      <View style={styles.metaItem}>
                        <Feather name="map-pin" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{lesson.room}</Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Feather name={lesson.specialDate ? 'calendar' : 'clock'} size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {lesson.specialDate
                            ? SPECIAL_DATE_LABELS[lesson.specialDate]
                            : `${timeToMinutes(lesson.end) - timeToMinutes(lesson.start)} دقيقة`}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={[styles.sectionHeading, { marginTop: 28 }]}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>مصاريف المواد</Text>
            <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>الدفع يوم ١ من الشهر · وبعد العدد المحدد تُحسب كل حصة بالحصة</Text>
          </View>
          <Feather name="credit-card" size={19} color={colors.primary} />
        </View>
        <View style={styles.paymentList}>
          {[...new Set(lessons.map((lesson) => lesson.title.trim()).filter(Boolean))].map((subject) => {
            const group = getSubjectLessons(lessons, subject);
            const quota = subjectQuota(group);
            const paidAt = payments[normalizeSubject(subject)];
            const paidThisMonth = Boolean(paidAt && monthKey(new Date(paidAt)) === monthKey(currentDate));
            const count = getCompletedClassCount(group, currentDate);
            const extras = Math.max(0, count - quota);
            const due = count >= quota;
            return (
              <View key={normalizeSubject(subject)} style={[styles.paymentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.paymentTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.paymentTitle, { color: colors.foreground }]}>{subject}</Text>
                    <Text style={[styles.paymentMeta, { color: due ? colors.destructive : colors.mutedForeground }]}>
                      {extras > 0 ? `اكتملت الحصص الأساسية · ${toArabicDigits(extras)} حصة إضافية بالحصة` : due ? 'اكتمل عدد الحصص الأساسية لهذا الشهر' : `${toArabicDigits(count)} من ${toArabicDigits(quota)} حصة هذا الشهر`}
                    </Text>
                  </View>
                  <Feather name={due ? 'alert-circle' : 'book-open'} size={18} color={due ? colors.destructive : colors.primary} />
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
                  <View style={[styles.progressFill, { width: `${Math.min(100, (count / quota) * 100)}%`, backgroundColor: due ? colors.destructive : colors.primary }]} />
                </View>
                <Pressable onPress={() => recordSubjectPayment(subject)} disabled={paidThisMonth} style={({ pressed }) => [styles.paymentButton, { backgroundColor: paidThisMonth ? colors.muted : due ? colors.coral : colors.secondary, opacity: pressed ? 0.75 : 1 }]}>
                  <Text style={[styles.paymentButtonText, { color: due ? colors.card : colors.secondaryForeground }]}>{paidThisMonth ? 'تم تسجيل دفع هذا الشهر' : 'سجّل دفع مصاريف الشهر'}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>

      </ScrollView>

      <Modal visible={isEditorVisible} animationType="slide" transparent onRequestClose={closeEditor}>
        <View style={[styles.modalBackdrop, { backgroundColor: 'rgba(23,32,51,0.42)' }]}>
          <View
            style={[
              styles.editorSheet,
              { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 18) },
            ]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            </View>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetEyebrow, { color: colors.primary }]}>
                  {editingLesson ? 'تعديل الموعد' : 'موعد جديد'}
                </Text>
                <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
                  {editingLesson ? 'حدّث تفاصيل الدرس' : 'أضف درسًا لجدولك'}
                </Text>
              </View>
              <Pressable
                testID="close-editor"
                onPress={closeEditor}
                style={[styles.closeButton, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Feather name="x" size={19} color={colors.foreground} />
              </Pressable>
            </View>
            <KeyboardAwareScrollViewCompat
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
              bottomOffset={24}
            >
              <Field label="اسم الدرس" value={form.title} placeholder="مثل: الرياضيات" onChangeText={(value) => updateForm('title', value)} />
              <Field label="اسم المدرس" value={form.teacher} placeholder="مثل: أ. أحمد" onChangeText={(value) => updateForm('teacher', value)} />

              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>اليوم</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.formDays}>
                {DAYS.map((day) => {
                  const active = form.day === day.key;
                  return (
                    <Pressable
                      key={day.key}
                      onPress={() => updateForm('day', day.key)}
                      style={[
                        styles.formDay,
                        {
                          backgroundColor: active ? colors.primary : colors.card,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.formDayText, { color: active ? colors.primaryForeground : colors.foreground }]}>
                        {day.short}
                      </Text>
                    </Pressable>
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
              <Field label="المكان" value={form.room} placeholder="قاعة أو رابط" onChangeText={(value) => updateForm('room', value)} />
              <Field label="عدد الحصص في الشهر لهذه المادة" value={String(form.monthlyClasses ?? 4)} placeholder="مثال: ٨" keyboardType="numbers-and-punctuation" onChangeText={(value) => updateForm('monthlyClasses', value.replace(/[^0-9]/g, ''))} />

              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>لون الموعد</Text>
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
                    <Pressable
                      key={color}
                      testID={`color-${color}`}
                      onPress={() => updateForm('color', color)}
                      style={[
                        styles.colorChoice,
                        {
                          backgroundColor: choiceColors[color],
                          borderColor: selected ? colors.foreground : 'transparent',
                          opacity: selected ? 1 : 0.52,
                        },
                      ]}
                    >
                      {selected ? <Feather name="check" size={16} color={colors.card} /> : null}
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                testID="save-lesson"
                onPress={saveLesson}
                style={({ pressed }) => [
                  styles.saveButton,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={[styles.saveButtonText, { color: colors.primaryForeground }]}>
                  {editingLesson ? 'حفظ التعديلات' : 'إضافة إلى الجدول'}
                </Text>
                <Feather name="arrow-left" size={18} color={colors.primaryForeground} />
              </Pressable>
              {editingLesson ? (
                <Pressable
                  testID="delete-lesson"
                  onPress={() => {
                    closeEditor();
                    deleteLesson(editingLesson);
                  }}
                  style={styles.deleteButton}
                >
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                  <Text style={[styles.deleteText, { color: colors.destructive }]}>حذف هذا الموعد</Text>
                </Pressable>
              ) : null}
            </KeyboardAwareScrollViewCompat>
          </View>
        </View>
      </Modal>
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
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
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
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <Pressable
        testID={`time-picker-${label}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.timePickerButton,
          {
            backgroundColor: colors.card,
            borderColor: pressed ? colors.primary : colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Feather name="clock" size={16} color={colors.primary} />
        <Text style={[styles.timePickerText, { color: colors.foreground }]}>{formatTime(value)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  headerActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  notificationButton: {
    width: 43,
    height: 43,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationDot: { position: 'absolute', top: 8, right: 8, width: 6, height: 6, borderRadius: 3 },
  eyebrow: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    letterSpacing: 0.3,
    textAlign: 'right',
    marginBottom: 6,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 31,
    letterSpacing: -1,
    textAlign: 'right',
  },
  headerMark: {
    width: 47,
    height: 47,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  summaryCard: {
    minHeight: 174,
    borderRadius: 25,
    padding: 23,
    overflow: 'hidden',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 29,
  },
  summaryCopy: { alignItems: 'flex-end' },
  summaryLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 13 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  summaryLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  summaryTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    lineHeight: 31,
    textAlign: 'right',
    letterSpacing: -0.6,
  },
  summaryMeta: { fontFamily: 'Inter_500Medium', fontSize: 12, marginTop: 14, textAlign: 'right' },
  summaryShape: { width: 80, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-12deg' }] },
  shapeLine: { width: 58, height: 17, borderRadius: 9, marginBottom: 8, opacity: 0.9 },
  shapeLineShort: { width: 39, alignSelf: 'flex-end', marginRight: 8, opacity: 0.75 },
  shapeDot: { width: 16, height: 16, borderRadius: 8, alignSelf: 'flex-start', marginLeft: 4, marginTop: 4 },
  sectionHeading: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 13,
  },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 18, textAlign: 'right' },
  sectionHint: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'right', marginTop: 5 },
  daysScroll: { marginHorizontal: -20, marginBottom: 28 },
  daysRow: { paddingHorizontal: 20, gap: 9 },
  dayPill: {
    width: 88,
    height: 74,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayName: { fontFamily: 'Inter_700Bold', fontSize: 12, textAlign: 'center', marginBottom: 7 },
  dayDate: { fontFamily: 'Inter_500Medium', fontSize: 10, textAlign: 'center' },
  addButton: {
    height: 37,
    paddingHorizontal: 14,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  scheduleList: { gap: 11 },
  paymentList: { gap: 11, marginBottom: 10 },
  paymentCard: { borderWidth: 1, borderRadius: 18, padding: 15, gap: 12 },
  paymentTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  paymentTitle: { fontFamily: 'Inter_700Bold', fontSize: 14, textAlign: 'right' },
  paymentMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'right', marginTop: 5 },
  progressTrack: { height: 6, borderRadius: 4, overflow: 'hidden', alignItems: 'flex-end' },
  progressFill: { height: 6, borderRadius: 4 },
  paymentButton: { minHeight: 39, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  paymentButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  lessonCard: {
    minHeight: 105,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 13,
    gap: 11,
  },
  timeColumn: { width: 49, alignItems: 'center' },
  startTime: { fontFamily: 'Inter_700Bold', fontSize: 11, textAlign: 'center' },
  endTime: { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'center' },
  timeLine: { width: 1, height: 18, marginVertical: 4 },
  lessonAccent: { width: 3, height: 63, borderRadius: 2 },
  lessonInfo: { flex: 1, minWidth: 0 },
  lessonTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lessonTitle: { fontFamily: 'Inter_700Bold', fontSize: 15, flex: 1, textAlign: 'right' },
  colorTag: { width: 29, height: 29, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  teacher: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'right', marginTop: 5 },
  lessonMetaRow: { flexDirection: 'row-reverse', gap: 12, marginTop: 10 },
  metaItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  metaText: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  emptyCard: {
    minHeight: 202,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 25,
  },
  emptyIcon: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 7 },
  emptyLink: { fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 15 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  editorSheet: { maxHeight: '92%', borderTopLeftRadius: 29, borderTopRightRadius: 29, paddingTop: 7 },
  sheetHandleWrap: { alignItems: 'center', paddingVertical: 8 },
  sheetHandle: { width: 38, height: 4, borderRadius: 3 },
  sheetHeader: { paddingHorizontal: 20, paddingTop: 7, paddingBottom: 15, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  sheetEyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textAlign: 'right', marginBottom: 5 },
  sheetTitle: { fontFamily: 'Inter_700Bold', fontSize: 21, textAlign: 'right' },
  closeButton: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  formContent: { paddingHorizontal: 20, paddingBottom: 20 },
  field: { marginBottom: 16 },
  fieldLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, textAlign: 'right', marginBottom: 8 },
  input: { height: 49, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: 'Inter_400Regular', fontSize: 13 },
  timePickerButton: {
    height: 49,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timePickerText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  formDays: { gap: 8, paddingBottom: 18 },
  formDay: { height: 38, minWidth: 47, paddingHorizontal: 9, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  formDayText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  timeFields: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  colorChoices: { flexDirection: 'row-reverse', gap: 13, marginTop: 1, marginBottom: 23 },
  colorChoice: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  saveButton: { height: 54, borderRadius: 17, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 10 },
  saveButtonText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  deleteButton: { height: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  deleteText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});