'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** True on phone-width screens (sheets instead of anchored popovers). */
export function useIsMobile(query = '(max-width: 640px)') {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return mobile;
}

interface PopoverProps {
  anchorRef: React.RefObject<HTMLElement>;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Accessible name for the sheet/popover region. */
  label: string;
  /** Min width in px; defaults to the anchor's width. */
  minWidth?: number;
  /** Estimated height used to decide whether to open upward. */
  estimatedHeight?: number;
  /** Sheet title on mobile. */
  sheetTitle?: string;
}

/**
 * Floating surface for dropdowns and the date picker.
 *  - Rendered in a portal with `position: fixed`, so cards / overflow never clip it.
 *  - Opens below the anchor, flips above when there isn't room, stays inside the viewport.
 *  - Repositions on scroll/resize; closes on outside click or Escape.
 *  - On phones it becomes a bottom sheet with a dimmed backdrop.
 */
export function Popover({
  anchorRef,
  open,
  onClose,
  children,
  label,
  minWidth,
  estimatedHeight = 320,
  sheetTitle,
}: PopoverProps) {
  const mobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  const place = useCallback(() => {
    const a = anchorRef.current;
    if (!a || mobile) return;
    const r = a.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const width = Math.min(Math.max(r.width, minWidth ?? 0), vw - margin * 2);
    const panelH = panelRef.current?.offsetHeight || estimatedHeight;
    const spaceBelow = vh - r.bottom - margin;
    const spaceAbove = r.top - margin;
    const openUp = spaceBelow < Math.min(panelH, 280) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, (openUp ? spaceAbove : spaceBelow) - 6);
    // RTL: align the panel's right edge with the anchor's right edge.
    let right = vw - r.right;
    right = Math.min(Math.max(margin, right), vw - width - margin);
    setStyle({
      position: 'fixed',
      right,
      width,
      maxHeight,
      ...(openUp ? { bottom: vh - r.top + 6 } : { top: r.bottom + 6 }),
      visibility: 'visible',
    });
  }, [anchorRef, mobile, minWidth, estimatedHeight]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    // Second pass once the panel has its real height.
    const id = requestAnimationFrame(place);
    return () => cancelAnimationFrame(id);
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => place();
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        anchorRef.current?.focus();
      }
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, place, onClose, anchorRef]);

  // Lock page scroll behind the mobile sheet.
  useEffect(() => {
    if (!open || !mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, mobile]);

  if (!open || typeof document === 'undefined') return null;

  if (mobile) {
    return createPortal(
      <div className="sheet-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={panelRef} className="sheet" role="dialog" aria-modal="true" aria-label={label}>
          <div className="sheet-handle" aria-hidden="true" />
          {sheetTitle && <div className="sheet-title t-section">{sheetTitle}</div>}
          {children}
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div ref={panelRef} className="popover" style={style} role="dialog" aria-label={label}>
      {children}
    </div>,
    document.body
  );
}
