import { AudioFile, Folder, Reel } from './types';
import type { AppRelease } from './releases';

/**
 * Sample content for demo mode only (no Supabase env configured), so the
 * panel can be previewed and tested locally. Never used with a real backend.
 */
const f = (id: string, name: string, parent: string | null, path: string, type: Folder['type'] = 'normal', i = 0): Folder => ({
  id,
  name,
  parent_id: parent,
  path,
  name_normalized: name,
  type,
  sort_order: i,
  created_at: '2025-01-01T00:00:00Z',
});

export const DEMO_FOLDERS: Folder[] = [
  f('d-1', 'الصلوات الجهرية', null, 'f_d1', 'normal', 1),
  f('d-2', 'صلاة الفجر', 'd-1', 'f_d1.f_d2', 'normal', 2),
  f('d-3', 'صلاة المغرب والعشاء', 'd-1', 'f_d1.f_d3', 'normal', 3),
  f('d-4', 'خطب الجمعة', null, 'f_d4', 'normal', 4),
  f('d-5', 'عام 2025', null, 'f_d5', 'year_month', 5),
];

const a = (
  id: string,
  title: string,
  speaker: string,
  folder: string,
  date: string,
  secs: number,
  status: AudioFile['status'] = 'ready',
  extra: Partial<AudioFile> = {}
): AudioFile => ({
  id,
  title,
  title_normalized: title,
  speaker,
  speaker_normalized: speaker,
  folder_id: folder,
  folder_path: DEMO_FOLDERS.find((x) => x.id === folder)?.path ?? '',
  recorded_at: date,
  audio_url: status === 'ready' ? 'https://example.com/audio.m4a' : '',
  duration_seconds: status === 'ready' ? secs : 0,
  size_bytes: secs * 16000,
  status,
  created_at: `${date}T20:00:00Z`,
  ...extra,
});

export const DEMO_AUDIO: AudioFile[] = [
  a('a-1', 'سورة مريم كاملة — تلاوة خاشعة من صلاة الفجر في المسجد الكبير', 'الشيخ أحمد', 'd-2', '2025-03-14', 2140, 'ready', {
    description: 'تلاوة من صلاة فجر يوم الجمعة، بجودة عالية.',
  }),
  a('a-2', 'سورة ق والذاريات', 'الشيخ محمد', 'd-2', '2025-03-07', 1580),
  a('a-3', 'سورة الرحمن والواقعة', 'الشيخ عبدالله', 'd-3', '2025-02-21', 1920, 'processing'),
  a('a-4', 'خطبة الجمعة: الصبر واليقين وأثرهما في حياة المسلم', 'الشيخ أحمد', 'd-4', '2025-02-14', 2400),
  a('a-5', 'تلاوة العشاء — جزء عمّ', 'الشيخ محمد', 'd-5', '2025-01-10', 1260, 'failed', {
    error_message: 'تعذّر تحويل الملف: صيغة غير مدعومة',
  }),
];

export const DEMO_REELS: Reel[] = [
  { id: 'r-1', url: 'https://www.youtube.com/shorts/5O3R_b7pI-0', platform: 'youtube', title: 'تلاوة مؤثرة من سورة طه', sort_order: 1, created_at: '2025-02-01T00:00:00Z' },
];

/** Sample releases (demo mode only) so /download can be previewed locally. */
export const DEMO_RELEASES: AppRelease[] = [
  {
    tag: 'v1.0.0',
    version: '1.0.0',
    title: 'الإصدار الأول',
    publishedAt: '2026-12-05T10:00:00Z',
    prerelease: false,
    notes: `أول إصدار من تطبيق تلاوات المسجد الكبير.

### ما الجديد
- مكتبة صوتية للتلاوات والخطب والدروس مرتبة في مجموعات
- أرشيف سنوي مرتب بالأشهر مع مخطط للأشهر
- مشغّل كامل مع التحكم بالسرعة ومؤقّت النوم والتكرار
- تنزيل التسجيلات للاستماع دون اتصال
- المفضلة ومتابعة الاستماع من حيث توقفت
- البحث في المكتبة كلها أو داخل أي مجموعة
- الوضع الداكن`,
    apk: { id: 1, name: 'tilawat-masjid-v1.0.0.apk', sizeBytes: 58_400_000, downloadCount: 0, browserUrl: '#' },
  },
];
