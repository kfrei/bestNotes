# 🗺️ BestNotes / ExplainBoards — Master Codebase Index & Χάρτης Ενοτήτων (`v1.2.1 — ipadOSIntroScreeen`)

> **Έκδοση:** **`ipadOSIntroScreeen v1.2.1`** (1 Δεκεμβρίου 2026)  
> **Συγχρονισμός:** Το ευρετήριο αυτό διατηρείται 100% ταυτόσημο σε [`CODEBASE_INDEX.md`](./CODEBASE_INDEX.md) και [`docs/CODEBASE_INDEX.md`](./docs/CODEBASE_INDEX.md).  
> **Κανόνας Απόδοσης (`Zero-Slowdown Charter`):** Κάθε προσομοίωση/διάγραμμα πρέπει να συμμορφώνεται με το [`docs/SIMULATION_GUIDELINES.md`](./docs/SIMULATION_GUIDELINES.md) (`0.00 ms / 0 RAF` σε παύση, `< 4.0 ms` ενεργό, lazy `simCanvas`, viewport culling, αυτόματο πάγωμα όταν κλείνει το Sim ή αλλάζει σελίδα/σημείωση).  
> **Υποχρεωτικός Κανόνας Αναίρεσης (`Undo-First Guarantee`):** ΚΑΘΕ feature που προσθέτει, τροποποιεί, συνδυάζει, κόβει ή διαγράφει strokes, σχήματα, εικόνες, γωνίες ή κείμενα **ΠΡΕΠΕΙ** να υποστηρίζει 100% 1-click Undo (`suppressNextUndoRecordRef.current = false` πριν το `updateActivePage(..., true)`).

---

## 🧭 1. Πίνακας Πλοήγησης & Χάρτης του Slim `src/App.tsx` (`7.627` γραμμές — από `79.140`, `-90,4%`)

| Ενότητα | Γραμμές | Περιγραφή & Delegated Domain Modules |
| :--- | :---: | :--- |
| **Imports & Core Lazy Views** | `L1 – L280` | Lazy views (`LandingPage`, `AdminPortal`, `EditorTopToolbar`, `EditorPagesWorkspace`), host components (`AppGlobalModalsHost`, `EditorFloatingPanelsHost`) & domain hooks (`useWorkspaceViewContexts`, `useEditorOcrGraphAndImportActions`, `buildEditorWetInkAndNodeOverlays`, `useLiveTvSenderAndProjectorEffects`, `simPageSelectorsAndCrossJump`). |
| **App State, Refs, Plans & Auth Bootstrap** | `L281 – L3650` | `function App()`, editor/library/sim state, `runAuthBootstrapEffect`, Subscription Plans & Quotas, Undo/Redo stacks, `recentOpenedAtMap` (0-CLS guarded), session snapshot, `pushNotebookToCloudTracked`, folder management. |
| **Cloud Sync, Showcase & Google Drive Bindings** | `L3651 – L4950` | `runCloudFirestoreSyncEffect`, `runPublicShowcaseSyncEffect`, `runTutorialShowcaseSyncEffect`, `createPerformDrivePdfSync`, `createPerformAllNotebooksDrivePdfSync`, `createSyncFolderTreeToGoogleDrive`. |
| **Hit-Testing, Static Renderer, Gestures & Sim Loop** | `L4951 – L6795` | `undoRedoAndPageOps`, `canvasHitTestHelpers`, `renderStaticSceneImpl`, `runCanvasTouchAndWheelEffect`, `simPageSelectorsAndCrossJump`, `simAttachAndRegistration`, `runLazySimCanvasLoopEffect`, `useLiveTvSenderAndProjectorEffects`. |
| **Pointer, Wet-Ink, Shortcuts & OCR/Import Hook** | `L6796 – L7340` | `buildEditorWetInkAndNodeOverlays`, `createCanvasPointerDownHandler`, `createFinalizeLassoSelection`, `createCanvasPointerMoveHandler`, `createCanvasPointerUpHandler`, `handleEditorKeyboardShortcuts`, `useEditorOcrGraphAndImportActions`. |
| **Structured View Contexts & Top-Level JSX** | `L7341 – L7627` | `buildWorkspaceViewContexts` (`navHeaderCtx`, `libraryCtx`, `toolbarCtx`, `simPanelCtx`, `pagesWorkspaceCtx`), `<EditorNavHeader />`, `<LibraryWorkspaceView />`, `<LazyEditorTopToolbar />`, `<EditorFloatingPanelsHost />`, `<LazyEditorPagesWorkspace />` & `<AppGlobalModalsHost />`. |

