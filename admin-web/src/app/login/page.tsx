'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isDemoMode } from '@/lib/supabaseClient';
import { LogIn, ShieldAlert, Phone, Facebook, Loader2 } from 'lucide-react';
import { BrandMark, Lattice, Rosette } from '@/components/Brand';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    // Check if already signed in
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        checkAdminRole(session.user.id);
      }
    });
  }, []);

  const checkAdminRole = async (userId: string) => {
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
      setErrorMsg(`DB Error: ${error.message} (${error.code})`);
      return;
    }

    if (!profile) {
      setErrorMsg(`No profile row found in public.profiles for user ID: ${userId}`);
      await supabase.auth.signOut();
      return;
    }

    if (profile.role !== 'admin') {
      setErrorMsg(`Role is "${profile.role}", expected "admin".`);
      await supabase.auth.signOut();
      return;
    }

    router.push('/');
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

        <div className="credits" style={{ alignItems: 'center', borderTop: '1px solid var(--border-soft)', paddingTop: 16, width: '100%' }}>
          <span className="t-strong" style={{ color: 'var(--text)' }}>تطوير وبرمجة: علي عدنان (Ali Adnan)</span>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
            <a href="tel:+972595547471" className="t-num">
              <Phone size={14} />
              <span>+972 595547471</span>
            </a>
            <a href="https://www.facebook.com/ali08adnan" target="_blank" rel="noreferrer">
              <Facebook size={14} />
              <span>Facebook</span>
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
