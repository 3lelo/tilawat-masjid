'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isDemoMode } from '@/lib/supabaseClient';
import { Folder, AudioFile, Reel } from '@/lib/types';
import {
  FolderPlus,
  UploadCloud,
  Film,
  Trash2,
  Clock,
  CheckCircle,
  AlertTriangle,
  LogOut,
  ExternalLink,
  ChevronLeft,
  FileAudio,
  Plus,
  RotateCw,
  Loader2,
  Layers,
  Filter,
  X,
  Info,
  Library,
  CalendarDays,
  User,
  Copy,
  Smartphone,
  ArrowUpLeft,
} from 'lucide-react';
import { BrandMark, Lattice, Rosette } from '@/components/Brand';
import { CoverTile, YearTile } from '@/components/CoverTile';
import { useFeedback } from '@/components/Feedback';
import { Select } from '@/components/Select';
import { DatePicker } from '@/components/DatePicker';
import { Credits } from '@/components/Credits';
import { RecordingDetails } from '@/components/RecordingDetails';
import { useIsMobile } from '@/components/Popover';
import { DEMO_AUDIO, DEMO_FOLDERS, DEMO_REELS } from '@/lib/demoData';
import {
  countLabel,
  formatArabicDate,
  formatDuration,
  formatFileSize,
  FOLDER_FORMS,
  PLATFORM_LABEL,
  RECORDING_FORMS,
  REEL_FORMS,
} from '@/lib/format';

