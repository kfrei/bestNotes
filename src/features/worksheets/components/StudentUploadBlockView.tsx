import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Mic,
  Pencil,
  PenTool,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { StudentUploadWorksheetBlock } from '../types';
import { resolveWorksheetFontStyle } from './WorksheetTypographyPopover';
import { playWorksheetCorrectChime } from '../worksheetAudioFeedback';
import { setWorksheetBlockStatus } from '../worksheetIndexUtils';
import { AutoGrowTextarea } from './AutoGrowTextarea';
import { StudentMiniSketchPad, StudentVoiceRecorder } from './StudentVoiceAndSketchInputs';

export interface StudentUploadResponseState {
  text: string;
  link: string;
  imageDataUrl?: string;
  fileName?: string;
  fileSizeKb?: number;
  audioUrl?: string;
  audioDurationSec?: number;
  sketchDataUrl?: string;
  submitted: boolean;
}

/** Compress uploaded/captured photo on-device (max 1400px, JPEG 0.78) to keep storage tiny */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Decode failed'));
      img.onload = () => {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export interface StudentUploadBlockViewProps {
  block: StudentUploadWorksheetBlock;
  locale: 'el' | 'en';
  isStudentMode: boolean;
  onUpdateBlock: (next: StudentUploadWorksheetBlock, recordUndo: boolean) => void;
}

export const StudentUploadBlockView: React.FC<StudentUploadBlockViewProps> = ({
  block,
  locale,
  isStudentMode,
  onUpdateBlock,
}) => {
  const isEl = locale === 'el';
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [response, setResponse] = useState<StudentUploadResponseState>({
    text: '',
    link: '',
    submitted: false,
  });
  const allowVoice = block.allowVoice !== false;
  const allowSketch = block.allowSketch !== false;
  const [activeTab, setActiveTab] = useState<'none' | 'text' | 'link' | 'voice' | 'sketch'>(() =>
    block.allowText ? 'text' : block.allowLink ? 'link' : 'none'
  );
  const [isDragOver, setIsDragOver] = useState(false);

  const isHandFont =
    block.fontFamily && block.fontFamily !== 'sans' && block.fontFamily !== 'neohellenic';
  const promptStyle: React.CSSProperties = {
    ...resolveWorksheetFontStyle(block.fontFamily, block.isBold !== false),
    color: block.titleColor || '#1b2a4a',
  };
  const bodyFontStyle = resolveWorksheetFontStyle(block.fontFamily, false);

  const handleIncomingFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (file.type.startsWith('image/')) {
      try {
        const compressed = await compressImageFile(file);
        setResponse((prev) => ({
          ...prev,
          imageDataUrl: compressed,
          fileName: file.name,
          fileSizeKb: Math.max(1, Math.round((compressed.length * 3) / 4 / 1024)),
          submitted: false,
        }));
      } catch {
        // ignore decode error
      }
    } else {
      setResponse((prev) => ({
        ...prev,
        imageDataUrl: undefined,
        fileName: file.name,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
        submitted: false,
      }));
    }
  };

  const hasAnyContent = Boolean(
    response.text.trim() ||
      response.link.trim() ||
      response.imageDataUrl ||
      response.fileName ||
      response.audioUrl ||
      response.sketchDataUrl
  );

  if (!isStudentMode) {
    const toggles: Array<{
      key: 'allowCamera' | 'allowFile' | 'allowText' | 'allowLink' | 'allowVoice' | 'allowSketch';
      active: boolean;
      icon: React.ReactNode;
      label: string;
    }> = [
      { key: 'allowCamera', active: block.allowCamera, icon: <Camera className="w-3 h-3" />, label: isEl ? 'Κάμερα / Scan' : 'Camera / Scan' },
      { key: 'allowFile', active: block.allowFile, icon: <ImagePlus className="w-3 h-3" />, label: isEl ? 'Φωτό / PDF' : 'Photo / PDF' },
      { key: 'allowText', active: block.allowText, icon: <Type className="w-3 h-3" />, label: isEl ? 'Κείμενο' : 'Text' },
      { key: 'allowLink', active: block.allowLink, icon: <Link2 className="w-3 h-3" />, label: 'Link' },
      { key: 'allowVoice', active: allowVoice, icon: <Mic className="w-3 h-3" />, label: isEl ? 'Φωνή (60")' : 'Voice (60s)' },
      { key: 'allowSketch', active: allowSketch, icon: <PenTool className="w-3 h-3" />, label: isEl ? 'Χειρόγραφο' : 'Sketch' },
    ];

    return (
      <div className="space-y-2" style={bodyFontStyle}>
        <div className="group/ed relative">
          <AutoGrowTextarea
            value={block.prompt}
            onChange={(e) => onUpdateBlock({ ...block, prompt: e.target.value }, false)}
            placeholder={
              isEl
                ? 'Οδηγία προς μαθητή (π.χ. Ανέβασε φωτογραφία της λύσης σου)...'
                : 'Instructions for student (e.g. Upload a photo of your work)...'
            }
            style={promptStyle}
            className={`block w-full pl-2 pr-6 py-1 rounded-md bg-[#fdfbf7]/85 border border-[#cfc8ba] ${
              isHandFont ? 'text-[15px]' : 'text-xs'
            } hover:border-[#4a6278]/70 focus:outline-none focus:border-[#234978] transition-colors`}
          />
          <Pencil className="w-3 h-3 text-[#5c768d] absolute right-2 top-2 opacity-0 group-hover/ed:opacity-80 group-focus-within/ed:opacity-80 transition-opacity pointer-events-none" />
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
          <span className="text-[#5c768d] font-bold mr-0.5">
            {isEl ? 'Επιτρέπονται:' : 'Allowed:'}
          </span>
          {toggles.map((t) => {
            const active = t.active;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onUpdateBlock({ ...block, [t.key]: !active }, true)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#dfe7ef]/90 border-[#a9bac9] text-[#1b2a4a]'
                    : 'bg-[#fdfbf7]/65 border-[#cfc8ba] text-[#5c768d]/70 line-through'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-dashed border-[#a9bac9] bg-[#fdfbf7]/55 px-3 py-2.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-[#5c768d]">
          <Upload className="w-3.5 h-3.5 text-[#4a6278]" />
          <span>
            {isEl
              ? 'Εδώ ο μαθητής ανεβάζει φωτό, σάρωση, κείμενο ή link (δοκίμασέ το από «Μαθητής»)'
              : 'Students upload photo, scan, text, or link here (test in "Student" mode)'}
          </span>
        </div>
      </div>
    );
  }

  // --- STUDENT MODE ---
  const normalizedLink =
    response.link.trim() && !/^https?:\/\//i.test(response.link.trim())
      ? `https://${response.link.trim()}`
      : response.link.trim();

  return (
    <div
      className="space-y-2"
      style={bodyFontStyle}
      onDragOver={(e) => {
        if (!block.allowFile && !block.allowCamera) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleIncomingFile(f);
      }}
      onPaste={(e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const f = items[i].getAsFile();
            if (f) {
              e.preventDefault();
              void handleIncomingFile(f);
              break;
            }
          }
        }
      }}
    >
      {/* Hidden native inputs for Camera Scan & File Import */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleIncomingFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={(e) => {
          void handleIncomingFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {block.prompt && (
        <div
          style={promptStyle}
          className={`${isHandFont ? 'text-[16px]' : 'text-[13px]'} whitespace-normal break-words`}
        >
          {block.prompt}
        </div>
      )}

      {/* Action Buttons Row */}
      <div
        className={`rounded-lg border border-dashed p-2 space-y-2 transition-colors ${
          isDragOver
            ? 'border-[#234978] bg-[#dfe7ef]/45'
            : response.submitted
            ? 'border-[#236b47] bg-[#e8f5ee]/45'
            : 'border-[#a9bac9] bg-[#fdfbf7]/65'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {block.allowCamera && (
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white font-bold transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isEl ? 'Κάμερα / Scan' : 'Camera / Scan'}</span>
            </button>
          )}
          {block.allowFile && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fdfbf7] hover:bg-white border border-[#b9c4ce] text-[#1b2a4a] font-bold transition cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#4a6278]" />
              <span>{isEl ? 'Φωτό / PDF' : 'Photo / PDF'}</span>
            </button>
          )}
          {block.allowText && (
            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'text' ? 'none' : 'text'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                activeTab === 'text'
                  ? 'bg-[#dfe7ef] border-[#4a6278] text-[#1b2a4a]'
                  : 'bg-[#fdfbf7] hover:bg-white border-[#cfc8ba] text-[#4a6278]'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{isEl ? 'Κείμενο' : 'Text'}</span>
            </button>
          )}
          {block.allowLink && (
            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'link' ? 'none' : 'link'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                activeTab === 'link'
                  ? 'bg-[#dfe7ef] border-[#4a6278] text-[#1b2a4a]'
                  : 'bg-[#fdfbf7] hover:bg-white border-[#cfc8ba] text-[#4a6278]'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Link</span>
            </button>
          )}
          {allowVoice && (
            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'voice' ? 'none' : 'voice'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                activeTab === 'voice' || response.audioUrl
                  ? 'bg-[#dfe7ef] border-[#4a6278] text-[#1b2a4a]'
                  : 'bg-[#fdfbf7] hover:bg-white border-[#cfc8ba] text-[#4a6278]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{isEl ? 'Φωνή' : 'Voice'}</span>
            </button>
          )}
          {allowSketch && (
            <button
              type="button"
              onClick={() => setActiveTab((t) => (t === 'sketch' ? 'none' : 'sketch'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                activeTab === 'sketch' || response.sketchDataUrl
                  ? 'bg-[#dfe7ef] border-[#4a6278] text-[#1b2a4a]'
                  : 'bg-[#fdfbf7] hover:bg-white border-[#cfc8ba] text-[#4a6278]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isEl ? 'Χειρόγραφο' : 'Sketch'}</span>
            </button>
          )}
        </div>

        {/* Uploaded / Scanned Image or PDF Preview */}
        {response.imageDataUrl && (
          <div className="relative rounded-lg overflow-hidden border border-[#cfc8ba] bg-white/80">
            <img
              src={response.imageDataUrl}
              alt={response.fileName || 'Upload'}
              className="w-full max-h-[200px] object-contain bg-[#fdfbf7]"
            />
            <div className="flex items-center justify-between px-2 py-1 bg-[#fdfbf7]/90 border-t border-[#dfd8cb] text-[10px] text-[#5c768d]">
              <span className="truncate font-semibold">
                {response.fileName || (isEl ? 'Φωτογραφία' : 'Photo')}
                {response.fileSizeKb ? ` (${response.fileSizeKb} KB)` : ''}
              </span>
              <button
                type="button"
                onClick={() =>
                  setResponse((prev) => ({
                    ...prev,
                    imageDataUrl: undefined,
                    fileName: undefined,
                    fileSizeKb: undefined,
                    submitted: false,
                  }))
                }
                className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer"
                title={isEl ? 'Αφαίρεση εικόνας' : 'Remove image'}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {!response.imageDataUrl && response.fileName && (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-white/85 border border-[#cfc8ba] text-xs text-[#1b2a4a]">
            <span className="flex items-center gap-1.5 min-w-0 font-semibold">
              <FileText className="w-3.5 h-3.5 text-[#4a6278] shrink-0" />
              <span className="truncate">{response.fileName}</span>
              {response.fileSizeKb && (
                <span className="text-[10px] text-[#5c768d] shrink-0">({response.fileSizeKb} KB)</span>
              )}
            </span>
            <button
              type="button"
              onClick={() =>
                setResponse((prev) => ({ ...prev, fileName: undefined, fileSizeKb: undefined, submitted: false }))
              }
              className="text-[#5c768d] hover:text-[#7f1d2d] cursor-pointer shrink-0"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Open Text Input */}
        {block.allowText && (activeTab === 'text' || response.text.trim().length > 0) && (
          <textarea
            rows={2}
            value={response.text}
            onChange={(e) => setResponse((prev) => ({ ...prev, text: e.target.value, submitted: false }))}
            placeholder={isEl ? 'Γράψε την απάντησή σου εδώ...' : 'Write your answer here...'}
            className="w-full px-2 py-1.5 rounded-md bg-white/90 border border-[#cfc8ba] text-xs font-medium text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
          />
        )}

        {/* Link Paste Input + Preview */}
        {block.allowLink && (activeTab === 'link' || response.link.trim().length > 0) && (
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              value={response.link}
              onChange={(e) => setResponse((prev) => ({ ...prev, link: e.target.value, submitted: false }))}
              placeholder={isEl ? 'Επικόλληση συνδέσμου (https://...)' : 'Paste link (https://...)'}
              className="flex-1 min-w-0 px-2 py-1 rounded-md bg-white/90 border border-[#cfc8ba] text-xs text-[#1b2a4a] focus:outline-none focus:border-[#234978]"
            />
            {normalizedLink && (
              <a
                href={normalizedLink}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-md bg-[#dfe7ef] text-[#1b2a4a] hover:bg-[#cddbe8] transition shrink-0"
                title={isEl ? 'Άνοιγμα συνδέσμου' : 'Open link'}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Voice Recording (up to 60s) */}
        {allowVoice && (activeTab === 'voice' || Boolean(response.audioUrl)) && (
          <StudentVoiceRecorder
            locale={locale}
            audioUrl={response.audioUrl}
            durationSec={response.audioDurationSec}
            onRecorded={(url, dur) =>
              setResponse((prev) => ({
                ...prev,
                audioUrl: url,
                audioDurationSec: dur,
                submitted: false,
              }))
            }
            onClear={() => {
              if (response.audioUrl) URL.revokeObjectURL(response.audioUrl);
              setResponse((prev) => ({
                ...prev,
                audioUrl: undefined,
                audioDurationSec: undefined,
                submitted: false,
              }));
            }}
          />
        )}

        {/* Mini Handwriting / Sketch Pad (Apple Pencil / touch / mouse) */}
        {allowSketch && (activeTab === 'sketch' || Boolean(response.sketchDataUrl)) && (
          <StudentMiniSketchPad
            locale={locale}
            onChangeSketchDataUrl={(dataUrl) =>
              setResponse((prev) => ({
                ...prev,
                sketchDataUrl: dataUrl,
                submitted: false,
              }))
            }
          />
        )}
      </div>

      {/* Student Submit Bar */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[10.5px] font-semibold text-[#5c768d]">
          {response.submitted ? (
            <span className="inline-flex items-center gap-1 text-[#236b47] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isEl ? 'Καταχωρήθηκε η απάντηση!' : 'Response recorded!'}
            </span>
          ) : (
            isEl ? 'Υποστηρίζει και Ctrl+V επικόλληση εικόνας' : 'Also supports Ctrl+V image paste'
          )}
        </span>
        <button
          type="button"
          disabled={!hasAnyContent}
          onClick={() => {
            setResponse((prev) => ({ ...prev, submitted: true }));
            setWorksheetBlockStatus(block.id, 'correct');
            playWorksheetCorrectChime();
          }}
          className="px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-40 text-white text-[11px] font-bold transition cursor-pointer disabled:cursor-not-allowed"
        >
          {isEl ? '✓ Υποβολή' : '✓ Submit'}
        </button>
      </div>
    </div>
  );
};
