---
trigger: always_on
description: Permanent project rules, deploy workflow, architecture invariants, and preferences for BestNotes / ExplainBoards.
---

# BestNotes / ExplainBoards — Permanent Project Rules

## 1. Communication
- Keep responses concise in **Greek**, formatted in GitHub-style Markdown with clickable `file://` links to referenced files/lines.

## 2. Build, Dual-Remote Git Push & Single-Site Hosting Deploy
- Always verify with `npm run build` (`tsc -b && vite build`) — and `npm --prefix functions run build` whenever `functions/` changes — before committing.
- **Auto Commit & Dual-Remote Push (No Asking):** Whenever completing any code change, feature addition, fix, or improvement, **automatically** run build verification, stage the modified files explicitly (`git add <files>`; never blind `git add -A`), commit, and push to **BOTH** GitHub remotes without asking the user at the end:
  - `git push origin main` (`https://github.com/kfrei/bestNotes.git`)
  - `git push explainboards main` (`git@github-freiderikosk:freiderikosk/explainboards.git`)
- **Deploy Firebase Hosting ONLY to `explainboards`** (`https://explainboards.web.app`):
  ```bash
  FIREBASE_HOSTING_UPLOAD_CONCURRENCY=4 /usr/local/bin/firebase deploy --only hosting:explainboards
  ```
  *(Do NOT clone to `mybestnotes` or `bestnotes-2026` — `mybestnotes` was deleted and `bestnotes-2026` is intentionally disabled to stay under the 10 GB free tier.)*

## 3. Documentation & Indexing Rule
- Whenever asked to update documentation or codebase indexing, **ALWAYS update `README.md` FIRST** (it is the GitHub repo homepage), alongside `CODEBASE_INDEX.md` and `docs/CODEBASE_INDEX.md` (plus `SHORTCUTS.md` / `docs/SIMULATIONS_GUIDE.md` / `docs/VIDEO_CREATION_GUIDE.md` when relevant).

## 4. Undo-First Guarantee
- Every feature that adds, modifies, merges, slices, or deletes strokes, shapes, images, texts, or `angleMarks` **MUST** support 100% 1-click Undo: always reset `suppressNextUndoRecordRef.current = false` before `updateActivePage(..., true)` (or explicitly push an Undo snapshot).

