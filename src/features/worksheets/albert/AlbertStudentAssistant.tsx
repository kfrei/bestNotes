import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import type { WorksheetBlockObject } from '../types';
import {
  ALBERT_AVATAR_URL,
  askAlbertTutorTurn,
  buildAlbertQuestionContext,
  type AlbertChatTurn,
} from './albertTutorService';
import { recordStudentAlbertActivity } from '../../teacherPortal/studentSessionStore';

export interface AlbertStudentAssistantProps {
  block: WorksheetBlockObject;
  stepNumber?: number;
  locale: 'el' | 'en';
  /** Summary of what the student has selected/entered so far (so Albert can diagnose misconceptions) */
  studentSelection?: string;
}

/**
 * Student-facing Albert ("Αλβέρτος") Guided-Inquiry Assistant.
 * - `helpMode === 'hint'`: Compact trigger button -> inline Warm Liquid Glass speech bubble.
 * - `helpMode === 'agent'`: Compact trigger button -> responsive Portal Bottom Sheet (mobile) /
 *   Floating Liquid Glass Drawer-Modal (desktop) so typing & reading work effortlessly on phones, iPads & laptops.
 */
export const AlbertStudentAssistant: React.FC<AlbertStudentAssistantProps> = ({
  block,
  stepNumber,
  locale,
  studentSelection,
}) => {
  const isEl = locale === 'el';
  const helpMode = block.helpMode || 'none';
  const maxTurns = block.albertMaxTurns === 10 ? 10 : 5;
  const [hintOpen, setHintOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<AlbertChatTurn[]>([]);
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, chatOpen]);

  if (helpMode === 'none') return null;

  const studentTurnsUsed = messages.filter((m) => m.role === 'student').length;
  const turnsLeft = Math.max(0, maxTurns - studentTurnsUsed);
  const questionSummary = buildAlbertQuestionContext(block, locale, studentSelection).prompt;

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending || turnsLeft <= 0) return;
    setErrorMsg(null);
    const nextHistory: AlbertChatTurn[] = [...messages, { role: 'student', text }];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);
    try {
      const res = await askAlbertTutorTurn({
        block,
        locale,
        history: messages,
        studentMessage: text,
        studentSelection,
      });
      const updatedTranscript: AlbertChatTurn[] = [
        ...nextHistory,
        { role: 'albert', text: res.reply },
      ];
      setMessages(updatedTranscript);
      setLevel(res.level);
      recordStudentAlbertActivity({
        blockId: block.id,
        stepNumber,
        blockTitle: block.title,
        blockKind: block.kind,
        transcript: updatedTranscript,
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (isEl
            ? 'Ο Αλβέρτος δεν μπόρεσε να απαντήσει. Δοκίμασε ξανά!'
            : 'Albert could not respond right now. Please try again!')
      );
    } finally {
      setIsSending(false);
    }
  };

  // --- MODE 1: STATIC GUIDING HINT ---
  if (helpMode === 'hint') {
    const hintBody =
      (block.hintText || '').trim() ||
      (isEl
        ? 'Ξαναδιάβασε προσεκτικά την εκφώνηση και σύνδεσέ την με το πείραμα της σελίδας!'
        : 'Re-read the question carefully and connect it with the experiment on this page!');

    return (
      <div className="mt-2 space-y-2" onPointerDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              setHintOpen((v) => {
                const next = !v;
                if (next) {
                  recordStudentAlbertActivity({
                    blockId: block.id,
                    stepNumber,
                    blockTitle: block.title,
                    blockKind: block.kind,
                    hintOpened: true,
                  });
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
              hintOpen
                ? 'bg-[#1b2a4a] border-[#1b2a4a] text-white shadow-xs'
                : 'bg-[#fdfbf7]/92 hover:bg-white border-[#c8bfb0] hover:border-[#234978] text-[#1b2a4a] shadow-2xs'
            }`}
          >
            <img
              src={ALBERT_AVATAR_URL}
              alt="Αλβέρτος"
              className="w-4.5 h-4.5 rounded-full object-cover border border-white/80 shrink-0"
            />
            <span>
              {hintOpen
                ? isEl
                  ? 'Κλείσιμο υπόδειξης'
                  : 'Hide hint'
                : isEl
                ? 'Ρώτα τον Αλβέρτο (Hint)'
                : 'Ask Albert (Hint)'}
            </span>
          </button>
        </div>

        {hintOpen && (
          <div
            style={{
              backgroundColor: 'rgba(253, 251, 247, 0.86)',
              backdropFilter: 'blur(24px) saturate(185%)',
              WebkitBackdropFilter: 'blur(24px) saturate(185%)',
            }}
            className="rounded-xl border border-[#b9c9dd] p-2.5 flex items-start gap-2.5 shadow-[0_8px_22px_-8px_rgba(27,42,74,0.18),inset_0_1px_0_rgba(255,255,255,0.95)]"
          >
            <img
              src={ALBERT_AVATAR_URL}
              alt="Αλβέρτος"
              className="w-9 h-9 rounded-full object-cover border-2 border-[#234978]/30 shrink-0 mt-0.5"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11.5px] font-extrabold text-[#1b2a4a]">
                  {isEl ? 'Αλβέρτος' : 'Albert'}
                </span>
                <span className="px-1.5 py-[1px] rounded-[5px] bg-[#e8eef6] text-[#234978] text-[9.5px] font-bold">
                  {isEl ? 'ΥΠΟΔΕΙΞΗ' : 'HINT'}
                </span>
              </div>
              <p className="text-[12px] text-[#26384f] leading-relaxed whitespace-pre-wrap">
                {hintBody}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- MODE 2: OPEN SOCRATIC AI AGENT (DESKTOP + MOBILE PORTAL SHEET) ---
  const starterChips = isEl
    ? [
        'Δώσε μου ένα μικρό στοιχείο για να ξεκινήσω',
        ...(studentSelection ? ['Γιατί μπορεί να είναι λάθος αυτό που διάλεξα;'] : []),
        'Βοήθησέ με να το σκεφτώ βήμα-βήμα',
      ]
    : [
        'Give me a small clue to get started',
        ...(studentSelection ? ['Why might my current choice be wrong?'] : []),
        'Help me think through this step-by-step',
      ];

  return (
    <div className="mt-2" onPointerDown={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#fdfbf7]/92 hover:bg-white border border-[#b9c9dd] hover:border-[#234978] text-[#1b2a4a] text-[11px] font-bold shadow-2xs transition cursor-pointer"
        >
          <img
            src={ALBERT_AVATAR_URL}
            alt="Αλβέρτος"
            className="w-5 h-5 rounded-full object-cover border border-[#234978]/30 shrink-0"
          />
          <span>{isEl ? 'Ρώτα τον Αλβέρτο AI' : 'Ask Albert AI'}</span>
          {studentTurnsUsed > 0 && (
            <span className="px-1.5 py-[1px] rounded-[5px] bg-[#e8eef6] text-[#234978] text-[9.5px] font-extrabold">
              {studentTurnsUsed}/{maxTurns}
            </span>
          )}
        </button>
      </div>

      {chatOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-ui-panel="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setChatOpen(false);
            }}
            style={{ zIndex: 100090 }}
            className="fixed inset-0 bg-[#1b2a4a]/35 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[84dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-white/90 ring-1 ring-[#cfc8ba]/85 shadow-[0_24px_60px_-14px_rgba(27,42,74,0.32),inset_0_1px_0_rgba(255,255,255,0.96)] overflow-hidden text-[#1b2a4a]"
              style={{
                backgroundColor: 'rgba(253, 251, 247, 0.90)',
                backdropFilter: 'blur(28px) saturate(190%)',
                WebkitBackdropFilter: 'blur(28px) saturate(190%)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }}
            >
              {/* Mobile drag-handle indicator */}
              <div className="sm:hidden flex justify-center pt-2 pb-0.5 bg-[#f7f5f0]/85">
                <span className="w-10 h-1 rounded-full bg-[#cfc8ba]" />
              </div>

              {/* Header */}
              <div className="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#f7f5f0]/85 border-b border-[#dfd8cb] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={ALBERT_AVATAR_URL}
                    alt="Αλβέρτος"
                    className="w-9 h-9 rounded-full object-cover border-2 border-[#234978]/30 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-extrabold text-[#1b2a4a] truncate">
                        {isEl ? 'Αλβέρτος · Επιστημονικός Βοηθός' : 'Albert · Science Tutor'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10.5px] font-semibold text-[#5c768d]">
                        {isEl
                          ? `Καθοδήγηση • Επίπεδο ${level}/3`
                          : `Guided Inquiry • Level ${level}/3`}
                      </span>
                      <span className="px-1.5 py-[1px] rounded-[5px] bg-[#e8f5ee] text-[#236b47] border border-[#9bcbb1] text-[9.5px] font-bold">
                        {isEl ? 'ΔΕΝ ΔΙΝΕΙ ΛΥΣΗ' : 'NO SPOILERS'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white text-[#5c768d] hover:text-[#1b2a4a] transition cursor-pointer shrink-0"
                  title={isEl ? 'Κλείσιμο' : 'Close'}
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Compact Question Reminder (keeps mobile students oriented) */}
              {questionSummary && (
                <div className="px-4 py-2 bg-[#f3efe7]/85 border-b border-[#e5dfd2] text-[11.5px] text-[#334155] shrink-0">
                  <span className="font-bold text-[#1b2a4a]">
                    {isEl ? 'Ερώτηση: ' : 'Question: '}
                  </span>
                  <span className="line-clamp-2">{questionSummary}</span>
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 min-h-[180px]">
                {/* Welcome message from Albert */}
                <div className="flex items-start gap-2">
                  <img
                    src={ALBERT_AVATAR_URL}
                    alt="Αλβέρτος"
                    className="w-6.5 h-6.5 rounded-full object-cover shrink-0 mt-0.5 border border-[#234978]/25"
                  />
                  <div className="px-3 py-2 rounded-xl bg-white/92 border border-[#dfd8cb] text-[12.5px] text-[#1b2a4a] leading-relaxed max-w-[88%]">
                    {isEl
                      ? 'Γεια σου! Είμαι ο Αλβέρτος. Δεν θα σου πω έτοιμη την απάντηση, αλλά θα τη βρούμε μαζί βήμα-βήμα. Τι σε δυσκολεύει σε αυτή την ερώτηση;'
                      : "Hi! I'm Albert. I won't give away the answer, but we'll discover it together step-by-step. What part is tricky for you?"}
                  </div>
                </div>

                {/* Quick Starter Chips (before first student message) */}
                {messages.length === 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-8">
                    {starterChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={isSending}
                        onClick={() => void sendMessage(chip)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#e8eef6]/90 hover:bg-[#dce6f3] border border-[#b9c9dd] text-[11.5px] font-bold text-[#1b2a4a] text-left transition cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {messages.map((m, idx) =>
                  m.role === 'student' ? (
                    <div key={idx} className="flex justify-end">
                      <div className="px-3 py-2 rounded-xl bg-[#1b2a4a] text-white text-[12.5px] leading-relaxed max-w-[85%] whitespace-pre-wrap">
                        {m.text}
                      </div>
                    </div>
                  ) : (
                    <div key={idx} className="flex items-start gap-2">
                      <img
                        src={ALBERT_AVATAR_URL}
                        alt="Αλβέρτος"
                        className="w-6.5 h-6.5 rounded-full object-cover shrink-0 mt-0.5 border border-[#234978]/25"
                      />
                      <div className="px-3 py-2 rounded-xl bg-white/95 border border-[#dfd8cb] text-[12.5px] text-[#1b2a4a] leading-relaxed max-w-[88%] whitespace-pre-wrap">
                        {m.text}
                      </div>
                    </div>
                  )
                )}

                {isSending && (
                  <div className="flex items-start gap-2">
                    <img
                      src={ALBERT_AVATAR_URL}
                      alt="Αλβέρτος"
                      className="w-6.5 h-6.5 rounded-full object-cover shrink-0 mt-0.5 border border-[#234978]/25"
                    />
                    <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 border border-[#dfd8cb] text-[12px] text-[#5c768d]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#234978]" />
                      <span>{isEl ? 'Ο Αλβέρτος σκέφτεται…' : 'Albert is thinking…'}</span>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11.5px] text-rose-700 font-semibold">
                    {errorMsg}
                  </div>
                )}

                <div ref={listEndRef} />
              </div>

              {/* Input Footer (16px font on mobile prevents iOS Safari auto-zoom) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="px-3 py-2.5 bg-[#f7f5f0]/90 border-t border-[#dfd8cb] shrink-0 space-y-1.5"
              >
                {turnsLeft <= 0 ? (
                  <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#4a6278] px-1">
                    <span>
                      {isEl
                        ? `Ολοκλήρωσες τα ${maxTurns} βήματα καθοδήγησης! Δοκίμασε τώρα την απάντησή σου.`
                        : `You completed all ${maxTurns} guided steps! Try choosing your answer now.`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setChatOpen(false)}
                      className="px-2.5 py-1 rounded-lg bg-[#1b2a4a] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {isEl ? 'Πίσω στην ερώτηση' : 'Back to question'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={input}
                        disabled={isSending}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={
                          isEl
                            ? 'Ρώτα τον Αλβέρτο π.χ. «Πώς συνδέονται αυτά;»'
                            : 'Ask Albert e.g. "How are these related?"'
                        }
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white border border-[#cfc8ba] focus:border-[#234978] text-[16px] sm:text-[13px] text-[#1b2a4a] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSending || !input.trim()}
                        className="p-2.5 sm:px-3 sm:py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                        title={isEl ? 'Αποστολή' : 'Send'}
                      >
                        <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        <span className="hidden sm:inline">{isEl ? 'Αποστολή' : 'Send'}</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#5c768d] px-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-[#234978]" />
                        {isEl ? 'Καθοδηγούμενη διερεύνηση STEM' : 'STEM Guided Inquiry'}
                      </span>
                      <span>
                        {isEl
                          ? `Απομένουν ${turnsLeft}/${maxTurns} ερωτήσεις`
                          : `${turnsLeft}/${maxTurns} questions left`}
                      </span>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
