import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  FlatList,
  RefreshControl,
  ScrollView,
  ListViewToken,
} from 'react-native';
import { ScreenBackground } from '../components/ScreenBackground';
import { Header, Crumb } from '../components/Header';
import { FolderCard } from '../components/FolderCard';
import { AudioItemRow } from '../components/AudioItemRow';
import { SkeletonList } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { CoverArt } from '../components/CoverArt';
import { MonthStrip, MonthColumn } from '../components/MonthStrip';
import { IconButton } from '../components/ui/IconButton';
import { Button } from '../components/ui/Button';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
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
}

export const FolderScreen: React.FC<FolderScreenProps> = ({ route, navigation }) => {
  const { folder, breadcrumbs = [] } = route.params as { folder: Folder; breadcrumbs?: Folder[] };
  const { colors } = useAppTheme();
  const { currentTrack, isPlaying, isFavourite, playTrack, toggleFavourite } = useAudioPlayer();
  const { openRecordingActions, openFolderActions, swipeActionFor, isDownloaded, selectedId } = useLibraryActions();

  const [subfolders, setSubfolders] = useState<Folder[]>([]);
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<number>(0);

  const sectionListRef = useRef<SectionList<AudioFile, MonthSection>>(null);
  const jumpingRef = useRef(false);

  const isYearMonthFolder = folder.type === 'year_month';
  const updatedBreadcrumbs = useMemo(() => [...breadcrumbs, folder], [breadcrumbs, folder]);

  const loadFolderContent = useCallback(async () => {
    try {
      const cachedSub = await getCachedFolders(folder.id);
      const cachedFiles = await getCachedAudioFiles(folder.id);

      if (cachedSub) setSubfolders(cachedSub);
      if (cachedFiles) setAudioFiles(cachedFiles);
      if (cachedSub || cachedFiles) setIsLoading(false);

      if (!isDemoMode) {
        const { data: subData } = await supabase
          .from('folders')
          .select('*')
          .eq('parent_id', folder.id)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });

        if (subData) {
          setSubfolders(subData as Folder[]);
          await setCachedFolders(folder.id, subData as Folder[]);
        }

        const { data: filesData } = await supabase
          .from('audio_files')
          .select('*')
          .eq('folder_id', folder.id)
          .order('recorded_at', { ascending: false });

        if (filesData) {
          setAudioFiles(filesData as AudioFile[]);
          await setCachedAudioFiles(folder.id, filesData as AudioFile[]);
        }
      } else {
        const mockSubs = MOCK_SUBFOLDERS[folder.id] || [];
        const mockFiles = MOCK_AUDIO_FILES[folder.id] || [];
        setSubfolders(mockSubs);
        setAudioFiles(mockFiles);
        await setCachedFolders(folder.id, mockSubs);
        await setCachedAudioFiles(folder.id, mockFiles);
      }
    } catch (err) {
      console.warn('Error loading folder content:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [folder.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads external data (cache / network)
    loadFolderContent();
  }, [loadFolderContent]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadFolderContent();
  };

  const openScopedSearch = (target: Folder = folder) =>
    navigation.navigate('SearchScreen', { initialQuery: '', scopePath: target.path, folderName: target.name });

  const openSubfolder = (sub: Folder) =>
    navigation.push('FolderScreen', { folder: sub, breadcrumbs: updatedBreadcrumbs });

  // Group by month (unchanged logic: key from recorded_at, newest month first).
  const groupedSections = useMemo<MonthSection[]>(() => {
    if (!isYearMonthFolder) return [];
    const map = new Map<string, MonthSection>();
    for (const file of audioFiles) {
      const info = getYearMonthSectionKey(file.recorded_at);
      if (!map.has(info.key)) {
        map.set(info.key, { key: info.key, label: info.label, year: info.year, month: info.month, data: [] });
      }
      map.get(info.key)!.data.push(file);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return b.month - a.month;
    });
  }, [audioFiles, isYearMonthFolder]);

  // Month chart columns: all 12 months when the archive is a single year,
  // otherwise one column per month that has recordings.
  const monthColumns = useMemo<MonthColumn[]>(() => {
    if (!isYearMonthFolder || groupedSections.length === 0) return [];
    const realYears = new Set(groupedSections.filter((s) => s.year > 0).map((s) => s.year));
    const label = (s: MonthSection) => `${s.label}، ${countLabel(s.data.length, RECORDING_FORMS)}`;
    if (realYears.size === 1 && groupedSections.every((s) => s.year > 0)) {
      const year = [...realYears][0];
      return Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const idx = groupedSections.findIndex((s) => s.month === m);
        const s = idx >= 0 ? groupedSections[idx] : null;
        return {
          key: `${year}-${m}`,
          short: String(m),
          label: s ? label(s) : `${arabicMonthName(m)} ${year}، لا تسجيلات`,
          count: s ? s.data.length : 0,
          sectionIndex: idx,
        };
      });
    }
    // Chronological order, oldest first, so it reads like a calendar.
    return groupedSections
      .map((s, idx) => ({
        key: s.key,
        short: s.month ? String(s.month) : '–',
        label: label(s),
        count: s.data.length,
        sectionIndex: idx,
      }))
      .reverse();
  }, [groupedSections, isYearMonthFolder]);

  const jumpToSection = (sectionIndex: number) => {
    if (sectionIndex < 0 || sectionIndex >= groupedSections.length) return;
    haptics.selection();
    jumpingRef.current = true;
    setActiveSection(sectionIndex);
    sectionListRef.current?.scrollToLocation({ sectionIndex, itemIndex: 0, viewOffset: 0, animated: true });
    setTimeout(() => {
      jumpingRef.current = false;
    }, 600);
  };

  const sectionsRef = useRef<MonthSection[]>([]);
  useEffect(() => {
    sectionsRef.current = groupedSections;
  }, [groupedSections]);

  // Stable callback (FlatList forbids changing it); keeps the month chart in
  // sync with the month at the top of the list while scrolling.
  const [onViewableItemsChanged] = useState(() => ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    if (jumpingRef.current) return;
    const first = viewableItems.find((v) => v.section);
    if (!first) return;
    const key = (first.section as MonthSection).key;
    setActiveSection((prev) => {
      const idx = sectionsRef.current.findIndex((s) => s.key === key);
      return idx >= 0 ? idx : prev;
    });
  });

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
      actions={
        <IconButton icon="search" accessibilityLabel={`البحث داخل ${folder.name}`} onPress={() => openScopedSearch()} />
      }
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
        onPress={() => playTrack(item, queue)}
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

  // ───────────── Year archive ─────────────
  if (isYearMonthFolder) {
    const total = audioFiles.length;
    return (
      <ScreenBackground wash="mist" showPattern={false} washHeight={360}>
        {header}
        <SectionList
          ref={sectionListRef}
          sections={groupedSections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled
          refreshControl={refresh}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 10 }}
          onScrollToIndexFailed={() => {}}
          ListHeaderComponent={
            <View style={styles.yearHead}>
              <View style={styles.yearTitle}>
                <Text style={[textStyles.overline, { color: colors.blueText }]}>أرشيف سنوي</Text>
                <Text style={[textStyles.display, styles.yearNumber, { color: colors.text }]} accessibilityRole="header">
                  {folder.name}
                </Text>
                {total > 0 && (
                  <Text style={[textStyles.meta, { color: colors.textMuted }]}>
                    {countLabel(total, RECORDING_FORMS)} في {groupedSections.length} {groupedSections.length <= 10 ? 'أشهر' : 'شهراً'}
                  </Text>
                )}
              </View>
              {subfolderStrip}
              {monthColumns.length > 0 && (
                <View style={styles.stripWrap}>
                  <MonthStrip columns={monthColumns} activeSection={activeSection} onSelect={jumpToSection} />
                </View>
              )}
            </View>
          }
          renderSectionHeader={({ section }) => {
            const idx = groupedSections.indexOf(section);
            return (
              <View style={[styles.monthHeader, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
                <View style={styles.monthTitle}>
                  <Text style={[textStyles.title, { color: colors.text }]} accessibilityRole="header">
                    {section.label}
                  </Text>
                  <Text style={[textStyles.meta, { color: colors.textMuted }]}>
                    {countLabel(section.data.length, RECORDING_FORMS)}
                  </Text>
                </View>
                <IconButton
                  icon="chevron-up"
                  accessibilityLabel="الشهر الأحدث"
                  color={colors.primary}
                  disabled={idx <= 0}
                  onPress={() => jumpToSection(idx - 1)}
                  size={40}
                />
                <IconButton
                  icon="chevron-down"
                  accessibilityLabel="الشهر الأقدم"
                  color={colors.primary}
                  disabled={idx >= groupedSections.length - 1}
                  onPress={() => jumpToSection(idx + 1)}
                  size={40}
                />
              </View>
            );
          }}
          renderItem={({ item, index, section }) => (
            <View style={styles.rowWrap}>{renderRow(item, index, section.data, 'date')}</View>
          )}
          ListEmptyComponent={
            isLoading ? (
              <SkeletonList count={4} />
            ) : (
              <EmptyState kind="empty" title="لا توجد تسجيلات في هذه السنة" description="لم تُرفع تسجيلات لهذا الأرشيف بعد." />
            )
          }
          contentContainerStyle={styles.listContent}
        />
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
                <Text style={[textStyles.title, { color: colors.text, fontSize: 24, lineHeight: 34 }]} numberOfLines={3} accessibilityRole="header">
                  {folder.name}
                </Text>
                {!!counts && <Text style={[textStyles.meta, { color: colors.textMuted }]}>{counts}</Text>}
              </View>
            </View>

            {audioFiles.length > 0 && (
              <View style={styles.heroActions}>
                <Button
                  label="تشغيل الكل"
                  icon="play"
                  onPress={() => playTrack(audioFiles[0], audioFiles)}
                />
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
          isLoading ? (
            <SkeletonList count={4} />
          ) : subfolders.length === 0 ? (
            <EmptyState kind="empty" title="المجموعة فارغة" description="لم تُضف تسجيلات هنا بعد. ستظهر فور رفعها." />
          ) : undefined
        }
        contentContainerStyle={styles.listContent}
      />
    </ScreenBackground>
  );
};

const styles = StyleSheet.create({
  listContent: { paddingBottom: spacing.xl },
  rowWrap: { paddingHorizontal: spacing.sm },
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
  yearHead: { paddingBottom: spacing.md },
  yearTitle: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xs, gap: 2 },
  yearNumber: { fontSize: 56, lineHeight: 64, fontVariant: ['tabular-nums'] },
  stripWrap: { paddingHorizontal: spacing.sm, paddingTop: spacing.lg },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: spacing.gutter,
    paddingEnd: spacing.xs,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  monthTitle: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
});
