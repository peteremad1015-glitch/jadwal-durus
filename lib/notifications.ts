import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  buildAllSubjectSummaries,
  getLessonBadgeForDate,
  getNextMonthFirstOccurrence,
} from './payments';
import {
  ARABIC_MONTHS,
  DAY_NUMBER_FOR_KEY,
  Lesson,
  SubjectCyclesMap,
  formatDayDate,
  formatTime,
  makeDateWithTime,
  monthKey,
  nextMonthStart,
  normalizeSubject,
  specialDateToDate,
  startOfDay,
  toArabicDigits,
} from './types';

export const NOTIFICATION_CHANNEL_ID = 'lesson-reminders';
export const PAYMENT_CHANNEL_ID = 'payment-reminders';
const REMINDER_WINDOW_DAYS = 14;
const MAX_SCHEDULED = 56;

export const ensureNotificationChannel = async () => {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
    name: 'تنبيهات الدروس',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#6757D9',
  });

  await Notifications.setNotificationChannelAsync(PAYMENT_CHANNEL_ID, {
    name: 'تنبيهات مصاريف الشهر والحصص',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 300, 200, 300],
    lightColor: '#F28C79',
  });
};

const getLessonOccurrencesInWindow = (
  lesson: Lesson,
  from: Date,
  windowDays: number,
) => {
  const occurrences: Date[] = [];
  const until = new Date(from);
  until.setDate(from.getDate() + windowDays);

  if (lesson.specialDate) {
    const start = specialDateToDate(lesson.specialDate, lesson.start);
    if (start > from && start <= until) occurrences.push(start);
    return occurrences;
  }

  for (let offset = 0; offset <= windowDays; offset += 1) {
    const candidateDay = startOfDay(from);
    candidateDay.setDate(candidateDay.getDate() + offset);
    if (candidateDay.getDay() === DAY_NUMBER_FOR_KEY[lesson.day]) {
      const candidate = makeDateWithTime(candidateDay, lesson.start);
      if (candidate > from && candidate <= until) occurrences.push(candidate);
    }
  }
  return occurrences;
};

