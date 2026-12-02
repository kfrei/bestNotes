import { useEffect } from 'react';
import type { User } from 'firebase/auth';
import type { Notebook } from '../../../types/note';
import {
  ADMIN_EMAIL,
  recordActiveSecondsLocally,
  syncCurrentUserProfileStats,
} from '../services/userStatsService';
import {
  recordDailyVisit,
  recordRealUniqueVisit,
  registerAdminDeviceAndIp,
} from '../services/trafficService';

/**
 * Isolated lifecycle hook managing all background telemetry
 * Completely decoupled from canvas editor and UI logic
 */
export function useAppTelemetry(
  currentUser: User | null,
  notebooks: Notebook[],
  isAuthResolved = true
): void {
  // 1. Telemetry Heartbeat: Record active seconds locally every 30s when window has user focus
  useEffect(() => {
    if (!currentUser?.uid) return;
    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hasFocus()) {
        recordActiveSecondsLocally(currentUser.uid, 30);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [currentUser?.uid]);

  // 2. Telemetry Sync: Synchronize user profile & notebook storage usage to Firestore `user_profiles/{uid}`
  useEffect(() => {
    if (!isAuthResolved || !currentUser?.uid) return;
    void syncCurrentUserProfileStats(currentUser, notebooks);
  }, [isAuthResolved, currentUser, notebooks.length]);

  // 3. Visitor Telemetry:
  // - If Admin is signed in, automatically mark this device & register its anonymized IP hash
  //   so all Admin devices (2 Mac minis, 2 iPads, 1 MacBook) are excluded even in Incognito.
  // - For real non-Admin visitors, wait for 4s of visible engagement (ignoring instant bounces/bots)
  //   before recording unique device + unique IP once per day.
  useEffect(() => {
    if (!isAuthResolved) return;
    const email = (currentUser?.email || '').trim().toLowerCase();
    if (email === ADMIN_EMAIL.toLowerCase()) {
      void registerAdminDeviceAndIp();
      return;
    }

    let fired = false;
    const triggerRealVisit = () => {
      if (fired) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fired = true;
      void recordDailyVisit(!currentUser);
      void recordRealUniqueVisit(!currentUser);
    };

    const timer = window.setTimeout(triggerRealVisit, 4000);
    const onEngage = () => triggerRealVisit();
    window.addEventListener('pointerdown', onEngage, { once: true, passive: true });
    window.addEventListener('keydown', onEngage, { once: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onEngage);
      window.removeEventListener('keydown', onEngage);
    };
  }, [isAuthResolved, currentUser]);
}
