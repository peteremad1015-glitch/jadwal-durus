export type DayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export type LessonColor = 'lavender' | 'coral' | 'mint' | 'sky' | 'amber';

export type PaymentMode = 'monthly' | 'per_class';

export type Lesson = {
  id: string;
  title: string;
  teacher: string;
  day: DayKey;
  start: string;
  end: string;
  room: string;
  color: LessonColor;
  specialDate?: string;
  monthlyClasses?: number;
  /** 'monthly' = fixed class quota then pay-per-class until day 1; 'per_class' = pay every single class. */
  paymentMode?: PaymentMode;
};

export type LessonForm = Omit<Lesson, 'id' | 'monthlyClasses' | 'paymentMode'> & {
  monthlyClasses: string;
  paymentMode: PaymentMode;
};

/** Legacy map persisted by older app versions: normalized subject -> ISO paidAt */
export type LegacySubjectPayments = Record<string, string>;

/** 'skipped' kept for backward compatibility with older saved data (treated as absent). */
export type SessionStatus = 'attended' | 'skipped' | 'absent' | 'canceled';

export type PaymentHistoryEntry = {
  id: string;
  kind: 'monthly' | 'single' | 'early_reset';
  date: string;
  monthKey: string;
  note?: string;
};

export type SubjectCycle = {
  /** ISO timestamp from which scheduled classes count toward this cycle's quota. */
  cycleStartDate: string;
  /** Calendar month key ("YYYY-MM") this cycle belongs to. */
  cycleMonthKey: string;
  /** ISO timestamp when monthly subscription was confirmed paid for this cycle. */
  paidAt?: string;
  /** Manual attendance overrides keyed by `${lessonId}@${YYYY-MM-DD}`. */
  sessionOverrides: Record<string, SessionStatus>;
  /** Single extra sessions marked as paid individually at the center (`${lessonId}@${YYYY-MM-DD}` -> ISO paidAt). */
  singlePaidKeys: Record<string, string>;
  /** Extra manual offset (e.g. +1 for an unscheduled makeup class, -1 to deduct). */
  manualAdjustment: number;
  /** Recent payment history for quick transparency. */
  history: PaymentHistoryEntry[];
};

export type SubjectCyclesMap = Record<string, SubjectCycle>;

export const STORAGE_KEY = '@jadwal-durus/lessons-v2';
export const LEGACY_PAYMENTS_STORAGE_KEY = '@jadwal-durus/subject-payments-v1';
export const PAYMENT_CYCLES_STORAGE_KEY = '@jadwal-durus/payment-cycles-v1';
export const THEME_PREFERENCE_KEY = '@jadwal-durus/theme-pref-v1';
export const NOTIFICATION_PREFS_KEY = '@jadwal-durus/notif-prefs-v1';

export type ThemePreference = 'system' | 'light' | 'dark';

export type NotificationPreferences = {
  /** Send reminder at 23:00 the night before each lesson. */
  nightBeforeEnabled: boolean;
  /** Minutes before lesson start for the wake-up reminder (0 disables it). */
  wakeUpMinutesBefore: number;
  /** Send quota-reached and extra pay-per-class alerts. */
  paymentAlertsEnabled: boolean;
  /** Send reminder on day 1 of every new month + first lesson of the month. */
  dayOneReminderEnabled: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  nightBeforeEnabled: true,
  wakeUpMinutesBefore: 30,
  paymentAlertsEnabled: true,
  dayOneReminderEnabled: true,
};

export const DAYS: { key: DayKey; name: string; short: string }[] = [
  { key: 'sat', name: 'السبت', short: 'سبت' },
  { key: 'sun', name: 'الأحد', short: 'أحد' },
  { key: 'mon', name: 'الإثنين', short: 'إثن' },
  { key: 'tue', name: 'الثلاثاء', short: 'ثلا' },
  { key: 'wed', name: 'الأربعاء', short: 'أرب' },
  { key: 'thu', name: 'الخميس', short: 'خمي' },
  { key: 'fri', name: 'الجمعة', short: 'جمع' },
];

export const COLORS: LessonColor[] = ['lavender', 'coral', 'mint', 'sky', 'amber'];

export const QUOTA_PRESETS = [4, 6, 8, 12];

export const INITIAL_LESSONS: Lesson[] = [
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

export const ARABIC_MONTHS = [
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

export const DAY_NUMBER_FOR_KEY: Record<DayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export const toArabicDigits = (value: string | number) =>
  String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)] ?? digit);

export const emptyForm = (day: DayKey): LessonForm => ({
  title: '',
  teacher: '',
  day,
  start: '09:00',
  end: '10:00',
  room: '',
  color: 'lavender',
  monthlyClasses: '4',
  paymentMode: 'monthly',
});

export const dayFromDate = (date: Date = new Date()): DayKey => {
  const map: Record<number, DayKey> = {
    0: 'sun',
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
    6: 'sat',
  };
  return map[date.getDay()] ?? 'sat';
};

export const getDayName = (key: DayKey) =>
  DAYS.find((day) => day.key === key)?.name ?? '';

export const timeToMinutes = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

export const formatTime = (value: string) => {
  const [rawHours, rawMinutes] = value.split(':').map(Number);
  const hours = rawHours || 0;
  const minutes = rawMinutes || 0;
  const displayHours = hours % 12 || 12;
  const suffix = hours >= 12 ? 'م' : 'ص';
  return `${toArabicDigits(displayHours)}:${toArabicDigits(String(minutes).padStart(2, '0'))} ${suffix}`;
};

export const dateKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

export const isoDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export const startOfDay = (date: Date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

export const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);

export const nextMonthStart = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 1, 0, 0, 0, 0);

export const monthNameFromKey = (key: string) => {
  const [, monthStr] = key.split('-');
  const idx = Math.max(0, Math.min(11, (Number(monthStr) || 1) - 1));
  return ARABIC_MONTHS[idx];
};

export const formatDayDate = (date: Date) =>
  `${toArabicDigits(date.getDate())} ${ARABIC_MONTHS[date.getMonth()]}`;

export const formatSpecialDate = (isoDate: string) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return `${toArabicDigits(day)} ${ARABIC_MONTHS[month - 1]} فقط`;
};

export const getDateForDay = (referenceDate: Date, day: DayKey) => {
  const nextDate = startOfDay(referenceDate);
  const daysUntilDay = (DAY_NUMBER_FOR_KEY[day] - referenceDate.getDay() + 7) % 7;
  nextDate.setDate(referenceDate.getDate() + daysUntilDay);
  return nextDate;
};

export const makeDateWithTime = (date: Date, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const result = new Date(date);
  result.setHours(hours || 0, minutes || 0, 0, 0);
  return result;
};

export const specialDateToDate = (date: string, time: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(year, (month || 1) - 1, day || 1);
  return makeDateWithTime(result, time);
};

export const normalizeSubject = (value: string) =>
  value.trim().toLocaleLowerCase('ar');

export const occurrenceStorageKey = (lessonId: string, date: Date) =>
  `${lessonId}@${isoDateKey(date)}`;

export const formatRelativeDays = (days: number) => {
  if (days <= 0) return 'اليوم';
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومين';
  if (days <= 10) return `${toArabicDigits(days)} أيام`;
  return `${toArabicDigits(days)} يومًا`;
};

export const formatArabicClassesCount = (count: number) => {
  if (count === 0) return '٠ حصص';
  if (count === 1) return 'حصة واحدة';
  if (count === 2) return 'حصتين';
  if (count <= 10) return `${toArabicDigits(count)} حصص`;
  return `${toArabicDigits(count)} حصة`;
};
