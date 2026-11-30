import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenBackground } from '../components/ScreenBackground';
import { Header } from '../components/Header';
import { AudioItemRow } from '../components/AudioItemRow';
import { SkeletonList } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/ui/Button';
import { useAppTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
import { SwipeDismissArea } from '../components/ui/SwipeableRow';
import { AudioFile, supabase, isDemoMode } from '../lib/supabase';
import { getLocalFavourites, MOCK_AUDIO_FILES } from '../lib/cache';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';
import { countLabel, RECORDING_FORMS } from '../lib/formatters';

export const FavouritesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useAppTheme();
  const { user, signInWithGoogle } = useAuth();
  const { currentTrack, isPlaying, isFavourite, toggleFavourite } = useAudioPlayer();
  const { openRecordingActions, swipeActionFor, isDownloaded, selectedId, playOrWarn, warnIfOffline } = useLibraryActions();

  const [favouriteFiles, setFavouriteFiles] = useState<AudioFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const loadFavourites = useCallback(async () => {
    try {
      if (user && !isDemoMode) {
        const { data, error } = await supabase
          .from('favourites')
          .select('audio_id, audio_files(*)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && data) {
          const files = data.map((item: any) => item.audio_files).filter((f: any) => f !== null) as AudioFile[];
          setFavouriteFiles(files);
        }
      } else {
        const localFavIds = await getLocalFavourites();
        const allAudio = Object.values(MOCK_AUDIO_FILES).flat();
        setFavouriteFiles(allAudio.filter((a) => localFavIds.includes(a.id)));
      }
    } catch (err) {
      console.warn('Error loading favourites:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads external data (cache / network)
    loadFavourites();
    // Re-sync when returning to the tab (favourites change from the player).
    const unsubscribe = navigation.addListener('focus', loadFavourites);
    return unsubscribe;
  }, [loadFavourites, navigation]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadFavourites();
  };

  return (
    <ScreenBackground>
      <SwipeDismissArea style={styles.fill}>
      <FlatList
        data={favouriteFiles}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
        ListHeaderComponent={
          <View style={styles.head}>
            <Header
              large
              transparent
              title="المفضلة"
              subtitle={favouriteFiles.length > 0 ? countLabel(favouriteFiles.length, RECORDING_FORMS) : undefined}
            />

            {!user && (
              <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={[styles.bannerIcon, { backgroundColor: colors.blueSoft }]}>
                  <Ionicons name="sync-outline" size={20} color={colors.blueText} />
                </View>
                <View style={styles.bannerText}>
                  <Text style={[textStyles.itemStrong, { color: colors.text, fontSize: 14 }]}>
                    احفظ مفضلتك عبر أجهزتك
                  </Text>
                  <Text style={[textStyles.meta, { color: colors.textMuted }]}>
                    سجّل الدخول بحساب Google لمزامنة المفضلة.
                  </Text>
                </View>
                <Button label="دخول" compact onPress={() => !warnIfOffline() && signInWithGoogle()} />
              </View>
            )}

            {favouriteFiles.length > 0 && (
              <View style={styles.playAll}>
                <Button
                  label="تشغيل المفضلة"
                  icon="play"
                  variant="secondary"
                  onPress={() => playOrWarn(favouriteFiles[0], favouriteFiles)}
                />
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const current = currentTrack?.id === item.id;
          return (
            <View style={styles.rowWrap}>
              <AudioItemRow
                audio={item}
                isCurrent={current}
                isPlaying={isPlaying}
                isFavourite={current ? isFavourite : true}
                onPress={() => playOrWarn(item, favouriteFiles)}
                onToggleFavourite={
                  current
                    ? async () => {
                        await toggleFavourite();
                        loadFavourites();
                      }
                    : undefined
                }
                onMore={() => openRecordingActions(item, favouriteFiles)}
                swipeAction={swipeActionFor(item)}
                downloaded={isDownloaded(item.id)}
                selected={selectedId === item.id}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <SkeletonList count={4} />
          ) : (
            <EmptyState
              kind="favourites"
              title="لا شيء في المفضلة بعد"
              description="اضغط على القلب في المشغّل لحفظ أي تسجيل هنا والرجوع إليه بسهولة."
            />
          )
        }
        contentContainerStyle={styles.listContent}
      />
      </SwipeDismissArea>
    </ScreenBackground>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  listContent: { paddingBottom: spacing.xl, flexGrow: 1 },
  head: { gap: spacing.md, paddingBottom: spacing.sm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.gutter,
    padding: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerIcon: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  bannerText: { flex: 1, gap: 2 },
  playAll: { flexDirection: 'row', paddingHorizontal: spacing.gutter },
  rowWrap: { paddingHorizontal: spacing.sm },
});
