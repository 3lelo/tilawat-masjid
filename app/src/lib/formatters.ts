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

/**
 * Format duration in seconds to "mm:ss" or "hh:mm:ss"
 */
export function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '00:00';

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Format file size in bytes to readable Arabic string
 */
export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 ميغابايت';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} ميغابايت`;
  }
  const kb = bytes / 1024;
  return `${kb.toFixed(0)} كيلوبايت`;
}

/**
 * Format date (YYYY-MM-DD) into Arabic Month and Year, e.g. "فبراير 2025"
 * Used for grouping in year_month folders.
 */
export function getYearMonthSectionKey(dateString: string): { key: string; label: string; year: number; month: number } {
  try {
    const parts = dateString.split('-');
    if (parts.length >= 2) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const monthName = ARABIC_MONTHS[month - 1] || `شهر ${month}`;
      return {
        key: `${year}-${parts[1]}`,
        label: `${monthName} ${year}`,
        year,
        month,
      };
    }
  } catch {}

  return { key: 'other', label: 'تسجيلات أخرى', year: 0, month: 0 };
}

/**
 * Format full date string to friendly Arabic display
 */
export function formatArabicDate(dateString: string): string {
  try {
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const day = parseInt(parts[2], 10);
      const month = parseInt(parts[1], 10);
      const year = parseInt(parts[0], 10);
      const monthName = ARABIC_MONTHS[month - 1] || parts[1];
      return `${day} ${monthName} ${year}`;
    }
  } catch {}
  return dateString;
}

const ARABIC_WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function arabicMonthName(month: number): string {
  return ARABIC_MONTHS[month - 1] || `${month}`;
}

/** Day number + weekday for date tiles in year archives. */
export function getDayParts(dateString: string): { day: string; weekday: string } {
  try {
    const parts = dateString.split('T')[0].split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      const wd = new Date(y, m - 1, d).getDay();
      return { day: String(d), weekday: ARABIC_WEEKDAYS[wd] ?? '' };
    }
  } catch {}
  return { day: '–', weekday: '' };
}

/**
 * Arabic count phrase with correct plural forms.
 * forms: [one (full phrase), dual, plural (3–10), accusative singular (11+)]
 * e.g. countLabel(5, ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلاً']) → "5 تسجيلات"
 */
export function countLabel(n: number, forms: [string, string, string, string]): string {
  if (n === 0) return `لا ${forms[2]}`;
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  if (n <= 10) return `${n} ${forms[2]}`;
  return `${n} ${forms[3]}`;
}

export const RECORDING_FORMS: [string, string, string, string] = ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلاً'];
export const COLLECTION_FORMS: [string, string, string, string] = ['مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة'];

/** Total listening time, e.g. "9 س 20 د" or "45 د". */
export function formatTotalDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${Math.max(1, m)} د`;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

/** Remaining time phrase for continue-listening cards. */
export function formatRemaining(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return `بقي ${m} د`;
}
