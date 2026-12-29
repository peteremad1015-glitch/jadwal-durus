import {
  ARABIC_MONTHS,
  DAY_NUMBER_FOR_KEY,
  LegacySubjectPayments,
  Lesson,
  LessonColor,
  PaymentMode,
  SubjectCycle,
  SubjectCyclesMap,
  formatArabicClassesCount,
  formatDayDate,
  formatRelativeDays,
  isoDateKey,
  makeDateWithTime,
  monthKey,
  monthNameFromKey,
  nextMonthStart,
  normalizeSubject,
  occurrenceStorageKey,
  specialDateToDate,
  startOfDay,
  startOfMonth,
  toArabicDigits,
} from './types';

export type PaymentStatus =
  | 'active'
  | 'almost_due'
  | 'pay_per_class'
  | 'renewal_due'
  | 'per_class_mode'
  | 'one_off_done';

export type TrackedOccurrence = {
  key: string;
  lesson: Lesson;
  date: Date;
  start: Date;
  end: Date;
  isPast: boolean;
  isOngoing: boolean;
  isSkipped: boolean;
  isCanceled: boolean;
  isAbsent: boolean;
  /** Whether this class counts toward the current cycle (true unless canceled/absent or still in future without manual attend). */
  isCounted: boolean;
  /** Whether user explicitly tapped "attended" before class ended. */
  isManuallyAttended: boolean;
  /** 1-based ordinal in the cycle for non-skipped sessions (projected for upcoming sessions). */
  ordinal: number | null;
  isLastOfQuota: boolean;
  isExtra: boolean;
  extraNumber: number;
  isSinglePaid: boolean;
  singlePaidAt?: string;
};

export type SubjectPaymentSummary = {
  subjectKey: string;
  subject: string;
  color: LessonColor;
  lessons: Lesson[];
  paymentMode: PaymentMode;
  quota: number;
  cycle: SubjectCycle;
  isPaidThisMonth: boolean;
  status: PaymentStatus;
  countedClasses: number;
  remainingInQuota: number;
  extrasCompleted: number;
  extrasUnpaid: number;
  extrasPaid: number;
  daysUntilNextMonth: number;
  monthProgressRatio: number;
  nextMonthName: string;
  currentMonthName: string;
  nextLesson: TrackedOccurrence | null;
  nextMonthFirstLesson: Date | null;
  occurrencesInCycleMonth: TrackedOccurrence[];
  allExtraOccurrences: TrackedOccurrence[];
  statusLabel: string;
  statusHeadline: string;
  statusDetail: string;
  needsAttention: boolean;
  urgencyRank: number; // smaller = higher priority
};

export type LessonBadgeInfo = {
  label: string;
  tone: 'neutral' | 'primary' | 'amber' | 'danger' | 'success';
  kind:
    | 'normal'
    | 'last_of_quota'
    | 'pay_per_class'
    | 'per_class_always'
    | 'single_paid'
    | 'renewal_due'
    | 'skipped'
    | 'canceled'
    | 'one_off';
  occurrenceKey: string;
  isSkipped: boolean;
  isCanceled?: boolean;
  isExtra: boolean;
  isSinglePaid: boolean;
};

export const getSubjectLessons = (lessons: Lesson[], subject: string) =>
  lessons.filter(
    (lesson) => normalizeSubject(lesson.title) === normalizeSubject(subject),
  );

export const getUniqueSubjects = (lessons: Lesson[]) => {
  const seen = new Set<string>();
  const subjects: string[] = [];
  for (const lesson of lessons) {
    const clean = lesson.title.trim();
    if (!clean) continue;
    const key = normalizeSubject(clean);
    if (!seen.has(key)) {
      seen.add(key);
      subjects.push(clean);
    }
  }
  return subjects;
};

export const getSubjectQuota = (lessons: Lesson[]) =>
  Math.max(1, lessons[0]?.monthlyClasses ?? 4);

export const getSubjectPaymentMode = (lessons: Lesson[]): PaymentMode =>
  lessons.some((l) => l.paymentMode === 'per_class') ? 'per_class' : 'monthly';

export const createDefaultCycle = (now: Date = new Date()): SubjectCycle => ({
  cycleStartDate: startOfMonth(now).toISOString(),
  cycleMonthKey: monthKey(now),
  sessionOverrides: {},
  singlePaidKeys: {},
  manualAdjustment: 0,
  history: [],
});

