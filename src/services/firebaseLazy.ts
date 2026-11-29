/**
 * Lazy Singleton Loader for `src/firebase.ts` (`vendor-firebase` ~213 kB gzip).
 *
 * Allows Frame 0 of the Library (folders, cached recents shimmer, tutorial videos strip, header)
 * to paint instantaneously from `localStorage` without waiting for `vendor-firebase.js` to download
 * and parse, while connecting Firebase Auth & Firestore immediately after Frame 0 mount!
 */

export type { User, AdminFirebaseUsageResponse } from '../firebase';

export type FirebaseSdkModule = typeof import('../firebase');

let cachedFirebaseMod: FirebaseSdkModule | null = null;
let firebaseLoadPromise: Promise<FirebaseSdkModule> | null = null;

export function getCachedFirebase(): FirebaseSdkModule | null {
  return cachedFirebaseMod;
}

export function loadFirebase(): Promise<FirebaseSdkModule> {
  if (cachedFirebaseMod) return Promise.resolve(cachedFirebaseMod);
  if (!firebaseLoadPromise) {
    firebaseLoadPromise = import('../firebase').then((mod) => {
      cachedFirebaseMod = mod;
      return mod;
    });
  }
  return firebaseLoadPromise;
}
