/**
 * Hook: useGameweekInfo
 * 
 * Provides current gameweek state, transfer window status, and deadline info
 * to any screen that needs it. Used primarily in:
 *   - FantasyScreen (GW display, deadline countdown)
 *   - TransferScreen (deadline check, disable transfers when closed)
 *   - FantasyStack header (GW indicator)
 * 
 * Usage:
 *   const { gwInfo, transferWindow, loading, refresh } = useGameweekInfo();
 *   if (!transferWindow?.isOpen) showDeadlineMessage(transferWindow.message);
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  getCurrentGameweek,
  isTransferWindowOpen,
  GameweekInfo,
} from '@/services/gameweekManager';

export interface TransferWindowStatus {
  isOpen: boolean;
  deadline: Date | null;
  message: string;
  gameweek: number;
}

export interface UseGameweekInfoResult {
  gwInfo: GameweekInfo | null;
  transferWindow: TransferWindowStatus | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

// Refresh interval: 5 minutes (re-check deadline status)
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export function useGameweekInfo(): UseGameweekInfoResult {
  const [gwInfo, setGwInfo] = useState<GameweekInfo | null>(null);
  const [transferWindow, setTransferWindow] = useState<TransferWindowStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [gw, tw] = await Promise.all([
        getCurrentGameweek(),
        isTransferWindowOpen(),
      ]);

      setGwInfo(gw);
      setTransferWindow({
        isOpen: tw.isOpen,
        deadline: tw.deadline,
        message: tw.message,
        gameweek: tw.gameweek,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load gameweek info';
      setError(msg);
      console.error('[useGameweekInfo]', msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + periodic refresh
  useEffect(() => {
    refresh();

    intervalRef.current = setInterval(refresh, REFRESH_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [refresh]);

  // Refresh when app comes to foreground (in case deadline passed while backgrounded)
  useEffect(() => {
    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        refresh();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppState);

    return () => {
      subscription.remove();
    };
  }, [refresh]);

  return { gwInfo, transferWindow, loading, error, refresh };
}

/**
 * Hook: useDeadlineCountdown
 * 
 * Returns a live countdown string to the next transfer deadline.
 * Updates every second when within 24 hours, every minute otherwise.
 * 
 * Usage:
 *   const countdown = useDeadlineCountdown(transferWindow?.deadline);
 *   // "2d 5h 30m" or "5h 30m 15s" or "Deadline passed"
 */
export function useDeadlineCountdown(deadline: Date | null): string {
  const [countdown, setCountdown] = useState<string>('');

  useEffect(() => {
    if (!deadline) {
      setCountdown('');
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const diff = deadline.getTime() - now.getTime();

      if (diff <= 0) {
        setCountdown('Deadline passed');
        return;
      }

      const days = Math.floor(diff / (24 * 60 * 60 * 1000));
      const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
      const seconds = Math.floor((diff % (60 * 1000)) / 1000);

      if (days > 0) {
        setCountdown(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setCountdown(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setCountdown(`${minutes}m ${seconds}s`);
      }
    };

    updateCountdown();

    // Update frequency: every second if <24h, every 30s otherwise
    const now = new Date();
    const diff = deadline.getTime() - now.getTime();
    const interval = diff < 24 * 60 * 60 * 1000 ? 1000 : 30000;

    const timer = setInterval(updateCountdown, interval);

    return () => clearInterval(timer);
  }, [deadline]);

  return countdown;
}
