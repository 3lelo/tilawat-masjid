'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isDemoMode } from '@/lib/supabaseClient';
import { LogIn, ShieldAlert, Loader2, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { BrandMark, Lattice, Rosette } from '@/components/Brand';
import { Credits } from '@/components/Credits';
import { AccessDenied } from '@/components/AccessDenied';

const DENIED_KEY = 'tilawat-admin-denied-email';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [denied, setDenied] = useState<{ email: string | null } | null>(null);

  useEffect(() => {
    // Redirected here by the dashboard after an insufficient-permission check.
    if (new URLSearchParams(window.location.search).get('denied') === '1') {
      setDenied({ email: sessionStorage.getItem(DENIED_KEY) });
    }
    // Check if already signed in
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        checkAdminRole(session.user.id, session.user.email ?? null);
      }
    });
  }, []);

  /** Signed in but not an admin: sign out right away, then explain (no technical details). */
  const denyAccess = async (email: string | null) => {
    await supabase.auth.signOut();
    try {
      if (email) sessionStorage.setItem(DENIED_KEY, email);
    } catch {}
    setLoading(false);
    setDenied({ email });
  };

  const checkAdminRole = async (userId: string, email: string | null = null) => {
    if (isDemoMode) {
      router.push('/');
      return;
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Admin role check failed:', error);
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMsg('تعذّر التحقق من صلاحيات حسابك الآن. حاول مرة أخرى بعد قليل.');
      return;
    }

    if (!profile || profile.role !== 'admin') {
      await denyAccess(email);
      return;
    }

    router.push('/');
  };

  const backToLogin = () => {
    try {
      sessionStorage.removeItem(DENIED_KEY);
    } catch {}
    setDenied(null);
    setErrorMsg(null);
    router.replace('/login');
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);

    if (isDemoMode) {
      // Demo access shortcut
      setTimeout(() => {
        router.push('/');
      }, 500);
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) throw error;
    } catch (err: any) {
      setErrorMsg(err.message || 'حدث خطأ أثناء تسجيل الدخول عبر Google');
      setLoading(false);
    }
  };

  if (denied) return <AccessDenied email={denied.email} onBack={backToLogin} />;

  return (
    <main className="center-screen">
      <div className="page-wash" style={{ height: '100%' }}>
        <Lattice id="login-lattice" />
      </div>

      <div className="card auth-card" style={{ position: 'relative' }}>
        <div style={{ position: 'relative', width: 160, height: 160, display: 'grid', placeItems: 'center' }}>
          <Rosette size={160} />
          <BrandMark size={84} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="t-overline">لوحة التحكم</span>
          <h1 className="t-title">تلاوات المسجد الكبير</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            الدخول مخصص للمشرفين المسؤولين عن نشر وإدارة التسجيلات والمقاطع.
          </p>
        </div>

        {errorMsg && (
          <div className="alert" role="alert">
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        <button onClick={handleGoogleLogin} disabled={loading} className="btn btn-primary btn-block">
          {loading ? <Loader2 size={18} className="spin" /> : <LogIn size={18} />}
          <span>{loading ? 'جارٍ التحقق…' : 'الدخول بحساب Google'}</span>
        </button>

        <Link href="/download" className="btn btn-tertiary btn-sm">
          <Smartphone size={16} aria-hidden="true" />
          <span>تحميل تطبيق الجوال</span>
        </Link>

        <div style={{ width: '100%', borderTop: '1px solid var(--border-soft)', paddingTop: 16 }}>
          <Credits variant="inline" />
        </div>
      </div>
    </main>
  );
}
