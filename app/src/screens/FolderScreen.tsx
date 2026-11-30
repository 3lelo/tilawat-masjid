import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  FlatList,
  RefreshControl,
  ScrollView,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { ScreenBackground } from '../components/ScreenBackground';
import { Header, Crumb } from '../components/Header';
import { FolderCard } from '../components/FolderCard';
import { AudioItemRow } from '../components/AudioItemRow';
import { SkeletonList } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { CoverArt } from '../components/CoverArt';
import { MonthStrip, MonthColumn } from '../components/MonthStrip';
import { MonthGroupHeader } from '../components/MonthGroupHeader';
import { IconButton } from '../components/ui/IconButton';
import { Button } from '../components/ui/Button';
import { SwipeDismissArea } from '../components/ui/SwipeableRow';
import { useToast } from '../components/ui/Toast';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
import { useNetwork, OFFLINE_COPY } from '../context/NetworkContext';
import { Folder, AudioFile, supabase, isDemoMode } from '../lib/supabase';
import {
  getCachedFolders,
  setCachedFolders,
  getCachedAudioFiles,
  setCachedAudioFiles,
  MOCK_SUBFOLDERS,
  MOCK_AUDIO_FILES,
} from '../lib/cache';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';
import {
  getYearMonthSectionKey,
  arabicMonthName,
  countLabel,
  formatTotalDuration,
  RECORDING_FORMS,
  COLLECTION_FORMS,
} from '../lib/formatters';
import { haptics } from '../lib/haptics';
import { useReducedMotion } from '../hooks/useReducedMotion';

// LayoutAnimation needs an explicit opt-in on the legacy Android architecture.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface FolderScreenProps {
  route: any;
  navigation: any;
}

interface MonthSection {
  key: string;
  label: string;
  year: number;
  month: number;
  data: AudioFile[];
  /** All recordings of the month — `data` is emptied while collapsed. */
  all: AudioFile[];
  totalSeconds: number;
}

/** Sortable timestamp from a recording's date metadata; invalid → +∞ (sorts last). */
function dateValue(a: AudioFile): number {
  const t = Date.parse(a.recorded_at ?? '');
  return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
}

