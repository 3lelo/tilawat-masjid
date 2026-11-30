import React from 'react';
import { Phone, Facebook } from 'lucide-react';

/**
 * Developer credits & contact — the single source for this information
 * (sidebar, login, access-denied and the phone layout all use it).
 */
export function Credits({ variant = 'inline', id }: { variant?: 'inline' | 'card'; id?: string }) {
  return (
    <section id={id} className={`credits-block ${variant}`} aria-label="معلومات التواصل">
      <div className="credits-who">
        <span className="t-meta">تطوير وبرمجة</span>
        <span className="t-strong">علي عدنان (Ali Adnan)</span>
      </div>
      <div className="credits-links">
        <a href="tel:+972595547471" className="credit-link">
          <Phone size={15} aria-hidden="true" />
          <span className="t-num">+972 595547471</span>
        </a>
        <a href="https://www.facebook.com/ali08adnan" target="_blank" rel="noreferrer" className="credit-link">
          <Facebook size={15} aria-hidden="true" />
          <span>Facebook</span>
        </a>
      </div>
    </section>
  );
}
