import React, { createContext, useContext, useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

interface OfflineContextValue {
  isOffline: boolean;
}

const OfflineCtx = createContext<OfflineContextValue>({ isOffline: false });

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOffline(state.isConnected === false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <OfflineCtx.Provider value={{ isOffline }}>
      {children}
    </OfflineCtx.Provider>
  );
}

export function useOffline() {
  return useContext(OfflineCtx);
}