export const scheduleLessonReminders = async (
  lessons: Lesson[],
  cycles: SubjectCyclesMap,
) => {
  if (Platform.OS === 'web') return 0;

  await ensureNotificationChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const summaries = buildAllSubjectSummaries(lessons, cycles, now);
  const summaryMap = new Map(summaries.map((s) => [s.subjectKey, s]));
  const queued: {
    date: Date;
    title: string;
    body: string;
    channelId: string;
    data: Record<string, string>;
  }[] = [];

  // 1. Contextual night-before + 30-min wake-up reminders
  for (const lesson of lessons) {
    const summary = summaryMap.get(normalizeSubject(lesson.title));
    const occurrences = getLessonOccurrencesInWindow(
      lesson,
      now,
      REMINDER_WINDOW_DAYS,
    );

    for (const occStart of occurrences) {
      const badge = getLessonBadgeForDate(summary, lesson, occStart, now);
      let paymentHint = '';
      if (badge.kind === 'per_class_always') {
        paymentHint = ' • 💰 المادة دي بالحصة — متنساش فلوس الحصة معاك.';
      } else if (badge.kind === 'pay_per_class') {
        paymentHint = ' • ⚠️ الشهر خلص: الحصة دي بالحصة في السنتر!';
      } else if (badge.kind === 'last_of_quota') {
        paymentHint = ' • 📌 دي آخر حصة في الشهر قبل نظام بالحصة.';
      } else if (badge.kind === 'renewal_due') {
        paymentHint = ` • 💳 بداية شهر ${ARABIC_MONTHS[occStart.getMonth()]}: متنساش دفع الاشتراك في السنتر.`;
      }

      const reminderDate = new Date(occStart);
      reminderDate.setDate(occStart.getDate() - 1);
      reminderDate.setHours(23, 0, 0, 0);

      if (reminderDate > now) {
        queued.push({
          date: reminderDate,
          title:
            badge.kind === 'pay_per_class' || badge.kind === 'per_class_always'
              ? `درس غدًا (بالحصة) · ${lesson.title}`
              : badge.kind === 'last_of_quota'
                ? `آخر حصة في الشهر غدًا · ${lesson.title}`
                : badge.kind === 'renewal_due'
                  ? `موعد دفع الاشتراك غدًا · ${lesson.title}`
                  : `درس غدًا · ${lesson.title}`,
          body: `${lesson.title} الساعة ${formatTime(lesson.start)}${paymentHint}`,
          channelId:
            badge.kind === 'pay_per_class' ||
            badge.kind === 'per_class_always' ||
            badge.kind === 'renewal_due'
              ? PAYMENT_CHANNEL_ID
              : NOTIFICATION_CHANNEL_ID,
          data: { lessonId: lesson.id, kind: 'tomorrow' },
        });
      }

      const wakeDate = new Date(occStart.getTime() - 30 * 60 * 1000);
      if (wakeDate > now) {
        queued.push({
          date: wakeDate,
          title:
            badge.kind === 'pay_per_class' || badge.kind === 'per_class_always'
              ? `جهّز فلوس الحصة · ${lesson.title}`
              : `موعد الاستيقاظ · ${lesson.title}`,
          body: `درس ${lesson.title} يبدأ الساعة ${formatTime(lesson.start)}${paymentHint}`,
          channelId:
            badge.kind === 'pay_per_class' || badge.kind === 'per_class_always'
              ? PAYMENT_CHANNEL_ID
              : NOTIFICATION_CHANNEL_ID,
          data: { lessonId: lesson.id, kind: 'wake-up' },
        });
      }
    }
  }

  // 2. Quota-completed & extra pay-per-class alerts for monthly subjects only
  for (const summary of summaries) {
    if (
      summary.status === 'one_off_done' ||
      summary.paymentMode === 'per_class'
    ) {
      continue;
    }

    for (const occ of summary.occurrencesInCycleMonth) {
      if (occ.isSkipped) continue;

      if (occ.isLastOfQuota && occ.end > now) {
        queued.push({
          date: occ.end,
          title: `خلص شهر ${summary.subject}!`,
          body: `كده خلصت ${toArabicDigits(summary.quota)} حصص. من الحصة الجاية هتدفع بالحصة لحد يوم ١ ${summary.nextMonthName}.`,
          channelId: PAYMENT_CHANNEL_ID,
          data: { kind: 'quota-reached', subject: summary.subject },
        });
      } else if (occ.isExtra && !occ.isSinglePaid && occ.start > now) {
        const oneHourBefore = new Date(occ.start.getTime() - 60 * 60 * 1000);
        if (oneHourBefore > now) {
          queued.push({
            date: oneHourBefore,
            title: `حصة إضافية بالحصة · ${summary.subject}`,
            body: `دي الحصة رقم ${toArabicDigits(occ.extraNumber)} بعد انتهاء الشهر (${toArabicDigits(summary.quota)} حصص). ادفع بالحصة لحد يوم ١ ${summary.nextMonthName}.`,
            channelId: PAYMENT_CHANNEL_ID,
            data: { kind: 'extra-class', subject: summary.subject },
          });
        }
      }
    }

    // 3. First lesson of the next calendar month (morning reminder to pay subscription)
    const firstNextMonth = getNextMonthFirstOccurrence(summary.lessons, now);
    if (firstNextMonth) {
      const morningReminder = new Date(firstNextMonth);
      morningReminder.setHours(8, 0, 0, 0);
      const reminderTime =
        morningReminder > now && morningReminder < firstNextMonth
          ? morningReminder
          : new Date(firstNextMonth.getTime() - 45 * 60 * 1000);

      if (reminderTime > now) {
        queued.push({
          date: reminderTime,
          title: `دفع شهر ${summary.nextMonthName} · ${summary.subject}`,
          body: `أول حصة في شهر ${summary.nextMonthName} (${formatDayDate(firstNextMonth)}). متنساش تدفع اشتراك الشهر في السنتر.`,
          channelId: PAYMENT_CHANNEL_ID,
          data: { kind: 'subject-renewal-due', subject: summary.subject },
        });
      }
    }
  }

  // 4. Day 1 of the new calendar month morning alert (only if at least one monthly subject exists)
  const hasMonthlySubject = summaries.some(
    (s) => s.status !== 'one_off_done' && s.paymentMode === 'monthly',
  );
  const firstOfNextMonth = nextMonthStart(now);
  firstOfNextMonth.setHours(9, 0, 0, 0);
  if (hasMonthlySubject && firstOfNextMonth > now) {
    queued.push({
      date: firstOfNextMonth,
      title: `بداية شهر ${ARABIC_MONTHS[firstOfNextMonth.getMonth()]}!`,
      body: 'بدأ شهر جديد — راجع مصاريف المواد وادفع اشتراك كل درس في ميعاده.',
      channelId: PAYMENT_CHANNEL_ID,
      data: {
        kind: 'monthly-tuition-due',
        month: monthKey(firstOfNextMonth),
      },
    });
  }

  // Sort chronologically and cap safely for Android AlarmManager limits
  const sorted = queued
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_SCHEDULED);

  let scheduledCount = 0;
  for (const item of sorted) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title,
        body: item.body,
        sound: 'default',
        data: item.data,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.date,
        channelId: item.channelId,
      },
    });
    scheduledCount += 1;
  }

  return scheduledCount;
};
