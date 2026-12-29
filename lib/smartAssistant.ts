import { SubjectPaymentSummary, getSubjectLessons } from './payments';
import {
  ARABIC_MONTHS,
  DAY_NUMBER_FOR_KEY,
  DAYS,
  DayKey,
  Lesson,
  dayFromDate,
  formatDayDate,
  formatTime,
  getDayName,
  makeDateWithTime,
  normalizeSubject,
  startOfDay,
  timeToMinutes,
  toArabicDigits,
} from './types';

export type SmartInsightTone = 'primary' | 'warning' | 'danger' | 'success' | 'sky';

export type SmartInsight = {
  id: string;
  title: string;
  body: string;
  tone: SmartInsightTone;
  icon:
    | 'zap'
    | 'alert-triangle'
    | 'calendar'
    | 'clock'
    | 'trending-up'
    | 'dollar-sign'
    | 'check-circle'
    | 'book-open';
  actionLabel?: string;
  targetSubjectKey?: string;
  targetDay?: DayKey;
};

export type DayConflict = {
  day: DayKey;
  first: Lesson;
  second: Lesson;
  type: 'overlap' | 'tight';
  gapMinutes: number;
};

export type StudyGap = {
  day: DayKey;
  start: string;
  end: string;
  durationMinutes: number;
};

export type WeeklyIntelligence = {
  greeting: string;
  smartHeadline: string;
  totalWeeklyClasses: number;
  totalWeeklyMinutes: number;
  busiestDay: { key: DayKey; name: string; count: number } | null;
  quietestDay: { key: DayKey; name: string; count: number } | null;
  conflicts: DayConflict[];
  bestStudyGapToday: StudyGap | null;
  insights: SmartInsight[];
  canceledThisMonth: number;
  absentThisMonth: number;
  upcomingExtrasCount: number;
  subjectsForecast: {
    subject: string;
    subjectKey: string;
    message: string;
  }[];
};

const minutesToTime = (totalMinutes: number) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const getDynamicGreeting = (now: Date) => {
  const h = now.getHours();
  if (h >= 5 && h < 12) return 'صباح النشاط';
  if (h >= 12 && h < 17) return 'مساء الخير';
  if (h >= 17 && h < 22) return 'مساء النور';
  return 'سهران بتذاكر؟';
};

export const detectScheduleConflicts = (lessons: Lesson[]): DayConflict[] => {
  const conflicts: DayConflict[] = [];
  for (const day of DAYS) {
    const dayLessons = lessons
      .filter((l) => l.day === day.key && !l.specialDate)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    for (let i = 0; i < dayLessons.length - 1; i += 1) {
      const first = dayLessons[i];
      const second = dayLessons[i + 1];
      const gap = timeToMinutes(second.start) - timeToMinutes(first.end);
      if (gap < 0) {
        conflicts.push({ day: day.key, first, second, type: 'overlap', gapMinutes: gap });
      } else if (gap < 20) {
        conflicts.push({ day: day.key, first, second, type: 'tight', gapMinutes: gap });
      }
    }
  }
  return conflicts;
};

export const findBestStudyGapForDay = (lessons: Lesson[], day: DayKey): StudyGap | null => {
  const dayLessons = lessons
    .filter((l) => l.day === day && !l.specialDate)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  if (dayLessons.length === 0) {
    return { day, start: '10:00', end: '13:00', durationMinutes: 180 };
  }

  let best: StudyGap | null = null;
  for (let i = 0; i < dayLessons.length - 1; i += 1) {
    const startMin = timeToMinutes(dayLessons[i].end);
    const endMin = timeToMinutes(dayLessons[i + 1].start);
    const duration = endMin - startMin;
    if (duration >= 60 && (!best || duration > best.durationMinutes)) {
      best = {
        day,
        start: minutesToTime(startMin),
        end: minutesToTime(endMin),
        durationMinutes: duration,
      };
    }
  }

  if (best) return best;

  const firstStart = timeToMinutes(dayLessons[0].start);
  const lastEnd = timeToMinutes(dayLessons[dayLessons.length - 1].end);
  if (firstStart >= 11 * 60) {
    return {
      day,
      start: minutesToTime(Math.max(8 * 60, firstStart - 120)),
      end: minutesToTime(firstStart - 30),
      durationMinutes: 90,
    };
  }
  if (lastEnd <= 20 * 60) {
    return {
      day,
      start: minutesToTime(lastEnd + 30),
      end: minutesToTime(Math.min(22 * 60, lastEnd + 120)),
      durationMinutes: 90,
    };
  }
  return null;
};

