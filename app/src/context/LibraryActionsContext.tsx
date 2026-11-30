import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { AudioFile, Folder } from '../lib/supabase';
import { useAudioPlayer } from './AudioPlayerContext';
import { useAppTheme } from './ThemeContext';
import { useNetwork, OFFLINE_COPY } from './NetworkContext';
import { downloadAudioFile, deleteDownloadedFile, getDownloadedFiles } from '../lib/storage';
import { BottomSheet, SheetOption } from '../components/ui/BottomSheet';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import type { SwipeAction } from '../components/ui/SwipeableRow';
import { haptics } from '../lib/haptics';
import { formatDuration } from '../lib/formatters';

interface FolderActionTarget {
  folder: Folder;
  onOpen: () => void;
  onSearch?: () => void;
}

interface LibraryActionsContextType {
  downloadedIds: Set<string>;
  downloadingId: string | null;
  isDownloaded: (id: string) => boolean;
  download: (audio: AudioFile) => Promise<void>;
  /** Asks for confirmation, then removes the local copy. */
  confirmRemove: (audio: AudioFile) => void;
  refreshDownloads: () => Promise<void>;
  /** Long-press / "more" menu for a recording. */
  openRecordingActions: (audio: AudioFile, queue?: AudioFile[]) => void;
  /** Long-press menu for a folder. */
  openFolderActions: (target: FolderActionTarget) => void;
  /** Swipe action for a row: download, or remove when already saved. */
  swipeActionFor: (audio: AudioFile) => SwipeAction | undefined;
  /** Id of the recording whose menu is open (to highlight its row). */
  selectedId: string | null;
  /**
   * Play a recording, unless the device is offline and the recording isn't
   * saved on it — then explain instead of silently failing.
   */
  playOrWarn: (audio: AudioFile, queue?: AudioFile[], position?: number) => void;
  /** Shows the "needs internet" toast and returns true when offline. */
  warnIfOffline: () => boolean;
}

const LibraryActionsContext = createContext<LibraryActionsContextType | undefined>(undefined);

/**
 * Contextual actions for recordings and folders, using only what the app
 * already supports: play/pause, open player, offline download & removal,
 * open collection, scoped search.
 */