export default function AdminDashboard() {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  // Phone layout (matches the CSS breakpoint for the compact recordings list).
  const isPhone = useIsMobile('(max-width: 960px)');
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'audio' | 'folders' | 'reels'>('audio');
  const [userEmail, setUserEmail] = useState<string>('مدير المسجد');
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [dataLoading, setDataLoading] = useState<boolean>(true);

  // Folders state
  const [folders, setFolders] = useState<Folder[]>([]);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set());
  const [selectedFolderFilterId, setSelectedFolderFilterId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderType, setNewFolderType] = useState<'normal' | 'year_month'>('normal');
  const [newFolderParentId, setNewFolderParentId] = useState<string>('');

  // Audio files state
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadSpeaker, setUploadSpeaker] = useState<string>('');
  const [uploadRecordedAt, setUploadRecordedAt] = useState<string>(new Date().toISOString().split('T')[0]);
  const [uploadDescription, setUploadDescription] = useState<string>('');
  const [uploadFolderId, setUploadFolderId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [retryingPipelineId, setRetryingPipelineId] = useState<string | null>(null);

  // Diagnostics log modal state
  const [diagnosticsModal, setDiagnosticsModal] = useState<{
    open: boolean;
    title: string;
    details: any;
  }>({
    open: false,
    title: '',
    details: null,
  });

  // Reels state
  const [reels, setReels] = useState<Reel[]>([]);
  const [reelUrl, setReelUrl] = useState<string>('');
  const [reelTitle, setReelTitle] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auth and data initialization
  useEffect(() => {
    let isMounted = true;

    async function checkAuthAndInit() {
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session?.user && !isDemoMode) {
          router.replace('/login');
          return;
        }

        if (session?.user && !isDemoMode) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', session.user.id)
            .maybeSingle();

          if (profile?.role !== 'admin') {
            // Signed in, but not an admin → polished Arabic access-denied screen.
            try {
              if (session.user.email) sessionStorage.setItem('tilawat-admin-denied-email', session.user.email);
            } catch {}
            await supabase.auth.signOut();
            router.replace('/login?denied=1');
            return;
          }
        }

        if (!isMounted) return;

        if (session?.user?.email) {
          setUserEmail(session.user.email);
        }

        setIsAuthChecking(false);
        await loadData();
      } catch (err) {
        console.error('Auth verification error:', err);
        if (isMounted) {
          router.replace('/login');
        }
      }
    }

    checkAuthAndInit();

    // Real-time listener for audio file status updates (processing -> ready / failed)
    const channel = supabase
      .channel('audio_files_status')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'audio_files' }, () => {
        loadAudioFiles();
      })
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const loadData = async () => {
    setDataLoading(true);
    await Promise.all([loadFolders(), loadAudioFiles(), loadReels()]);
    setDataLoading(false);
  };

  const loadFolders = async () => {
    if (isDemoMode) {
      setFolders(DEMO_FOLDERS);
      setExpandedFolderIds(new Set(DEMO_FOLDERS.map((f) => f.id)));
      if (!uploadFolderId) setUploadFolderId(DEMO_FOLDERS[1].id);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('folders')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (!error && data) {
        setFolders(data as Folder[]);
        // Auto-expand all folders by default so nested children are visible
        setExpandedFolderIds(new Set(data.map((f: Folder) => f.id)));
        if (!uploadFolderId && data.length > 0) {
          setUploadFolderId(data[0].id);
        }
      }
    } catch (err) {
      console.warn('Error loading folders:', err);
    }
  };

  const loadAudioFiles = async () => {
    if (isDemoMode) {
      setAudioFiles(DEMO_AUDIO);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('audio_files')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setAudioFiles(data as AudioFile[]);
      }
    } catch (err) {
      console.warn('Error loading audio files:', err);
    }
  };

  const loadReels = async () => {
    if (isDemoMode) {
      setReels(DEMO_REELS);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('reels')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (!error && data) {
        setReels(data as Reel[]);
      }
    } catch (err) {
      console.warn('Error loading reels:', err);
    }
  };

  // Sign out
  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  // 1. Folder Tree Hierarchy Helpers
  const toggleFolderExpand = (folderId: string) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const getSubfolders = (parentId: string | null): Folder[] => {
    return folders.filter((f) => {
      if (parentId === null) {
        return !f.parent_id;
      }
      return f.parent_id === parentId;
    });
  };

  // Get all descendant folder IDs (recursive) for subtree matching
  const getAllDescendantFolderIds = (folderId: string): string[] => {
    const directChildren = folders.filter((f) => f.parent_id === folderId);
    let ids: string[] = [folderId];
    for (const child of directChildren) {
      ids = ids.concat(getAllDescendantFolderIds(child.id));
    }
    return ids;
  };

  // Recursive count of audio files including direct files and all nested children
  const getSubtreeFilesCount = (folderId: string): { total: number; direct: number; hasChildren: boolean } => {
    const direct = audioFiles.filter((a) => a.folder_id === folderId).length;
    const descendantIds = getAllDescendantFolderIds(folderId);
    const total = audioFiles.filter((a) => descendantIds.includes(a.folder_id)).length;
    const directChildren = folders.filter((f) => f.parent_id === folderId);
    return {
      total,
      direct,
      hasChildren: directChildren.length > 0,
    };
  };

  // Build folder select options with indented hierarchy
  const getIndentedFolderOptions = (): { folder: Folder; depth: number }[] => {
    const result: { folder: Folder; depth: number }[] = [];
    const traverse = (parentId: string | null, depth: number) => {
      const children = getSubfolders(parentId);
      for (const child of children) {
        result.push({ folder: child, depth });
        traverse(child.id, depth + 1);
      }
    };
    traverse(null, 0);
    return result;
  };

  // 2. Folder Actions
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      const parentId = newFolderParentId || null;
      const { error } = await supabase.from('folders').insert({
        name: newFolderName.trim(),
        parent_id: parentId,
        type: newFolderType,
        sort_order: folders.length + 1,
      });

      if (error) throw error;

      setNewFolderName('');
      setNewFolderType('normal');
      setNewFolderParentId('');
      await loadFolders();
      toast('أُنشئت المجموعة بنجاح');
    } catch (err: any) {
      toast(`تعذّر إنشاء المجموعة: ${err.message}`, 'error');
    }
  };

  const handleDeleteFolder = async (folder: Folder) => {
    const subtreeCount = getSubtreeFilesCount(folder.id);
    const hasSub = folders.some((f) => f.parent_id === folder.id);

    const hasContent = subtreeCount.total > 0 || hasSub;
    const confirmed = await confirm({
      title: `حذف «${folder.name}»؟`,
      message: hasContent
        ? `تحتوي هذه المجموعة على ${countLabel(subtreeCount.total, RECORDING_FORMS)} أو مجموعات فرعية، وسيُحذف كل ما بداخلها نهائياً.`
        : 'ستُحذف المجموعة نهائياً.',
      confirmLabel: 'حذف',
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const { error } = await supabase.from('folders').delete().eq('id', folder.id);
      if (error) throw error;
      if (selectedFolderFilterId === folder.id) {
        setSelectedFolderFilterId(null);
      }
      await loadFolders();
      await loadAudioFiles();
    } catch (err: any) {
      toast(`تعذّر حذف المجموعة: ${err.message}`, 'error');
    }
  };

  // 3. Audio File Direct Upload to R2 and Pipeline Trigger
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      setSelectedFile(f);
      if (!uploadTitle) {
        const nameWithoutExt = f.name.replace(/\.[^/.]+$/, '');
        setUploadTitle(nameWithoutExt);
      }
    }
  };

  const triggerConversionPipeline = async (fileId: string, token: string) => {
    const pipelineRes = await fetch('/api/upload/trigger-pipeline', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ fileId }),
    });

    const pipelineData = await pipelineRes.json();
    return { ok: pipelineRes.ok, data: pipelineData };
  };

  const handleManualRetryPipeline = async (audio: AudioFile) => {
    setRetryingPipelineId(audio.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || '';

      const { ok, data } = await triggerConversionPipeline(audio.id, token);
      
      setDiagnosticsModal({
        open: true,
        title: ok ? 'تقرير إطلاق المعالجة السحابية' : 'تنبيه: فشل إطلاق المعالجة',
        details: data,
      });

      await loadAudioFiles();
    } catch (err: any) {
      setDiagnosticsModal({
        open: true,
        title: 'خطأ غير متوقع',
        details: { message: err.message, stack: err.stack },
      });
    } finally {
      setRetryingPipelineId(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast('اختر ملفاً صوتياً أو مرئياً أولاً', 'error');
      return;
    }
    if (!uploadTitle.trim() || !uploadSpeaker.trim() || !uploadFolderId) {
      toast('أكمل الحقول المطلوبة: العنوان، الشيخ، والمجموعة', 'error');
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    setUploadMessage('جاري تهيئة الرفع إلى Cloudflare R2...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || '';

      const fileId = crypto.randomUUID();

      // 1. Get presigned upload URL
      const presignRes = await fetch('/api/upload/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileId,
          filename: selectedFile.name,
          contentType: selectedFile.type,
        }),
      });

      if (!presignRes.ok) {
        const errData = await presignRes.json();
        throw new Error(errData.error || 'فشل في توليد رابط الرفع المباشر');
      }

      const { presignedUrl } = await presignRes.json();

      // 2. Direct upload to Cloudflare R2 via XMLHttpRequest to track progress
      setUploadMessage('جاري رفع الملف إلى التخزين السحابي...');
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', presignedUrl);
        xhr.setRequestHeader('Content-Type', selectedFile.type || 'application/octet-stream');

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 80) + 10;
            setUploadProgress(percent);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(true);
          } else {
            reject(new Error(`فشل رفع الملف إلى السحابة (رمز: ${xhr.status})`));
          }
        };

        xhr.onerror = () => reject(new Error('خطأ في شبكة الاتصال أثناء الرفع'));
        xhr.send(selectedFile);
      });

      // 3. Create audio_files record in Supabase with status = 'processing'
      setUploadProgress(92);
      setUploadMessage('جاري تسجيل الملف وتحديث قاعدة البيانات...');

      const { error: dbError } = await supabase.from('audio_files').insert({
        id: fileId,
        folder_id: uploadFolderId,
        title: uploadTitle.trim(),
        speaker: uploadSpeaker.trim(),
        description: uploadDescription.trim() || null,
        recorded_at: uploadRecordedAt,
        status: 'processing',
        audio_url: '',
        duration_seconds: 0,
        size_bytes: selectedFile.size,
      });

      if (dbError) throw dbError;

      // 4. Trigger GitHub Actions conversion workflow
      setUploadProgress(98);
      setUploadMessage('جاري إطلاق سير عمل التحويل التلقائي (FFmpeg)...');

      const { ok, data } = await triggerConversionPipeline(fileId, token);

      setUploadProgress(100);
      if (ok && data.success) {
        setUploadMessage('تم الرفع وبدأت المعالجة. سيظهر التسجيل «جاهز» فور اكتمالها.');
        toast('تم الرفع وبدأت المعالجة');
      } else {
        setUploadMessage('تم الرفع. اضغط زر "عرض التقرير / التشخيص" لفحص حالة سير العمل.');
        setDiagnosticsModal({
          open: true,
          title: 'تقرير إطلاق خط أنابيب المعالجة',
          details: data,
        });
      }

      // Reset form
      setSelectedFile(null);
      setUploadTitle('');
      setUploadDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      await loadAudioFiles();
    } catch (err: any) {
      console.error(err);
      setUploadMessage(null);
      toast(`تعذّر الرفع: ${err.message}`, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAudio = async (audio: AudioFile) => {
    const isProcessing = audio.status === 'processing';
    const warningText = isProcessing
      ? 'التسجيل لا يزال قيد المعالجة. ستُحذف بياناته وتُنظّف الملفات المرفوعة من Cloudflare R2.'
      : 'سيُحذف الملف نهائياً من قاعدة البيانات ومن Cloudflare R2.';

    const confirmed = await confirm({
      title: `حذف «${audio.title}»؟`,
      message: warningText,
      confirmLabel: 'حذف',
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || '';

      const res = await fetch(`/api/audio/${audio.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'فشل حذف الملف');
      }

      await loadAudioFiles();
      toast('حُذف التسجيل');
    } catch (err: any) {
      toast(`تعذّر الحذف: ${err.message}`, 'error');
    }
  };

  // 4. Reels Management
  const detectPlatform = (url: string): 'youtube' | 'instagram' | 'facebook' | 'tiktok' => {
    const lower = url.toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
    if (lower.includes('instagram.com')) return 'instagram';
    if (lower.includes('tiktok.com')) return 'tiktok';
    return 'facebook';
  };

  const handleAddReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reelUrl.trim()) return;

    try {
      const platform = detectPlatform(reelUrl.trim());
      const { error } = await supabase.from('reels').insert({
        url: reelUrl.trim(),
        platform,
        title: reelTitle.trim() || null,
        sort_order: reels.length + 1,
      });

      if (error) throw error;

      setReelUrl('');
      setReelTitle('');
      await loadReels();
      toast('أُضيف المقطع');
    } catch (err: any) {
      toast(`تعذّر إضافة المقطع: ${err.message}`, 'error');
    }
  };

  const handleDeleteReel = async (reel: Reel) => {
    const confirmed = await confirm({
      title: 'حذف هذا المقطع؟',
      message: reel.title || reel.url,
      confirmLabel: 'حذف',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const { error } = await supabase.from('reels').delete().eq('id', reel.id);
      if (error) throw error;
      await loadReels();
      toast('حُذف المقطع');
    } catch (err: any) {
      toast(`تعذّر الحذف: ${err.message}`, 'error');
    }
  };

  // Recursive Tree Node Renderer
  const renderFolderTreeNode = (folder: Folder) => {
    const children = getSubfolders(folder.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedFolderIds.has(folder.id);
    const countInfo = getSubtreeFilesCount(folder.id);
    const isSelected = selectedFolderFilterId === folder.id;
    const isYear = folder.type === 'year_month';

    const openInRecordings = () => {
      setSelectedFolderFilterId(isSelected ? null : folder.id);
      setActiveTab('audio');
    };

    const countText = countInfo.hasChildren
      ? `${countLabel(countInfo.total, RECORDING_FORMS)} شاملة`
      : countLabel(countInfo.direct, RECORDING_FORMS);

    return (
      <div key={folder.id}>
        <div className={`tree-row${isSelected ? ' selected' : ''}`}>
          {hasChildren ? (
            <button
              type="button"
              className={`tree-toggle${isExpanded ? ' open' : ''}`}
              onClick={() => toggleFolderExpand(folder.id)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `طي ${folder.name}` : `توسيع ${folder.name}`}
            >
              <ChevronLeft size={18} />
            </button>
          ) : (
            <span style={{ width: 28, flex: 'none' }} />
          )}

          <button
            type="button"
            className="tree-open"
            onClick={openInRecordings}
            title="عرض تسجيلات هذه المجموعة"
          >
            {isYear ? (
              <YearTile size={40} label={folder.name.replace(/\D/g, '').slice(-2) || ''} />
            ) : (
              <CoverTile seed={folder.id} size={40} radius={10} imageUrl={folder.cover_image_url} />
            )}
            <span className="row-body">
              <span className="t-item t-strong truncate" style={{ color: isSelected ? 'var(--primary)' : undefined }}>
                {folder.name}
              </span>
              <span className="row-meta">
                <span style={{ color: isYear ? 'var(--blue-text)' : undefined }}>{isYear ? 'أرشيف سنوي' : 'مجموعة'}</span>
                <span className="dot">·</span>
                <span
                  title={
                    countInfo.hasChildren
                      ? `${countInfo.direct} مباشرة + ${countInfo.total - countInfo.direct} في المجموعات الفرعية`
                      : undefined
                  }
                >
                  {countText}
                </span>
              </span>
            </span>
          </button>

          <div className="row-actions">
            <button className="icon-btn" onClick={openInRecordings} title="عرض التسجيلات" aria-label={`عرض تسجيلات ${folder.name}`}>
              <FileAudio size={18} />
            </button>
            <button className="icon-btn danger" onClick={() => handleDeleteFolder(folder)} title="حذف" aria-label={`حذف ${folder.name}`}>
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="tree-children">{children.map((child) => renderFolderTreeNode(child))}</div>
        )}
      </div>
    );
  };

  // Prevent ANY dashboard content from rendering until authentication is fully verified
  if (isAuthChecking) {
    return (
      <main className="center-screen">
        <div className="page-wash" style={{ height: '100%' }}>
          <Lattice id="auth-lattice" />
        </div>
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <div style={{ position: 'relative', width: 180, height: 180, display: 'grid', placeItems: 'center' }}>
            <Rosette size={180} />
            <BrandMark size={84} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} role="status">
            <Loader2 size={18} className="spin" color="var(--primary)" />
            <span className="t-item">جارٍ التحقق من صلاحيات المشرف…</span>
          </div>
          <span className="t-meta">لوحة تحكم تلاوات المسجد الكبير</span>
        </div>
      </main>
    );
  }

  const rootFolders = getSubfolders(null);
  const folderOptions = getIndentedFolderOptions();

  const filteredAudioFiles = selectedFolderFilterId
    ? (() => {
        const allowedIds = getAllDescendantFolderIds(selectedFolderFilterId);
        return audioFiles.filter((a) => allowedIds.includes(a.folder_id));
      })()
    : audioFiles;

  const selectedFolderObject = folders.find((f) => f.id === selectedFolderFilterId);
  const statusCounts = {
    ready: filteredAudioFiles.filter((a) => a.status === 'ready').length,
    processing: filteredAudioFiles.filter((a) => a.status === 'processing').length,
    failed: filteredAudioFiles.filter((a) => a.status === 'failed').length,
  };

  const NAV = [
    { key: 'audio' as const, label: 'التسجيلات', icon: FileAudio, count: audioFiles.length },
    { key: 'folders' as const, label: 'المجموعات', icon: Library, count: folders.length },
    { key: 'reels' as const, label: 'المقاطع', icon: Film, count: reels.length },
  ];

  const PAGE = {
    audio: {
      eyebrow: 'المحتوى الصوتي',
      title: 'التسجيلات',
      subtitle: 'ارفع التلاوات والخطب وتابع حالة معالجتها حتى تظهر في التطبيق.',
    },
    folders: {
      eyebrow: 'تنظيم المكتبة',
      title: 'المجموعات',
      subtitle: 'رتّب المكتبة كما تظهر في التطبيق: مجموعات عادية، وأرشيفات سنوية مرتبة بالأشهر.',
    },
    reels: {
      eyebrow: 'المحتوى المرئي',
      title: 'المقاطع القصيرة',
      subtitle: 'روابط المقاطع التي تظهر في تبويب «المقاطع» داخل التطبيق.',
    },
  }[activeTab];

  const acceptFile = (f: File) => {
    setSelectedFile(f);
    if (!uploadTitle) setUploadTitle(f.name.replace(/\.[^/.]+$/, ''));
  };

  const emptyArt = (tone: 'sage' | 'blue') => (
    <svg width="88" height="88" viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="28" fill={tone === 'sage' ? 'var(--sage-soft)' : 'var(--blue-soft)'} />
      <path
        d="M30 80 V48 C30 34 38 26 48 20 C58 26 66 34 66 48 V80"
        fill="none"
        stroke={tone === 'sage' ? 'var(--primary-light)' : 'var(--blue)'}
        strokeWidth="1.6"
        strokeDasharray="3 4"
      />
      <line x1="22" y1="80" x2="74" y2="80" stroke={tone === 'sage' ? 'var(--primary-light)' : 'var(--blue)'} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );

  const skeletonRows = (
    <div className="list" aria-label="جارٍ التحميل">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="row">
          <div className="skeleton" style={{ width: 48, height: 48, borderRadius: 12 }} />
          <div className="row-body" style={{ gap: 8 }}>
            <div className="skeleton" style={{ height: 12, width: '60%' }} />
            <div className="skeleton" style={{ height: 10, width: '35%' }} />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="shell">
      {/* Sidebar (desktop) */}
      <aside className="sidebar">
        <div className="brand">
          <BrandMark size={40} />
          <div>
            <div className="brand-name">المسجد الكبير</div>
            <div className="t-meta">لوحة التحكم</div>
          </div>
        </div>

        <nav className="nav" aria-label="الأقسام">
          {NAV.map(({ key, label, icon: Icon, count }) => (
            <button
              key={key}
              className="nav-item"
              aria-current={activeTab === key ? 'page' : undefined}
              onClick={() => setActiveTab(key)}
            >
              <Icon size={20} />
              <span>{label}</span>
              <span className="count">{count}</span>
            </button>
          ))}
          {/* Public page — opens outside the panel */}
          <a href="/download" target="_blank" rel="noreferrer" className="nav-item nav-link">
            <Smartphone size={20} />
            <span>صفحة تحميل التطبيق</span>
            <ArrowUpLeft size={16} className="nav-ext" aria-hidden="true" />
          </a>
        </nav>

        <div className="sidebar-foot">
          <div className="account">
            <div className="avatar"><User size={18} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="t-meta">مسجّل الدخول</div>
              <div className="truncate" style={{ fontSize: 13, direction: 'ltr', textAlign: 'right' }}>{userEmail}</div>
            </div>
            <button className="icon-btn" onClick={handleSignOut} title="تسجيل الخروج" aria-label="تسجيل الخروج">
              <LogOut size={18} />
            </button>
          </div>
          <Credits variant="inline" />
        </div>
      </aside>

      <div className="content">
        {/* Top bar (mobile) */}
        <header className="topbar">
          <BrandMark size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="t-strong" style={{ fontSize: 15 }}>المسجد الكبير</div>
            <div className="t-meta truncate" style={{ direction: 'ltr', textAlign: 'right' }}>{userEmail}</div>
          </div>
          <button className="icon-btn surface" onClick={handleSignOut} aria-label="تسجيل الخروج">
            <LogOut size={18} />
          </button>
        </header>

        <div className="page-wash"><Lattice id="page-lattice" /></div>

        <main className="page">
          <div className="page-head">
            <div>
              <span className="t-overline">{PAGE.eyebrow}</span>
              <h1 className="t-display">{PAGE.title}</h1>
              <p className="muted" style={{ fontSize: 14, maxWidth: 560 }}>{PAGE.subtitle}</p>
            </div>
            <button className="btn btn-tertiary btn-sm" onClick={loadData} disabled={dataLoading}>
              <RotateCw size={16} className={dataLoading ? 'spin' : ''} />
              <span>تحديث</span>
            </button>
          </div>

          {/* ───────── Recordings ───────── */}
          {activeTab === 'audio' && (
            <div className="grid-2">
              <section className="card sticky-col" aria-labelledby="upload-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip"><UploadCloud size={18} /></span>
                    <h2 id="upload-title" className="t-section">رفع تسجيل جديد</h2>
                  </div>
                </div>

                <form onSubmit={handleUploadSubmit} className="form">
                  <label
                    className={`dropzone${selectedFile ? ' has-file' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.add('drag');
                    }}
                    onDragLeave={(e) => e.currentTarget.classList.remove('drag')}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.remove('drag');
                      const f = e.dataTransfer.files?.[0];
                      if (f && !isUploading) acceptFile(f);
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*,video/mp4,video/quicktime,video/*"
                      onChange={handleFileSelect}
                      disabled={isUploading}
                      aria-label="اختيار ملف صوتي أو مرئي"
                    />
                    {selectedFile ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span className="icon-chip blue"><FileAudio size={18} /></span>
                        <div className="row-body">
                          <span className="t-item t-strong truncate">{selectedFile.name}</span>
                          <span className="t-meta">
                            {formatFileSize(selectedFile.size)} · {selectedFile.type || 'ملف وسائط'} · اضغط للتغيير
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="icon-chip"><UploadCloud size={20} /></span>
                        <span className="t-item t-strong">اسحب الملف هنا أو اضغط للاختيار</span>
                        <span className="hint">MP3 · M4A · WAV · MP4 — حتى ساعتين</span>
                      </>
                    )}
                  </label>

                  <div className="field">
                    <label className="label" htmlFor="up-title">عنوان التسجيل <span className="req">*</span></label>
                    <input id="up-title" type="text" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder="مثال: سورة البقرة والرحمن" className="input" disabled={isUploading} required />
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="up-speaker">الشيخ / القارئ <span className="req">*</span></label>
                    <input id="up-speaker" type="text" value={uploadSpeaker} onChange={(e) => setUploadSpeaker(e.target.value)} placeholder="مثال: الشيخ إبراهيم الحربي" className="input" disabled={isUploading} required />
                  </div>

                  <div className="row-2">
                    <div className="field">
                      <label className="label" htmlFor="up-folder">المجموعة <span className="req">*</span></label>
                      <Select
                        id="up-folder"
                        label="اختر المجموعة"
                        placeholder="اختر المجموعة"
                        value={uploadFolderId}
                        onChange={setUploadFolderId}
                        disabled={isUploading}
                        required
                        options={folderOptions.map(({ folder, depth }) => ({
                          value: folder.id,
                          label: folder.name,
                          depth,
                          hint: folder.type === 'year_month' ? 'أرشيف سنوي' : undefined,
                        }))}
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor="up-date">تاريخ التسجيل</label>
                      <DatePicker id="up-date" label="تاريخ التسجيل" value={uploadRecordedAt} onChange={setUploadRecordedAt} disabled={isUploading} />
                    </div>
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="up-desc">وصف إضافي</label>
                    <textarea id="up-desc" value={uploadDescription} onChange={(e) => setUploadDescription(e.target.value)} placeholder="ملاحظات حول الصلاة أو التلاوة (اختياري)" className="textarea" rows={3} disabled={isUploading} />
                  </div>

                  {(isUploading || uploadMessage) && (
                    <div className="field" role="status" aria-live="polite">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
                        <span style={{ color: isUploading ? 'var(--text)' : 'var(--primary)' }}>{uploadMessage}</span>
                        {isUploading && <span className="t-num" style={{ color: 'var(--blue-text)' }}>{uploadProgress}%</span>}
                      </div>
                      {isUploading && (
                        <div className="progress"><div style={{ width: `${uploadProgress}%` }} /></div>
                      )}
                    </div>
                  )}

                  <button type="submit" className="btn btn-primary btn-block" disabled={isUploading || folders.length === 0}>
                    {isUploading ? <Loader2 size={18} className="spin" /> : <UploadCloud size={18} />}
                    <span>{isUploading ? 'جارٍ الرفع والمعالجة…' : 'بدء الرفع'}</span>
                  </button>
                  {folders.length === 0 && !dataLoading && (
                    <p className="hint">أنشئ مجموعة أولاً من صفحة «المجموعات» لتتمكن من الرفع.</p>
                  )}
                </form>
              </section>

              <section className="card" aria-labelledby="list-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip blue"><FileAudio size={18} /></span>
                    <div>
                      <h2 id="list-title" className="t-section">التسجيلات المحفوظة</h2>
                      <span className="t-meta">
                        {countLabel(filteredAudioFiles.length, RECORDING_FORMS)}
                        {selectedFolderFilterId ? ` من أصل ${audioFiles.length}` : ''}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="pill pill-ready">{statusCounts.ready} جاهز</span>
                    {statusCounts.processing > 0 && <span className="pill pill-processing">{statusCounts.processing} قيد المعالجة</span>}
                    {statusCounts.failed > 0 && <span className="pill pill-failed">{statusCounts.failed} فشل</span>}
                  </div>
                </div>

                {selectedFolderFilterId && (
                  <div style={{ marginBottom: 12 }}>
                    <span className="chip">
                      <Filter size={14} />
                      <span>داخل: {selectedFolderObject?.name || 'مجموعة غير معروفة'}</span>
                      <button onClick={() => setSelectedFolderFilterId(null)} aria-label="إزالة التصفية وعرض كل التسجيلات">
                        <X size={14} />
                      </button>
                    </span>
                  </div>
                )}

                {dataLoading && audioFiles.length === 0 ? (
                  skeletonRows
                ) : filteredAudioFiles.length === 0 ? (
                  <div className="empty">
                    {emptyArt('sage')}
                    <h3 className="t-section" style={{ fontSize: 16 }}>
                      {selectedFolderFilterId ? 'لا تسجيلات في هذه المجموعة' : 'لا توجد تسجيلات بعد'}
                    </h3>
                    <p>
                      {selectedFolderFilterId
                        ? `لم يُرفع شيء إلى «${selectedFolderObject?.name}» بعد.`
                        : 'ارفع أول تسجيل من النموذج، وسيظهر هنا مع حالة معالجته.'}
                    </p>
                  </div>
                ) : (
                  <div className="list">
                    {filteredAudioFiles.map((audio) => {
                      const folder = folders.find((f) => f.id === audio.folder_id);
                      const isRetrying = retryingPipelineId === audio.id;
                      const duration = formatDuration(audio.duration_seconds);

                      return (
                        <div
                          key={audio.id}
                          className="row rec-row"
                          {...(isPhone
                            ? {
                                role: 'button',
                                tabIndex: 0,
                                'aria-label': `${audio.title} — عرض التفاصيل`,
                                onClick: () => setDetailsId(audio.id),
                                onKeyDown: (e: React.KeyboardEvent) => {
                                  if (e.target !== e.currentTarget) return;
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setDetailsId(audio.id);
                                  }
                                },
                              }
                            : {})}
                        >
                          <span className="rec-cover"><CoverTile seed={audio.folder_id} size={48} radius={12} /></span>
                          <div className="row-body">
                            <div className="rec-title-line">
                              <span className="t-item t-strong rec-title">{audio.title}</span>
                              {audio.status === 'ready' && <span className="pill pill-ready rec-detail"><CheckCircle size={12} />جاهز</span>}
                              {audio.status === 'processing' && <span className="pill pill-processing rec-detail"><Clock size={12} />قيد المعالجة</span>}
                              {audio.status === 'failed' && <span className="pill pill-failed rec-detail"><AlertTriangle size={12} />فشل</span>}
                            </div>
                            <div className="row-meta rec-detail">
                              <span>{audio.speaker}</span>
                              <span className="dot">·</span>
                              <span>{folder?.name || 'مجموعة غير معروفة'}</span>
                              <span className="dot">·</span>
                              <span>{formatArabicDate(audio.recorded_at)}</span>
                              {duration && (
                                <>
                                  <span className="dot">·</span>
                                  <span className="t-num">{duration}</span>
                                </>
                              )}
                            </div>
                            {audio.status === 'processing' && (
                              <p className="row-note rec-detail" style={{ color: 'var(--blue-text)' }}>يجري تحويل الملف وضغطه سحابياً (FFmpeg)…</p>
                            )}
                            {audio.error_message && <p className="row-note err rec-detail">خطأ المعالجة: {audio.error_message}</p>}
                          </div>

                          {/* Actions never open the details sheet */}
                          <div className="row-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {(audio.status === 'processing' || audio.status === 'failed') && (
                              <button
                                onClick={() => handleManualRetryPipeline(audio)}
                                disabled={isRetrying}
                                className="icon-btn"
                                title="إعادة إطلاق المعالجة وعرض التشخيص"
                                aria-label="تشخيص وإعادة المعالجة"
                              >
                                <RotateCw size={18} className={isRetrying ? 'spin' : ''} />
                              </button>
                            )}
                            {audio.audio_url && audio.status === 'ready' && (
                              <a href={audio.audio_url} target="_blank" rel="noreferrer" className="icon-btn" title="استماع" aria-label={`استماع إلى ${audio.title}`}>
                                <ExternalLink size={18} />
                              </a>
                            )}
                            <button onClick={() => handleDeleteAudio(audio)} className="icon-btn danger" title="حذف" aria-label={`حذف ${audio.title}`}>
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ───────── Collections ───────── */}
          {activeTab === 'folders' && (
            <div className="grid-2">
              <section className="card sticky-col" aria-labelledby="create-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip"><FolderPlus size={18} /></span>
                    <h2 id="create-title" className="t-section">مجموعة جديدة</h2>
                  </div>
                </div>

                <form onSubmit={handleCreateFolder} className="form">
                  <div className="field">
                    <label className="label" htmlFor="f-name">الاسم <span className="req">*</span></label>
                    <input id="f-name" type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="مثال: صلاة التراويح، أو 2025" className="input" required />
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="f-parent">الموقع في المكتبة</label>
                    <Select
                      id="f-parent"
                      label="الموقع في المكتبة"
                      placeholder="في الصفحة الرئيسية"
                      value={newFolderParentId}
                      onChange={setNewFolderParentId}
                      options={[
                        { value: '', label: 'في الصفحة الرئيسية', hint: 'مجموعة رئيسية' },
                        ...folderOptions.map(({ folder, depth }) => ({
                          value: folder.id,
                          label: folder.name,
                          depth: depth + 1,
                          hint: folder.type === 'year_month' ? 'أرشيف سنوي' : undefined,
                        })),
                      ]}
                    />
                  </div>

                  <div className="field">
                    <span className="label">النوع <span className="req">*</span></span>
                    <div className="segmented" role="group" aria-label="نوع المجموعة">
                      <button type="button" className="seg" aria-pressed={newFolderType === 'normal'} onClick={() => setNewFolderType('normal')}>
                        <span className="seg-title"><Library size={15} />مجموعة</span>
                        <span className="t-meta">مجموعات فرعية وتسجيلات</span>
                      </button>
                      <button type="button" className="seg" aria-pressed={newFolderType === 'year_month'} onClick={() => setNewFolderType('year_month')}>
                        <span className="seg-title"><CalendarDays size={15} />أرشيف سنوي</span>
                        <span className="t-meta">يُرتّب تلقائياً بالأشهر</span>
                      </button>
                    </div>
                    {newFolderType === 'year_month' && (
                      <p className="hint">تُجمع التسجيلات حسب شهر التسجيل، من الأحدث إلى الأقدم، مع مخطط الأشهر في التطبيق.</p>
                    )}
                  </div>

                  <button type="submit" className="btn btn-primary btn-block">
                    <FolderPlus size={18} />
                    <span>إنشاء</span>
                  </button>
                </form>
              </section>

              <section className="card" aria-labelledby="tree-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip blue"><Library size={18} /></span>
                    <div>
                      <h2 id="tree-title" className="t-section">المكتبة</h2>
                      <span className="t-meta">{countLabel(folders.length, FOLDER_FORMS)}</span>
                    </div>
                  </div>
                  {folders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (expandedFolderIds.size === folders.length) setExpandedFolderIds(new Set());
                        else setExpandedFolderIds(new Set(folders.map((f) => f.id)));
                      }}
                      className="btn btn-tertiary btn-sm"
                    >
                      <Layers size={16} />
                      <span>{expandedFolderIds.size === folders.length ? 'طي الكل' : 'توسيع الكل'}</span>
                    </button>
                  )}
                </div>

                {dataLoading && folders.length === 0 ? (
                  skeletonRows
                ) : folders.length === 0 ? (
                  <div className="empty">
                    {emptyArt('sage')}
                    <h3 className="t-section" style={{ fontSize: 16 }}>المكتبة فارغة</h3>
                    <p>أنشئ أول مجموعة من النموذج، ثم ارفع التسجيلات إليها.</p>
                  </div>
                ) : (
                  <div className="tree">{rootFolders.map((rootFolder) => renderFolderTreeNode(rootFolder))}</div>
                )}
              </section>
            </div>
          )}

          {/* ───────── Reels ───────── */}
          {activeTab === 'reels' && (
            <div className="grid-2">
              <section className="card sticky-col" aria-labelledby="reel-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip"><Plus size={18} /></span>
                    <h2 id="reel-title" className="t-section">إضافة مقطع</h2>
                  </div>
                </div>

                <form onSubmit={handleAddReel} className="form">
                  <div className="field">
                    <label className="label" htmlFor="r-url">رابط المقطع <span className="req">*</span></label>
                    <input id="r-url" type="url" value={reelUrl} onChange={(e) => setReelUrl(e.target.value)} placeholder="https://www.youtube.com/shorts/..." className="input" style={{ direction: 'ltr', textAlign: 'right' }} required />
                    <p className="hint">YouTube Shorts · TikTok · Instagram · Facebook — تُكتشف المنصة تلقائياً.</p>
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="r-title">العنوان</label>
                    <input id="r-title" type="text" value={reelTitle} onChange={(e) => setReelTitle(e.target.value)} placeholder="مثال: تلاوة مؤثرة من سورة طه (اختياري)" className="input" />
                  </div>

                  <button type="submit" className="btn btn-primary btn-block">
                    <Plus size={18} />
                    <span>إضافة المقطع</span>
                  </button>
                </form>
              </section>

              <section className="card" aria-labelledby="reels-list-title">
                <div className="card-head">
                  <div className="card-title">
                    <span className="icon-chip blue"><Film size={18} /></span>
                    <div>
                      <h2 id="reels-list-title" className="t-section">المقاطع المنشورة</h2>
                      <span className="t-meta">{countLabel(reels.length, REEL_FORMS)}</span>
                    </div>
                  </div>
                </div>

                {dataLoading && reels.length === 0 ? (
                  skeletonRows
                ) : reels.length === 0 ? (
                  <div className="empty">
                    {emptyArt('blue')}
                    <h3 className="t-section" style={{ fontSize: 16 }}>لا مقاطع بعد</h3>
                    <p>أضف رابط مقطع قصير ليظهر في تبويب «المقاطع» داخل التطبيق.</p>
                  </div>
                ) : (
                  <div className="list">
                    {reels.map((reel) => (
                      <div key={reel.id} className="row">
                        <span className="icon-chip blue" style={{ width: 48, height: 48 }}><Film size={20} /></span>
                        <div className="row-body">
                          <span className="t-item t-strong truncate">{reel.title || 'مقطع بلا عنوان'}</span>
                          <div className="row-meta">
                            <span className="pill pill-neutral">{PLATFORM_LABEL[reel.platform] ?? reel.platform}</span>
                            <span className="truncate" style={{ direction: 'ltr', maxWidth: 260 }}>{reel.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
                          </div>
                        </div>
                        <div className="row-actions">
                          <a href={reel.url} target="_blank" rel="noreferrer" className="icon-btn" title="فتح الرابط" aria-label="فتح الرابط">
                            <ExternalLink size={18} />
                          </a>
                          <button onClick={() => handleDeleteReel(reel)} className="icon-btn danger" title="حذف" aria-label="حذف المقطع">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
          {/* Phone layout: the sidebar (and its credits) is hidden, so credits live here */}
          <footer className="mobile-credits">
            <a href="/download" target="_blank" rel="noreferrer" className="mobile-download">
              <Smartphone size={18} aria-hidden="true" />
              <span style={{ flex: 1 }}>صفحة تحميل التطبيق</span>
              <ArrowUpLeft size={16} aria-hidden="true" />
            </a>
            <div className="mobile-credits-brand">
              <BrandMark size={28} />
              <span className="t-meta">تلاوات المسجد الكبير · لوحة التحكم</span>
            </div>
            <Credits variant="card" />
          </footer>
        </main>
      </div>

      {detailsId &&
        (() => {
          const audio = audioFiles.find((x) => x.id === detailsId);
          if (!audio) return null;
          const path: string[] = [];
          let cur = folders.find((x) => x.id === audio.folder_id);
          while (cur) {
            path.unshift(cur.name);
            const parentId: string | null = cur.parent_id;
            cur = parentId ? folders.find((x) => x.id === parentId) : undefined;
          }
          return (
            <RecordingDetails
              audio={audio}
              folderPath={path}
              isRetrying={retryingPipelineId === audio.id}
              onClose={() => setDetailsId(null)}
              onRetry={() => handleManualRetryPipeline(audio)}
              onDelete={async () => {
                setDetailsId(null);
                await handleDeleteAudio(audio);
              }}
            />
          );
        })()}

      {/* Bottom dock (mobile) */}
      <nav className="dock" aria-label="الأقسام">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button key={key} className="dock-item" aria-current={activeTab === key ? 'page' : undefined} onClick={() => setActiveTab(key)}>
            <span className="pill"><Icon size={20} /></span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Diagnostics / Pipeline Log */}
      {diagnosticsModal.open && (
        <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && setDiagnosticsModal({ open: false, title: '', details: null })}>
          <div className="dialog wide" role="dialog" aria-modal="true" aria-labelledby="diag-title">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="icon-chip blue"><Info size={18} /></span>
              <h2 id="diag-title" className="t-section" style={{ flex: 1 }}>{diagnosticsModal.title}</h2>
              <button className="icon-btn" onClick={() => setDiagnosticsModal({ open: false, title: '', details: null })} aria-label="إغلاق">
                <X size={18} />
              </button>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>انسخ هذا التقرير وأرسله للمطوّر لمعرفة سبب تعليق المعالجة بدقة.</p>
            <pre className="code">{JSON.stringify(diagnosticsModal.details, null, 2)}</pre>
            <div className="dialog-actions">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(diagnosticsModal.details, null, 2));
                  toast('نُسخ التقرير إلى الحافظة');
                }}
                className="btn btn-secondary"
              >
                <Copy size={16} />
                <span>نسخ التقرير</span>
              </button>
              <button onClick={() => setDiagnosticsModal({ open: false, title: '', details: null })} className="btn btn-primary">
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