---

## 🏛️ 2. Πίνακας Πλοήγησης Domains & Αρχείων (Waves 1–5 Modular Architecture)

### 2.1 Canvas Engine, Pointer, Selection & Text (`src/canvas-tools/`)
| Αρχείο | Γραμμές | Αρμοδιότητα |
| :--- | :---: | :--- |
| `renderer/drawStrokeOnContext.ts` | `1.106` | 2D stroke/shape renderer (συμπαγή/διακεκομμένα, 3D, `twist: 888`, βέλη, κυκλώματα, ελατήρια). |
| `renderer/renderStaticScene.ts` | `1.885` | Κύριος static scene renderer όλων των σελίδων (χαρτί, layers, εικόνες, strokes, `angleMarks`, heat/gravity overlays). |
| `pointer/handleCanvasPointerDown.ts` | `3.409` | 120Hz pointer-down router (Apple Pencil, Lasso, Nodes 1000%, Sim handles, Angles, Ruler, Eraser). |
| `pointer/finalizeLassoSelection.ts` | `851` | Κλείσιμο επιλογής Lasso / Rect-Lasso / Magnetic Lasso (strokes, images, texts, sims). |
| `pointer/handleCanvasPointerMove.ts` | `6.016` | 120Hz pointer-move hot path (0 React re-renders στο drawing, Bézier/parallel node snap, incline-peak drag, spring/pendulum drag). |
| `pointer/handleCanvasPointerUp.ts` | `2.114` | Ολοκλήρωση stroke/shape/drag, shape recognition, auto-arrowhead weld & Undo snapshot commit. |
| `nodes/nodeAndOverlayHelpers.ts` & `useEditorWetInkAndNodeOverlays.ts` | `2.190` / `387` | Live wet-ink 2x Retina overlay, eraser cursor, `computeHoverAddNodePoint`, `insertNodeAtHoverPreview`, `drawParallelSnapGuidesOverlay`, `handleToggleNodeBezier`, `handleDeleteSingleNode`, `drawSmartAlignmentGuidesForBox`, `eraseAtPoints`. |
| `selection/selectionTransformAndCrop.ts` | `1.639` | `handleDuplicateSelected`, `handleMirrorSelected`, `handleAlignSelected`, `applyTightLassoCropToImage`, `applySideEdgeCropToImage`, `pasteFromInternalClipboard`, `toggleFillStyleToSelection`. |
| `selection/handleZOrderSelected.ts` | `390` | Z-Order (μπροστά/πίσω ±1 επίπεδο & άκρα) για strokes, images, texts & heat objects. |
| `selection/applyColorToSelection.ts` | `402` | Άμεση αλλαγή χρώματος/πάχους/στυλ σε επιλεγμένα σχήματα, κείμενα ή active stroke. |
| `selection/convertSelectedStrokesToPolygon.ts` | `422` | Ένωση επιλεγμένων ευθειών σε κλειστό πολύγωνο με intersection corner snapping. |
| `hitTest/canvasHitTestHelpers.ts` | `1.207` | `isPointNearStroke`, `getSelectionBounds`, `isClientPointInLassoSelection`, `findSelectableObjectAtPagePoint`, `isClientPointOnSelectableOrLasso`. |
| `gestures/canvasTouchAndWheelEffect.ts` | `694` | 120Hz 2-finger pinch-to-zoom & pan, 1-finger outside-page scroll & trackpad wheel handler. |
| `geometry/computeParallelNodeSnap.ts` | `497` | Μαγνητικό snap παραλληλίας/συμμετρίας κορυφών (`ParallelSnapGuide`). |
| `text/textInteractionHelpers.tsx` | `876` | `renderSvgPageTextsPreview`, `applyTextDragMove`, `getTextCaretAndWordAtPoint`. |
| `palette/colorPresets.ts` & `tools/toolCatalog.ts` | Core | Χρωματικές παλέτες Warm Studio & μεταδεδομένα εργαλείων. |

