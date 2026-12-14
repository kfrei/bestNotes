/**
 * Ultra-thin lazy loader hook: dynamically imports the native iPadOS bridge
 * ONLY when running inside the Capacitor iPadOS WebView (0 bytes in Web critical bundle).
 */

import { useEffect, useRef } from 'react';
import type { IpadNativeBridgeContext } from './attachIpadNativeBridge';

export type UseIpadNativeBridgeParams = IpadNativeBridgeContext;

export function useIpadNativeBridge(params: UseIpadNativeBridgeParams): void {
  const ctxRef = useRef(params);
  ctxRef.current = params;

  useEffect(() => {
    const mh = (window as any)?.webkit?.messageHandlers;
    if (!mh?.explainboardsNative && !mh?.explainboardsHdmiReceiver) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void import('./attachIpadNativeBridge').then(({ attachIpadNativeBridge }) => {
      if (!cancelled) cleanup = attachIpadNativeBridge(ctxRef);
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [params.isCleanProjectorMode]);

  useEffect(() => {
    (window as any).__bnSetHdmiViewMode?.(params.viewMode);
  }, [params.viewMode]);

  useEffect(() => {
    if (params.isAuthResolved) {
      (window as any).__ebFlushQueuedExternalFile?.();
    }
  }, [params.isAuthResolved]);
}
