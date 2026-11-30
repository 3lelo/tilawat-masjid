import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenBackground } from '../components/ScreenBackground';
import { Header } from '../components/Header';
import { FolderCard } from '../components/FolderCard';
import { SkeletonTiles } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { CoverArt } from '../components/CoverArt';
import { IconButton } from '../components/ui/IconButton';
import { PressableScale } from '../components/ui/PressableScale';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
import { useNetwork, OFFLINE_COPY } from '../context/NetworkContext';
import { useToast } from '../components/ui/Toast';
import { Folder, supabase, isDemoMode } from '../lib/supabase';
import {
  getCachedFolders,
  setCachedFolders,
  getLocalContinueListening,
  ContinueListeningItem,
  MOCK_ROOT_FOLDERS,
} from '../lib/cache';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';
import { formatRemaining } from '../lib/formatters';
import { Equalizer } from '../components/ui/Equalizer';

/**
 * The 3 most recently listened recordings (by last-progress time), newest
 * first. Storage keeps up to 10; Home shows only three.
 */
function latestThree(list: ContinueListeningItem[]): ContinueListeningItem[] {
  const ts = (i: ContinueListeningItem) => {
    const t = Date.parse(i.updatedAt);
    return Number.isFinite(t) ? t : 0;
  };
  const seen = new Set<string>();
  return [...list]
    .sort((a, b) => ts(b) - ts(a))
    .filter((i) => i?.audio?.id && !seen.has(i.audio.id) && (seen.add(i.audio.id), true))
    .slice(0, 3);
}