export const LibraryActionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors } = useAppTheme();
  const toast = useToast();
  const { isOnline } = useNetwork();
  const { currentTrack, isPlaying, playTrack, togglePlayPause, openFullPlayer } = useAudioPlayer();

  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [recordingTarget, setRecordingTarget] = useState<{ audio: AudioFile; queue?: AudioFile[] } | null>(null);
  const [folderTarget, setFolderTarget] = useState<FolderActionTarget | null>(null);
  const [removeTarget, setRemoveTarget] = useState<AudioFile | null>(null);
  const lastProgress = useRef(0);

  const refreshDownloads = useCallback(async () => {
    try {
      const list = await getDownloadedFiles();
      setDownloadedIds(new Set(list.map((d) => d.audio.id)));
    } catch {
      // storage unavailable — keep previous state
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads external data (cache / network)
    refreshDownloads();
  }, [refreshDownloads]);

  const isDownloaded = useCallback((id: string) => downloadedIds.has(id), [downloadedIds]);

  const download = useCallback(
    async (audio: AudioFile) => {
      if (downloadingId || downloadedIds.has(audio.id)) return;
      if (!isOnline) {
        haptics.warning();
        toast.show({ kind: 'error', icon: 'cloud-offline-outline', message: OFFLINE_COPY.toast });
        return;
      }
      setDownloadingId(audio.id);
      lastProgress.current = 0;
      toast.show({ kind: 'progress', message: 'جارٍ التنزيل…', progress: 0 });
      try {
        await downloadAudioFile(audio, (p) => {
          // Throttle toast updates to whole-percent steps.
          if (p - lastProgress.current >= 0.02 || p >= 1) {
            lastProgress.current = p;
            toast.show({ kind: 'progress', message: 'جارٍ التنزيل…', progress: p });
          }
        });
        await refreshDownloads();
        haptics.success();
        toast.show({ kind: 'success', message: 'تم حفظ التسجيل على جهازك' });
      } catch (err: any) {
        haptics.warning();
        toast.show({ kind: 'error', message: err?.message ? `تعذّر التنزيل: ${err.message}` : 'تعذّر تنزيل التسجيل' });
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, downloadedIds, refreshDownloads, toast, isOnline]
  );

  const confirmRemove = useCallback((audio: AudioFile) => setRemoveTarget(audio), []);

  const doRemove = async () => {
    const target = removeTarget;
    setRemoveTarget(null);
    if (!target) return;
    try {
      await deleteDownloadedFile(target.id);
      await refreshDownloads();
      toast.show({ kind: 'info', icon: 'trash-outline', message: 'حُذف التسجيل من جهازك' });
    } catch {
      toast.show({ kind: 'error', message: 'تعذّر حذف الملف' });
    }
  };

  const swipeActionFor = useCallback(
    (audio: AudioFile): SwipeAction | undefined => {
      if (audio.status && audio.status !== 'ready') return undefined;
      return downloadedIds.has(audio.id)
        ? { icon: 'trash-outline', label: 'حذف', tone: 'danger', onPress: () => confirmRemove(audio) }
        : { icon: 'arrow-down-circle-outline', label: 'تنزيل', onPress: () => download(audio) };
    },
    [downloadedIds, confirmRemove, download]
  );

  const warnIfOffline = useCallback(() => {
    if (isOnline) return false;
    haptics.warning();
    toast.show({ kind: 'error', icon: 'cloud-offline-outline', message: OFFLINE_COPY.toast });
    return true;
  }, [isOnline, toast]);

  const playOrWarn = useCallback(
    (audio: AudioFile, queue: AudioFile[] = [], position?: number) => {
      if (!isOnline && !downloadedIds.has(audio.id)) {
        haptics.warning();
        toast.show({ kind: 'error', icon: 'cloud-offline-outline', message: OFFLINE_COPY.play });
        return;
      }
      playTrack(audio, queue, position);
    },
    [isOnline, downloadedIds, playTrack, toast]
  );

  const value = useMemo<LibraryActionsContextType>(
    () => ({
      downloadedIds,
      downloadingId,
      isDownloaded,
      download,
      confirmRemove,
      refreshDownloads,
      openRecordingActions: (audio, queue) => setRecordingTarget({ audio, queue }),
      openFolderActions: (target) => setFolderTarget(target),
      swipeActionFor,
      selectedId: recordingTarget?.audio.id ?? null,
      playOrWarn,
      warnIfOffline,
    }),
    [downloadedIds, downloadingId, isDownloaded, download, confirmRemove, refreshDownloads, swipeActionFor, recordingTarget, playOrWarn, warnIfOffline]
  );

  const rec = recordingTarget?.audio;
  const recIsCurrent = !!rec && currentTrack?.id === rec.id;
  const recDownloaded = !!rec && downloadedIds.has(rec.id);
  const closeRec = () => setRecordingTarget(null);

  const icon = (name: keyof typeof Ionicons.glyphMap, tint?: string) => (
    <Ionicons name={name} size={20} color={tint ?? colors.textMuted} />
  );

  return (
    <LibraryActionsContext.Provider value={value}>
      {children}

      <BottomSheet
        visible={!!recordingTarget}
        onClose={closeRec}
        title={rec?.title}
        subtitle={rec ? [rec.speaker, formatDuration(rec.duration_seconds)].filter(Boolean).join(' · ') : undefined}
      >
        {rec && (
          <>
            {recIsCurrent ? (
              <SheetOption
                label={isPlaying ? 'إيقاف مؤقت' : 'متابعة التشغيل'}
                icon={icon(isPlaying ? 'pause' : 'play', colors.primary)}
                onPress={() => {
                  closeRec();
                  togglePlayPause();
                }}
              />
            ) : (
              <SheetOption
                label="تشغيل"
                icon={icon('play', colors.primary)}
                onPress={() => {
                  closeRec();
                  playOrWarn(rec, recordingTarget?.queue ?? []);
                }}
              />
            )}
            {recIsCurrent && (
              <SheetOption
                label="فتح المشغّل"
                icon={icon('expand-outline')}
                onPress={() => {
                  closeRec();
                  openFullPlayer();
                }}
              />
            )}
            {recDownloaded ? (
              <SheetOption
                label="حذف من الجهاز"
                description="يبقى متاحاً للاستماع عبر الإنترنت"
                destructive
                icon={icon('trash-outline', colors.dangerText)}
                onPress={() => {
                  closeRec();
                  confirmRemove(rec);
                }}
              />
            ) : (
              <SheetOption
                label={downloadingId === rec.id ? 'جارٍ التنزيل…' : 'تنزيل للاستماع دون اتصال'}
                icon={icon('arrow-down-circle-outline')}
                onPress={() => {
                  closeRec();
                  download(rec);
                }}
              />
            )}
          </>
        )}
      </BottomSheet>

      <BottomSheet visible={!!folderTarget} onClose={() => setFolderTarget(null)} title={folderTarget?.folder.name}>
        {folderTarget && (
          <>
            <SheetOption
              label={folderTarget.folder.type === 'year_month' ? 'فتح الأرشيف' : 'فتح المجموعة'}
              icon={icon('albums-outline', colors.primary)}
              onPress={() => {
                const t = folderTarget;
                setFolderTarget(null);
                t.onOpen();
              }}
            />
            {folderTarget.onSearch && (
              <SheetOption
                label="البحث داخلها"
                icon={icon('search')}
                onPress={() => {
                  const t = folderTarget;
                  setFolderTarget(null);
                  t.onSearch?.();
                }}
              />
            )}
          </>
        )}
      </BottomSheet>

      <ConfirmDialog
        visible={!!removeTarget}
        icon="trash-outline"
        destructive
        title="حذف من التخزين المحلي؟"
        message={removeTarget ? `سيُحذف «${removeTarget.title}» من جهازك، ويبقى متاحاً للاستماع عبر الإنترنت.` : undefined}
        confirmLabel="حذف"
        onConfirm={doRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </LibraryActionsContext.Provider>
  );
};

export const useLibraryActions = (): LibraryActionsContextType => {
  const ctx = useContext(LibraryActionsContext);
  if (!ctx) throw new Error('useLibraryActions must be used within LibraryActionsProvider');
  return ctx;
};