export const migrateLegacyPayments = (
  legacy: LegacySubjectPayments,
  now: Date = new Date(),
): SubjectCyclesMap => {
  const migrated: SubjectCyclesMap = {};
  for (const [subjectKey, paidAt] of Object.entries(legacy)) {
    const parsed = new Date(paidAt);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = monthKey(parsed);
    migrated[subjectKey] = {
      cycleStartDate: startOfMonth(parsed).toISOString(),
      cycleMonthKey: key,
      paidAt,
      sessionOverrides: {},
      singlePaidKeys: {},
      manualAdjustment: 0,
      history: [
        {
          id: `legacy-${subjectKey}-${parsed.getTime()}`,
          kind: 'monthly',
          date: paidAt,
          monthKey: key,
          note: `دفعة شهر ${monthNameFromKey(key)}`,
        },
      ],
    };
  }
  // Ensure unused param lint-free
  void now;
  return migrated;
};

export const getRawMonthOccurrences = (
  lessons: Lesson[],
  year: number,
  monthIndex: number,
) => {
  const occurrences: {
    key: string;
    lesson: Lesson;
    date: Date;
    start: Date;
    end: Date;
  }[] = [];
  const start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);

  for (const lesson of lessons) {
    if (lesson.specialDate) {
      const occStart = specialDateToDate(lesson.specialDate, lesson.start);
      const occEnd = specialDateToDate(lesson.specialDate, lesson.end);
      if (occStart >= start && occStart <= end) {
        occurrences.push({
          key: occurrenceStorageKey(lesson.id, occStart),
          lesson,
          date: startOfDay(occStart),
          start: occStart,
          end: occEnd,
        });
      }
      continue;
    }

    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() === DAY_NUMBER_FOR_KEY[lesson.day]) {
        const occStart = makeDateWithTime(cursor, lesson.start);
        const occEnd = makeDateWithTime(cursor, lesson.end);
        occurrences.push({
          key: occurrenceStorageKey(lesson.id, cursor),
          lesson,
          date: startOfDay(cursor),
          start: occStart,
          end: occEnd,
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return occurrences.sort((a, b) => a.start.getTime() - b.start.getTime());
};

export const getNextMonthFirstOccurrence = (
  lessons: Lesson[],
  now: Date,
): Date | null => {
  const next = nextMonthStart(now);
  const occurrences = getRawMonthOccurrences(
    lessons,
    next.getFullYear(),
    next.getMonth(),
  );
  return occurrences[0]?.start ?? null;
};

export const getDaysUntilNextMonth = (now: Date): number => {
  const today = startOfDay(now);
  const next = nextMonthStart(now);
  return Math.max(
    1,
    Math.ceil((next.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)),
  );
};

export const getMonthProgressRatio = (now: Date): number => {
  const totalDays = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  return Math.min(1, Math.max(0, now.getDate() / totalDays));
};

export const getNextLessonOccurrenceAfter = (
  lessons: Lesson[],
  from: Date,
  maxDaysAhead = 45,
) => {
  const until = new Date(from);
  until.setDate(from.getDate() + maxDaysAhead);
  const candidates: { lesson: Lesson; start: Date; end: Date; key: string }[] =
    [];

  for (const lesson of lessons) {
    if (lesson.specialDate) {
      const start = specialDateToDate(lesson.specialDate, lesson.start);
      const end = specialDateToDate(lesson.specialDate, lesson.end);
      if (end > from && start <= until) {
        candidates.push({
          lesson,
          start,
          end,
          key: occurrenceStorageKey(lesson.id, start),
        });
      }
      continue;
    }

    for (let offset = 0; offset <= maxDaysAhead; offset += 1) {
      const day = startOfDay(from);
      day.setDate(day.getDate() + offset);
      if (day.getDay() === DAY_NUMBER_FOR_KEY[lesson.day]) {
        const start = makeDateWithTime(day, lesson.start);
        const end = makeDateWithTime(day, lesson.end);
        if (end > from && start <= until) {
          candidates.push({
            lesson,
            start,
            end,
            key: occurrenceStorageKey(lesson.id, day),
          });
        }
      }
    }
  }

  return candidates.sort((a, b) => a.start.getTime() - b.start.getTime())[0] ?? null;
};

export const buildSubjectSummary = (
  lessons: Lesson[],
  subject: string,
  cycles: SubjectCyclesMap,
  now: Date,
): SubjectPaymentSummary => {
  const subjectKey = normalizeSubject(subject);
  const group = getSubjectLessons(lessons, subject);
  const paymentMode = getSubjectPaymentMode(group);
  const quota = getSubjectQuota(group);
  const color: LessonColor = group[0]?.color ?? 'lavender';
  const currentMonthKey = monthKey(now);
  const currentMonthName = ARABIC_MONTHS[now.getMonth()];
  const nextMonth = nextMonthStart(now);
  const nextMonthName = ARABIC_MONTHS[nextMonth.getMonth()];
  const daysUntilNextMonth = getDaysUntilNextMonth(now);
  const monthProgressRatio = getMonthProgressRatio(now);

  const cycle: SubjectCycle = cycles[subjectKey] ?? createDefaultCycle(now);
  const cycleStart = new Date(cycle.cycleStartDate);
  const cycleStartValid = Number.isNaN(cycleStart.getTime())
    ? startOfMonth(now)
    : cycleStart;

  const hasRecurring = group.some((l) => !l.specialDate);
  const hasFutureSpecial = group.some(
    (l) => l.specialDate && specialDateToDate(l.specialDate, l.end) > now,
  );
  const isOneOffDone = !hasRecurring && !hasFutureSpecial;

  // Evaluate raw occurrences in the current calendar month (so renewal / current count are always crystal clear)
  const rawOccurrences = getRawMonthOccurrences(
    group,
    now.getFullYear(),
    now.getMonth(),
  );

  // Use cycle's own month if it's in the current month, or current month occurrences when viewing new month
  const sameMonth = cycle.cycleMonthKey === currentMonthKey;

  let runningOrdinal = Math.max(0, cycle.manualAdjustment);
  let countedOccurrences = 0;

  const occurrencesInCycleMonth: TrackedOccurrence[] = rawOccurrences.map(
    (occ) => {
      const override = cycle.sessionOverrides[occ.key];
      const isCanceled = override === 'canceled';
      const isAbsent = override === 'absent' || override === 'skipped';
      const isSkipped = isCanceled || isAbsent;
      const isManuallyAttended = override === 'attended';
      const isPast = occ.end <= now;
      const isOngoing = occ.start <= now && now < occ.end;
      const afterCycleStart = occ.end >= cycleStartValid;

      const isCounted =
        paymentMode === 'per_class'
          ? !isSkipped && (isManuallyAttended || isPast)
          : sameMonth &&
            afterCycleStart &&
            !isSkipped &&
            (isManuallyAttended || isPast);

      if (isCounted) countedOccurrences += 1;

      const singlePaidAt = cycle.singlePaidKeys[occ.key];
      const isSinglePaid = Boolean(singlePaidAt);

      // Compute projected ordinal for every non-skipped session within the cycle month
      let ordinal: number | null = null;
      let isLastOfQuota = false;
      let isExtra = false;
      let extraNumber = 0;

      if (paymentMode === 'per_class') {
        if (!isSkipped) {
          runningOrdinal += 1;
          ordinal = runningOrdinal;
          isExtra = true;
          extraNumber = ordinal;
        }
      } else if (!isSkipped && (!sameMonth || afterCycleStart || isManuallyAttended)) {
        runningOrdinal += 1;
        ordinal = runningOrdinal;
        isLastOfQuota = ordinal === quota;
        if (ordinal > quota) {
          isExtra = true;
          extraNumber = ordinal - quota;
        }
      }

      return {
        ...occ,
        isPast,
        isOngoing,
        isSkipped,
        isCanceled,
        isAbsent,
        isCounted,
        isManuallyAttended,
        ordinal,
        isLastOfQuota,
        isExtra,
        extraNumber,
        isSinglePaid,
        singlePaidAt,
      };
    },
  );

  const countedClasses =
    paymentMode === 'per_class'
      ? Math.max(0, countedOccurrences)
      : sameMonth
        ? Math.max(0, cycle.manualAdjustment + countedOccurrences)
        : 0;
  const remainingInQuota =
    paymentMode === 'per_class' ? 0 : Math.max(0, quota - countedClasses);

  const allExtraOccurrences = occurrencesInCycleMonth.filter(
    (occ) => occ.isExtra && !occ.isSkipped,
  );
  const completedExtras = allExtraOccurrences.filter((occ) => occ.isCounted);
  const extrasCompleted =
    paymentMode === 'per_class'
      ? countedClasses
      : Math.max(0, countedClasses - quota);
  const extrasPaid = allExtraOccurrences.filter((occ) => occ.isSinglePaid).length;
  const extrasUnpaid = completedExtras.filter((occ) => !occ.isSinglePaid).length;

  const isPaidThisMonth = Boolean(
    cycle.paidAt && monthKey(new Date(cycle.paidAt)) === currentMonthKey,
  );

  const nextMonthFirstLesson = hasRecurring
    ? getNextMonthFirstOccurrence(group, now)
    : null;

  const upcomingInCurrentMonth =
    occurrencesInCycleMonth.find((occ) => !occ.isPast && !occ.isSkipped) ?? null;

  const nextLesson = upcomingInCurrentMonth;

  // Determine exact payment status
  let status: PaymentStatus;
  let statusLabel: string;
  let statusHeadline: string;
  let statusDetail: string;
  let needsAttention = false;
  let urgencyRank = 4;

  if (isOneOffDone) {
    status = 'one_off_done';
    statusLabel = 'حصة منتهية';
    statusHeadline = 'موعد لمرة واحدة انتهى';
    statusDetail = 'لا يتكرر أسبوعيًا ولا يحتاج تجديدًا شهريًا.';
    urgencyRank = 5;
  } else if (paymentMode === 'per_class') {
    status = 'per_class_mode';
    if (extrasUnpaid > 0) {
      statusLabel = 'بالحصة · غير مدفوعة';
      statusHeadline = `${toArabicDigits(extrasUnpaid)} ${extrasUnpaid === 1 ? 'حصة غير مسجّل دفعها' : extrasUnpaid === 2 ? 'حصتين غير مسجّل دفعهما' : 'حصص غير مسجّل دفعها'}`;
      statusDetail = `نظام المادة بالحصة كل مرة · ${formatArabicClassesCount(countedClasses)} هذا الشهر (مدفوع ${toArabicDigits(extrasPaid)}).`;
      needsAttention = true;
      urgencyRank = 1;
    } else {
      statusLabel = 'بالحصة كل مرة';
      statusHeadline = `دفع بالحصة · ${formatArabicClassesCount(countedClasses)} هذا الشهر`;
      statusDetail =
        extrasPaid > 0
          ? `كل الحصص اللي حضرتها متسجّل دفعها (${toArabicDigits(extrasPaid)}) بدون اشتراك شهري.`
          : 'بتدفع كل حصة لوحدها في السنتر بدون اشتراك شهري أو تجديد يوم ١.';
      needsAttention = false;
      urgencyRank = 3;
    }
  } else if (!sameMonth && !isPaidThisMonth) {
    status = 'renewal_due';
    statusLabel = `دفع شهر ${currentMonthName}`;
    statusHeadline = `شهر جديد! موعد دفع ${subject}`;
    const firstClass = upcomingInCurrentMonth
      ? formatDayDate(upcomingInCurrentMonth.start)
      : `يوم ١ ${currentMonthName}`;
    statusDetail = `ادفع الاشتراك الشهري (${toArabicDigits(quota)} حصص) في ميعاد الدرس (${firstClass}).`;
    needsAttention = true;
    urgencyRank = 0;
  } else if (countedClasses >= quota) {
    status = 'pay_per_class';
    statusLabel = 'خلص الشهر · بالحصة';
    needsAttention = true;
    urgencyRank = 1;
    if (extrasCompleted > 0) {
      statusHeadline = `الشهر خلص! ${toArabicDigits(extrasCompleted)} ${extrasCompleted === 1 ? 'حصة إضافية' : 'حصص إضافية'} بالحصة`;
      statusDetail =
        extrasUnpaid > 0
          ? `عندك ${toArabicDigits(extrasUnpaid)} حصة غير مسجّل دفعها · ادفع بالحصة لحد يوم ١ ${nextMonthName} (باقي ${formatRelativeDays(daysUntilNextMonth)}).`
          : `كل الحصص الإضافية المسجّلة مدفوعة · التجديد يوم ١ ${nextMonthName} (باقي ${formatRelativeDays(daysUntilNextMonth)}).`;
    } else {
      statusHeadline = `خلصت ${toArabicDigits(quota)} حصص · الشهر خلص!`;
      statusDetail = `أي حصة جاية هتدفعها بالحصة في السنتر لحد يوم ١ ${nextMonthName} (باقي ${formatRelativeDays(daysUntilNextMonth)}).`;
    }
  } else if (quota > 1 && countedClasses === quota - 1) {
    status = 'almost_due';
    statusLabel = 'باقي حصة واحدة';
    statusHeadline = `قرّب يخلص شهر ${subject}!`;
    statusDetail = upcomingInCurrentMonth
      ? `الحصة الجاية (${formatDayDate(upcomingInCurrentMonth.start)}) هي الأخيرة في الشهر — بعدها هتدفع بالحصة لحد يوم ١ ${nextMonthName}.`
      : `باقي حصة واحدة من ${toArabicDigits(quota)} حصص في هذا الشهر.`;
    needsAttention = true;
    urgencyRank = 2;
  } else {
    status = 'active';
    statusLabel = isPaidThisMonth ? 'منتظم · مدفوع' : 'جاري العدّ';
    statusHeadline = `${toArabicDigits(countedClasses)} من ${toArabicDigits(quota)} حصص هذا الشهر`;
    statusDetail = `باقي ${toArabicDigits(remainingInQuota)} ${remainingInQuota === 1 ? 'حصة' : remainingInQuota === 2 ? 'حصتين' : remainingInQuota <= 10 ? 'حصص' : 'حصة'} قبل ما يخلص الشهر.`;
    needsAttention = false;
    urgencyRank = 3;
  }

  return {
    subjectKey,
    subject,
    color,
    lessons: group,
    paymentMode,
    quota,
    cycle,
    isPaidThisMonth,
    status,
    countedClasses,
    remainingInQuota,
    extrasCompleted,
    extrasUnpaid,
    extrasPaid,
    daysUntilNextMonth,
    monthProgressRatio,
    nextMonthName,
    currentMonthName,
    nextLesson,
    nextMonthFirstLesson,
    occurrencesInCycleMonth,
    allExtraOccurrences,
    statusLabel,
    statusHeadline,
    statusDetail,
    needsAttention,
    urgencyRank,
  };
};

export const buildAllSubjectSummaries = (
  lessons: Lesson[],
  cycles: SubjectCyclesMap,
  now: Date,
): SubjectPaymentSummary[] => {
  const subjects = getUniqueSubjects(lessons);
  return subjects
    .map((subject) => buildSubjectSummary(lessons, subject, cycles, now))
    .sort((a, b) => a.urgencyRank - b.urgencyRank || a.remainingInQuota - b.remainingInQuota);
};

export const getLessonBadgeForDate = (
  summary: SubjectPaymentSummary | undefined,
  lesson: Lesson,
  targetDate: Date,
  now: Date,
): LessonBadgeInfo => {
  const occKey = occurrenceStorageKey(lesson.id, targetDate);

  if (!summary || summary.status === 'one_off_done' || lesson.specialDate) {
    return {
      label: lesson.specialDate ? 'موعد خاص' : '—',
      tone: 'neutral',
      kind: 'one_off',
      occurrenceKey: occKey,
      isSkipped: false,
      isCanceled: false,
      isExtra: false,
      isSinglePaid: false,
    };
  }

  const directOverride = summary.cycle.sessionOverrides[occKey];
  if (directOverride === 'canceled') {
    return {
      label: 'الدرس اتلغى',
      tone: 'amber',
      kind: 'canceled',
      occurrenceKey: occKey,
      isSkipped: true,
      isCanceled: true,
      isExtra: false,
      isSinglePaid: false,
    };
  }
  if (directOverride === 'absent' || directOverride === 'skipped') {
    return {
      label: 'غبت',
      tone: 'neutral',
      kind: 'skipped',
      occurrenceKey: occKey,
      isSkipped: true,
      isCanceled: false,
      isExtra: false,
      isSinglePaid: false,
    };
  }

  if (summary.paymentMode === 'per_class') {
    const matchedPerClass = summary.occurrencesInCycleMonth.find(
      (occ) => occ.lesson.id === lesson.id && isoDateKey(occ.date) === isoDateKey(targetDate),
    );
    const isSinglePaid = Boolean(matchedPerClass?.isSinglePaid || summary.cycle.singlePaidKeys[occKey]);

    if (isSinglePaid) {
      return {
        label: 'بالحصة · مدفوعة ✓',
        tone: 'success',
        kind: 'single_paid',
        occurrenceKey: occKey,
        isSkipped: false,
        isCanceled: false,
        isExtra: true,
        isSinglePaid: true,
      };
    }
    if (matchedPerClass?.isCounted) {
      return {
        label: 'بالحصة · سجّل الدفع',
        tone: 'danger',
        kind: 'per_class_always',
        occurrenceKey: occKey,
        isSkipped: false,
        isCanceled: false,
        isExtra: true,
        isSinglePaid: false,
      };
    }
    return {
      label: 'بالحصة',
      tone: 'amber',
      kind: 'per_class_always',
      occurrenceKey: occKey,
      isSkipped: false,
      isCanceled: false,
      isExtra: true,
      isSinglePaid: false,
    };
  }

  const targetMonth = monthKey(targetDate);
  const cycleMonth = summary.cycle.cycleMonthKey;

  // Date is in a future calendar month beyond the current cycle
  if (targetMonth > cycleMonth && summary.status !== 'active') {
    return {
      label: `دفع شهر ${ARABIC_MONTHS[targetDate.getMonth()]}`,
      tone: 'danger',
      kind: 'renewal_due',
      occurrenceKey: occKey,
      isSkipped: false,
      isExtra: false,
      isSinglePaid: false,
    };
  }

  if (summary.status === 'renewal_due') {
    return {
      label: `جدّد شهر ${summary.currentMonthName}`,
      tone: 'danger',
      kind: 'renewal_due',
      occurrenceKey: occKey,
      isSkipped: false,
      isExtra: false,
      isSinglePaid: false,
    };
  }

  const matched = summary.occurrencesInCycleMonth.find(
    (occ) => occ.lesson.id === lesson.id && isoDateKey(occ.date) === isoDateKey(targetDate),
  );

  if (matched) {
    if (matched.isCanceled) {
      return {
        label: 'الدرس اتلغى',
        tone: 'amber',
        kind: 'canceled',
        occurrenceKey: matched.key,
        isSkipped: true,
        isCanceled: true,
        isExtra: false,
        isSinglePaid: false,
      };
    }
    if (matched.isSkipped) {
      return {
        label: 'غبت',
        tone: 'neutral',
        kind: 'skipped',
        occurrenceKey: matched.key,
        isSkipped: true,
        isExtra: false,
        isSinglePaid: false,
      };
    }

    if (matched.isExtra) {
      if (matched.isSinglePaid) {
        return {
          label: `بالحصة #${toArabicDigits(matched.extraNumber)} ✓`,
          tone: 'success',
          kind: 'single_paid',
          occurrenceKey: matched.key,
          isSkipped: false,
          isExtra: true,
          isSinglePaid: true,
        };
      }
      return {
        label: `بالحصة #${toArabicDigits(matched.extraNumber)}`,
        tone: 'danger',
        kind: 'pay_per_class',
        occurrenceKey: matched.key,
        isSkipped: false,
        isExtra: true,
        isSinglePaid: false,
      };
    }

    if (matched.isLastOfQuota) {
      return {
        label: `آخر حصة (${toArabicDigits(matched.ordinal ?? summary.quota)}/${toArabicDigits(summary.quota)})`,
        tone: 'amber',
        kind: 'last_of_quota',
        occurrenceKey: matched.key,
        isSkipped: false,
        isExtra: false,
        isSinglePaid: false,
      };
    }

    if (matched.ordinal !== null) {
      return {
        label: `حصة ${toArabicDigits(matched.ordinal)}/${toArabicDigits(summary.quota)}`,
        tone: matched.isCounted ? 'primary' : 'neutral',
        kind: 'normal',
        occurrenceKey: matched.key,
        isSkipped: false,
        isExtra: false,
        isSinglePaid: false,
      };
    }
  }

  // Date is in next calendar month (e.g., Sat pill crosses from Dec 30 -> Jan 2)
  if (targetMonth > monthKey(now)) {
    return {
      label: `بداية ${ARABIC_MONTHS[targetDate.getMonth()]} · ادفع الاشتراك`,
      tone: 'primary',
      kind: 'renewal_due',
      occurrenceKey: occKey,
      isSkipped: false,
      isExtra: false,
      isSinglePaid: false,
    };
  }

  return {
    label: `حصة ${toArabicDigits(summary.countedClasses)}/${toArabicDigits(summary.quota)}`,
    tone: 'neutral',
    kind: 'normal',
    occurrenceKey: occKey,
    isSkipped: false,
    isExtra: false,
    isSinglePaid: false,
  };
};
