import React from 'react';
import { STAR_POINTS } from './Brand';

/**
 * Generated collection cover — same four variants and seed hashing as the
 * mobile app's CoverArt, so a folder looks identical in both places.
 */
type Variant = 'sage' | 'mist' | 'forest' | 'pale';
const VARIANTS: Variant[] = ['sage', 'mist', 'forest', 'pale'];

export function variantForSeed(seed?: string | null): Variant {
  if (!seed) return 'sage';
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return VARIANTS[h % VARIANTS.length];
}

const PALETTE: Record<Variant, { bg: string; line: string; solid: string }> = {
  sage: { bg: '#DDE9E0', line: '#456B57', solid: '#456B57' },
  mist: { bg: '#E2ECF5', line: '#4F7091', solid: '#4F7091' },
  forest: { bg: '#456B57', line: '#E7F0E9', solid: '#E7F0E9' },
  pale: { bg: '#EEF3EF', line: '#739783', solid: '#739783' },
};

interface CoverTileProps {
  seed?: string | null;
  size: number;
  radius?: number;
  imageUrl?: string | null;
  compact?: boolean;
  variant?: Variant;
}

export function CoverTile({ seed, size, radius, imageUrl, compact = true, variant }: CoverTileProps) {
  const r = radius ?? Math.round(size * 0.22);
  const v = variant ?? variantForSeed(seed);
  const p = PALETTE[v];

  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt="" width={size} height={size} style={{ borderRadius: r, objectFit: 'cover', flex: 'none' }} />;
  }

  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" style={{ borderRadius: r, flex: 'none', display: 'block' }}>
      <rect width="96" height="96" fill={p.bg} />
      {v === 'sage' && (
        <>
          {!compact && (
            <g opacity="0.5" fill="none" stroke={p.line} strokeWidth="0.7">
              <polygon points={STAR_POINTS} transform="translate(19.2 1.2) scale(1.2)" />
            </g>
          )}
          <path d="M28 96 V64 C28 50 37 42 48 36 C59 42 68 50 68 64 V96 Z" fill={p.solid} opacity="0.88" />
        </>
      )}
      {v === 'mist' && (
        <g fill="none" stroke={p.line} strokeWidth={compact ? 2.4 : 1} opacity="0.6">
          <circle cx="48" cy="48" r="30" />
          <circle cx="48" cy="48" r="16" />
          {!compact && <polygon points={STAR_POINTS} transform="translate(9.6 9.6) scale(1.6)" />}
        </g>
      )}
      {v === 'forest' && (
        <g stroke={p.line} strokeWidth={compact ? 6 : 3} strokeLinecap="round">
          <line x1="38" y1={compact ? 42 : 66} x2="38" y2={compact ? 54 : 78} />
          <line x1="48" y1={compact ? 34 : 60} x2="48" y2={compact ? 62 : 84} />
          <line x1="58" y1={compact ? 40 : 68} x2="58" y2={compact ? 56 : 76} />
        </g>
      )}
      {v === 'pale' && (
        <g fill="none" stroke={p.line} strokeWidth={compact ? 2 : 0.9} opacity="0.75">
          <polygon points={STAR_POINTS} transform="scale(2)" />
        </g>
      )}
    </svg>
  );
}

/** Year archive tile: small arch with the year number. */
export function YearTile({ size = 44, label }: { size?: number; label?: string }) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: `${size / 2}px ${size / 2}px ${size * 0.22}px ${size * 0.22}px`,
        background: 'var(--blue-soft)',
        color: 'var(--blue-text)',
        display: 'grid',
        placeItems: 'end center',
        paddingBottom: size * 0.16,
        fontSize: size * 0.26,
        fontWeight: 500,
        fontVariantNumeric: 'tabular-nums',
        overflow: 'hidden',
      }}
    >
      {label}
    </div>
  );
}
