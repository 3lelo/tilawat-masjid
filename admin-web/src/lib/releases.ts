// Server-side module: imported only by the /download route handlers and page.
import { DEMO_RELEASES } from './demoData';

/**
 * App releases come straight from GitHub Releases on the project repo:
 *   tag      → version   (e.g. v1.1.0)
 *   body     → release notes (Markdown, Arabic)
 *   asset    → the .apk file
 *
 * Env (all optional):
 *   GITHUB_REPO_OWNER / GITHUB_REPO_NAME   repo to read (defaults below)
 *   GITHUB_RELEASES_TOKEN                  read-only token, needed only if the repo is private
 *                                          (falls back to GITHUB_DISPATCH_TOKEN)
 *
 * Responses are cached for 10 minutes, so visitors never hit GitHub's rate limit.
 */
export const RELEASES_REVALIDATE_SECONDS = 600;

const OWNER = process.env.GITHUB_REPO_OWNER || 'TilawatAlmasjidAlkabeer';
const REPO = process.env.GITHUB_REPO_NAME || 'tilawat-masjid';
const TOKEN = process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_DISPATCH_TOKEN || '';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const isDemo = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-project.supabase.co').includes('demo-project');

export interface ApkAsset {
  id: number;
  name: string;
  sizeBytes: number;
  downloadCount: number;
  /** Public direct link (works for public repos). */
  browserUrl: string;
}

export interface AppRelease {
  tag: string;
  version: string;
  title: string;
  notes: string;
  publishedAt: string;
  prerelease: boolean;
  apk: ApkAsset | null;
}

export type ReleasesResult =
  | { ok: true; releases: AppRelease[] }
  | { ok: false; reason: 'unavailable' };

function headers(accept = 'application/vnd.github+json'): HeadersInit {
  return {
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'tilawat-admin-web',
    ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function toRelease(r: any): AppRelease {
  const asset = (r.assets ?? []).find((a: any) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk'));
  const tag: string = r.tag_name ?? '';
  return {
    tag,
    version: tag.replace(/^v/i, ''),
    title: r.name || tag,
    notes: r.body ?? '',
    publishedAt: r.published_at ?? r.created_at ?? '',
    prerelease: !!r.prerelease,
    apk: asset
      ? {
          id: asset.id,
          name: asset.name,
          sizeBytes: asset.size ?? 0,
          downloadCount: asset.download_count ?? 0,
          browserUrl: asset.browser_download_url,
        }
      : null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Published releases, newest first (drafts excluded). */
export async function getReleases(): Promise<ReleasesResult> {
  if (isDemo && !process.env.GITHUB_REPO_OWNER) return { ok: true, releases: DEMO_RELEASES };
  try {
    const res = await fetch(`${API}/releases?per_page=20`, {
      headers: headers(),
      next: { revalidate: RELEASES_REVALIDATE_SECONDS, tags: ['app-releases'] },
    });
    if (res.status === 404) return { ok: true, releases: [] }; // no repo access or no releases yet
    if (!res.ok) return { ok: false, reason: 'unavailable' };
    const data = (await res.json()) as unknown[];
    const releases = data
      .filter((r) => !(r as { draft?: boolean }).draft)
      .map(toRelease)
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return { ok: true, releases };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** Newest stable release that has an APK attached. */
export function latestWithApk(releases: AppRelease[]): AppRelease | null {
  return releases.find((r) => r.apk && !r.prerelease) ?? releases.find((r) => r.apk) ?? null;
}

/**
 * Resolve a download URL for an APK asset of THIS repo.
 * Public repo → GitHub's direct link. Private repo (token set) → a short-lived
 * signed URL from GitHub; the token itself never reaches the browser.
 */
export async function resolveApkUrl(assetId: number): Promise<string | null> {
  if (isDemo && !process.env.GITHUB_REPO_OWNER) return null;
  try {
    // Confirms the asset belongs to this repo and is an APK.
    const meta = await fetch(`${API}/releases/assets/${assetId}`, { headers: headers(), cache: 'no-store' });
    if (!meta.ok) return null;
    const asset = (await meta.json()) as { name?: string; browser_download_url?: string };
    if (!asset.name?.toLowerCase().endsWith('.apk')) return null;
    if (!TOKEN) return asset.browser_download_url ?? null;

    const bin = await fetch(`${API}/releases/assets/${assetId}`, {
      headers: headers('application/octet-stream'),
      redirect: 'manual',
      cache: 'no-store',
    });
    const location = bin.headers.get('location');
    return location || asset.browser_download_url || null;
  } catch {
    return null;
  }
}