## 5. UI Consistency, Zero-Slowdown & Fluidity Invariants
- **Visual UI Options First (Πάντα Εικόνες / Προεπισκοπήσεις για Επιλογές UI):** Whenever proposing UI/design alternatives (titles, buttons, badges, cards, panels, layouts, colors), **ALWAYS** show visual previews/images (inline `<agent-embed>` HTML/Canvas mockup in the app's exact Warm Studio paper/colors or generated image) so the user can visually compare and choose before code changes are made.
- **UI & Two-Tier Liquid Glass Consistency (Πρότυπο για Όλα τα Μενού & Μπάρες):** Every new button, modal, dropdown, floating bar, contextual sub-bar, or panel MUST follow the BestNotes / ExplainBoards **Two-Tier Warm Liquid Glass** design language so the paper/canvas glides softly blurred underneath:
  - **Outer floating bars / strips (empty areas without buttons):** airy translucent glass (`bg-[#f7f5f0]/38` or `bg-[#f1f3f6]/45`, `backdrop-blur-xl backdrop-saturate-180`, `border-white/60`, subtle shadow `shadow-[0_6px_22px_-8px_rgba(27,42,74,0.10)]`) floating over the canvas (`h-0 overflow-visible` where applicable) so content passes underneath.
  - **Inner button capsules / pills / popovers / modals (where controls sit):** soft frosted warm glass (`ipados-liquid-glass`, `bg-[#fdfbf7]/68` for toolbar pills up to `bg-[#fdfbf7]/85`–`/90` for dense modals, `backdrop-blur-md` / `backdrop-blur-2xl`, `border-white/85` / soft `#dfd8cb` borders, subtle inner top highlight `inset_0_1px_0_rgba(255,255,255,0.92)`), deep navy accents (`#1b2a4a` / `#234978`), crisp monochrome icons, matching button sizes/radii with adjacent controls, and clean Greek labels (**ALWAYS strip Greek accents/tonos whenever rendering ALL-CAPS Greek text**, e.g. `ΚΥΚΛΩΜΑ`, never `ΚΎΚΛΩΜΑ`).
- **Uniform Lightly-Rounded Rectangular Corners (No Ellipse/Pill Shapes):** All new icons, buttons, badges, and tags MUST use consistent lightly-rounded rectangular corners matching the app menus — **`rounded-[5px]` / `rounded-md`** for compact tags & badges and **`rounded-lg`** for toolbar/menu buttons & icon tiles (and `rounded-xl`/`rounded-2xl` only for larger panels/modals/cards). **NEVER use `rounded-full` (ellipse/pill shape)** on text buttons, icon buttons, or tags (reserve `rounded-full` strictly for 1:1 circular dots, avatars, or radial play circles).
- **Bottom Scroll Clearance & Pull-to-Add-Page Magnet Invariant:** Whenever `workspaceRef` top padding (`pt-[98px]` in `src/App.tsx` for the floating Liquid Glass toolbar) changes, **ALWAYS** keep `workspaceTopPad` synced across ALL 3 vertical scroll clamps (`computeBottomMinPanY` in `src/canvas-tools/gestures/pullToAddPageController.ts`, plus `applyPaperTransformDirect` and `startScrollMomentum` in `src/hooks/undoRedoAndPageOps.ts`) with `workspaceTopPad + Math.max(48, Math.round(56 * zoom))` so the bottom edge of the last page, `+ Σελίδα Μετά`, and a clean grey margin remain visible at every zoom (`100%–200%+`). Keep the bottom Pull-to-Add-Page magnet pill anchored to the viewport (`absolute bottom-5 left-1/2 -translate-x-1/2` outside `paperTransformElRef` in `EditorPagesWorkspace.tsx`) so it is never clipped or zoom-distorted.
- **120Hz Writing, Scroll & Responsiveness:** Never degrade Apple Pencil / stylus drawing latency, touch/trackpad scrolling, pinch-zoom, or UI responsiveness. Avoid React state re-renders inside hot pointer/draw/drag loops, keep canvas rendering allocation-light, and maintain `0.00 ms / 0 RAF` when idle (use pure CSS `@keyframes` for hover tooltips).
- **Simulations:** The `Sim` panel and all simulations MUST start closed/paused on startup and auto-freeze immediately when `Sim` closes, when returning to Library, or when switching notebooks/pages (preserving static snapshots on canvas).
- **Live TV 16:9:** MUST always start OFF (`false`) on startup (never auto-resume from `sessionStorage`) and use WebRTC-first (0 Firestore writes while P2P DataChannels are open).
- **Library Recently Opened Strip (0-CLS & Synchronized Reveal):** Never wipe `recentOpenedAtMap` before `isAuthResolved` when `initialAuthUid` exists (`src/App.tsx`). Keep `RecentlyOpenedStrip` in full shimmer skeleton (`if (isLoading)`) while `isRecentStripHydrating` until personal notes and all cached top-6 `recentOpenedAtMap` IDs are loaded (`src/features/library/LibraryWorkspaceView.tsx`, `src/features/library/components/RecentlyOpenedStrip.tsx`), so all 5/6 cards always appear together in sync (never 1 card first then 4 later, and 0px folder layout jump). Always sort `RECENT_SHELF_CACHE_KEY` in `saveLibraryShelfCache` (`src/services/storage/localAndIdbSync.ts`) using `Math.max(recentOpenedAtMap[id], updatedAt)` with `backgroundDataUrl` fallback stripping above 400 KB so all top-6 recents fit in `localStorage` for instant frame-0 rendering.

## 6. Protected Prompts & Firestore Security Rules
- **NEVER modify the `textOCR` prompt** inside `transcribeHandwrittenStrokesWithGemini` (`src/utils/geometryAndAlgorithms.ts`).
- **Gemini AI Chain:** Use pure Gemini models only (no Groq/Mistral fallbacks), cascading from `gemini-4-hydrogen` → `3.8 Flash` → `3.6 Flash` → `3 Flash` → `3.5 Flash Lite` (500 RPD) → `3.1 Flash Lite` (500 RPD) → `2.5 Flash`.
- **Firestore Rules (`firestore.rules`):** Always delegate any `firestore.rules` edits to the `firestore-rules-author` specialist subagent and verify with `firebase deploy --only firestore:rules --dry-run`.

## 7. React 19 & Cross-Device Sync Invariants
- Never populate an outer variable inside a functional `setNotebooks(prev => ...)` updater and read it synchronously afterward (React 19 defers updaters). Compute payloads synchronously from `notebooksRef.current` before calling `setNotebooks` and `pushNotebookToCloudTracked`.
- Always use `getMonotonicIsoTimestamp` for Firestore notebook writes so Mac ↔ iPad clock skew never causes `permission-denied` rejections.
- Preserve instant cross-device sync on delete, Recycle Bin purge, rename, folder move, tags, favorites, page/notebook switch, exit, and tab hide — while keeping idle stroke debounce at `10s` with `persistentLocalCache` and chunk-level diffing to stay well inside the Firebase Free Tier (`€0,00/μήνα`).

## 8. Admin, Plans & Public Showcase Context
- Admin email: `freiderikoskostas@gmail.com` (`ADMIN_EMAIL`, always compared case-insensitively).
- Subscription plans (`ULTRA`, `PLUS`, `FREE` + custom plans) are stored in Firestore `app_plans/{planId}`; user plan assignments live in `user_profiles/{uid}.planId` (Admin-writable only).
- Public read-only demo folder (`Σημειώσεις`) lives in `public_showcase_meta/config` and `public_showcase_notebooks` (public read, Admin-only write; excluded from user file/MB quotas).

## 9. Modular Architecture & Thin `src/App.tsx` Rule
- **NEVER bloat `src/App.tsx`:** Keep `src/App.tsx` strictly as a thin state/wiring shell (never add new business logic, heavy handlers, physics, complex JSX, modals, or panels inline inside `src/App.tsx`).
- **Place every change in its proper domain folder:**
  - Feature screens & domain flows → `src/features/<domain>/`
  - Reusable UI, modals, toolbars & floating panels → `src/components/<modals|panels|toolbar|canvas|icons>/`
  - Lifecycle effects & shared React hooks → `src/hooks/`
  - Interactive physics/chemistry/circuit simulations → `src/simulations/modules/<sim>/` or `src/simulations/engine/`
  - Canvas pointer/selection/rendering/node tools → `src/canvas-tools/<pointer|renderer|selection|nodes>/`
  - Cloud/Drive/IDB/Storage sync & persistence → `src/services/`
  - Pure algorithms, math, AI helpers & utilities → `src/utils/`
- **Create a new module for anything new:** Whenever a task introduces a new feature, modal, panel, tool, controller, or distinct sub-responsibility, **create a new dedicated module file** (and prefer `React.lazy` for heavy panels/modals) rather than appending to existing large files — wiring only minimal props/calls in `src/App.tsx` or the relevant parent controller.

## 10. Screen-Record Video Creation & Presentation Workflow (`docs/VIDEO_CREATION_GUIDE.md`)
- **Script-First & 3-Field Card Gate (Πρώτα Ελέγχουμε το Κείμενο & τα 3 Πεδία της Κάρτας):** Whenever creating or updating a narrated demo video, **ALWAYS present FIRST to the user and wait for approval/edits BEFORE generating TTS audio or building the video**:
  1. The Greek voice-over script (broken down by scene), AND
  2. The **3 standardized card fields** for the `ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ` strip (`src/features/tutorials/tutorialVideosCatalog.ts`):
     - **Γαλάζιο Tag (`badge`):** Clean single-word category (`Προσομοίωση`, `Εργαλεία`, `AI / OCR`, etc.),
     - **Καθαρός Τίτλος (`shortTitle`):** Plain title in black with **NO parentheses**,
     - **Σύντομη Επεξήγηση (`cardSubtitle`):** Short 3–6 word explanation of the blue tag shown directly below the title, plus the **exact 1-to-1 notebook title** (`EXACT_NOTEBOOK_TITLE_TO_VIDEO`) that the video belongs to.
- **Public Showcase Auto-Copy (`tutorialShowcaseSync.ts`):** Every notebook that gets a tutorial video MUST also declare its `sourceNotebookTitles` in `TUTORIAL_VIDEOS_CATALOG` and be copied into Public Showcase (`Σημειώσεις` / `public_showcase_notebooks`) under the video's clean `shortTitle` if not already present, so both videos and their corresponding notebooks are publicly accessible to all Guests and Signed-in Users.
- **Voice, Font, Player & Delivery Standard:** Follow `docs/VIDEO_CREATION_GUIDE.md` — use `gemini-3.8-flash-tts` (fallback `gemini-3.8-flash-lite-tts`) with the designed native `el-GR` female persona **`voice_ckna8fkwednk`** (*ExplainBoards Warm Greek Educator*, lossless `24 kHz FLAC`), genuine stroke-by-stroke messy handwriting pre-OCR, full untouched `public/fonts/ExplainBoardsPen.otf` & `ExplainBoardsPenBold.otf` (`Πένα`) loaded via `FontFace` API post-OCR, soft neutral WebAudio music (`< 950 Hz` low-pass + automatic voice ducking), clean borderless white/orange Karaoke subtitles, progressive in-app YouTube-style player (`public/tutorial-videos/<slug>/` with `player.html`, `thumb.jpg`, and per-scene `s1.m4a..sN.m4a`), and standalone `60fps` `.mp4` (`demos/videos/mp4/`).
- **100% Authentic Real-UI Menus & Natural Greek Narration (`docs/VIDEO_CREATION_GUIDE.md` §9):** NEVER draw placeholder toolbar circles, fake `✨ Κείμενο OCR` pills over lassos, custom circuit/object popups, half-popovers, or overlapping beacons. Every tutorial video MUST render the exact real ExplainBoards toolbar (`Pencil Only`, all 16 real icons + `▶ Sim`, right styling pill with `Διάφανο` & `90% ▾`), real Selection Sub-bar (`T textOCR | Σ Math ▾ | ⚗ Chem ▾`), real horizontal Shapes & Objects Sub-bar (`△□○` → Title Box, Physics & Circuits icons), full 2-section Fill Transparency + Gradient popover (`Διαφάνεια Γεμίσματος` + `Διαβάθμιση`), and authentic Student Live PDF environment, visually verified via headless Chrome frames before deploy. Avoid repeating «με ένα κλικ» (at most once per video — vary with *«εύκολα»*, *«γρήγορα»*, *«άμεσα»*, *«πατώντας στην επιλογή…»*) and write English acronyms phonetically in Greek TTS prompts (`λάιβ πι ντι εφ`, `πι ντι εφ`) while keeping `Live PDF` / `PDF` in subtitles.
