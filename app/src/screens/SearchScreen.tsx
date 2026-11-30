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
import { useNetwork, OFFLINE_COPY } from '../context/NetworkContext';
import { SwipeDismissArea } from '../components/ui/SwipeableRow';
import { supabase, isDemoMode, Folder, AudioFile } from '../lib/supabase';
import { normalizeArabic } from '../lib/arabicNormalize';
import { MOCK_ROOT_FOLDERS, MOCK_SUBFOLDERS, MOCK_AUDIO_FILES } from '../lib/cache';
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

/** Strip characters that are reserved in PostgREST filter syntax. */
function safeTerm(text: string): string {
  return text.replace(/[,()*%\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * The database's original normalize_arabic had a shifted translate() map
 * (ى→ئ, ة→ي, ؤ→ه, ئ→و). Rows stored before the fix migration use that form.
 */
function legacyServerNormalize(input: string): string {
  const legacyMap: Record<string, string> = {
    'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
    'ى': 'ئ', 'ة': 'ي', 'ؤ': 'ه', 'ئ': 'و',
  };
  const digits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[٠-٩۰-۹]/g, (d) => String(digits.indexOf(d) % 10))
    .replace(/[أإآٱىةؤئ]/g, (c) => legacyMap[c] ?? c)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** True when `path` is inside the `scope` subtree (ltree text form, "a.b.c"). */
function inScope(path: string | null | undefined, scope: string | null): boolean {
  if (!scope) return true;
  if (!path) return false;
  return path === scope || path.startsWith(`${scope}.`);
}

/**
 * Server search via the `search_content` RPC (ranked, accent-insensitive).
 * If the RPC errors — e.g. the database hasn't received the rank-type fix
 * migration yet — fall back to querying the normalized columns directly,
 * scoped to the current folder subtree on the client.
 */
async function searchRemote(query: string, scope: string | null): Promise<SearchResultItem[]> {
  const { data, error } = await supabase.rpc('search_content', {
    query,
    scope_path: scope,
    limit_count: 50,
    offset_count: 0,
  });
  if (!error && data) return data as SearchResultItem[];
  if (error) console.warn('search_content RPC failed, using fallback:', error.message);

  // Match both the correct normalization and the legacy server form, so the
  // fallback works before and after the normalize_arabic fix migration.
  const terms = Array.from(new Set([normalizeArabic(query), legacyServerNormalize(query)].map(safeTerm))).filter(Boolean);
  if (terms.length === 0) return [];
  const folderOr = terms.map((t) => `name_normalized.ilike.%${t}%`).join(',');
  const audioOr = terms
    .flatMap((t) => [`title_normalized.ilike.%${t}%`, `speaker_normalized.ilike.%${t}%`])
    .join(',');

  const [foldersRes, audioRes] = await Promise.all([
    supabase.from('folders').select('id, parent_id, path, name, type, created_at').or(folderOr).limit(100),
    supabase
      .from('audio_files')
      .select('id, title, speaker, duration_seconds, folder_id, folder_path, recorded_at, audio_url, status')
      .eq('status', 'ready')
      .or(audioOr)
      .order('recorded_at', { ascending: false })
      .limit(200),
  ]);
  if (foldersRes.error && audioRes.error) throw foldersRes.error;

  const folders: SearchResultItem[] = (foldersRes.data ?? [])
    .filter((f: any) => inScope(f.path, scope) && f.path !== scope)
    .map((f: any) => ({
      result_id: f.id,
      result_type: 'folder' as const,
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
  const audio: SearchResultItem[] = (audioRes.data ?? [])
    .filter((a: any) => inScope(a.folder_path, scope))
    .slice(0, 50)
    .map((a: any) => ({ ...a, result_id: a.id, result_type: 'audio' as const, rank: 1 }));
  return [...folders, ...audio];
}

/** Demo-mode search over the bundled mock data, with the same normalization. */
function searchDemo(query: string, scope: string | null): SearchResultItem[] {
  const normalized = normalizeArabic(query);
  const audio: SearchResultItem[] = (Object.values(MOCK_AUDIO_FILES).flat() as AudioFile[])
    .filter((a) => inScope(a.folder_path, scope))
    .filter((a) => normalizeArabic(a.title).includes(normalized) || normalizeArabic(a.speaker).includes(normalized))
    .map((a) => ({
      result_id: a.id,
      result_type: 'audio' as const,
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
  const allFolders = [...MOCK_ROOT_FOLDERS, ...Object.values(MOCK_SUBFOLDERS).flat()];
  const folders: SearchResultItem[] = allFolders
    .filter((f) => inScope(f.path, scope) && f.path !== scope && normalizeArabic(f.name).includes(normalized))
    .map((f) => ({
      result_id: f.id,
      result_type: 'folder' as const,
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
  return [...folders, ...audio];
}

interface SearchScreenProps {
  route: any;
  navigation: any;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({ route, navigation }) => {
  const { initialQuery = '', scopePath: initialScope = null, folderName = null } = route.params || {};
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { currentTrack, isPlaying, isFavourite, toggleFavourite } = useAudioPlayer();
  const { openRecordingActions, swipeActionFor, isDownloaded, selectedId, playOrWarn } = useLibraryActions();
  const { isOnline } = useNetwork();
  const [searchError, setSearchError] = useState<'offline' | 'failed' | null>(null);
  // The scope can be widened to the whole library from this screen.
  const [scopePath, setScopePath] = useState<string | null>(initialScope);

  const [query, setQuery] = useState<string>(initialQuery);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Latest request wins: ignore responses for queries the user has moved past.
  const requestId = React.useRef(0);

  const executeSearch = useCallback(
    async (searchText: string, scope: string | null = scopePath) => {
      const trimmed = searchText.trim();
      const id = ++requestId.current;
      setSearchError(null);
      if (!trimmed) {
        setResults([]);
        setIsSearching(false);
        return;
      }
      if (!isDemoMode && !isOnline) {
        setResults([]);
        setIsSearching(false);
        setSearchError('offline');
        return;
      }

      setIsSearching(true);
      try {
        const found = isDemoMode ? searchDemo(trimmed, scope) : await searchRemote(trimmed, scope);
        if (id === requestId.current) setResults(found);
      } catch (err) {
        console.warn('Search execution error:', err);
        if (id === requestId.current) {
          setResults([]);
          setSearchError(isOnline ? 'failed' : 'offline');
        }
      } finally {
        if (id === requestId.current) setIsSearching(false);
      }
    },
    [scopePath, isOnline]
  );


  const handleItemPress = async (item: SearchResultItem) => {
    Keyboard.dismiss();
    if (item.result_type === 'folder') {
      let folder = toFolder(item);
      if (!isDemoMode) {
        // The RPC doesn't return the folder type; fetch it so year archives open as archives.
        const { data } = await supabase.from('folders').select('*').eq('id', item.result_id).maybeSingle();
        if (data) folder = data as Folder;
      }
      navigation.push('FolderScreen', { folder });
    } else {
      playOrWarn(toAudio(item));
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

      <SwipeDismissArea style={styles.fill}>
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
                onPress={() => playOrWarn(audioObj, audioQueue)}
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
          ) : searchError === 'offline' ? (
            <EmptyState
              kind="offline"
              title={OFFLINE_COPY.title}
              description={OFFLINE_COPY.search}
              actionLabel="إعادة المحاولة"
              onAction={() => executeSearch(query)}
            />
          ) : searchError === 'failed' ? (
            <EmptyState
              kind="audio"
              title="تعذّر إكمال البحث"
              description="حدث خطأ أثناء البحث. حاول مرة أخرى."
              actionLabel="إعادة المحاولة"
              onAction={() => executeSearch(query)}
            />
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
      </SwipeDismissArea>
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
  fill: { flex: 1 },
});