export const buildWeeklyIntelligence = (
  lessons: Lesson[],
  summaries: SubjectPaymentSummary[],
  now: Date,
): WeeklyIntelligence => {
  const recurring = lessons.filter((l) => !l.specialDate);
  const totalWeeklyClasses = recurring.length;
  const totalWeeklyMinutes = recurring.reduce(
    (sum, l) => sum + Math.max(0, timeToMinutes(l.end) - timeToMinutes(l.start)),
    0,
  );

  const countsByDay = DAYS.map((d) => ({
    key: d.key,
    name: d.name,
    count: recurring.filter((l) => l.day === d.key).length,
  }));

  const busiestDay =
    countsByDay.filter((d) => d.count > 0).sort((a, b) => b.count - a.count)[0] ?? null;
  const quietestDay = countsByDay.find((d) => d.count === 0) ?? null;

  const conflicts = detectScheduleConflicts(lessons);
  const todayKey = dayFromDate(now);
  const bestStudyGapToday = findBestStudyGapForDay(lessons, todayKey);

  let canceledThisMonth = 0;
  let absentThisMonth = 0;
  let upcomingExtrasCount = 0;
  const subjectsForecast: WeeklyIntelligence['subjectsForecast'] = [];
  const insights: SmartInsight[] = [];

  // 1. Conflict insights (highest priority!)
  for (const conflict of conflicts) {
    const dayName = getDayName(conflict.day);
    if (conflict.type === 'overlap') {
      insights.push({
        id: `conflict-${conflict.first.id}-${conflict.second.id}`,
        title: `تعارض مواعيد يوم ${dayName}`,
        body: `«${conflict.first.title}» (${formatTime(conflict.first.start)}–${formatTime(conflict.first.end)}) بيتداخل مع «${conflict.second.title}» (${formatTime(conflict.second.start)}). راجع الوقت عشان متتأخرش.`,
        tone: 'danger',
        icon: 'alert-triangle',
        actionLabel: 'اعرض اليوم',
        targetDay: conflict.day,
      });
    } else {
      insights.push({
        id: `tight-${conflict.first.id}-${conflict.second.id}`,
        title: `وقت ضيق يوم ${dayName}`,
        body: `فيه ${toArabicDigits(conflict.gapMinutes)} دقيقة بس بين «${conflict.first.title}» و«${conflict.second.title}». جهّز مواصلاتك بدري.`,
        tone: 'warning',
        icon: 'clock',
        actionLabel: 'اعرض اليوم',
        targetDay: conflict.day,
      });
    }
  }

  // 2. Analyze payment patterns, forecasts, cancellations, and smart mode recommendations
  for (const summary of summaries) {
    if (summary.status === 'one_off_done') continue;

    const canceled = summary.occurrencesInCycleMonth.filter((o) => o.isCanceled).length;
    const absent = summary.occurrencesInCycleMonth.filter((o) => o.isAbsent).length;
    canceledThisMonth += canceled;
    absentThisMonth += absent;

    if (summary.paymentMode === 'monthly') {
      const futureExtras = summary.allExtraOccurrences.filter((o) => !o.isPast);
      upcomingExtrasCount += futureExtras.length;

      const finishOcc = summary.occurrencesInCycleMonth.find(
        (o) => !o.isSkipped && o.ordinal === summary.quota,
      );
      if (finishOcc && !finishOcc.isPast) {
        const extraNote =
          futureExtras.length > 0
            ? ` وبعدها ${toArabicDigits(futureExtras.length)} ${futureExtras.length === 1 ? 'حصة إضافية' : 'حصص إضافية'} بالحصة قبل يوم ١ ${summary.nextMonthName}.`
            : ' بدون حصص إضافية زيادة الشهر ده.';
        subjectsForecast.push({
          subject: summary.subject,
          subjectKey: summary.subjectKey,
          message: `هتخلص ${toArabicDigits(summary.quota)} حصص يوم ${getDayName(dayFromDate(finishOcc.start))} ${formatDayDate(finishOcc.start)}${extraNote}`,
        });
      } else if (summary.status === 'pay_per_class' && futureExtras.length > 0) {
        subjectsForecast.push({
          subject: summary.subject,
          subjectKey: summary.subjectKey,
          message: `خلصت الباقة · باقي ${toArabicDigits(futureExtras.length)} ${futureExtras.length === 1 ? 'حصة بالحصة' : 'حصص بالحصة'} قبل ١ ${summary.nextMonthName}.`,
        });
      }

      // Smart mode recommendation: frequent cancellations/absences -> suggest per_class
      if (canceled + absent >= 2) {
        insights.push({
          id: `suggest-per-class-${summary.subjectKey}`,
          title: `اقتراح ذكي لمادة ${summary.subject}`,
          body: `حصل إلغاء أو غياب ${toArabicDigits(canceled + absent)} مرات الشهر ده. لو المادة بتتلغي كتير ممكن تحويلها لنظام «بالحصة» يكون أوفرلك.`,
          tone: 'sky',
          icon: 'trending-up',
          actionLabel: 'عدّل النظام',
          targetSubjectKey: summary.subjectKey,
        });
      }

      // Urgent payment alert summary
      if (summary.status === 'renewal_due') {
        insights.push({
          id: `renewal-${summary.subjectKey}`,
          title: `وقت تجديد ${summary.subject}`,
          body: summary.statusDetail,
          tone: 'danger',
          icon: 'dollar-sign',
          actionLabel: 'سجّل الدفع',
          targetSubjectKey: summary.subjectKey,
        });
      } else if (summary.status === 'pay_per_class' && futureExtras.length > 0) {
        const nextExtra = futureExtras[0];
        insights.push({
          id: `extra-forecast-${summary.subjectKey}`,
          title: `تذكير ذكي · ${summary.subject} بالحصة`,
          body: `الحصة الجاية يوم ${getDayName(dayFromDate(nextExtra.start))} ${formatDayDate(nextExtra.start)} هتكون بالحصة (#${toArabicDigits(nextExtra.extraNumber)}) لحد يوم ١ ${summary.nextMonthName}.`,
          tone: 'danger',
          icon: 'dollar-sign',
          actionLabel: 'التفاصيل',
          targetSubjectKey: summary.subjectKey,
        });
      }
    } else {
      // per_class mode insights
      if (summary.extrasUnpaid > 0) {
        insights.push({
          id: `unpaid-pc-${summary.subjectKey}`,
          title: `مادة ${summary.subject} بالحصة`,
          body: `حضرت ${toArabicDigits(summary.extrasUnpaid)} ${summary.extrasUnpaid === 1 ? 'حصة' : 'حصص'} ولسه ما سجّلتش دفعها.`,
          tone: 'danger',
          icon: 'dollar-sign',
          actionLabel: 'سجّل الدفع',
          targetSubjectKey: summary.subjectKey,
        });
      } else if (summary.countedClasses >= 4) {
        insights.push({
          id: `suggest-monthly-${summary.subjectKey}`,
          title: `اقتراح توفير لـ ${summary.subject}`,
          body: `حضرت ${toArabicDigits(summary.countedClasses)} حصص منتظمة الشهر ده — لو بتحضرها دايمًا ممكن باقة «بالشهر» تريحك.`,
          tone: 'sky',
          icon: 'trending-up',
          actionLabel: 'افتح المادة',
          targetSubjectKey: summary.subjectKey,
        });
      }
    }
  }

  // 3. Smart study gap suggestion for today
  if (bestStudyGapToday) {
    const hours = Math.round((bestStudyGapToday.durationMinutes / 60) * 10) / 10;
    const isHoliday = recurring.filter((l) => l.day === todayKey).length === 0;
    insights.push({
      id: 'study-gap-today',
      title: isHoliday ? 'يومك النهارده رايق للمراجعة' : 'أفضل وقت مذاكرة النهارده',
      body: isHoliday
        ? `مفيش دروس النهارده (${getDayName(todayKey)}) — فرصة ممتازة تراجع دروس الأسبوع أو ترتاح.`
        : `عندك فجوة فاضية من ${formatTime(bestStudyGapToday.start)} لـ ${formatTime(bestStudyGapToday.end)} (${toArabicDigits(hours)} ساعة تقريبًا) — مثالية لحل واجب أو مراجعة.`,
      tone: 'success',
      icon: 'book-open',
      targetDay: todayKey,
    });
  }

  // 4. Missing details nudge (teacher/room)
  const missingRoomCount = recurring.filter((l) => !l.room || l.room === '—').length;
  if (missingRoomCount >= 2) {
    insights.push({
      id: 'missing-room',
      title: 'كمّل تفاصيل جدولك',
      body: `فيه ${toArabicDigits(missingRoomCount)} دروس بدون مكان أو اسم مدرس. إضافتهم هتخلي التنبيهات أدق.`,
      tone: 'primary',
      icon: 'zap',
    });
  }

  // Sort insights by urgency
  const toneOrder: Record<SmartInsightTone, number> = {
    danger: 0,
    warning: 1,
    sky: 2,
    primary: 3,
    success: 4,
  };
  insights.sort((a, b) => toneOrder[a.tone] - toneOrder[b.tone]);

  // Dynamic smart headline for the home screen strip
  const topInsight = insights[0];
  const smartHeadline =
    conflicts.some((c) => c.type === 'overlap')
      ? 'الذكاء الاصطناعي لقى تعارض في مواعيدك — اضغط للمراجعة'
      : topInsight?.title
        ? topInsight.title
        : 'جدولك متوازن ومفيش أي تعارضات';

  return {
    greeting: getDynamicGreeting(now),
    smartHeadline,
    totalWeeklyClasses,
    totalWeeklyMinutes,
    busiestDay,
    quietestDay,
    conflicts,
    bestStudyGapToday,
    insights,
    canceledThisMonth,
    absentThisMonth,
    upcomingExtrasCount,
    subjectsForecast,
  };
};