### 2.2 Προσομοιώσεις Φυσικής & Χημείας (`src/simulations/`)
| Αρχείο / Φάκελος | Γραμμές / Loading | Αρμοδιότητα |
| :--- | :---: | :--- |
| `engine/simCanvasLoopEffect.ts` | `1.746` | Κύριος `simCanvas` RAF βρόχος με `0.00 ms / 0 RAF` idle pause & viewport culling. |
| `engine/simAttachAndRegistration.ts` & `simPageSelectorsAndCrossJump.ts` | `2.045` / `423` | Εκκρεμές/Κεκλιμένο/Δυνάμεις/Άτομο/Ελατήρια Lasso registration, pure sim selectors, Periodic Table assignment, Ruler readout & cross-notebook sim jump. |
| `modules/circuits/circuitCompletionController.ts` | `2.458` | Αυτόματη ολοκλήρωση/ευθυγράμμιση κυκλωμάτων & μετατροπή εικονιστικού ↔ σχηματικού. |
| `modules/circuits/` (4 ενότητες + `CircuitControlPanel.tsx`) | `7.453` σε 4 αρχεία | `circuitSymbolClassifierAndTerminals.ts` (`2.685`), `circuitHandDrawnRecognizer.ts` (`1.670`), `circuitAutoAlignAndPictorial.ts` (`1.745`), `circuitKirchhoffSolver.ts` (`1.347` — `O(1)` LRU MNA Kirchhoff solver) & barrel `circuitEngine.ts` (`13`). |
| `modules/springs/renderSpringOverlay.ts` | `1.725` | 60/120fps overlay Α.Α.Τ., Hooke, σταθμών, χάρακα & live διαγραμμάτων `x(t), v(t), a(t), F-Δl`. |
| `modules/forces/` (`renderForceOverlay.ts`, `forceSimActions.ts`, `createOrActivateForceSim.ts`) | `1.700` / `779` / `500` | Δυνάμεις (Ανάλυση, Σύνθεση, Κεκλιμένο ανοιχτό `∠` / κλειστό, Εκκρεμές) overlays & actions. |
| `modules/atoms/` (`renderAtomOverlay.ts`, `atomSimActions.ts`) | `2.322` / `914` | Bohr τροχιές, Lewis/Hund δεσμοί, στοιχειομετρία αντιδράσεων & 3D μόρια. |
| `modules/gravity/` (`lazyGravityEngine.ts`, `GravityLabEngine`, `GravityControlPanel`) | **Lazy (`21,9 kB` + `14,4 kB`)** | OBB κεκλιμένο (`getOrientedHalfExtents`), symplectic physics step, inline `u₀`. |
| `modules/heat/` (`heatPhysicsEngine`, `HeatRenderer`, `HeatControlPanel`, modals) | **Lazy (`12,8 kB` + modals)** | Θερμότητα & αλλαγές φάσης νερού/υγρών, γραφήματα `T(t)`. |
| `core/`, `registry/`, `mechanics/pendulum/`, `ui/` | Core | `StopwatchWidget`, `FullscreenLaserCanvas`, `SimulationObjectRibbon`, `pendulumPhysics`. |

