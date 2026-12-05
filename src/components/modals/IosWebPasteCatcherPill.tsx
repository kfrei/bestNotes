import React, { useEffect, useRef } from 'react';
import { ClipboardPaste, X } from 'lucide-react';

interface IosWebPasteCatcherPillProps {
  open: boolean;
  onClose: () => void;
  onInsertImage: (dataUrl: string) => void;
  onInsertText: (text: string) => void;
}

function decodeHtmlUrl(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * Native iPadOS Chrome / Safari Home Screen PWA Paste Catcher.
 *
 * On iPadOS Chrome (WKWebView) and Safari standalone PWA, `navigator.clipboard.read()`
 * is frequently blocked or returns empty without showing the iOS Paste callout.
 * A focused `contentEditable` surface ALWAYS triggers the native iOS "Paste" callout
 * and delivers full `clipboardData` (image blobs, files, HTML <img>, or direct DOM <img>).
 */
export const IosWebPasteCatcherPill: React.FC<IosWebPasteCatcherPillProps> = ({
  open,
  onClose,
  onInsertImage,
  onInsertText,
}) => {
  const editableRef = useRef<HTMLDivElement | null>(null);
  const handledRef = useRef<boolean>(false);

  useEffect(() => {
    if (!open) {
      handledRef.current = false;
      return;
    }
    handledRef.current = false;
    const t = window.setTimeout(() => {
      const el = editableRef.current;
      if (!el) return;
      el.innerHTML = '';
      try {
        el.focus({ preventScroll: true });
      } catch {
        el.focus();
      }
    }, 30);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;

  const extractFromDomFallback = () => {
    const el = editableRef.current;
    if (!el || handledRef.current) return;
    const imgEl = el.querySelector('img');
    if (imgEl && imgEl.src) {
      handledRef.current = true;
      const src = decodeHtmlUrl(imgEl.src);
      el.innerHTML = '';
      onInsertImage(src);
      onClose();
      return;
    }
    const txt = (el.innerText || el.textContent || '').trim();
    if (txt) {
      handledRef.current = true;
      el.innerHTML = '';
      onInsertText(txt);
      onClose();
    }
  };

  const handleNativePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (handledRef.current) return;
    const cd = e.clipboardData;

    // 1. Direct image blob from clipboardData.items
    if (cd?.items) {
      for (let i = 0; i < cd.items.length; i++) {
        const item = cd.items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handledRef.current = true;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onInsertImage(reader.result);
              }
              onClose();
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }
    }

    // 2. Image files from clipboardData.files
    if (cd?.files && cd.files.length > 0) {
      for (let i = 0; i < cd.files.length; i++) {
        const file = cd.files[i];
        if (file.type && file.type.startsWith('image/')) {
          e.preventDefault();
          handledRef.current = true;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              onInsertImage(reader.result);
            }
            onClose();
          };
          reader.readAsDataURL(file);
          return;
        }
      }
    }

    // 3. HTML <img src="..."> (common when copying images from Chrome/Safari web pages on iPad)
    const htmlData = cd?.getData('text/html') || '';
    if (htmlData) {
      const match = htmlData.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (match && match[1]) {
        const src = decodeHtmlUrl(match[1]);
        if (/^(?:data:image\/|https?:\/\/|blob:)/i.test(src)) {
          e.preventDefault();
          handledRef.current = true;
          onInsertImage(src);
          onClose();
          return;
        }
      }
    }

    // 4. Plain text or image URL
    const plain = (cd?.getData('text/plain') || '').trim();
    if (plain) {
      e.preventDefault();
      handledRef.current = true;
      onInsertText(plain);
      onClose();
      return;
    }

    // 5. Fallback: let iOS WebKit insert pasted <img> directly into contentEditable DOM and harvest it
    window.setTimeout(extractFromDomFallback, 40);
  };

  return (
    <div
      className="fixed top-[104px] left-1/2 -translate-x-1/2 z-[120] w-[min(92vw,360px)] rounded-2xl bg-[#fdfbf7]/92 backdrop-blur-2xl border border-white/85 shadow-[0_12px_36px_-10px_rgba(27,42,74,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] p-3"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#1b2a4a]">
          <ClipboardPaste className="w-3.5 h-3.5 text-[#234978]" />
          <span>Επικόλληση από Πρόχειρο (iPad)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-[#64748b] hover:bg-[#ece7dc] hover:text-[#1b2a4a] transition cursor-pointer"
          aria-label="Κλείσιμο"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div
        ref={editableRef}
        contentEditable
        suppressContentEditableWarning
        data-ios-paste-catcher="true"
        onPaste={handleNativePaste}
        onInput={() => {
          window.setTimeout(extractFromDomFallback, 20);
        }}
        className="min-h-[46px] max-h-[90px] overflow-hidden rounded-xl border-2 border-dashed border-[#234978]/45 bg-white/80 px-3 py-2.5 text-[13px] font-medium text-[#1b2a4a] outline-none focus:border-[#234978] focus:bg-white select-text"
        style={{ WebkitUserSelect: 'text', userSelect: 'text' }}
      />
      <p className="mt-1.5 text-[11px] text-[#5c5346] leading-snug">
        Πάτα μέσα στο πλαίσιο και επίλεξε <strong>«Επικόλληση» (Paste)</strong> από το μενού του iPad.
      </p>
    </div>
  );
};