/**
 * Instant offline Arabic Q&A over the user's real schedule & payment state.
 */
export const answerSmartQuery = (
  rawQuery: string,
  lessons: Lesson[],
  summaries: SubjectPaymentSummary[],
  now: Date,
): string => {
  const q = rawQuery.trim().toLocaleLowerCase('ar');
  if (!q) {
    return 'اكتب سؤالك أو اضغط على سؤال سريع، زي: «إيه اللي عليه دفع؟» أو «فاضي امتى؟» أو «امتى الفيزياء؟»';
  }

  const intel = buildWeeklyIntelligence(lessons, summaries, now);

  // Check if asking about a specific subject by name
  const matchedSummary = summaries.find((s) =>
    q.includes(normalizeSubject(s.subject)) ||
    (s.subject.length >= 3 && q.includes(s.subject.replace(/^ال/, '').toLocaleLowerCase('ar'))),
  );
  if (matchedSummary) {
    const group = getSubjectLessons(lessons, matchedSummary.subject);
    const times = group
      .filter((l) => !l.specialDate)
      .map((l) => `${getDayName(l.day)} ${formatTime(l.start)}`)
      .join('، ');
    const modeLabel =
      matchedSummary.paymentMode === 'per_class' ? 'بالحصة كل مرة' : 'بالشهر';
    const nextOcc = matchedSummary.nextLesson
      ? `الجاية: ${getDayName(dayFromDate(matchedSummary.nextLesson.start))} ${formatDayDate(matchedSummary.nextLesson.start)} الساعة ${formatTime(matchedSummary.nextLesson.lesson.start)}.`
      : '';
    return `📚 ${matchedSummary.subject} (${modeLabel})\n• المواعيد: ${times || 'موعد خاص'}\n• الحالة: ${matchedSummary.statusHeadline}\n• ${matchedSummary.statusDetail}${nextOcc ? `\n• ${nextOcc}` : ''}`;
  }

  // Questions about payment / money / due
  if (/دفع|فلوس|مصاريف|خلص|شهر|حصة|حساب|اشتراك/.test(q)) {
    const urgent = summaries.filter((s) => s.needsAttention && s.status !== 'almost_due');
    const almost = summaries.filter((s) => s.status === 'almost_due');
    if (urgent.length === 0 && almost.length === 0) {
      return 'كل موادك منتظمة ومفيش أي مادة محتاجة دفع حاليًا ✨';
    }
    const lines: string[] = [];
    if (urgent.length > 0) {
      lines.push(`⚠️ مواد محتاجة دفع (${toArabicDigits(urgent.length)}):`);
      for (const s of urgent) {
        lines.push(`• ${s.subject}: ${s.statusHeadline}`);
      }
    }
    if (almost.length > 0) {
      lines.push(`⏳ قرّبت تخلص (${toArabicDigits(almost.length)}):`);
      for (const s of almost) {
        lines.push(`• ${s.subject}: ${s.statusLabel}`);
      }
    }
    return lines.join('\n');
  }

  // Conflicts / overlap
  if (/تعارض|تداخل|ضيق|مظبوط|مرتب/.test(q)) {
    if (intel.conflicts.length === 0) {
      return 'مفيش أي تعارض في مواعيدك الأسبوعية — جدولك مترتب ممتاز ✅';
    }
    return intel.conflicts
      .map(
        (c) =>
          `• يوم ${getDayName(c.day)}: «${c.first.title}» و«${c.second.title}» (${c.type === 'overlap' ? 'تداخل في الوقت!' : `فجوة ${toArabicDigits(c.gapMinutes)} دقيقة بس`})`,
      )
      .join('\n');
  }

  // Canceled / absent
  if (/اتلغ|ملغ|غبت|غياب|لغي/.test(q)) {
    if (intel.canceledThisMonth === 0 && intel.absentThisMonth === 0) {
      return 'مفيش أي حصص متلغية أو غياب متسجّل الشهر ده — كله محسوب «حضرت» تلقائي 👌';
    }
    return `الشهر ده متسجّل:\n• حصص ملغية: ${toArabicDigits(intel.canceledThisMonth)}\n• مرات غياب: ${toArabicDigits(intel.absentThisMonth)}\n(كلها مش محسوبة عليك في عدّاد الشهر أو الفلوس.)`;
  }

  // Free time / study suggestion
  if (/فاضي|إجاز|مذاكر|فراغ|وقت|راحة|بكرة|بكر|النهارد/.test(q)) {
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const tKey = dayFromDate(tomorrow);
    const tLessons = lessons
      .filter((l) => l.day === tKey && !l.specialDate)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    if (/بكر/.test(q)) {
      if (tLessons.length === 0) {
        return `بكرا (${getDayName(tKey)}) مفيش دروس — يوم رايق تمامًا للمراجعة أو الراحة!`;
      }
      return `بكرا (${getDayName(tKey)}) عندك ${toArabicDigits(tLessons.length)} ${tLessons.length === 1 ? 'درس' : 'دروس'}:\n${tLessons.map((l) => `• ${l.title} (${formatTime(l.start)}–${formatTime(l.end)})`).join('\n')}`;
    }

    const freeDays = DAYS.filter(
      (d) => !lessons.some((l) => l.day === d.key && !l.specialDate),
    ).map((d) => d.name);
    const gap = intel.bestStudyGapToday;
    return `• أيام الإجازة الفاضية: ${freeDays.length ? freeDays.join('، ') : 'مفيش يوم فاضي بالكامل'}${gap ? `\n• أفضل وقت مذاكرة النهارده: ${formatTime(gap.start)} لـ ${formatTime(gap.end)}` : ''}`;
  }

  // Next month / forecast
  if (/الجاي|يناير|توقع|متى|امتى|هيخلص/.test(q)) {
    if (intel.subjectsForecast.length === 0) {
      const nextMonth = ARABIC_MONTHS[(now.getMonth() + 1) % 12];
      return `كل المواد إما بالحصة أو خلصت بالفعل. بداية الشهر الجديد: يوم ١ ${nextMonth}.`;
    }
    return `📅 توقع نهاية الحصص:\n${intel.subjectsForecast.map((f) => `• ${f.subject}: ${f.message}`).join('\n')}`;
  }

  // Weekly summary (default fallback)
  const hours = Math.round((intel.totalWeeklyMinutes / 60) * 10) / 10;
  return `📊 ملخص جدولك الذكي:\n• إجمالي الحصص أسبوعيًا: ${toArabicDigits(intel.totalWeeklyClasses)} (${toArabicDigits(hours)} ساعة)\n• أثقل يوم: ${intel.busiestDay ? `${intel.busiestDay.name} (${toArabicDigits(intel.busiestDay.count)} حصص)` : '—'}\n• أهدى يوم: ${intel.quietestDay ? intel.quietestDay.name : 'مفيش'}\n• تعارضات: ${intel.conflicts.length ? toArabicDigits(intel.conflicts.length) : 'مفيش ✅'}`;
};

