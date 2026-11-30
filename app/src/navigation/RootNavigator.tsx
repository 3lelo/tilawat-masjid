import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAppTheme } from '../context/ThemeContext';
import { HomeScreen } from '../screens/HomeScreen';
import { FolderScreen } from '../screens/FolderScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { ReelsScreen } from '../screens/ReelsScreen';
import { FavouritesScreen } from '../screens/FavouritesScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { BottomDock } from '../components/BottomDock';
import { FullPlayerModal } from '../components/FullPlayerModal';
import { ToastProvider } from '../components/ui/Toast';
import { LibraryActionsProvider } from '../context/LibraryActionsContext';
import { PlayerSheetProvider } from '../context/PlayerSheetContext';
import { NetworkProvider } from '../context/NetworkContext';
import { useReducedMotion } from '../hooks/useReducedMotion';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Home Stack (Home -> Folder -> Subfolder -> Search)
function HomeStackNavigator() {
  const reduced = useReducedMotion();
  // The app runs in forced RTL: new screens enter from the left and the back
  // gesture swipes toward the right. iOS's native default already mirrors
  // for RTL (including the edge-swipe back); Android needs it set explicitly.
  const animation = reduced ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_left';
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation,
        gestureEnabled: true,
        fullScreenGestureEnabled: false,
      }}
    >
      <Stack.Screen name="HomeScreen" component={HomeScreen} />
      <Stack.Screen name="FolderScreen" component={FolderScreen} />
      <Stack.Screen name="SearchScreen" component={SearchScreen} />
    </Stack.Navigator>
  );
}

export const RootNavigator: React.FC = () => {
  const { colors, isDark } = useAppTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NetworkProvider>
    <PlayerSheetProvider>
    <ToastProvider>
    <LibraryActionsProvider>
    <NavigationContainer theme={navTheme}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Tab.Navigator
          initialRouteName="HomeTab"
          tabBar={(props) => <BottomDock {...props} />}
          screenOptions={{ headerShown: false }}
        >
          {/* RTL Order: المكتبة, المقاطع, المفضلة, حسابي */}
          <Tab.Screen
            name="HomeTab"
            component={HomeStackNavigator}
            options={{ tabBarLabel: 'المكتبة' }}
          />
          <Tab.Screen
            name="ReelsTab"
            component={ReelsScreen}
            options={{ tabBarLabel: 'المقاطع' }}
          />
          <Tab.Screen
            name="FavouritesTab"
            component={FavouritesScreen}
            options={{ tabBarLabel: 'المفضلة' }}
          />
          <Tab.Screen
            name="AccountTab"
            component={AccountScreen}
            options={{ tabBarLabel: 'حسابي' }}
          />
        </Tab.Navigator>

        {/* Full player: overlay sheet sharing its position with the mini-player */}
        <FullPlayerModal />
      </View>
    </NavigationContainer>
    </LibraryActionsProvider>
    </ToastProvider>
    </PlayerSheetProvider>
    </NetworkProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
