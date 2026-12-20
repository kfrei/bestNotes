import React, { useRef } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { RichMediaWorksheetBlock } from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';
import { AutoGrowTextarea } from './AutoGrowTextarea';

export interface RichMediaBlockViewProps {
  block: RichMediaWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  onUpdateBlock: (next: RichMediaWorksheetBlock, recordUndo: boolean) => void;
}

async function compressImageFileToDataUrl(file: File, maxDim = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || 800;
        const nh = img.naturalHeight || 600;
        const scale = Math.min(1, maxDim / Math.max(nw, nh));
        const cw = Math.max(1, Math.round(nw * scale));
        const ch = Math.max(1, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.85));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const RichMediaBlockView: React.FC<RichMediaBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  onUpdateBlock,
}) => {
  const isEl = locale === 'el';
  const fontStyle = resolveWorksheetFontStyle(block.fontFamily, block.isBold ?? false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImagePicked = async (file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onUpdateBlock({ ...block, imageDataUrl: dataUrl }, true);
    } catch {
      // ignore
    }
  };

  const stopDrag = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation();

  if (isStudentMode) {
    return (
      <div className="space-y-2.5" style={fontStyle}>
        {block.bodyText?.trim() && (
          <div className="text-[13.5px] leading-relaxed text-[#1b2a4a] whitespace-pre-wrap">
            {block.bodyText}
          </div>
        )}
        {block.imageDataUrl && (
          <figure className="space-y-1">
            <img
              src={block.imageDataUrl}
              alt={block.imageCaption || block.title || 'Εικόνα'}
              className="w-full max-h-[360px] object-contain rounded-lg border border-[#dfd8cb] bg-white"
            />
            {block.imageCaption?.trim() && (
              <figcaption className="text-[11px] text-[#5c768d] text-center">
                {block.imageCaption}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    );
  }

  return (
    <div onPointerDown={stopDrag} className="space-y-2.5" style={fontStyle}>
      <AutoGrowTextarea
        value={block.bodyText || ''}
        onChange={(e) => onUpdateBlock({ ...block, bodyText: e.target.value }, false)}
        onBlur={() => onUpdateBlock({ ...block }, true)}
        placeholder={
          isEl
            ? 'Γράψε κείμενο θεωρίας, εκφώνηση ή οδηγίες για τον μαθητή...'
            : 'Write theory text, prompt, or instructions for the student...'
        }
        className="w-full px-3 py-2 rounded-lg border border-[#dfd8cb] bg-white/95 text-[13px] leading-relaxed text-[#1b2a4a] focus:outline-none focus:border-[#234978] resize-none"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleImagePicked(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {block.imageDataUrl ? (
        <div className="space-y-1.5">
          <div className="relative group rounded-lg overflow-hidden border border-[#dfd8cb] bg-white">
            <img
              src={block.imageDataUrl}
              alt={block.imageCaption || 'Εικόνα'}
              className="w-full max-h-[280px] object-contain"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-90 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 rounded-md bg-white/95 border border-[#dfd8cb] text-[10.5px] font-bold text-[#1b2a4a] hover:bg-[#f7f5f0] shadow-xs cursor-pointer"
              >
                {isEl ? 'Αλλαγή' : 'Replace'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateBlock({ ...block, imageDataUrl: undefined, imageCaption: undefined }, true)
                }
                title={isEl ? 'Αφαίρεση εικόνας' : 'Remove image'}
                className="p-1 rounded-md bg-white/95 border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <input
            type="text"
            value={block.imageCaption || ''}
            onChange={(e) => onUpdateBlock({ ...block, imageCaption: e.target.value }, false)}
            onBlur={() => onUpdateBlock({ ...block }, true)}
            placeholder={isEl ? 'Προαιρετική λεζάντα εικόνας...' : 'Optional image caption...'}
            className="w-full px-2.5 py-1 rounded-md border border-[#e5dfd3] bg-[#faf8f4] text-[11px] text-[#475569] focus:outline-none focus:border-[#234978]"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#c8d6e5] bg-[#f7f5f0]/75 hover:bg-white hover:border-[#234978] text-[11.5px] font-bold text-[#234978] transition cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{isEl ? 'Προσθήκη Εικόνας (προαιρετικό)' : 'Add Image (optional)'}</span>
        </button>
      )}
    </div>
  );
};
