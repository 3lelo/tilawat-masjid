import { NextResponse } from 'next/server';
import { resolveApkUrl } from '@/lib/releases';

/** GET /download/apk/:assetId → redirects to that APK (only assets of this repo). */
export async function GET(request: Request, { params }: { params: { assetId: string } }) {
  const id = Number(params.assetId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.redirect(new URL('/download?error=1', request.url));
  }
  const url = await resolveApkUrl(id);
  if (!url) return NextResponse.redirect(new URL('/download?error=1', request.url));
  return NextResponse.redirect(url, { status: 302 });
}