### 2.3 UI Views, Lazy Panels, Βιβλιοθήκη & Shortcuts (`src/components/`, `src/features/`, `src/hooks/`)
| Αρχείο / Φάκελος | Γραμμές / Loading | Αρμοδιότητα |
| :--- | :---: | :--- |
| `src/features/library/LibraryWorkspaceView.tsx` | `4.205` | Ολόκληρη η Βιβλιοθήκη (Sidebar GPU FLIP, 0-CLS Recents, Φάκελοι, Grid/List, έξυπνος Κάδος drag-drop, `+ Νέος Φάκελος` modal). |
| `src/features/library/components/` | Core | `TutorialVideosStrip.tsx` (πτυσσόμενη ζώνη «Βίντεο Οδηγιών», οριζόντιες κάρτες ↔ edge-to-edge μικρογραφίες, `rounded-[5px]` ευθυγραμμισμένα tags, `localStorage`), `RecentlyOpenedStrip.tsx` (0-CLS synchronized reveal, πτυσσόμενο βελάκι, οριζόντιες ↔ καθαρές μικρογραφίες χωρίς επάνω κορδέλα), `VideoBookmarkBadge.tsx` (3D γυριστό γκρι Liquid Glass bookmark στο `-top-[6px]` με μπλε Play), `LibraryFolderTreeSidebar.tsx`, `FolderEditModal.tsx`, `LibraryDeleteModal.tsx`. |
| `src/components/workspace/EditorPagesWorkspace.tsx` | `4.245` (**Lazy `25,6 kB` gzip**) | Multi-page A4/PDF canvas stack (`data-eb-page-canvas`), floating `+ Στοιχεία μου` Lasso action pill, pull-to-add-page peeks, text/image overlays & page scrubber. |
| `src/components/toolbar/EditorTopToolbar.tsx` | `3.663` (**Lazy `31,7 kB` gzip**) | Live PDF bar, Goodnotes pill toolbar (`rounded-lg` `Pencil Only`), `+ Στοιχεία μου` button, thickness/color/fill popovers & contextual sub-bars. |
| `src/components/header/EditorNavHeader.tsx` | `1.492` | Sticky navy top bar, document tabs, undo/redo, zoom, 1-click Showcase `Σύνδεσμος` (`Link2`), Live TV/PDF & Google Drive/Profile dropdown. |
| `src/components/panels/SimulationHostPanel.tsx` | `2.687` (**Lazy `62,5 kB`**) | Πλωτό παράθυρο προσομοιώσεων (φορτώνεται μόνο όταν ανοίξει το `Sim`). |
| `src/components/panels/ShapeLibraryPanel.tsx` | `2.055` (**Lazy `48,1 kB`**) | Συλλογή Εικόνων, Σκίτσων, Mind Maps, Stickers & **«Τα Στοιχεία μου»** με Universal 120Hz Pointer Drag & Drop στον καμβά. |
| `src/features/livePdf/` | Core + **Lazy Header** | `livePdfCloudService.ts` (`public_live_pdfs` single-doc & multi-chunk publish/unpublish/fetch, `?live=<slug>`, `LIVE_PDF_LIBRARY_FOLDER_KEY`), `useLivePdfController.ts` (zero-persistence Student Sandbox, 1-click baseline reset & link publishing) & lazy `StudentLivePdfHeader.tsx` (1:1 Student View header + conditional Teacher Preview capsule). |
| `src/features/share/` & `src/features/snippets/` | Core | `deepLinkSharing.ts` & `useInitialDeepLinkHandler.ts` (`?showcase=...`, `?video=...` & `?live=...` share links), `customSnippetsEngine.ts` (normalization & point-targeted instantiation μικτών snippets). |
| `src/components/panels/` & `modals/` (Hosts + Lazy) | **Hosts + Lazy chunks** | `EditorFloatingPanelsHost.tsx`, `AppGlobalModalsHost.tsx`, `LayersFloatingPanel`, `PeriodicTableWindow`, `PageThumbnailsModal`, `MathLatexModal`, `AiAnimateStudioModal`, `PageSettingsModal`, `TutorialVideoModal`, `LandingPage`, `AuthModal`. |
| `src/features/tutorials/` & `ShowcaseTutorialFloatingPill.tsx` | Core + Lazy Modal | Κατάλογος & αυστηρή 1-προς-1 αντιστοίχιση βίντεο (`tutorialVideosCatalog.ts`, `useTutorialVideoController.ts`), σειρά μονόχρωμων θεματικών εικονιδίων (`TutorialTopicIcons.tsx`), YouTube-style player (`TutorialVideoModal.tsx` με 4-corner resize & καθαρό Play/Timeline/CC overlay), αιωρούμενο `rounded-lg` Liquid Glass pill κάτω από το `Pencil Only` & Admin σύνδεση `tutorialVideoId`. |
| `src/hooks/` (`Shortcuts`, `Undo/Redo`, `Contexts`, `OCR/Import`) | Core | `handleEditorKeyboardShortcuts.ts` (`1.089`), `undoRedoAndPageOps.ts` (`1.546`), `useWorkspaceViewContexts.ts` (`43`), `useEditorOcrGraphAndImportActions.ts` (`628`). |
| `src/features/admin/` (`feature-admin`) | **Lazy (`158,7 kB`)** | `AdminPortal`, `AdminDashboard`, `AdminPlansView`, `AdminUsersTable`, `AdminFirebaseBillingView`, `AdminUsageCharts`, `AdminOcrAnalyticsView`, `AdminPerformanceView` (+ 30d Daily Usage Log). |
| `src/features/plans/` | Core | `ULTRA`, `PLUS`, `FREE`, custom plans, Guest Mode & `LiquidUpgradeModal.tsx`. |

