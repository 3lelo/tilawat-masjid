import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Connectivity state for the whole app.
 *
 * expo-network is loaded defensively (like expo-haptics): on a build made
 * before the module was added there is no native side, so we fall back to
 * "assume online" instead of crashing. Requests still fail gracefully then.
 */
type NetworkModule = typeof import('expo-network');
let Network: NetworkModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Network = require('expo-network') as NetworkModule;
} catch {
  Network = null;
}

interface NetworkContextType {
  /** False only when the device clearly has no connection. */
  isOnline: boolean;
  /** Increments every time the device comes back online — screens can refetch on it. */
  reconnectCount: number;
}

const NetworkContext = createContext<NetworkContextType>({ isOnline: true, reconnectCount: 0 });

/** Offline = no network, or a network the OS says can't reach the internet. */
function online(state?: { isConnected?: boolean; isInternetReachable?: boolean } | null): boolean {
  if (!state) return true;
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(true);
  const [reconnectCount, setReconnectCount] = useState(0);
  const prev = useRef(true);

  useEffect(() => {
    if (!Network) return;
    let mounted = true;
    const apply = (next: boolean) => {
      if (!mounted) return;
      if (next && !prev.current) setReconnectCount((c) => c + 1);
      prev.current = next;
      setIsOnline(next);
    };
    Network.getNetworkStateAsync()
      .then((s) => apply(online(s)))
      .catch(() => {});
    let sub: { remove: () => void } | null = null;
    try {
      sub = Network.addNetworkStateListener((s) => apply(online(s)));
    } catch {
      sub = null;
    }
    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);

  const value = useMemo(() => ({ isOnline, reconnectCount }), [isOnline, reconnectCount]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
};

export const useNetwork = (): NetworkContextType => useContext(NetworkContext);

/** Short Arabic copy shared by toasts and empty states. */
export const OFFLINE_COPY = {
  title: 'لا يوجد اتصال بالإنترنت',
  toast: 'هذا الإجراء يحتاج اتصالاً بالإنترنت',
  play: 'التشغيل يحتاج اتصالاً بالإنترنت — التسجيلات المحفوظة تعمل دون اتصال',
  search: 'البحث يحتاج اتصالاً بالإنترنت.',
  cached: 'أنت غير متصل — يُعرض المحتوى المحفوظ',
};
