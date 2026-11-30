import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenBackground } from '../components/ScreenBackground';
import { IconButton } from '../components/ui/IconButton';
import { PressableScale } from '../components/ui/PressableScale';
import { SearchBar } from '../components/SearchBar';
import { AudioItemRow } from '../components/AudioItemRow';
import { FolderCard } from '../components/FolderCard';
import { SkeletonList } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
import { supabase, isDemoMode, Folder, AudioFile } from '../lib/supabase';
import { normalizeArabic } from '../lib/arabicNormalize';
import { MOCK_ROOT_FOLDERS, MOCK_AUDIO_FILES } from '../lib/cache';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';
import { countLabel, COLLECTION_FORMS, RECORDING_FORMS } from '../lib/formatters';

interface SearchResultItem {
  result_id: string;
  result_type: 'folder' | 'audio';
  title: string;
  speaker: string;
  duration_seconds: number;
  folder_id: string;
  folder_path: string;
  recorded_at: string;
  audio_url: string;
  status: string;
  rank: number;
}

function toFolder(item: SearchResultItem): Folder {
  return {
    id: item.result_id,
    parent_id: item.folder_id || null,
    path: item.folder_path,
    name: item.title,
    name_normalized: normalizeArabic(item.title),
    type: 'normal',
    sort_order: 0,
    created_at: item.recorded_at,
  };
}

function toAudio(item: SearchResultItem): AudioFile {
  return {
    id: item.result_id,
    folder_id: item.folder_id,
    folder_path: item.folder_path,
    title: item.title,
    title_normalized: normalizeArabic(item.title),
    speaker: item.speaker,
    speaker_normalized: normalizeArabic(item.speaker),
    recorded_at: item.recorded_at,
    audio_url: item.audio_url,
    duration_seconds: item.duration_seconds,
    size_bytes: 0,
    status: 'ready',
    created_at: item.recorded_at,
  };
}

interface SearchScreenProps {
  route: any;
  navigation: any;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({ route, navigation }) => {
  const { initialQuery = '', scopePath: initialScope = null, folderName = null } = route.params || {};
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { currentTrack, isPlaying, isFavourite, playTrack, toggleFavourite } = useAudioPlayer();
  const { openRecordingActions, swipeActionFor, isDownloaded, selectedId } = useLibraryActions();
  // The scope can be widened to the whole library from this screen.
  const [scopePath, setScopePath] = useState<string | null>(initialScope);

  const [query, setQuery] = useState<string>(initialQuery);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const executeSearch = useCallback(async (searchText: string, scope: string | null = scopePath) => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const normalized = normalizeArabic(trimmed);

    try {
      if (!isDemoMode) {
        // Execute Supabase RPC function search_content
        const { data, error } = await supabase.rpc('search_content', {
          query: trimmed,
          scope_path: scope,
          limit_count: 50,
          offset_count: 0,
        });

        if (!error && data) {
          setResults(data as SearchResultItem[]);
        }
      } else {
        // Demo client-side search simulation with identical normalization
        const allMockAudio: AudioFile[] = Object.values(MOCK_AUDIO_FILES).flat();
        const matchedAudio: SearchResultItem[] = allMockAudio
          .filter((a) => {
            if (scope && !a.folder_path.startsWith(scope)) return false;
            return (
              normalizeArabic(a.title).includes(normalized) ||
              normalizeArabic(a.speaker).includes(normalized)
            );
          })
          .map((a) => ({
            result_id: a.id,
            result_type: 'audio',
            title: a.title,
            speaker: a.speaker,
            duration_seconds: a.duration_seconds,
            folder_id: a.folder_id,
            folder_path: a.folder_path,
            recorded_at: a.recorded_at,
            audio_url: a.audio_url,
            status: a.status,
            rank: 1,
          }));

        const matchedFolders: SearchResultItem[] = scope
          ? []
          : MOCK_ROOT_FOLDERS.filter((f) =>
              normalizeArabic(f.name).includes(normalized)
            ).map((f) => ({
              result_id: f.id,
              result_type: 'folder',
              title: f.name,
              speaker: '',
              duration_seconds: 0,
              folder_id: f.parent_id || '',
              folder_path: f.path,
              recorded_at: f.created_at,
              audio_url: '',
              status: 'ready',
              rank: 1,
            }));

        setResults([...matchedFolders, ...matchedAudio]);
      }
    } catch (err) {
      console.warn('Search execution error:', err);
    } finally {
      setIsSearching(false);
    }
  }, [scopePath]);