### 2.4 STEM Engines, Services, Utilities, Data & Cloud (`src/stem-engines/`, `src/services/`, `src/utils/`, `src/data/`, `functions/`)
| Αρχείο / Φάκελος | Γραμμές / Loading | Αρμοδιότητα |
| :--- | :---: | :--- |
| `src/stem-engines/ocr/lassoOcrAndMathHandlers.ts` | `2.642` | Calligraphic, Code, Math, Chem, 3D Molecule OCR, Math/Wave Graphs, Shape Library save & AI Animate trigger. |
| `src/stem-engines/mathGraphs/` (5 ενότητες) | **Lazy (`127,7 kB`)** | `oscillationAndGraphPlotter.ts` (`2.191`), `mathEquationParserAndEvaluator.ts` (`1.242`), `curriculumGasAndPhysicsDiagrams.ts` (`2.559`), `cartesianMathGraphBuilder.ts` (`1.988`) & `mathGraphDrawingAnimation.ts` (`367`). |
| `src/stem-engines/ai/smartSketchAnimator.ts` | `1.627` (**Lazy `28,2 kB`**) | AI Sketch Animator + lazy `AiAnimatedImageOverlay` (`4,6 kB`). |
| `src/services/storage/` | Core | `pageDirtyTrackingAndIncrementalJson.ts` (O(1) page-level dirty tracking & per-page WeakMap incremental `JSON.stringify`), `indexedDb.ts` (page-sharded `v2` differential IDB + custom snippets), `authBootstrapEffect.ts`, `cloudFirestoreSyncEffect.ts`, `publicShowcaseSyncEffect.ts`, `tutorialShowcaseSync.ts`, `firestoreSync.ts` (chunk diffing), `localAndIdbSync.ts`, `storageCleaners.ts`, `publicShowcaseLogic.ts`, `publicShowcaseSync.ts`. |
| `src/services/ai/geminiClientProxy.ts`, `src/services/firebaseLazy.ts` & `src/firebase.ts` | Core + Lazy SDK | Client wrapper (`operationId` cascade deduplication, server `usage` sync), lazy Frame-1 singleton loader του `vendor-firebase` (`212,9 kB` gzip) ώστε το `dist/index.html` να ξεκινά στα **`272,7 KB` gzip** (`< 280 KB`), & Firebase App Check (`ReCaptchaEnterpriseProvider` / `ReCaptchaV3Provider`). |
| `src/__tests__/` (`Vitest` — `64` tests) | Test Suite (`~400 ms`) | `livePdfSharingAndSandbox.test.ts` (`3`), `coldStartBundleAndPrefetch.test.ts` (`4`), `geminiServerPlanQuotaGuard.test.ts` (`7`), `pdfLazyRangeAndDirtyTracking.test.ts` (`8`), `mnaCircuitSolver.test.ts` (`10`), `ocrParsingAndMathSearch.test.ts` (`11`), `undoRedoEngine.test.ts` (`9`), `deepLinkSharing.test.ts` (`4`), `showcaseAndSyncInvariants.test.ts` (`4`), `customSnippetsEngine.test.ts` (`2`), `geminiClientProxy.test.ts` (`2`). |
| `src/services/drive/` | Core + Lazy PDF | `performDrivePdfSync.ts` (`391`), `performAllNotebooksDrivePdfSync.ts` (`309`), `handleSyncFolderTreeToGoogleDrive.ts` (`505`). |
| `src/features/ipadNative/` & `ios/App/App/` | Native iPadOS + **Lazy Welcome** | `IpadNativeWelcomeScreen.tsx` & `welcomeIntroReelAndMusic.ts` (`68/32` split-view, 30s 2.4× Retina reel από `public/welcome-reel/`, 3 πλήρη βίντεο + `3,8s` Ken Burns, studio `presentation-music.m4a`, ήχος ON/OFF, Google/Apple OAuth `displayName`+`photoURL`), `attachIpadNativeBridge.ts` (καθαρό HDMI IPC bridge), `AppDelegate.swift` (`ExternalDisplayViewController` + `WKAppBoundDomains`), `public/sw.js` (Offline-First). |
| `src/services/liveTv/` & `import/` | Core + Lazy | `liveTvReceiverEffect.ts` (`287` — `O(1)` `stroke-add` delta, `__EB_HDMI_CACHED__` dedup, `t: 'gravity'` 30fps, read-only Stopwatches), `useLiveTvSenderAndHdmiEffects.ts` (`306` — `30fps` `vp`/`ink`/`gravity` & `10fps` `pages` coalescing για HDMI & AirServer Cast), lazy `liveTvSync.ts` (`16,8 kB`), `importFilesAsDocument.ts` (`328`, lazy `goodnotesParser` / `pdfAndImageImporter`). |
| `src/utils/geometryAndAlgorithms.ts` + 6 sub-modules | `2.184` (`-88,1%` από `18.417`) | 7-model Gemini Vision chain, **protected `textOCR` prompt** (`transcribeHandwrittenStrokesWithGemini`), + `geometry/coreStrokePrimitives.ts`, `geometry/physicsStencilsAndShapeRecognition.ts`, `geometry/bezierNodesAndCircleErase.ts`, `geometry/shaded3DShapesAndShadows.ts`, `image/imageSegmentationAndSobel.ts`, `search/greekSmartNotebookSearch.ts`. |
| `src/utils/featureUsageTracker.ts` | `290` | 30-day rolling local-only Daily Feature Usage Log (`window.__explainboardsUsageReport()`). |
| `src/utils/` (υπόλοιπα) & `src/canvas-tools/lazyEditorEngines.ts` | Core / Lazy | `editorIdlePrefetch.ts` (`requestIdleCallback` warmup Editor chunks + `.otf` fonts), `lazyKatex.ts` (on-demand `vendor-math` + `katex.min.css`), `lazyEditorEngines.ts` & `editorAppBridge.ts` (`editorEnginesRuntime` `165,9 kB` gzip), `pdfVisibleRangeController.ts` (`-94%` WebKit RAM cache cap), `lazyPdfAndDrive.ts`, lazy `googleDrivePdfSync.ts`, `extrude3DRenderer.ts`, `interactiveAngleTool.ts`, `shapeBooleanOps.ts`, `shapeSliceOps.ts`, `perfTelemetry.ts`, `libraryUiHelpers.ts`. |
| `src/data/` | **Lazy chunks** | `seedIds.ts` + lazy `seeds/` (`1,34 MB`), `vectors/`, lazy `mindMapsCatalog.ts` (`1,04 MB`), lazy `stickersCatalog.ts` (`411,7 kB`), lazy `bannerFramesCatalog.ts` (`33,7 kB`). |
| `functions/src/` & `firestore.rules` | Cloud (`europe-west1`) | `index.ts` & `geminiQuotaAndPlanGuard.ts`: Drive OAuth refresh, **`geminiGenerateProxy`** (server-side έλεγχος `user_profiles/{uid}.planId` + `app_plans/{planId}`, ημερήσια/εβδομαδιαία AI όρια σε `Europe/Athens`, Firebase App Check, CORS origin check, ατομικό `db.runTransaction` & multi-key failover), Cloud Monitoring Firebase/Gemini stats & Firestore security rules (`/app_config/gemini` Admin-only). |
| `docs/VIDEO_CREATION_GUIDE.md`, `public/tutorial-videos/` & `demos/videos/` | Video Pipeline, Progressive Web Players & MP4 Library | Οδηγός **Script-First**, σταδιακοί in-app web players (`public/tutorial-videos/{kyklos-nerou,nomos-hooke,diafora-dynamikou}/`, `~0,52 MB` με ανά-σκηνή `.m4a` streaming), αυτόνομα HTML (`demos/videos/*.html`) & 60fps `.mp4` (`demos/videos/mp4/*.mp4`) με Karaoke υποτίτλους (`ON/OFF`), φωνή **Gemini TTS** & γραμματοσειρά **«Πένα»**. |

