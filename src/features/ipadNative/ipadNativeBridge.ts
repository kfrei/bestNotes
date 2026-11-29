/**
 * Native iPadOS (Capacitor + Swift WKScriptMessageHandler) bridge utilities.
 * Safely no-ops in standard Web / Safari / Desktop browsers (zero web overhead).
 */

interface WebKitMessageHandler {
  postMessage: (message: unknown) => void;
}

interface ExplainBoardsWebKitWindow extends Window {
  webkit?: {
    messageHandlers?: {
      explainboardsNative?: WebKitMessageHandler;
      explainboardsHdmiReceiver?: WebKitMessageHandler;
    };
  };
  __explainboardsReceiveNativeHdmi?: (data: any) => void;
}

function getWebKitWindow(): ExplainBoardsWebKitWindow | null {
  if (typeof window === 'undefined') return null;
  return window as ExplainBoardsWebKitWindow;
}

export function isNativeIpadApp(): boolean {
  const w = getWebKitWindow();
  return Boolean(
    w?.webkit?.messageHandlers?.explainboardsNative ||
      w?.webkit?.messageHandlers?.explainboardsHdmiReceiver
  );
}

export function isNativeHdmiReceiver(): boolean {
  const w = getWebKitWindow();
  return Boolean(w?.webkit?.messageHandlers?.explainboardsHdmiReceiver);
}

export function sendNativeHaptic(style: 'light' | 'medium' | 'selection' = 'light'): void {
  try {
    getWebKitWindow()?.webkit?.messageHandlers?.explainboardsNative?.postMessage({
      type: 'haptic',
      style,
    });
  } catch {
    // ignore outside native iPad container
  }
}

export function sendNativeHdmiSync(payload: unknown): void {
  if (!payload) return;
  try {
    const handler = getWebKitWindow()?.webkit?.messageHandlers?.explainboardsNative;
    if (!handler) return;
    handler.postMessage({
      type: 'hdmi-sync',
      json: JSON.stringify(payload),
    });
  } catch {
    // ignore serialization or bridge errors
  }
}

export function queryNativeHdmiStatus(): void {
  try {
    getWebKitWindow()?.webkit?.messageHandlers?.explainboardsNative?.postMessage({
      type: 'hdmi-query',
    });
  } catch {
    // ignore
  }
}

export function notifyNativeHdmiReceiverReady(): void {
  try {
    getWebKitWindow()?.webkit?.messageHandlers?.explainboardsHdmiReceiver?.postMessage({
      type: 'hdmi-receiver-ready',
    });
  } catch {
    // ignore
  }
}