/** Helper to get ALL active/upcoming lessons for the nearest day that has lessons (for the Hero Card). */
export type HeroDayGroup = {
  dayKey: DayKey;
  dayName: string;
  date: Date;
  isToday: boolean;
  isTomorrow: boolean;
  label: string;
  items: {
    lesson: Lesson;
    start: Date;
    end: Date;
    status: 'active' | 'upcoming' | 'done';
    countdown: string;
  }[];
};

export const getHeroDayLessons = (
  lessons: Lesson[],
  overrides: Record<string, Record<string, string>>,
  now: Date,
): HeroDayGroup | null => {
  const formatCountdown = (start: Date, status: 'active' | 'upcoming' | 'done') => {
    if (status === 'active') return 'شغّال الآن';
    if (status === 'done') return 'انتهى';
    const diffMin = Math.max(1, Math.round((start.getTime() - now.getTime()) / 60000));
    if (diffMin < 60) return `خلال ${toArabicDigits(diffMin)} د`;
    const hours = Math.floor(diffMin / 60);
    if (hours < 24) return `بعد ${toArabicDigits(hours)} س`;
    const days = Math.floor(hours / 24);
    return `بعد ${toArabicDigits(days)} يوم`;
  };

  for (let offset = 0; offset <= 14; offset += 1) {
    const candidateDay = startOfDay(now);
    candidateDay.setDate(candidateDay.getDate() + offset);
    const key = dayFromDate(candidateDay);
    const iso = `${candidateDay.getFullYear()}-${String(candidateDay.getMonth() + 1).padStart(2, '0')}-${String(candidateDay.getDate()).padStart(2, '0')}`;

    const dayLessons = lessons
      .filter(
        (l) =>
          l.day === key &&
          (!l.specialDate || l.specialDate === iso),
      )
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    if (dayLessons.length === 0) continue;

    const items = dayLessons
      .map((lesson) => {
        const start = makeDateWithTime(candidateDay, lesson.start);
        const end = makeDateWithTime(candidateDay, lesson.end);
        const status: 'active' | 'upcoming' | 'done' =
          start <= now && now < end
            ? 'active'
            : end <= now
              ? 'done'
              : 'upcoming';
        return {
          lesson,
          start,
          end,
          status,
          countdown: formatCountdown(start, status),
        };
      })
      // Keep non-canceled lessons for today/upcoming; if today still has at least one active/upcoming lesson, show ALL lessons of today!
      .filter((item) => {
        const subj = normalizeSubject(item.lesson.title);
        const ov = overrides[subj]?.[`${item.lesson.id}@${iso}`];
        return ov !== 'canceled';
      });

    if (items.length === 0) continue;

    // On offset === 0 (today), skip to next day ONLY if ALL of today's classes have already ended
    if (offset === 0 && items.every((i) => i.status === 'done')) continue;

    const isToday = offset === 0;
    const isTomorrow = offset === 1;
    const label = items.some((i) => i.status === 'active')
      ? 'الدرس شغّال الآن'
      : isToday
        ? items.length > 1
          ? `دروس النهارده (${toArabicDigits(items.length)})`
          : 'درس النهارده'
        : isTomorrow
          ? items.length > 1
            ? `دروس بكرا (${toArabicDigits(items.length)})`
            : 'درس بكرا'
          : items.length > 1
            ? `دروس ${getDayName(key)} (${toArabicDigits(items.length)})`
            : `درس ${getDayName(key)}`;

    return {
      dayKey: key,
      dayName: getDayName(key),
      date: candidateDay,
      isToday,
      isTomorrow,
      label,
      items,
    };
  }

  return null;
};

// Keep unused DAY_NUMBER_FOR_KEY clean if removed
void DAY_NUMBER_FOR_KEY;