---

## 🧩 3. Ιστορικό Βασικών Εκδόσεων

- **`v1.2.1 — ipadOSIntroScreeen` (01/12/2026):** Native iPadOS Capacitor app & `ExternalDisplayViewController` HDMI / AirServer Cast `16:9` zero-lag pipeline (`O(1)` `stroke-add`, `__EB_HDMI_CACHED__` image dedup, `30fps`/`10fps` coalescing, live `30fps` `t: 'gravity'` + όλες οι 6 προσομοιώσεις & `readOnly` χρονόμετρα), παύση Cloud Sync κατά τις προσομοιώσεις, fix καθυστερημένου κοψίματος γραμμάτων (`Δ`, `Μ`) + self-echo/dirty/drawing `onSnapshot` guards, Offline-First `public/sw.js` + `WKAppBoundDomains`, και native iPadOS Split-View Welcome Screen (`68/32`, 30s 2.4× Retina `Γενικά` showcase + studio `presentation-music.m4a` + Google/Apple OAuth auto-profile).
- **`v1.2.0 — coderRstructure` (28/11/2026):** 5-Wave domain decomposition (`src/App.tsx`: `79.140 → 18.728` γρ. `-76,3%`, `geometryAndAlgorithms.ts`: `18.417 → 8.536` γρ. `-53,6%`), 39+ νέα domain modules, lazy-loading βαριών panels/engines (`SimulationHostPanel`, `ShapeLibraryPanel`, `oscillationAndGraphPlotter`, `smartSketchAnimator`, `GravityLabEngine`, `googleDrivePdfSync`, `liveTvSync`, modals), 30d Daily Feature Usage Log, 0-CLS συγχρονισμένα «Πρόσφατα Ανοιγμένα», έξυπνος Κάδος drag-drop (κρυφός όταν άδειος), `+ Νέος Φάκελος` create modal, tangent `Sim` tooltip, και συντόμευση **`X / Χ`** (Close αρχείου).
- **`v1.1.5 — precisionNodes & inclineFlex` (26/11/2026):** Κόμβοι ακριβείας `1000%` zoom, Retina Liquid Glass DOM κουμπιά, συμμετρικά Bézier (`⇄`/`Shift`), ανοιχτό `∠` & blockless Κεκλιμένο (`twist: 888`), GPU FLIP Library sidebar.
- **`v1.1.3 — animatedBackground`:** Δυναμικά φόντα Βιβλιοθήκης (`Δακτύλιοι` / `Κόμβοι` / `OFF`) & Google Profile Avatar.
- **`v1.1.2 — adminPanelRefresh & buttonHoverAnimations`:** Σύστημα Πλάνων (`ULTRA`/`PLUS`/`FREE`/Guest), Δημόσιος φάκελος `Σημειώσεις`, 7-model Gemini chain (`1.100 RPD`), `-90–95%` Firestore cost optimization (`€0,00/μήνα` Hosting), Photoshop-style pure-CSS hover animations, Pathfinder Boolean & Slice, μόνιμες πράσινες γωνίες (`angleMarks`), modular `GravityLabEngine`.
