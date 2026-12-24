import type { EmbeddedSimBlock } from '../../types/note';

const STORAGE_KEY = 'eb_embedded_sim_clipboard_v1';
const CHANGE_EVENT = 'eb-embedded-sim-clipboard-change';

export interface EmbeddedSimClipboardEntry {
  simId: string;
  width: number;
  height: number;
  mode: 'cut' | 'copy';
  copiedAt: number;
}

let memoryClipboard: EmbeddedSimClipboardEntry | null = null;

export function getEmbeddedSimClipboard(): EmbeddedSimClipboardEntry | null {
  if (memoryClipboard) return memoryClipboard;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmbeddedSimClipboardEntry;
    if (parsed && typeof parsed.simId === 'string') {
      memoryClipboard = parsed;
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setEmbeddedSimClipboard(block: EmbeddedSimBlock, mode: 'cut' | 'copy'): void {
  const entry: EmbeddedSimClipboardEntry = {
    simId: block.simId,
    width: block.width,
    height: block.height,
    mode,
    copiedAt: Date.now(),
  };
  memoryClipboard = entry;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function clearEmbeddedSimClipboard(): void {
  memoryClipboard = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function subscribeEmbeddedSimClipboard(cb: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}