  const handleItemPress = (item: SearchResultItem) => {
    if (item.result_type === 'folder') {
      navigation.navigate('FolderScreen', { folder: toFolder(item) });
    } else {
      playTrack(toAudio(item));
    }
  };

  const audioCount = results.filter((r) => r.result_type === 'audio').length;
  const folderCount = results.length - audioCount;
  const audioQueue: AudioFile[] = results.filter((r) => r.result_type === 'audio').map(toAudio);

  const widenScope = () => {
    setScopePath(null);
    executeSearch(query, null);
  };

  return (
    <ScreenBackground wash="none">
      <View style={[styles.top, { paddingTop: insets.top + spacing.xs }]}>
        <View style={styles.searchRow}>
          <IconButton icon="chevron-forward" accessibilityLabel="رجوع" onPress={() => navigation.goBack()} size={48} />
          <View style={styles.searchField}>
            <SearchBar
              initialValue={query}
              autoFocus={!initialQuery}
              placeholder={scopePath ? `ابحث داخل «${folderName ?? 'هذه المجموعة'}»` : 'ابحث عن سورة، خطبة، أو قارئ...'}
              onSearch={(text) => {
                setQuery(text);
                executeSearch(text);
              }}
            />
          </View>
        </View>

        {scopePath && (
          <View style={styles.scopeRow}>
            <View style={[styles.scopeChip, { backgroundColor: colors.sageSoft }]}>
              <Ionicons name="albums-outline" size={14} color={colors.primary} />
              <Text style={[textStyles.overline, { color: colors.primary }]} numberOfLines={1}>
                داخل: {folderName}
              </Text>
            </View>
            <PressableScale onPress={widenScope} accessibilityRole="button" style={styles.scopeAll}>
              <Text style={[textStyles.meta, { color: colors.textMuted, fontSize: 13 }]}>البحث في الكل</Text>
            </PressableScale>
          </View>
        )}
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => `${item.result_type}-${item.result_id}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
        ListHeaderComponent={
          results.length > 0 ? (
            <View style={styles.resultsHead}>
              <Text style={[textStyles.itemStrong, { color: colors.text, fontSize: 16 }]}>
                {countLabel(results.length, RESULT_FORMS)}
              </Text>
              <Text style={[textStyles.meta, { color: colors.textMuted }]}>
                {[
                  folderCount ? countLabel(folderCount, COLLECTION_FORMS) : null,
                  audioCount ? countLabel(audioCount, RECORDING_FORMS) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          if (item.result_type === 'folder') {
            return (
              <View style={styles.rowWrap}>
                <FolderCard folder={toFolder(item)} variant="row" onPress={() => handleItemPress(item)} />
              </View>
            );
          }
          const audioObj = toAudio(item);
          const current = currentTrack?.id === audioObj.id;
          return (
            <View style={styles.rowWrap}>
              <AudioItemRow
                audio={audioObj}
                isCurrent={current}
                isPlaying={isPlaying}
                isFavourite={current && isFavourite}
                onPress={() => playTrack(audioObj, audioQueue)}
                onToggleFavourite={current ? toggleFavourite : undefined}
                onMore={() => openRecordingActions(audioObj, audioQueue)}
                swipeAction={swipeActionFor(audioObj)}
                downloaded={isDownloaded(audioObj.id)}
                selected={selectedId === audioObj.id}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          isSearching ? (
            <SkeletonList count={4} />
          ) : query.trim() ? (
            <EmptyState
              kind="search"
              title={`لا نتائج لـ «${query.trim()}»`}
              description={
                scopePath
                  ? 'جرّب البحث في المكتبة كلها، أو اكتب الاسم دون تشكيل.'
                  : 'جرّب اسم السورة أو اسم الشيخ دون تشكيل.'
              }
              actionLabel={scopePath ? 'البحث في الكل' : undefined}
              onAction={scopePath ? widenScope : undefined}
            />
          ) : (
            <EmptyState
              kind="start"
              title="ابدأ البحث"
              description="اكتب اسم السورة، الشيخ، أو الموضوع. البحث لا يتأثر بالتشكيل."
            />
          )
        }
        contentContainerStyle={styles.listContent}
      />
    </ScreenBackground>
  );
};

const RESULT_FORMS: [string, string, string, string] = ['نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة'];

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.xs, paddingBottom: spacing.xs, gap: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  searchField: { flex: 1, marginEnd: spacing.sm },
  scopeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm },
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    maxWidth: '65%',
  },
  scopeAll: { height: 32, paddingHorizontal: spacing.xs, justifyContent: 'center' },
  resultsHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  rowWrap: { paddingHorizontal: spacing.sm },
  listContent: { paddingBottom: spacing.xl, flexGrow: 1 },
});
