import { NextResponse } from 'next/server';
import { getReleases, latestWithApk, resolveApkUrl } from '@/lib/releases';

/**
 * GET /download/latest → always the newest APK.
 * A stable link that never changes between versions — good for sharing or QR codes.
 */
export async function GET(request: Request) {
  const result = await getReleases();
  const latest = result.ok ? latestWithApk(result.releases) : null;
  const url = latest?.apk ? await resolveApkUrl(latest.apk.id) : null;
  if (!url) return NextResponse.redirect(new URL('/download', request.url));
  return NextResponse.redirect(url, { status: 302 });
}
