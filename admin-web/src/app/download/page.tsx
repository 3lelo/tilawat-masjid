import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Download,
  CalendarDays,
  HardDrive,
  ShieldCheck,
  Settings2,
  Smartphone,
  ChevronDown,
  AlertCircle,
  Sparkles,
  Link2,
} from 'lucide-react';
import { BrandMark, Lattice, Rosette } from '@/components/Brand';
import { Credits } from '@/components/Credits';
import { ReleaseNotes } from '@/components/ReleaseNotes';
import { getReleases, latestWithApk, RELEASES_REVALIDATE_SECONDS, type AppRelease } from '@/lib/releases';
import { formatArabicDate, formatFileSize } from '@/lib/format';

export const revalidate = RELEASES_REVALIDATE_SECONDS;

export const metadata: Metadata = {
  title: 'تحميل التطبيق | تلاوات المسجد الكبير',
  description: 'حمّل تطبيق تلاوات المسجد الكبير لأجهزة أندرويد: التلاوات والخطب والدروس في مكان واحد.',
};

const apkHref = (r: AppRelease) => (r.apk ? `/download/apk/${r.apk.id}` : '#');
const date = (iso: string) => (iso ? formatArabicDate(iso) : '');

/**
 * Public download page (no sign-in) — lives under the same root as the admin
 * panel. Content comes from GitHub Releases: publish a release with the APK
 * attached and it appears here within ~10 minutes; no code change needed.
 */
