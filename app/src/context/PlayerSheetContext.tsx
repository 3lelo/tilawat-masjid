import React, { createContext, useContext, useMemo, useState } from 'react';
import { Animated, Dimensions } from 'react-native';

/**
 * Shared position of the full-player sheet, so the mini-player and the full
 * player move as one surface: dragging the mini-player up pulls the sheet up
 * under the finger, dragging the sheet down hands back to the mini-player.
 *
 * sheetY: 0 = fully open, screenHeight = fully closed.
 */
interface PlayerSheetContextType {
  sheetY: Animated.Value;
  screenHeight: number;
  /** True while the user drags the mini-player up (sheet must render). */
  peeking: boolean;
  setPeeking: (v: boolean) => void;
}

const PlayerSheetContext = createContext<PlayerSheetContextType | undefined>(undefined);

export const PlayerSheetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const screenHeight = Dimensions.get('screen').height;
  const sheetY = useState(() => new Animated.Value(screenHeight))[0];
  const [peeking, setPeeking] = useState(false);

  const value = useMemo(() => ({ sheetY, screenHeight, peeking, setPeeking }), [sheetY, screenHeight, peeking]);
  return <PlayerSheetContext.Provider value={value}>{children}</PlayerSheetContext.Provider>;
};

export const usePlayerSheet = (): PlayerSheetContextType => {
  const ctx = useContext(PlayerSheetContext);
  if (!ctx) throw new Error('usePlayerSheet must be used within PlayerSheetProvider');
  return ctx;
};