interface HomeScreenProps {
  navigation: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentTrack, isPlaying } = useAudioPlayer();
  const { openRecordingActions, openFolderActions, playOrWarn } = useLibraryActions();
  const { isOnline, reconnectCount } = useNetwork();
  const toast = useToast();
  const [loadFailed, setLoadFailed] = useState<boolean>(false);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [continueListening, setContinueListening] = useState<ContinueListeningItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    let hasCache = false;
    try {
      setContinueListening(latestThree(await getLocalContinueListening()));

      const cached = await getCachedFolders(null);
      if (cached && cached.length > 0) {
        hasCache = true;
        setFolders(cached);
        setIsLoading(false);
      }

      if (!isDemoMode) {
        const { data, error } = await supabase
          .from('folders')
          .select('*')
          .is('parent_id', null)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });

        if (!error && data) {
          setFolders(data as Folder[]);
          await setCachedFolders(null, data as Folder[]);
        }
        setLoadFailed(!!error && !hasCache);
      } else {
        setFolders(MOCK_ROOT_FOLDERS);
        await setCachedFolders(null, MOCK_ROOT_FOLDERS);
      }
    } catch (err) {
      console.warn('Error loading home data:', err);
      // Never show demo folders to real users; show the offline/error state instead.
      if (isDemoMode) setFolders((prev) => (prev.length === 0 ? MOCK_ROOT_FOLDERS : prev));
      else setLoadFailed(!hasCache);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads external data (cache / network)
    loadData();
    const unsubscribe = navigation.addListener('focus', () => {
      getLocalContinueListening().then((list) => setContinueListening(latestThree(list)));
    });
    return unsubscribe;
  }, [loadData, navigation]);

  // Coming back online: refresh quietly.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refetch from network on reconnect
    if (reconnectCount > 0) loadData();
  }, [reconnectCount, loadData]);

  const onRefresh = () => {
    if (!isDemoMode && !isOnline) {
      toast.show({ kind: 'error', icon: 'cloud-offline-outline', message: OFFLINE_COPY.cached });
      return;
    }
    setIsRefreshing(true);
    loadData();
  };

  // Presentation only: root folders are split by their existing `type`.
  const years = useMemo(() => folders.filter((f) => f.type === 'year_month'), [folders]);
  const collections = useMemo(() => folders.filter((f) => f.type !== 'year_month'), [folders]);
  const tileWidth = Math.floor((width - spacing.gutter * 2 - spacing.md) / 2);

  const openFolder = (folder: Folder) => navigation.navigate('FolderScreen', { folder });
  const folderLongPress = (folder: Folder) =>
    openFolderActions({
      folder,
      onOpen: () => openFolder(folder),
      onSearch: () =>
        navigation.push('SearchScreen', { initialQuery: '', scopePath: folder.path, folderName: folder.name }),
    });

  return (
    <ScreenBackground washHeight={320}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            progressViewOffset={insets.top}
          />
        }
      >
        <Header
          large
          transparent
          eyebrow="تلاوات المسجد الكبير"
          title="المكتبة"
          actions={
            <IconButton
              icon="search"
              tone="surface"
              size={48}
              accessibilityLabel="البحث في المكتبة"
              onPress={() => navigation.push('SearchScreen', { initialQuery: '', scopePath: null })}
            />
          }
        />

        {continueListening.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={[textStyles.section, { color: colors.text }]} accessibilityRole="header">
                متابعة الاستماع
              </Text>
              <Text style={[textStyles.meta, { color: colors.textMuted }]}>آخر ما استمعت إليه</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
              decelerationRate="fast"
              snapToInterval={286 + spacing.sm}
              snapToAlignment="start"
            >
              {continueListening.map((item) => {
                const total = item.audio.duration_seconds;
                const ratio = total > 0 ? Math.min(1, item.positionSeconds / total) : 0;
                const active = currentTrack?.id === item.audio.id;
                return (
                  <PressableScale
                    key={item.audio.id}
                    onPress={() => playOrWarn(item.audio, [], item.positionSeconds)}
                    onLongPress={() => openRecordingActions(item.audio)}
                    accessibilityRole="button"
                    accessibilityLabel={`متابعة ${item.audio.title}`}
                    style={[styles.continueCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <View>
                      <CoverArt seed={item.audio.folder_id} size={72} radius={radius.lg} />
                      {active && (
                        <View style={[styles.continueBadge, { backgroundColor: colors.primary }]}>
                          <Equalizer color={colors.textInverse} playing={isPlaying} size={14} />
                        </View>
                      )}
                    </View>
                    <View style={styles.continueText}>
                      <Text style={[textStyles.itemStrong, { color: colors.text }]} numberOfLines={1}>
                        {item.audio.title}
                      </Text>
                      {!!item.audio.speaker && (
                        <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                          {item.audio.speaker}
                        </Text>
                      )}
                      <View style={styles.continueProgress}>
                        <View style={[styles.track, { backgroundColor: colors.border }]}>
                          <View style={[styles.fill, { backgroundColor: colors.blue, width: `${ratio * 100}%` }]} />
                        </View>
                        {total > 0 && (
                          <Text style={[textStyles.meta, { color: colors.blueText, fontSize: 11 }]}>
                            {formatRemaining(total - item.positionSeconds)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </View>
        )}

        {years.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={[textStyles.section, { color: colors.text }]} accessibilityRole="header">
                الأرشيف السنوي
              </Text>
              <Text style={[textStyles.meta, { color: colors.textMuted }]}>مرتّب بالأشهر</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {years.map((y, i) => (
                <FolderCard
                  key={y.id}
                  folder={y}
                  variant="year"
                  caption={i === 0 ? 'الأحدث' : 'أرشيف'}
                  onPress={() => openFolder(y)}
                  onLongPress={() => folderLongPress(y)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.section}>
          {(collections.length > 0 || isLoading) && (
            <Text style={[textStyles.section, styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
              المجموعات
            </Text>
          )}
          {isLoading && folders.length === 0 ? (
            <SkeletonTiles width={tileWidth} />
          ) : collections.length > 0 ? (
            <View style={styles.grid}>
              {collections.map((f) => (
                <FolderCard
                  key={f.id}
                  folder={f}
                  variant="tile"
                  width={tileWidth}
                  onPress={() => openFolder(f)}
                  onLongPress={() => folderLongPress(f)}
                />
              ))}
            </View>
          ) : folders.length === 0 && loadFailed ? (
            <EmptyState
              kind="offline"
              title={isOnline ? 'تعذّر تحميل المكتبة' : OFFLINE_COPY.title}
              description={
                isOnline
                  ? 'حدث خطأ أثناء التحميل. حاول مرة أخرى.'
                  : 'اتصل بالإنترنت لتصفّح المكتبة. تسجيلاتك المحفوظة متاحة من «حسابي».'
              }
              actionLabel="إعادة المحاولة"
              onAction={() => {
                setIsLoading(true);
                loadData();
              }}
            />
          ) : folders.length === 0 ? (
            <EmptyState
              kind="empty"
              title="المكتبة فارغة حالياً"
              description="ستظهر التلاوات والخطب هنا فور إضافتها."
              actionLabel="تحديث"
              onAction={onRefresh}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Keeps scrolled content from showing through the status bar. */}
      <View style={[styles.statusScrim, { height: insets.top, backgroundColor: colors.background }]} pointerEvents="none" />
    </ScreenBackground>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl, gap: spacing.xl },
  section: { gap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.gutter },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
  },
  hList: { paddingHorizontal: spacing.gutter, gap: spacing.sm },
  continueCard: {
    width: 286,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  continueBadge: {
    position: 'absolute',
    bottom: -4,
    end: -4,
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: { flex: 1, minWidth: 0, gap: 4 },
  continueProgress: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  track: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden', direction: 'ltr' },
  fill: { height: 3, borderRadius: 2 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    columnGap: spacing.md,
    paddingHorizontal: spacing.gutter,
  },
  statusScrim: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0.94 },
});
