'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ExternalLink, RotateCw, Trash2, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { AudioFile } from '@/lib/types';
import { CoverTile } from './CoverTile';
import { formatArabicDate, formatDuration, formatFileSize } from '@/lib/format';

interface RecordingDetailsProps {
  audio: AudioFile;
  /** Folder path from the root, e.g. ["الصلوات الجهرية", "صلاة الفجر"]. */
  folderPath: string[];
  isRetrying: boolean;
  onClose: () => void;
  onRetry: () => void;
  onDelete: () => void;
}

/**
 * Full recording information (phone layout). Opens as a bottom sheet with
 * every field the panel has for the recording, plus the same actions.
 */
export function RecordingDetails({ audio, folderPath, isRetrying, onClose, onRetry, onDelete }: RecordingDetailsProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const duration = formatDuration(audio.duration_seconds);
  const size = formatFileSize(audio.size_bytes);
  const uploaded = audio.created_at ? formatArabicDate(audio.created_at) : '';

  const fields: { label: string; value: React.ReactNode }[] = [
    { label: 'الشيخ / القارئ', value: audio.speaker || '—' },
    { label: 'المجموعة', value: folderPath.length ? folderPath.join(' ‹ ') : 'مجموعة غير معروفة' },
    { label: 'تاريخ التسجيل', value: audio.recorded_at ? formatArabicDate(audio.recorded_at) : '—' },
    ...(duration ? [{ label: 'المدة', value: <span className="t-num">{duration}</span> }] : []),
    ...(size ? [{ label: 'حجم الملف', value: size }] : []),
    ...(uploaded ? [{ label: 'تاريخ الرفع', value: uploaded }] : []),
  ];

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="sheet-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet details" role="dialog" aria-modal="true" aria-labelledby="rec-title">
        <div className="sheet-handle" aria-hidden="true" />

        <div className="details-head">
          <CoverTile seed={audio.folder_id} size={52} radius={14} />
          <div className="row-body">
            <h2 id="rec-title" className="t-section details-title">{audio.title}</h2>
            <div>
              {audio.status === 'ready' && <span className="pill pill-ready"><CheckCircle size={12} />جاهز</span>}
              {audio.status === 'processing' && <span className="pill pill-processing"><Clock size={12} />قيد المعالجة</span>}
              {audio.status === 'failed' && <span className="pill pill-failed"><AlertTriangle size={12} />فشل</span>}
            </div>
          </div>
          <button ref={closeRef} type="button" className="icon-btn surface" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        <dl className="details-list">
          {fields.map((f) => (
            <div key={f.label} className="details-item">
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>

        {audio.description && (
          <div className="details-note">
            <span className="t-meta">الوصف</span>
            <p>{audio.description}</p>
          </div>
        )}
        {audio.status === 'processing' && (
          <p className="row-note" style={{ color: 'var(--blue-text)' }}>يجري تحويل الملف وضغطه سحابياً (FFmpeg)…</p>
        )}
        {audio.error_message && <p className="row-note err">خطأ المعالجة: {audio.error_message}</p>}

        <div className="details-actions">
          {audio.audio_url && audio.status === 'ready' && (
            <a href={audio.audio_url} target="_blank" rel="noreferrer" className="btn btn-primary">
              <ExternalLink size={17} />
              <span>استماع</span>
            </a>
          )}
          {(audio.status === 'processing' || audio.status === 'failed') && (
            <button type="button" className="btn btn-secondary" onClick={onRetry} disabled={isRetrying}>
              <RotateCw size={17} className={isRetrying ? 'spin' : ''} />
              <span>{isRetrying ? 'جارٍ الفحص…' : 'تشخيص وإعادة المعالجة'}</span>
            </button>
          )}
          <button type="button" className="btn btn-tertiary" style={{ color: 'var(--danger-text)' }} onClick={onDelete}>
            <Trash2 size={17} />
            <span>حذف</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
