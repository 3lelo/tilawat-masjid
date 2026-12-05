'use client';

import React from 'react';
import { CheckCircle2, ShieldOff, LogOut, Smartphone } from 'lucide-react';
import { BrandMark, Lattice } from './Brand';
import { Credits } from './Credits';

/**
 * Shown when Google sign-in worked but the account isn't an admin.
 * The session is already signed out before this renders; the button only
 * returns to the sign-in screen (e.g. to try another account).
 */
export function AccessDenied({ email, onBack }: { email?: string | null; onBack: () => void }) {
  return (
    <main className="center-screen">
      <div className="page-wash" style={{ height: '100%' }}>
        <Lattice id="denied-lattice" />
      </div>

      <div className="card auth-card denied" role="alert" aria-labelledby="denied-title">
        <div className="denied-mark">
          <BrandMark size={56} light />
          <span className="denied-badge" aria-hidden="true">
            <ShieldOff size={16} />
          </span>
        </div>

        <span className="pill pill-ready" style={{ gap: 6 }}>
          <CheckCircle2 size={13} aria-hidden="true" />
          تم تسجيل الدخول بنجاح
        </span>

        <h1 id="denied-title" className="t-title">ليس لديك صلاحية الوصول</h1>

        {email && (
          <span className="t-meta" style={{ direction: 'ltr' }}>
            {email}
          </span>
        )}

        <p className="denied-text">
          تم تسجيل دخولك بنجاح، لكن حسابك لا يمتلك صلاحيات المسؤول للوصول إلى لوحة التحكم. للحصول على صلاحيات
          المسؤول، تواصل مع الآدمن، علي، من خلال معلومات التواصل بالأسفل.
        </p>

        <button type="button" className="btn btn-primary btn-block" onClick={onBack}>
          <LogOut size={18} aria-hidden="true" />
          <span>العودة إلى تسجيل الدخول</span>
        </button>

        <a href="/download" className="btn btn-tertiary btn-sm">
          <Smartphone size={16} aria-hidden="true" />
          <span>تحميل تطبيق الجوال</span>
        </a>

        <div className="denied-divider" aria-hidden="true" />
        <Credits variant="card" />
      </div>
    </main>
  );
}
