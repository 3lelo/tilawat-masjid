/** Shared formatting helpers — same wording as the mobile app. */

const ARABIC_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** forms: [one (full phrase), dual, plural (3–10), accusative singular (11+)] */
export function countLabel(n: number, forms: [string, string, string, string]): string {
  if (n === 0) return `لا ${forms[2]}`;
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  if (n <= 10) return `${n} ${forms[2]}`;
  return `${n} ${forms[3]}`;
}

export const RECORDING_FORMS: [string, string, string, string] = ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلاً'];
export const FOLDER_FORMS: [string, string, string, string] = ['مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة'];
export const REEL_FORMS: [string, string, string, string] = ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعاً'];

export function formatDuration(seconds: number): string {
  if (!seconds || seconds < 0) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatArabicDate(dateString: string): string {
  const parts = (dateString || '').split('T')[0].split('-');
  if (parts.length === 3) {
    const month = ARABIC_MONTHS[parseInt(parts[1], 10) - 1];
    if (month) return `${parseInt(parts[2], 10)} ${month} ${parts[0]}`;
  }
  return dateString;
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} ميغابايت` : `${Math.round(bytes / 1024)} كيلوبايت`;
}

export const PLATFORM_LABEL: Record<string, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
};