export const FolderScreen: React.FC<FolderScreenProps> = ({ route, navigation }) => {
  const { folder, breadcrumbs = [] } = route.params as { folder: Folder; breadcrumbs?: Folder[] };
  const { colors } = useAppTheme();
  const toast = useToast();
  const reduced = useReducedMotion();
  const { currentTrack, isPlaying, isFavourite, toggleFavourite } = useAudioPlayer();
  const { openRecordingActions, openFolderActions, swipeActionFor, isDownloaded, selectedId, playOrWarn } =
    useLibraryActions();
  const { isOnline, reconnectCount } = useNetwork();

  const [subfolders, setSubfolders] = useState<Folder[]>([]);
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
  /** Year archive: expanded month keys (all collapsed by default). */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  /** Year archive: month last chosen from the chart / opened — highlighted in the chart. */
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const sectionListRef = useRef<SectionList<AudioFile, MonthSection>>(null);

  const isYearMonthFolder = folder.type === 'year_month';
  const updatedBreadcrumbs = useMemo(() => [...breadcrumbs, folder], [breadcrumbs, folder]);

  const loadFolderContent = useCallback(async () => {
    let hasCache = false;
    try {
      const cachedSub = await getCachedFolders(folder.id);
      const cachedFiles = await getCachedAudioFiles(folder.id);

      if (cachedSub) setSubfolders(cachedSub);
      if (cachedFiles) setAudioFiles(cachedFiles);
      hasCache = !!(cachedSub || cachedFiles);
      if (hasCache) setIsLoading(false);

      if (!isDemoMode) {
        const { data: subData, error: subError } = await supabase
          .from('folders')
          .select('*')
          .eq('parent_id', folder.id)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });

        if (subData) {
          setSubfolders(subData as Folder[]);
          await setCachedFolders(folder.id, subData as Folder[]);
        }

        const { data: filesData, error: filesError } = await supabase
          .from('audio_files')
          .select('*')
          .eq('folder_id', folder.id)
          .order('recorded_at', { ascending: false });

        if (filesData) {
          setAudioFiles(filesData as AudioFile[]);
          await setCachedAudioFiles(folder.id, filesData as AudioFile[]);
        }
        setLoadFailed(!!(subError && filesError) && !hasCache);
      } else {
        const mockSubs = MOCK_SUBFOLDERS[folder.id] || [];
        const mockFiles = MOCK_AUDIO_FILES[folder.id] || [];
        setSubfolders(mockSubs);
        setAudioFiles(mockFiles);
        await setCachedFolders(folder.id, mockSubs);
        await setCachedAudioFiles(folder.id, mockFiles);
        setLoadFailed(false);
      }
    } catch (err) {
      console.warn('Error loading folder content:', err);
      setLoadFailed(!hasCache);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [folder.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads external data (cache / network)
    loadFolderContent();
  }, [loadFolderContent]);

  // Coming back online: refresh quietly.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refetch from network on reconnect
    if (reconnectCount > 0) loadFolderContent();
  }, [reconnectCount, loadFolderContent]);

  const onRefresh = () => {
    if (!isDemoMode && !isOnline) {
      toast.show({ kind: 'error', icon: 'cloud-offline-outline', message: OFFLINE_COPY.cached });
      return;
    }
    setIsRefreshing(true);
    loadFolderContent();
  };

  const openScopedSearch = (target: Folder = folder) =>
    navigation.push('SearchScreen', { initialQuery: '', scopePath: target.path, folderName: target.name });

  const openSubfolder = (sub: Folder) =>
    navigation.push('FolderScreen', { folder: sub, breadcrumbs: updatedBreadcrumbs });

  // Months in calendar order (Jan → Dec, earlier years first), by numeric
  // year/month from the date metadata — never by Arabic month-name text.
  // Recordings inside a month are ordered by date (then upload time).
  // Undated / invalid dates go into "تسجيلات أخرى" at the end.
  const monthGroups = useMemo(() => {
    if (!isYearMonthFolder) return [];
    const map = new Map<string, Omit<MonthSection, 'data'>>();
    for (const file of audioFiles) {
      const info = getYearMonthSectionKey(file.recorded_at ?? '');
      const valid = info.year > 0 && info.month >= 1 && info.month <= 12;
      const key = valid ? info.key : 'other';
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: valid ? info.label : 'تسجيلات أخرى',
          year: valid ? info.year : Number.MAX_SAFE_INTEGER,
          month: valid ? info.month : 13,
          all: [],
          totalSeconds: 0,
        });
      }
      const g = map.get(key)!;
      g.all.push(file);
      g.totalSeconds += file.duration_seconds || 0;
    }
    const groups = Array.from(map.values()).sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
    for (const g of groups) {
      g.all.sort((a, b) => dateValue(a) - dateValue(b) || (a.created_at ?? '').localeCompare(b.created_at ?? ''));
    }
    return groups;
  }, [audioFiles, isYearMonthFolder]);

  const sections = useMemo<MonthSection[]>(
    () => monthGroups.map((g) => ({ ...g, data: expanded.has(g.key) ? g.all : [] })),
    [monthGroups, expanded]
  );
  const busiest = Math.max(1, ...monthGroups.map((g) => g.all.length));

  // Month chart: all 12 months for a single-year archive, else one column per month.
  const monthColumns = useMemo<MonthColumn[]>(() => {
    if (!isYearMonthFolder || monthGroups.length === 0) return [];
    const dated = monthGroups.filter((g) => g.key !== 'other');
    const years = new Set(dated.map((g) => g.year));
    const label = (g: Omit<MonthSection, 'data'>) => `${g.label}، ${countLabel(g.all.length, RECORDING_FORMS)}`;
    if (years.size === 1) {
      const year = [...years][0];
      return Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const idx = monthGroups.findIndex((g) => g.year === year && g.month === m);
        const g = idx >= 0 ? monthGroups[idx] : null;
        return {
          key: `${year}-${m}`,
          short: String(m),
          label: g ? label(g) : `${arabicMonthName(m)} ${year}، لا تسجيلات`,
          count: g ? g.all.length : 0,
          sectionIndex: idx,
        };
      });
    }
    return dated.map((g) => ({
      key: g.key,
      short: String(g.month),
      label: label(g),
      count: g.all.length,
      sectionIndex: monthGroups.indexOf(g),
    }));
  }, [monthGroups, isYearMonthFolder]);

  const animateLayout = () => {
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
  };

  /** Header tap: toggle just this month. */
  const toggleMonth = (key: string) => {
    haptics.selection();
    animateLayout();
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        if (selectedMonth === key) setSelectedMonth(null);
      } else {
        next.add(key);
        setSelectedMonth(key);
      }
      return next;
    });
  };

  /** Chart tap: focus that month — expand it (others fold away) and bring it into view. */
  const focusMonth = (sectionIndex: number) => {
    const g = monthGroups[sectionIndex];
    if (!g) return;
    haptics.selection();
    animateLayout();
    setExpanded(new Set([g.key]));
    setSelectedMonth(g.key);
    // Wait for the expanded rows to be laid out before scrolling.
    setTimeout(() => {
      sectionListRef.current?.scrollToLocation({
        sectionIndex,
        itemIndex: 0,
        viewPosition: 0,
        viewOffset: 76, // keep the month header visible above its first recording
        animated: !reduced,
      });
    }, 260);
  };

  const crumbs: Crumb[] = [
    { label: 'المكتبة', onPress: () => navigation.popToTop() },
    ...updatedBreadcrumbs.map((c, idx) => ({
      label: c.name,
      onPress:
        idx < updatedBreadcrumbs.length - 1
          ? () => {
              const popCount = updatedBreadcrumbs.length - 1 - idx;
              if (popCount > 0) navigation.pop(popCount);
            }
          : undefined,
    })),
  ];

  const header = (
    <Header
      transparent
      showBack
      onBack={() => navigation.goBack()}
      breadcrumbs={crumbs}
      actions={<IconButton icon="search" accessibilityLabel={`البحث داخل ${folder.name}`} onPress={() => openScopedSearch()} />}
    />
  );

  const renderRow = (item: AudioFile, index: number, queue: AudioFile[], leading: 'number' | 'date') => {
    const current = currentTrack?.id === item.id;
    return (
      <AudioItemRow
        audio={item}
        index={index}
        leading={leading}
        hideDate={leading === 'date'}
        isCurrent={current}
        isPlaying={isPlaying}
        isFavourite={current && isFavourite}
        onPress={() => playOrWarn(item, queue)}
        onToggleFavourite={current ? toggleFavourite : undefined}
        onMore={() => openRecordingActions(item, queue)}
        swipeAction={swipeActionFor(item)}
        downloaded={isDownloaded(item.id)}
        selected={selectedId === item.id}
      />
    );
  };

  const subfolderStrip =
    subfolders.length > 0 ? (
      <View style={styles.block}>
        <Text style={[textStyles.itemStrong, styles.blockTitle, { color: colors.text, fontSize: 16 }]} accessibilityRole="header">
          داخل هذه المجموعة
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {subfolders.map((sub) => (
            <FolderCard
              key={sub.id}
              folder={sub}
              variant="compact"
              onPress={() => openSubfolder(sub)}
              onLongPress={() =>
                openFolderActions({ folder: sub, onOpen: () => openSubfolder(sub), onSearch: () => openScopedSearch(sub) })
              }
            />
          ))}
        </ScrollView>
      </View>
    ) : null;

  const refresh = (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
      progressBackgroundColor={colors.surface}
    />
  );

  const emptyOrOffline = (emptyTitle: string, emptyText: string) =>
    isLoading ? (
      <SkeletonList count={4} />
    ) : loadFailed ? (
      <EmptyState
        kind="offline"
        title={isOnline ? 'تعذّر تحميل المحتوى' : OFFLINE_COPY.title}
        description={isOnline ? 'حدث خطأ أثناء التحميل. حاول مرة أخرى.' : 'اتصل بالإنترنت لعرض هذه المجموعة. التسجيلات المحفوظة متاحة من «حسابي».'}
        actionLabel="إعادة المحاولة"
        onAction={() => {
          setIsLoading(true);
          loadFolderContent();
        }}
      />
    ) : (
      <EmptyState kind="empty" title={emptyTitle} description={emptyText} />
    );

  // ───────────── Year archive ─────────────
  if (isYearMonthFolder) {
    const total = audioFiles.length;
    const datedMonths = monthGroups.filter((g) => g.key !== 'other').length;
    const activeIndex = selectedMonth ? monthGroups.findIndex((g) => g.key === selectedMonth) : -1;
    return (
      <ScreenBackground wash="mist" showPattern={false} washHeight={360}>
        {header}
        <SwipeDismissArea style={styles.fill}>
          <SectionList
            ref={sectionListRef}
            sections={sections}
            keyExtractor={(item) => item.id}
            stickySectionHeadersEnabled
            refreshControl={refresh}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              sectionListRef.current?.getScrollResponder()?.scrollTo({ y: index * averageItemLength, animated: true });
            }}
            ListHeaderComponent={
              <View style={styles.yearHead}>
                <View style={styles.yearTitle}>
                  <Text style={[textStyles.overline, { color: colors.blueText }]}>أرشيف سنوي</Text>
                  <Text style={[textStyles.display, { color: colors.text }]} accessibilityRole="header" numberOfLines={2}>
                    {folder.name}
                  </Text>
                  {total > 0 && (
                    <Text style={[textStyles.meta, { color: colors.textMuted }]}>
                      {countLabel(total, RECORDING_FORMS)}
                      {datedMonths > 0 ? ` في ${datedMonths} ${datedMonths <= 10 ? 'أشهر' : 'شهراً'}` : ''}
                    </Text>
                  )}
                </View>
                {subfolderStrip}
                {monthColumns.length > 0 && (
                  <View style={styles.stripWrap}>
                    <MonthStrip columns={monthColumns} activeSection={activeIndex} onSelect={focusMonth} />
                    <Text style={[textStyles.meta, styles.stripHint, { color: colors.textFaint }]}>
                      اختر شهراً من المخطط أو من القائمة لعرض تسجيلاته
                    </Text>
                  </View>
                )}
              </View>
            }
            renderSectionHeader={({ section }) => (
              <MonthGroupHeader
                label={section.label}
                count={section.all.length}
                totalSeconds={section.totalSeconds}
                share={section.all.length / busiest}
                expanded={expanded.has(section.key)}
                onToggle={() => toggleMonth(section.key)}
              />
            )}
            renderItem={({ item, index, section }) => (
              <View style={styles.monthRow}>{renderRow(item, index, section.all, 'date')}</View>
            )}
            renderSectionFooter={({ section }) => (expanded.has(section.key) ? <View style={styles.monthFooter} /> : null)}
            ListEmptyComponent={emptyOrOffline('لا توجد تسجيلات في هذه السنة', 'لم تُرفع تسجيلات لهذا الأرشيف بعد.')}
            contentContainerStyle={styles.listContent}
          />
        </SwipeDismissArea>
      </ScreenBackground>
    );
  }

  // ───────────── Regular collection ─────────────
  const totalSeconds = audioFiles.reduce((sum, f) => sum + (f.duration_seconds || 0), 0);
  const counts = [
    subfolders.length > 0 ? countLabel(subfolders.length, COLLECTION_FORMS) + ' فرعية' : null,
    audioFiles.length > 0 ? countLabel(audioFiles.length, RECORDING_FORMS) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ScreenBackground washHeight={380}>
      {header}
      <SwipeDismissArea style={styles.fill}>
        <FlatList
          data={audioFiles}
          keyExtractor={(item) => item.id}
          refreshControl={refresh}
          ListHeaderComponent={
            <>
              <View style={styles.hero}>
                <CoverArt seed={folder.id} size={136} radius={radius.xl} imageUrl={folder.cover_image_url} />
                <View style={styles.heroText}>
                  <Text style={[textStyles.overline, { color: colors.blueText }]}>مجموعة</Text>
                  <Text
                    style={[textStyles.title, { color: colors.text, fontSize: 24, lineHeight: 41 }]}
                    numberOfLines={3}
                    accessibilityRole="header"
                  >
                    {folder.name}
                  </Text>
                  {!!counts && <Text style={[textStyles.meta, { color: colors.textMuted }]}>{counts}</Text>}
                </View>
              </View>

              {audioFiles.length > 0 && (
                <View style={styles.heroActions}>
                  <Button label="تشغيل الكل" icon="play" onPress={() => playOrWarn(audioFiles[0], audioFiles)} />
                </View>
              )}

              {subfolderStrip}

              {audioFiles.length > 0 && (
                <View style={styles.listHead}>
                  <Text style={[textStyles.itemStrong, { color: colors.text, fontSize: 16 }]} accessibilityRole="header">
                    التسجيلات
                  </Text>
                  {totalSeconds > 0 && (
                    <Text style={[textStyles.meta, { color: colors.textMuted }]}>{formatTotalDuration(totalSeconds)} إجمالاً</Text>
                  )}
                </View>
              )}
            </>
          }
          renderItem={({ item, index }) => <View style={styles.rowWrap}>{renderRow(item, index, audioFiles, 'number')}</View>}
          ListEmptyComponent={
            subfolders.length === 0 || loadFailed
              ? emptyOrOffline('المجموعة فارغة', 'لم تُضف تسجيلات هنا بعد. ستظهر فور رفعها.')
              : undefined
          }
          contentContainerStyle={styles.listContent}
        />
      </SwipeDismissArea>
    </ScreenBackground>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  listContent: { paddingBottom: spacing.xl },
  rowWrap: { paddingHorizontal: spacing.sm },
  monthRow: { paddingHorizontal: spacing.md },
  monthFooter: { height: spacing.xs },
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  heroText: { flex: 1, minWidth: 0, gap: 4, paddingBottom: 4 },
  heroActions: { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.gutter, paddingTop: spacing.gutter },
  block: { gap: spacing.sm, paddingTop: spacing.xl },
  blockTitle: { paddingHorizontal: spacing.gutter },
  hList: { paddingHorizontal: spacing.gutter, gap: spacing.sm },
  listHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xs,
  },
  yearHead: { paddingBottom: spacing.sm },
  yearTitle: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xs },
  stripWrap: { paddingHorizontal: spacing.sm, paddingTop: spacing.lg, gap: spacing.xs },
  stripHint: { textAlign: 'center' },
});
