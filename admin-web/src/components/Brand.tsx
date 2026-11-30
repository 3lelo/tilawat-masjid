import React from 'react';

/** Mihrab arch + sound wave — the same mark as the mobile app icon. */
export function BrandMark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  const ink = light ? '#456B57' : '#E7F0E9';
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label="المسجد الكبير">
      <defs>
        <linearGradient id={`bm-${size}-${light ? 'l' : 'd'}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light ? '#EEF4F0' : '#557C67'} />
          <stop offset="1" stopColor={light ? '#E7F0E9' : '#3E6150'} />
        </linearGradient>
      </defs>
      <rect width="180" height="180" rx="40" fill={`url(#bm-${size}-${light ? 'l' : 'd'})`} />
      <path d="M52 140 V84 C52 60 68 44 90 34 C112 44 128 60 128 84 V140" fill="none" stroke={ink} strokeWidth="9" strokeLinecap="round" />
      <g stroke={ink} strokeWidth="9" strokeLinecap="round">
        <line x1="72" y1="104" x2="72" y2="120" />
        <line x1="84" y1="88" x2="84" y2="128" />
        <line x1="96" y1="96" x2="96" y2="124" />
        <line x1="108" y1="106" x2="108" y2="118" />
      </g>
      <line x1="40" y1="140" x2="140" y2="140" stroke={light ? '#7898B5' : '#A9C1D8'} strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export const STAR_POINTS =
  '36,24 31.4,28.6 31.4,31.4 28.6,31.4 24,36 19.4,31.4 16.6,31.4 16.6,28.6 12,24 16.6,19.4 16.6,16.6 19.4,16.6 24,12 28.6,16.6 31.4,16.6 31.4,19.4';

/** Barely-visible star lattice, used under page headers. */
export function Lattice({ id = 'lattice' }: { id?: string }) {
  return (
    <svg aria-hidden="true">
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="var(--pattern-stroke)" strokeWidth="0.8">
            <polygon transform="translate(4 4)" points={STAR_POINTS} />
            <line x1="40" y1="28" x2="56" y2="28" />
            <line x1="0" y1="28" x2="16" y2="28" />
            <line x1="28" y1="0" x2="28" y2="16" />
            <line x1="28" y1="40" x2="28" y2="56" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Large rosette with a breathing ring — auth & loading screens. */
export function Rosette({ size = 200 }: { size?: number }) {
  return (
    <svg className="breathe" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ position: 'absolute' }}>
      <g fill="none" stroke="var(--primary-light)" strokeWidth="0.25">
        <polygon points="44,24 38.1,29.9 38.1,38.1 29.9,38.1 24,44 18.1,38.1 9.9,38.1 9.9,29.9 4,24 9.9,18.1 9.9,9.9 18.1,9.9 24,4 29.9,9.9 38.1,9.9 38.1,18.1" />
        <circle cx="24" cy="24" r="15.5" />
      </g>
    </svg>
  );
}