export default async function DownloadPage({ searchParams }: { searchParams: { error?: string } }) {
  const result = await getReleases();
  const releases = result.ok ? result.releases : [];
  const latest = latestWithApk(releases);
  const older = releases.filter((r) => r !== latest && r.apk);

  return (
    <div className="dl">
      <div className="page-wash" style={{ height: 420 }}>
        <Lattice id="dl-lattice" />
      </div>

      <header className="dl-top">
        <Link href="/download" className="dl-brand" aria-label="تلاوات المسجد الكبير">
          <BrandMark size={36} />
          <span>
            <span className="brand-name">المسجد الكبير</span>
            <span className="t-meta" style={{ display: 'block' }}>تلاوات · خطب · دروس</span>
          </span>
        </Link>
        <Link href="/" className="btn btn-tertiary btn-sm">لوحة التحكم</Link>
      </header>

      <main className="dl-main">
        {searchParams?.error && (
          <div className="alert" role="alert">
            <AlertCircle size={18} style={{ flex: 'none', marginTop: 2 }} />
            <span>تعذّر بدء التحميل. حاول مرة أخرى بعد قليل.</span>
          </div>
        )}

        {/* ───────── Hero ───────── */}
        <section className="card dl-hero" aria-labelledby="dl-title">
          <div className="dl-icon">
            <Rosette size={150} />
            <BrandMark size={88} />
          </div>
          <div className="dl-hero-text">
            <span className="t-overline">تطبيق أندرويد</span>
            <h1 id="dl-title" className="t-display">تلاوات المسجد الكبير</h1>
            <p className="muted dl-lead">
              التلاوات والخطب والدروس من المسجد الكبير في مكان واحد — استمع، واحفظ ما تحب، وتابع من حيث توقفت، حتى دون اتصال.
            </p>

            {latest ? (
              <>
                <div className="dl-meta">
                  <span className="dl-version">
                    <Sparkles size={14} aria-hidden="true" />
                    الإصدار <span className="t-num">{latest.version}</span>
                  </span>
                  {latest.publishedAt && (
                    <span className="dl-fact">
                      <CalendarDays size={14} aria-hidden="true" />
                      {date(latest.publishedAt)}
                    </span>
                  )}
                  {!!latest.apk?.sizeBytes && (
                    <span className="dl-fact">
                      <HardDrive size={14} aria-hidden="true" />
                      {formatFileSize(latest.apk.sizeBytes)}
                    </span>
                  )}
                </div>
                <div className="dl-actions">
                  <a href={apkHref(latest)} className="btn btn-primary dl-cta" download>
                    <Download size={20} aria-hidden="true" />
                    <span>تحميل التطبيق</span>
                  </a>
                  <a href="/download/latest" className="btn btn-tertiary btn-sm" title="رابط ثابت يشير دائماً إلى أحدث إصدار">
                    <Link2 size={16} aria-hidden="true" />
                    <span>رابط أحدث إصدار</span>
                  </a>
                </div>
                <span className="t-meta">لأجهزة أندرويد · ملف APK</span>
              </>
            ) : (
              <div className="dl-empty">
                <Smartphone size={20} aria-hidden="true" />
                <span>
                  {result.ok
                    ? 'لم يُنشر أي إصدار بعد. سيظهر رابط التحميل هنا فور نشره.'
                    : 'تعذّر جلب معلومات الإصدار حالياً. حاول مرة أخرى بعد قليل.'}
                </span>
              </div>
            )}
          </div>
        </section>

        <div className="dl-grid">
          {/* ───────── Release notes ───────── */}
          {latest && (
            <section className="card" aria-labelledby="dl-new">
              <div className="card-head">
                <div className="card-title">
                  <span className="icon-chip"><Sparkles size={18} /></span>
                  <div>
                    <h2 id="dl-new" className="t-section">ملاحظات الإصدار</h2>
                    <span className="t-meta">
                      {latest.title && latest.title !== latest.tag ? `${latest.title} · ` : ''}
                      الإصدار <span className="t-num">{latest.version}</span>
                    </span>
                  </div>
                </div>
              </div>
              <ReleaseNotes notes={latest.notes} />
            </section>
          )}

          {/* ───────── How to install ───────── */}
          <section className="card" aria-labelledby="dl-how">
            <div className="card-head">
              <div className="card-title">
                <span className="icon-chip blue"><Settings2 size={18} /></span>
                <h2 id="dl-how" className="t-section">طريقة التثبيت</h2>
              </div>
            </div>
            <ol className="dl-steps">
              <li>
                <span className="dl-step-n">1</span>
                <div>
                  <strong>حمّل الملف</strong>
                  <p>اضغط «تحميل التطبيق» من هاتفك، وانتظر حتى يكتمل التنزيل.</p>
                </div>
              </li>
              <li>
                <span className="dl-step-n">2</span>
                <div>
                  <strong>افتح الملف</strong>
                  <p>افتحه من الإشعارات أو من مجلد «التنزيلات».</p>
                </div>
              </li>
              <li>
                <span className="dl-step-n">3</span>
                <div>
                  <strong>اسمح بالتثبيت</strong>
                  <p>إن طلب الهاتف ذلك، فعّل «السماح بالتثبيت من هذا المصدر» ثم اضغط «تثبيت».</p>
                </div>
              </li>
            </ol>
            <p className="dl-note">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>للتحديث لاحقاً: حمّل الإصدار الأحدث من هذه الصفحة وثبّته فوق التطبيق الحالي، وتبقى بياناتك كما هي.</span>
            </p>
          </section>
        </div>

        {/* ───────── Older versions ───────── */}
        {older.length > 0 && (
          <section className="card" aria-labelledby="dl-old">
            <div className="card-head">
              <div className="card-title">
                <span className="icon-chip"><CalendarDays size={18} /></span>
                <h2 id="dl-old" className="t-section">الإصدارات السابقة</h2>
              </div>
            </div>
            <div className="dl-history">
              {older.map((r) => (
                <details key={r.tag} className="dl-release">
                  <summary>
                    <span className="dl-release-v">
                      <span className="t-strong">الإصدار <span className="t-num">{r.version}</span></span>
                      {r.prerelease && <span className="pill pill-processing">تجريبي</span>}
                    </span>
                    <span className="t-meta">{date(r.publishedAt)}</span>
                    <ChevronDown size={18} className="dl-chevron" aria-hidden="true" />
                  </summary>
                  <div className="dl-release-body">
                    <ReleaseNotes notes={r.notes} />
                    <a href={apkHref(r)} className="btn btn-secondary btn-sm" download>
                      <Download size={16} aria-hidden="true" />
                      <span>
                        تحميل <span className="t-num">{r.version}</span>
                        {r.apk?.sizeBytes ? ` · ${formatFileSize(r.apk.sizeBytes)}` : ''}
                      </span>
                    </a>
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}

        <footer className="dl-footer">
          <Credits variant="card" />
        </footer>
      </main>
    </div>
  );
}
