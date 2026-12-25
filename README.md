# 📝 BestNotes / ExplainBoards — `v1.4.0` (`extraSimLibraryCollection`)

> **Live Web App:** [**https://explainboards.web.app**](https://explainboards.web.app)  
> **Πολιτική Απορρήτου & Όροι Χρήσης:** [`/privacy`](https://explainboards.web.app/privacy) • [`/terms`](https://explainboards.web.app/terms)  
> **Τρέχουσα Έκδοση:** **`v1.4.0`** (`package.json v1.1.13` — 25 Δεκεμβρίου 2026)

## 📌 Σύνοψη Έργου (Executive Summary)

Το **BestNotes / ExplainBoards** είναι μια δίγλωσση (**EL / EN**) πλατφόρμα χειρόγραφων σημειώσεων, διαδραστικών σεναρίων & ζωντανής διδασκαλίας STEM για **Web (PWA)** και **Native iPadOS (Capacitor + Apple Pencil Pro)**, σχεδιασμένη με αισθητική **Warm Studio & Two-Tier Liquid Glass**:

- **120Hz Χειρόγραφο Σημειωματάριο, Split View & Εισαγωγή `.pdf` / `.pptx` / `.docx`:** Apple Pencil Pro (πίεση, κλίση, twist, palm rejection), custom ελληνικές χειρόγραφες OpenType γραμματοσειρές (**Καλλιγραφική**, **Πένα**, **Νίκη**, **Ακριβή**, **Fun**, **Diary** — Regular & Bold), κόμβοι ακριβείας Bézier (`1000%` zoom, συμμετρικό **Mirror** editing `nodeMirrorSymmetry.ts`, 360° 3D περιστροφή, Illustrator-grade Boolean Pathfinder/Slice), `Lasso Crop` (Απλό, Κύκλος, Μαγνητικό), `Transparent BG` με Auto-Crop, **Side-by-Side Split View 2 Εγγράφων** (με ανεξάρτητο scroll & zoom, ακόμη και στο ίδιο αρχείο), client-side εισαγωγή **`.pptx`** (με fullscreen **Presentation Mode**) & **`.docx`** (Drag & Drop με πλήρη εργαλεία PDF), 2-Page Max-Fit Spread, native 1:1 iPad scroll, και on-demand PDF (`150+` σελίδες).
- **6 Ζωντανές Προσομοιώσεις Sketch-to-Sim + Νέα Βιβλιοθήκη 10 HTML Προσομοιώσεων (`v1.4.0`):**
  - **Ενσωματωμένες Sketch-to-Sim (`0.00 ms / 0 RAF` σε παύση):** **Σύνθετη Μηχανική (`GravityLab`)** με τροχαλίες, ελαστικούς προφυλακτήρες-ελατήρια (`U_el`), δεμένο εκκρεμές, sliders μάζας ανά σώμα & διαγράμματα **`m1 / m2 / Σύστημα`**, **Ελατήρια (Hooke, 2 σώματα, Α.Α.Τ. με οδηγούς `+A/-A` & 3 ακριβείς περιόδους)**, **Δυνάμεις / Εκκρεμές / Κεκλιμένο**, **Κυκλώματα (Kirchhoff MNA & παράλληλη έγχρωμη ροή)**, **Θερμότητα & Αλλαγές Φάσης**, **Άτομο / Χημικές Αντιδράσεις & 3D Μόρια** — με **Ενιαίο Draggable Mini-Player**, αποθήκευση πειράματος (με διατήρηση $u_0$) και βήμα-βήμα αναπαραγωγή (`◀ / ▶` ανά `0,01–0,10 s`).
  - **Βιβλιοθήκη Προσομοιώσεων (`Sim → Βιβλιοθήκη`):** **10 αυτόνομες Warm Studio HTML προσομοιώσεις** (`Video Motion Analysis` με 11 τοπικά βίντεο, `Άνωση`, `Καταστάσεις Ύλης`, `Ζωικό` & `Φυτικό Κύτταρο`, `Ηλεκτρικό Ρεύμα DC`, `Υδραυλικό Ανάλογο`, `Κίνηση Ηλεκτρονίων`, `Αγωγοί & Μονωτές`, `Αγωγιμότητα Μετάλλων`) με 2 τρόπους ανοίγματος (**`Νέο Tab`** με sheet-only zoom ή **`Στη σελίδα`** ενσωματωμένες σε οποιαδήποτε σημείωση με drag/resize/Cut/Copy/Paste/Undo, κόκκινο Laser pass-through & auto-pause εκτός οθόνης).
- **Διαδραστικά Σενάρια (Continuous Flow Page), Παιδαγωγικές Στρατηγικές & «Αλβέρτος» (`v1.4.0`):** Μετονομασία σε **Σενάρια** με ενιαία κυλιόμενη **Flow Page** (`1/1`, `1/2`, `1/3+2/3`, `2/3+1/3`, 7 έτοιμα templates, επιλογή φόντου, scroll-spy πλοήγηση, έξυπνη σελιδοποίηση Α4, `RichMedia` & `SketchPad` blocks), παιδαγωγικές στρατηγικές (**Pedaste 5-phase Inquiry**, **Classic Worksheet**, **4C Skills**, **Στρατηγική Ελέγχου Μεταβλητών CVS**), **Ατομική vs Ομαδική εργασία (2–4)**, μοναδικό ψευδώνυμο μαθητή ανά Live Σενάριο, και 3-επιπέδων **Σωκρατικός Βοηθός «Αλβέρτος»** (`Χωρίς` / `Hint` / `Αλβέρτος AI` με CVS πρωτόκολλο).
- **Στατιστική Μελέτη (SPSS), Διαχρονική Πορεία, Ισότητα (Equity) & Read-Only Admin View:** Πλήρης ερευνητική σουίτα μέσα στο **Πάνελ Καθηγητή** (**Cronbach's α**, **Item Analysis**, **EFA · PCA + Varimax / KMO / Bartlett / Scree Plot**, **Welch's t-test & Cohen's d**, **ANOVA**, **Διαχρονική Μελέτη Pre→Post με Hake Gain $\langle g \rangle$ & RM-ANOVA**, **Equity / Moderation**, **APA Ποιοτική Σύνοψη**, **SPSS `.csv` + `.sps`**, **Demo Sandbox 300 μαθητών**), **Κοινότητα Καθηγητών**, και απομονωμένο **Read-Only Admin View** (Eye toggle).
- **AI Δημιουργίες, Διεθνοποίηση (EL / EN) & 12 Βίντεο Οδηγιών:** AI Δημιουργός/Μετατροπέας Σεναρίων (από θέμα, `ebooks.edu.gr`, PDF/DOCX με Word Text Boxes & Καλλιγραφική), AI Editable A4 Infographics & Decomposer, Υβριδικά AI/Preset Animations, επίμονες background εργασίες (`aiBackgroundJobsStore.ts`), `99.9%` EL/EN διεθνοποίηση (`0 KB` σε EL), **12 Προοδευτικά Βίντεο Οδηγιών** (6 EL + 6 EN εκδόσεις), 7-model Gemini Cloud Proxy (`europe-west1`), **Live PDF** μαθητή (`?live=...`), **STARTER / PLUS / ULTRA** πλάνα, Offline-First PWA + Page-Sharded IDB `v2`, Firestore chunk-diff sync (`€0,00/μήνα` Free Tier), Google Drive PDF backup (`30 λεπτά`) & `64` Vitest unit tests.

---

## 📚 Χάρτης Τεκμηρίωσης & Οδηγίες Codebase Indexing

| Αρχείο Τεκμηρίωσης | Ρόλος & Τι Περιέχει | Πότε Ενημερώνεται |
| :--- | :--- | :--- |
| **[`README.md`](./README.md)** | Κεντρική σελίδα GitHub — Executive Summary, χάρτης τεκμηρίωσης & πλήρες ιστορικό εκδόσεων (`v1.1.2 → v1.4.0`). | **ΠΡΩΤΟ σε κάθε release/ενημέρωση τεκμηρίωσης.** |
| **[`CODEBASE_INDEX.md`](./CODEBASE_INDEX.md)** & **[`docs/CODEBASE_INDEX.md`](./docs/CODEBASE_INDEX.md)** | Master χάρτης όλων των domain modules (`src/`, `functions/`, `public/simulations/`, `public/tutorial-videos/`), slim `App.tsx` map & Wave 7 refactor audit. | Κάθε φορά που προστίθεται νέο module, feature folder, simulation ή Cloud Function (διατηρούνται 100% ταυτόσημα). |
| **[`docs/SIMULATIONS_GUIDE.md`](./docs/SIMULATIONS_GUIDE.md)** | Τεχνικός & παιδαγωγικός οδηγός για τις 6 Sketch-to-Sim προσομοιώσεις, τη Σύνθετη Μηχανική, τον Ενιαίο Mini-Player και τη Βιβλιοθήκη 10 HTML Προσομοιώσεων. | Όταν αλλάζει φυσική, UI/controls ή προστίθενται νέες προσομοιώσεις. |
| **[`docs/SIMULATION_GUIDELINES.md`](./docs/SIMULATION_GUIDELINES.md)** | `Zero-Slowdown Charter` (`0.00 ms / 0 RAF` idle, `< 4 ms` active, `IntersectionObserver` auto-pause, `dpr ≤ 1.5`, sprite caching). | Όταν προστίθενται νέοι κανόνες απόδοσης 60/120fps. |
| **[`SHORTCUTS.md`](./SHORTCUTS.md)** | Πλήρης οδηγός συντομεύσεων πληκτρολογίου & Apple Pencil / iPad gestures (και double-tap bypass κανόνας). | Όταν προστίθεται ή αλλάζει συντόμευση. |
| **[`docs/VIDEO_CREATION_GUIDE.md`](./docs/VIDEO_CREATION_GUIDE.md)** | Pipeline παραγωγής βίντεο οδηγιών (Script-First, 3-Field Card Gate, `gemini-3.8-flash-tts`, `ExplainBoardsPen.otf`, progressive `.m4a` player & Showcase auto-copy). | Όταν αλλάζει η διαδικασία ή η φωνή/UI των βίντεο. |

### 🧭 Οδηγίες Συντήρησης του Codebase Indexing (Για Agents & Developers)
1. **Σειρά Ενημέρωσης:** Πάντα πρώτα `README.md`, μετά συγχρονισμένα `CODEBASE_INDEX.md` + `docs/CODEBASE_INDEX.md` (ταυτόσημα αντίγραφα), και έπειτα οι εξειδικευμένοι οδηγοί (`docs/SIMULATIONS_GUIDE.md`, `SHORTCUTS.md`, `docs/VIDEO_CREATION_GUIDE.md`).
2. **Πού μπαίνει κάθε νέο αρχείο (Modular Placement Rule):**
   - Νέα screens / feature flows → `src/features/<domain>/`
   - Επαναχρησιμοποιήσιμα UI / modals / bars / panels → `src/components/<header|toolbar|panels|modals|workspace>/`
   - Hooks & lifecycle effects → `src/hooks/` (`effects/`, `actions/`)
   - Προσομοιώσεις & UI βιβλιοθήκης → `src/simulations/modules/<sim>/` ή `src/simulations/ui/` (και αυτόνομα HTML packs στο `public/simulations/<slug>/`)
   - Canvas pointer / renderer / nodes / selection → `src/canvas-tools/<domain>/`
   - Cloud / IDB / Drive / Import services → `src/services/` & `src/utils/<docx|pptx|geometry>/`
   - **Κανόνας `src/App.tsx`:** Κρατάμε το `src/App.tsx` αυστηρά ως thin wiring shell — ποτέ νέο business logic ή βαριά modals inline.
3. **Έλεγχος Πληρότητας Indexing (Audit Checklist):**
   - Εντοπισμός νέων αρχείων από το τελευταίο doc commit: `git diff --name-status --diff-filter=A <last-doc-commit>..HEAD -- src/ functions/ public/simulations/ public/tutorial-videos/`
   - Επαλήθευση ότι **100% των νέων `src/` & `functions/` modules**, των νέων `public/simulations/*` και των νέων `public/tutorial-videos/*` εμφανίζονται στους πίνακες του `CODEBASE_INDEX.md`.
   - Ενημέρωση γραμμών (`wc -l src/App.tsx`), καταμέτρησης Vitest tests και `npm run build` πριν από κάθε commit.

---

### ✨ Νέες Βελτιώσεις (`v1.4.0` — 25 Δεκεμβρίου 2026 — `extraSimLibraryCollection` / `pkg v1.1.13`): Βιβλιοθήκη 10 HTML Προσομοιώσεων (Νέο Tab & Ενσωμάτωση στη Σελίδα), Σύνθετη Μηχανική & Ενιαίος Mini-Player, Σενάρια Continuous Flow Page & Pedaste/CVS, Split View 2 Εγγράφων, Εισαγωγή `.pptx`/`.docx`, Read-Only Admin View & Νέα Βίντεο Οδηγιών (EL/EN)
* **Νέα «Βιβλιοθήκη Προσομοιώσεων» — 10 Αυτόνομες Warm Studio HTML Προσομοιώσεις (`public/simulations/`, `src/simulations/ui/{simLibraryCatalog,SimLibraryModal,SimSheetTabWorkspace,PageEmbeddedSimsOverlay,embeddedSimClipboard,EmbeddedSimPastePill}`):**
  * **10 Προσομοιώσεις σε 4 Ενιαίες Κατηγορίες:** **Μηχανική** (`video-analysis` με 11 τοπικά H.264 `.mp4`, synchronized YouTube-style shimmer skeleton & exact-fit καμβά, `buoyancy`), **Χημεία** (`states-of-matter`), **Βιολογία** (`animal-cell`, `plant-cell` με διαδραστικά οργανίδια & καθαρό `#f5f3ee` φόντο) και **Ηλεκτρισμός** (`dccurrent`, `dccurrenthydraylic`, `electronmotion`, `conductors_insulators`, `metal_conductivity`) — όλες ενοποιημένες σε Warm Studio Liquid Glass με 60fps canvas optimizations (`dpr ≤ 1.5`, sprite caching, zero `ctx.filter` blur).
  * **2 Τρόποι Ανοίγματος με Liquid Glass Header Slider (`Νέο Tab` ↔ `Στη σελίδα`):** Άνοιγμα ως αυτόνομο φύλλο-καρτέλα με **sheet-only zoom** (η πάνω navy μπάρα μένει σταθερή στο `100%` με trackpad/iframe pinch forwarding) **ή** ενσωμάτωση απευθείας μέσα σε οποιαδήποτε σελίδα σημείωσης (`NotePage.simEmbeds`) — ενεργή από προεπιλογή, drag πάνω/κάτω, resize, **Cut/Copy/Paste** μεταξύ σελίδων, **1-click Undo**, **κόκκινο Laser** πάνω από την προσομοίωση (με πλήρη ελευθερία μολυβιού/σχημάτων εκτός αυτής) και αυτόματη παύση εκτός οθόνης (`IntersectionObserver`).
  * **Επίμονη Κατάσταση στο Refresh:** Αυτόματη επαναφορά ανοιχτού `Sim` panel, `Σενάρια` dock και ανοιχτών καρτελών Βιβλιοθήκης στο refresh (`sessionStorage`).
* **Σύνθετη Μηχανική, Τροχαλίες, Ενιαίος Mini-Player, «Χρυσή Τομή» UI & Κυκλώματα (`src/simulations/modules/gravity/{gravityPulleys,gravitySpringBumpers,gravityMagneticSnap,gravityPresetHelpers}`, `UniversalMiniSimPlayerBar.tsx`, `unifiedMiniSimEntries.ts`, `circuitParallelTopologyHelper.ts`):**
  * **Σύνθετη Μηχανική (`GravityLab`):** Τροχαλίες & συστήματα 2 σωμάτων (`m1`, `m2`), ελαστικοί προφυλακτήρες-ελατήρια (`gravitySpringBumpers.ts` με $U_{el}$ & διατήρηση αυθαίρετης κλίσης ράμπας μέσω 2D PCA), δεμένο εκκρεμές με οδηγό ισορροπίας, μαγνητικό snap `m2` & ακριβή ελαστική κρούση, sliders μάζας ανά σώμα (`m1=m2` με 1 κλικ), και επιλογέας διαγραμμάτων **`m1 / m2 / Σύστημα`**.
  * **Ενιαίος Draggable Mini-Player & «Χρυσή Τομή» UI:** Κατάργηση δυσχρηστων κωδικών (`sim01`, `ελ01`) από τα panels, αποθήκευση πειράματος/προσομοίωσης με διατήρηση αρχικής ταχύτητας $u_0$, άμεση αλλαγή μέτρου $u_0$ από τον Mini-Player, 2 σώματα σε ελατήρια, οδηγοί ακραίων θέσεων **`+A / -A`** & ακριβείς 3 περίοδοι στην Α.Α.Τ., και **παράλληλη έγχρωμη ροή Kirchhoff** στα κυκλώματα.
* **Σενάρια (Continuous Flow Page), Παιδαγωγικές Στρατηγικές & Αλβέρτος CVS (`src/features/worksheets/flow/{WorksheetFlowPageView,scenarioTemplates,worksheetFlowHelpers}`, `pedagogicalStrategies.ts`, `components/{RichMediaBlockView,SketchPadBlockView,VariableControlStrategyBlockView}`):**
  * **Μετονομασία σε «Σενάρια» & Continuous Flow Page:** Ενιαία κυλιόμενη σελίδα (`1/1`, `1/2`, `1/3+2/3`, `2/3+1/3`) ως προεπιλογή με 7 έτοιμα templates, επιλογή φόντου (Λευκό / Warm Beige / Soft Grey), πλευρικό μενού πλοήγησης με live scroll-spy, `RichMedia` & `SketchPad` blocks, έξυπνη Α4 σελιδοποίηση με προστασία ορφανών τίτλων, native iPad touch scroll & pinch-to-zoom, και προεπιλεγμένη γραμματοσειρά **Καλλιγραφική** (με αναδρομική εξαγωγή Word Text Boxes, πινάκων & εικόνων στο `docxReader.ts`).
  * **Παιδαγωγικές Στρατηγικές & Μαθητική Συνεργασία:** Επιλογέας στρατηγικής (**Pedaste 2015 5-phase Inquiry**, **Classic Worksheet**, **4C Skills**), νέο διαδραστικό block **Στρατηγική Ελέγχου Μεταβλητών (CVS)** συνδεδεμένο με το Σωκρατικό πρωτόκολλο του **Αλβέρτου**, επιλογή **Ατομικής vs Ομαδικής εργασίας (2–4)** και δέσμευση μοναδικού ψευδωνύμου μαθητή ανά Live Σενάριο.
* **Side-by-Side Split View 2 Εγγράφων & Client-side Εισαγωγή `.pptx` / `.docx` (`src/features/splitView/*`, `src/utils/pptx/pptxImporter.ts`, `src/components/panels/PresentationControlBar.tsx`, `src/utils/docx/docxCanvasImporter.ts`):**
  * **Split View (`Columns2`):** Άνοιγμα 2 σημειώσεων δίπλα-δίπλα (ή της ίδιας σημείωσης 2 φορές) με ανεξάρτητο scroll & zoom, συρόμενο διαχωριστικό, click-to-focus navy περίγραμμα & πλήρη απόδοση HTML text boxes / Scenario blocks.
  * **`.pptx` & `.docx` Import:** Client-side εισαγωγή PowerPoint με fullscreen **Presentation Mode** (`PresentationControlBar.tsx`, αποκλειστικά για `.pptx`) και άμεση εισαγωγή Word (`.docx`) μέσω Drag & Drop / Άνοιγμα Αρχείου με πλήρη εργαλεία PDF.
* **Read-Only Admin View, Νέα Βίντεο Οδηγιών (EL & EN) & Πλάνο `STARTER` (`src/features/adminViewer/*`, `src/components/header/GuestReadOnlyBanner.tsx`, `public/tutorial-videos/*`, `src/features/plans/`):**
  * **Read-Only Admin View (Eye Toggle):** Απομονωμένη προεπισκόπηση χρήστη (σημειώσεις, Teacher Portal, SPSS & Fake Data Sandbox, Sim & Live PDF playback) χωρίς καμία εγγραφή, συν `GuestReadOnlyBanner.tsx`.
  * **6 Νέα Προοδευτικά Βίντεο Οδηγιών (`public/tutorial-videos/`):** `Προσομοιώσεις Φυσικής` (`prosomoioseis-fysikis`, 3:09), `Δημιουργία Σεναρίου` (`dimiourgia-senariou`), `Επίλυση Σεναρίου` (`epilysi-senariou`) + οι 3 αγγλικές εκδόσεις (`simulation-creation-en`, `scenario-creation-en`, `student-scenario-en`) με πλήρη cursor choreography, αυθεντικά ExplainBoards UIs & ενισχυμένη σκιά στα βελάκια carousel.
  * **Πλάνα Χρήσης:** Μετονομασία του `FREE` σε **`STARTER`** με ρητή ενημέρωση δωρεάν ορίων στο `LiquidUpgradeModal.tsx`.

---

### ✨ Προηγούμενες Βελτιώσεις (`v1.3.0` — 19 Δεκεμβρίου 2026 — `SpssDataAnalysisBeta0.1` / `pkg v1.1.13`): Στατιστική Μελέτη (SPSS), Διαχρονική Ανάλυση Pre–Post & Ισότητα (Equity), Σωκρατικός Βοηθός «Αλβέρτος», AI Δημιουργία/Μετατροπή Φύλλων Εργασίας, Infographics & Σκίτσων, Επίμονες AI Εργασίες & Συμμετρία Κόμβων
* **Σωκρατικός Ψηφιακός Βοηθός Μαθητή «Αλβέρτος» (`src/features/worksheets/albert/`, `functions/src/albertTutorProxy.ts`):**
  * **3 Επίπεδα Καθοδήγησης ανά Ερώτηση Κλειστού Τύπου:** Ο καθηγητής επιλέγει ανά ερώτηση (Πολλαπλή Επιλογή, Σωστό/Λάθος, Κενά, Υπόθεση Puzzle) μεταξύ **`Αλβέρτος` (Χωρίς)**, **`Αλβέρτος Hint`** (στατική ή AI-παραγόμενη υπόδειξη με `0 tokens` στους μαθητές) και **`Αλβέρτος AI`** (ανοιχτός Σωκρατικός διάλογος καθοδηγούμενης διερεύνησης με όριο **5 ή 10 ερωταπαντήσεις**).
  * **UI/UX Καθηγητή & Μαθητή (`AlbertTeacherHelpPopover.tsx`, `AlbertStudentAssistant.tsx`, `public/images/albert-avatar.webp`):** Draggable & bottom-right resizable Frosted Warm Liquid Glass παράθυρο ρυθμίσεων καθηγητή, responsive mobile Bottom Sheet & desktop Modal για τον μαθητή, ταχύς hedged `2.5s` Cloud Function proxy (`albertStudentTutor` σε `europe-west1` με `thinkingBudget: 0` και IP/UID rate-limiting για ανώνυμους Live PDF μαθητές), και πλήρης καταγραφή hints & διαλόγων στα στατιστικά (`StepAnswerRecord.albertTranscript`).
* **Στατιστική Μελέτη (SPSS), Παραγοντική Ανάλυση (EFA), Διαχρονική Πορεία & Ανάλυση Ισότητας (`src/features/teacherPortal/`, `firestore.rules`):**
  * **Ψυχομετρικός Πυρήνας & Παραγοντική Ανάλυση (`psychometricsAndSpss.ts`, `StatisticalStudyPanel.tsx`):** Περιγραφικά ($N$, $M \pm SD$, Διάμεσος, IQR, Skewness/Kurtosis), Ιστόγραμμα, **Cronbach's $\alpha$**, **Item Analysis** ($p$, $r_{pb}$, μέσες προσπάθειες, χρήση Αλβέρτου), **Within-Item RCT Σύγκριση** (Χωρίς vs Hint vs Αλβέρτος AI στην ίδια ερώτηση), **Welch's $t$-test & Cohen's $d$**, **One-Way ANOVA τμημάτων** ($F$, $p$, $\eta^2$), **Διερευνητική Παραγοντική Ανάλυση (EFA · PCA + Varimax, KMO, Bartlett $\chi^2$, SVG Scree Plot με Kaiser $\lambda = 1.0$, Rotated Component Matrix & $h^2$)**, και αναλυτική 4-ενοτήτων **Ποιοτική Σύνοψη & Παιδαγωγική Αποτίμηση (APA-ready)** με 1-κλικ αντιγραφή + εξαγωγή **SPSS Data (`.csv`) & Syntax (`.sps`)**.
  * **Διαχρονική Μελέτη Ιδίου Δείγματος (`longitudinalStudyEngine.ts`, `LongitudinalTrajectoryCard.tsx`):** Παρακολούθηση του ίδιου δείγματος σε 2–$k$ φύλλα (**Pre-test → Παρέμβαση → Post-test → Delayed Post**) με **αναδρομική δήλωση ρόλου φύλλων** μέσα στη Στατιστική Μελέτη (`Pre-test` / `Παρέμβαση` / `Post-test` / `Delayed Post` / `Εκτός Μελέτης`), **Pre-test Baseline Equivalence ANOVA**, **Paired Samples $t$-test**, **Hake Normalized Learning Gain $\langle g \rangle$**, **Repeated Measures ANOVA** ($F$, $p$, $\eta_p^2$), **Group × Time Gain-Score ANOVA**, SVG καμπύλες μάθησης ανά ομάδα + **ατομική προβολή μαθητή**, και εξαγωγή **Longitudinal SPSS (`.csv`) + Mixed Repeated Measures ANOVA Syntax (`.sps`)**.
  * **Κάρτα Ερευνητικού Προφίλ Σχολείου/Τμημάτων & Ανάλυση Ισότητας (`ResearchProfileCard.tsx`, `equityAndSubgroupEngine.ts`, `EquityModerationCard.tsx`, `StudentWorksheetGateModal.tsx`):** Ορίζεται μία φορά στο **Προφίλ Καθηγητή** (Γεωγραφικό/Κοινωνικο-οικονομικό Πλαίσιο Σχολείου + Ισότητα & Ομάδα ανά Τμήμα + GDPR-safe 1-time ανώνυμο Φύλο/Γλώσσα μαθητή) και παράγει αυτόματα συγκρίσεις **Ισότητας Φύλων**, **Προφίλ Σχολείου**, **Γλωσσικού Υποβάθρου**, **Μείωσης Χάσματος (Gap Closure)** από τον Αλβέρτο AI και εξαγωγή **2-Way Moderation SPSS (`.csv` / `.sps`)**.
  * **Απομονωμένο Demo Sandbox (`demoSandboxService.ts`, `demo_worksheet_submissions`):** 1-κλικ δημιουργία **300 ρεαλιστικών μαθητών** ενός Ημιαστικού/Μεσοαστικού Γυμνασίου σε **5 διαχρονικά φύλλα** (`Pre-test` → `Πίεση` → `Hooke` → `Newton` → `Post-test` = `1.500` υποβολές) με 3 ισοδύναμες ομάδες RCT (100 Έλεγχος / 100 Hint / 100 Αλβέρτος AI), 2-παραγοντική δομή & 1-κλικ καθαρισμό χωρίς καμία ανάμειξη με πραγματικούς μαθητές.
* **Νέες AI Δημιουργίες, Background Persistence & Γραφιστικά Εργαλεία (`src/stem-engines/ai/`, `src/features/worksheets/importer/`, `src/canvas-tools/nodes/`):**
  * **AI Δημιουργός & Μετατροπέας Φύλλων Εργασίας (`aiWorksheetGenerator.ts`, `aiWorksheetConverter.ts`, `worksheetNotebookBuilder.ts`, `WorksheetImportPreviewModal.tsx`):** Αυτόματη σύνθεση διαδραστικού φύλλου από θέμα ή link σχολικού βιβλίου (`ebooks.edu.gr`, με PhET embeds & compact σελιδοποίηση), καθώς και έξυπνη εισαγωγή/μετατροπή υπαρχόντων PDF/DOCX σε native ExplainBoards blocks.
  * **AI Αποδόμηση Έτοιμου Infographic (`aiInfographicDecomposer.ts`):** Εισαγωγή έτοιμου PDF/εικόνας infographic με αυτόματη ανίχνευση portrait/landscape, διαφανές φόντο και διαχωρισμό σε επεξεργάσιμα κείμενα & μικρές αυτόνομες εικόνες.
  * **AI Προτάσεις Σκίτσων & Επίμονες Εργασίες Παρασκηνίου (`AiSketchSuggestionStrip.tsx`, `aiBackgroundJobsStore.ts`):** Δωρεάν AI σκίτσα στη Συλλογή Εικόνων (Google Nano Banana + Cloudflare Workers AI) που δένουν με το στυλ του καμβά, με persistent background store ώστε καμία AI δημιουργία (εικόνα, infographic, φύλλο) να μην ακυρώνεται όταν κλείνει το παράθυρο· αναλυτική καταγραφή όλων των AI εργαλείων στο Admin Dashboard (`AdminOcrAnalyticsView`).
  * **Συμμετρικό Mirror Κόμβων & Βελτιωμένο 3D Περιστροφής (`nodeMirrorSymmetry.ts`, `extrude3DRenderer.ts`):** 4ο κουμπί **Mirror** (`off | horizontal | vertical`) στους κόμβους για 120Hz συμμετρική παραμόρφωση απέναντι κόμβων & Bézier λαβών, ομαλή 360° 3D περιστροφή με ισημερινούς, και προεπιλογή γραμματοσειράς κειμένου `Ακριβή / 30px / Μαύρο` (με καθαρό `Ω`/`Ώ` fallback).

---

### ✨ Προηγούμενες Βελτιώσεις (`v1.2.8` — 13 Δεκεμβρίου 2026 — `StudentDataCollection` / `pkg v1.1.13`): Διαδραστικά Φύλλα Εργασίας, Πάνελ Καθηγητή (Διαχείριση Δεδομένων & Στατιστικά Απαντήσεων Μαθητών), Κοινότητα Καθηγητών, Εξαγωγή PDF Μαθητή, Καθαρό Google Sign-In & GDPR Διαγραφή Λογαριασμού
* **Διαδραστικά Φύλλα Εργασίας (`src/features/worksheets/`):**
  * **10 Τύποι Αντικειμένων (`WorksheetLeftDock.tsx`, `WorksheetBlockCard.tsx`, `TableGraphAndVideoBlocks.tsx`, `HypothesisPuzzleBlockView.tsx`, `StudentUploadBlockView.tsx`, `StudentVoiceAndSketchInputs.tsx`):** Ενότητα (`section-header`), Πίνακας Τιμών, Διάγραμμα, Συνδυασμένος Πίνακας+Διάγραμμα, Πολλαπλή Επιλογή (κάθετη/πλέγμα διάταξη & auto-grow), Σωστό/Λάθος, Κείμενο με Κενά (Cloze), **Υπόθεση Puzzle** (αυτόματος διαχωρισμός πρότασης καθηγητή σε κουμπωτά puzzle blocks με εναλλακτικά ρήματα/μεταβλητές & αχνό φόντο μόλις συμπληρωθεί), **Ανέβασμα / Απάντηση Μαθητή** (φωτογραφία, κάμερα κινητού, κείμενο, link, **🎙️ φωνητική απάντηση** & **✏️ μικρός καμβάς χειρόγραφου**), και **Ενσωματωμένο YouTube / PhET / GeoGebra** (παίζει απευθείας μέσα στο φύλλο χωρίς έξοδο).
  * **Αυτόματη Αρίθμηση, Υβριδική Πλοήγηση Μαθητή & Έλεγχος ανά Ερώτηση (`worksheetIndexUtils.ts`, `WorksheetStudentNavOverlay.tsx`, `worksheetSmoothScroll.ts`):** Αυτόματη αναπροσαρμογή αρίθμησης (πάνω → κάτω) για όλα τα αντικείμενα, υβριδικό sticky/draggable μενού πλοήγησης με ενότητες & **GPU smooth glide scroll** σε ενδιάμεσες σελίδες, και επιλογή ανά ερώτηση **`✓ Έλεγχος` / `Χωρίς έλεγχο`** (`allowSelfCheck`) ώστε ο καθηγητής να ορίζει αν ο μαθητής βλέπει άμεσα αυτοέλεγχο.
  * **Pure Copy, Multi-Select (`Shift+Click` & Λάσο), Group/Ungroup & 1-Click Undo (`PageWorksheetBlocksOverlay.tsx`, `favoriteWorksheetBlocksStore.ts`, `finalizeLassoSelection.ts`):** Το κουμπί αντιγραφής κάνει καθαρό Copy (χωρίς άμεσο κλώνο), υποστηρίζεται πολλαπλή επιλογή με **`Shift + Click`** και με **Λάσο**, πλωτή Warm Liquid Glass μπάρα (**Group / Ungroup**, **Copy**, **Cut**, **Delete** + `Cmd/Ctrl+C/X/V`, `Delete`, `Escape`), cross-page drag, κόκκινες γραμμές ευθυγράμμισης, **❤️ Αγαπημένα αντικείμενα**, SVG μικρογραφίες στη Βιβλιοθήκη (`renderSvgWorksheetBlocksPreview.tsx`), έξυπνη συλλογή **`Φύλλα Εργασίας`** στο Δέντρο Φακέλων, και **`Λήψη PDF`** ανεξάρτητων σελίδων από το preview μαθητή (`worksheetPdfRenderer.ts`).
* **Πάνελ Καθηγητή — Διαχείριση Δεδομένων, Στατιστικά & Απαντήσεις Μαθητών (`src/features/teacherPortal/`, `firestore.rules`):**
  * **Προφίλ Καθηγητή & Μοναδικό `@Nickname` (`TeacherPortalView.tsx`, `teacherPortalService.ts`):** Πλήρης ξεχωριστή σελίδα **Διαχείριση Δεδομένων** (στο στυλ του Admin Panel) με πρώτο tab το **Προφίλ Καθηγητή** (ξεχωριστά Επώνυμο / Όνομα από Google, read-only Email, Ειδικότητα, Σχολείο, Τμήματα) και δέσμευση μοναδικού κωδικού καθηγητή (`teacher_nicknames/{nicknameLower}`, π.χ. `@FreiderikosK`) ώστε να συνδέονται οι μαθητές στα φύλλα του.
  * **Είσοδος Μαθητή / Επισκέπτη & Υποβολή Απαντήσεων (`StudentWorksheetGateModal.tsx`, `studentSessionStore.ts`):** Όταν ανοίγει ένα Ζωντανό Φύλλο Εργασίας, ο χρήστης επιλέγει **Επισκέπτης** (άμεση δοκιμή χωρίς αποθήκευση) ή **Μαθητής** (εισάγει Nickname Καθηγητή, προαιρετικά **Τμήμα** με αυτόματη κανονικοποίηση `α1` / `Α1` / `a1` → `Α1`, και το δικό του Nickname/Κωδικό Μαθητή). Με το κουμπί **`Υποβολή`** οι απαντήσεις αποθηκεύονται με ασφάλεια στο `worksheet_submissions` (Firestore Security Rules: write-only για μαθητές, read-only για τον ιδιοκτήτη καθηγητή).
  * **Στατιστικά & Προβολή Αποτελεσμάτων (`TeacherPortalView.tsx`):** Επισκόπηση συνολικών υποβολών/ποσοστών επιτυχίας, προβολή **ανά Φύλλο Εργασίας** (εμφανίζονται πάντα όλα τα φύλλα που έχει δημιουργήσει ο καθηγητής), φιλτράρισμα **ανά Τμήμα**, και καρτέλα **Μαθητές & Ατομική Πρόοδος** με αναλυτικό drill-down σε κάθε φύλλο και κάθε απάντηση του μαθητή.
* **Κοινότητα Καθηγητών, Ρόλοι Χρηστών, Καθαρό Google Sign-In & GDPR (`src/features/community/`, `src/firebase.ts`, `src/services/accountDeletionService.ts`, `public/privacy.html`):**
  * **Κοινότητα (`CommunityHubView.tsx`, `communityFirestoreService.ts`):** Δημόσια βιβλιοθήκη για διαμοιρασμό σημειώσεων & φύλλων εργασίας με αναζήτηση, φίλτρα, αγαπημένα, προεπισκόπηση sandbox (οι αλλαγές δεν αποθηκεύονται εκτός αν γίνει κλώνος) & live Admin επεξεργασία (`CommunityAdminEditPill.tsx`), ενώ ο φάκελος **Ιδέες** (8 demo αρχεία) παραμένει δημόσιος σε όλους χωρίς διαρροή `Γενικά` σε νέους χρήστες.
  * **Καθαρό Google Sign-In & GDPR Διαγραφή Λογαριασμού:** Αφαίρεση Google Drive scopes από το απλό login (καμία κόκκινη προειδοποίηση Google, με το Drive sync άθικτο), επιλογή ρόλου Καθηγητής/Μαθητής, μόνιμη διαγραφή λογαριασμού Firebase Auth + Firestore μέσα από το Προφίλ (`DeleteAccountModal.tsx`), αφαίρεση 16:9 Live TV UI (με ανέπαφο native iPad HDMI) και ενημέρωση `/privacy` & `/terms` (`https://explainboards.web.app`, *Κωνσταντίνος Φρειδερίκος, Φυσικός*).

---

### ✨ Προηγούμενες Βελτιώσεις (`v1.2.7` — 12 Δεκεμβρίου 2026 — `aiAnimationInfographicBeta` / `pkg v1.1.12`): AI Editable Infographic, Διαδραστικά AI & Preset Animations (με Αποθήκευση στη Σελίδα, Αγαπημένα & Live PDF), Διόρθωση 9 Κομμένων Εικόνων Βιβλιοθήκης, Διαγραφή Κόμβων Boolean & Απομόνωση Διαγραμμάτων Μηχανικής
* **AI Editable 1-Page A4 Infographic (`src/stem-engines/ai/aiInfographicGenerator.ts`, `src/components/toolbar/InfographicToolbarButton.tsx`):**
  * Δημιουργία 100% επεξεργάσιμου Infographic (native `StrokeObject`, `TextObject`, `ImageObject`, 1-κλικ Undo) σε 3 στυλ (**Σημειώσεων**, **Μονόχρωμο**, **Vintage Da Vinci**), με έξυπνη ανίχνευση κενής vs γεμάτης σελίδας, κληρονομιά γραμματοσειράς από τον τίτλο (συμπεριλαμβανομένου του `ΟΡΙΣΜΟΣ`), bold μόνο στους τίτλους, στρογγυλεμένες γωνίες (`10px`), άνετα περιθώρια πλήρους Α4, Library-first αντιστοίχιση εικονογραφήσεων (`STEM_VECTORS_CATALOG` + `MIND_MAPS_CATALOG`), και αυστηρό ελληνικό Unicode guard (απόρριψη Greeklish + προτεραιότητα πλήρων Flash μοντέλων).
* **Υβριδικά Διαδραστικά AI & Preset Animations (`src/stem-engines/ai/aiAnimationGenerator.ts`, `presetAnimationsLibrary.ts`, `favoriteAiAnimationsStore.ts`, `src/components/workspace/PageAiAnimationsOverlay.tsx`):**
  * **Ενιαίο Dropdown Κουμπί ✨ (`Infographic | Animation`)**: 0-token έτοιμα ExplainBoards-style animations (Κατακόρυφο/Οριζόντιο Ελατήριο, Απλό Εκκρεμές, Βρασμός/Τήξη με ποτήρι ζέσεως & θερμόμετρο, Κύκλωμα Ohm, Τροχιά) + Gemini Generative Canvas Animations για οποιοδήποτε θέμα (*Στάσιμο Κύμα*, *Κύκλος Νερού*, *Οξείδωση* κ.λπ.) με visual-first κανόνα (όχι μεγάλα κείμενα μέσα στον καμβά, 11.5px font cap, `ResizeObserver` 1:1, `temperature: 0.2`).
  * **Μόνιμη Κατηγορία Αντικειμένων `NotePage.aiAnimations` + Crystal Two-Tier Liquid Glass + Live PDF**: Κάθε animation αποθηκεύεται στη σελίδα (Firestore + IDB + Mac ↔ iPad sync), έχει 100% διάφανο φόντο, drag/resize, διάφανο **📷 Στιγμιότυπο**, **❤️ Αγαπημένα Animations** με 1-κλικ επαναφορά (`0 tokens`), και **παίζει διαδραστικά στο Live PDF του μαθητή** (read-only).
* **Διόρθωση Βιβλιοθήκης & Editor Bugs (`public/mind_maps/premium_pdf/`, `boundsAndDiagramHelpers.ts`, `nodeAndOverlayHelpers.ts`, `App.tsx`):**
  * Αντικατάσταση **9 κομμένων εικόνων** της βιβλιοθήκης (`premium_bases_safety_washing_hands_faucet`, `premium_acids_safety_goggles_gloves`, `enzyme_catalysis`, `connective_tissue`, `3gears`, `atm_effects`, `skin_vs_neuron`, `eco_human_pollution`, `eco_fire_flood`) με ολόκληρες διαφανείς WebP εκδόσεις (`?v=2` cache-bust).
  * Ενεργοποίηση διαγραφής κόμβων (`🗑️`) σε όλα τα Boolean combined `polygon` σχήματα & κλειστά πολύγωνα.
  * Οριστική απομόνωση `gravityGraphs` ανά σελίδα (frame-0 guard) ώστε να μη διαρρέουν διαγράμματα Μηχανικής σε νέες σελίδες.

---

### ✨ Προηγούμενες Βελτιώσεις (`v1.2.6` — 11 Δεκεμβρίου 2026 — `englishAdded` / `pkg v1.1.11`): Πλήρης Διεθνοποίηση EL/EN (App, Landing, 10 Showcase Σημειώσεις, Συλλογή & 3 Αγγλικά Βίντεο), Γραμματοσειρά «Ακριβή», Ελάχιστοι Bézier Κόμβοι Boolean, Copy/Paste Ακριβείας, Max-Fit 2-Page Spread & Native 1:1 iPad Scroll
* **Πλήρης Διεθνοποίηση EL / EN (`src/i18n/`, `scripts/audit-i18n.mjs`, `public/showcase/en/`, `public/tutorial-videos/*/en/`):**
  * **Αρθρωτή & Lazy Αρχιτεκτονική Γλωσσών:** Προσθήκη `I18nContext`, `LanguageSwitcher` (1-κλικ `GR / EN` με υδρόγειο τέρμα δεξιά) και lazy-loaded αγγλικών πακέτων (`0 KB` επιβάρυνση στα Ελληνικά), με ελεγκτή κάλυψης `npm run i18n:audit` (`99.9%` AST-verified κάλυψη σε όλα τα UI αρχεία, Modals, Periodic Table, OCR menus, Stopwatch, & on-canvas Simulation HUDs).
  * **Landing Page (EN + UI Polish):** Αγγλικές εκδόσεις όλων των 4 animated simulation GIFs, των 5 στατικών αφισών μαθημάτων (`public/showcase/en/`) και των inline SVGs, αφαίρεση `LIVE`/`PRO` badges με ομοιόμορφα 18px μονόχρωμα εικονίδια στα showcase tabs, και καθαρό κουμπί **`Είσοδος` / `Enter`** (χωρίς όνομα) όταν ο χρήστης είναι ήδη συνδεδεμένος.
  * **Συλλογή Εικόνων & 10 Δημόσια Σημειωματάρια (`shapeLibraryCatalog.en.ts`, `showcaseNotebooks.en.ts`, `showcaseNotebookLocalizer.ts`):** Πλήρης μετάφραση τίτλων/tags/αναζήτησης και `224` STEM vector SVGs + 3D stickmen (με αυτόματη απόκρυψη rasters με καμένα ελληνικά στο EN), καθώς και απομονωμένο lazy αγγλικό πακέτο (`8.91 KB` gzip) για όλα τα 10 Δημόσια Σημειωματάρια (`Σημειώσεις` / `Notes`) διατηρώντας 100% ανέπαφο το ελληνικό Firestore master.
  * **3 Αγγλικά (en-US) Προοδευτικά Βίντεο Οδηγιών:** Πλήρης παραγωγή αγγλικών βίντεο (`Potential Difference`, `Water Cycle`, `Hooke's Law`) με US φωνή, αγγλικά χειρόγραφα, αγγλικά μενού & αγγλικά thumbnails (επιλέγονται αυτόματα σε μη-ελληνικές γλώσσες).
* **Νέα Χειρόγραφη Γραμματοσειρά «Ακριβή» (`public/fonts/ExplainBoardsAkrivi.otf`, `ExplainBoardsAkriviBold.otf`):**
  * Προσθήκη custom OpenType γραμματοσειράς **«Ακριβή»** (Regular & Bold) αμέσως μετά τη «Νίκη» με βελτιστοποιημένο `0`, `ς` και ευθυγραμμισμένο πεζό `χ` στο x-height.
* **Clipboard & Copy/Paste Ακριβείας (`copySelectionToSystemClipboard.ts`, `clipboardAndSelectionOps.ts`, `storageAndDriveSyncEffects.ts`, `handleEditorKeyboardShortcuts.ts`):**
  * Εξάλειψη διπλών/τριπλών επικολλήσεων (`260 ms` dedup, in-flight lock, `Cmd+V` key-repeat guard).
  * Εσωτερικό Copy/Paste επικολλά πάντα τα **ακριβή διανυσματικά αντικείμενα** στο αρχικό τους μέγεθος (fast-path + PNG IHDR pixel-dimension match) αντί του 2x PNG snapshot, και διατηρεί **100% τη γραμματοσειρά, μέγεθος & στυλ** κειμένου (`Πένα`, `Νίκη`, `Ακριβή` κ.λπ.) ακόμη και κατά την αντιγραφή μέσα από ενεργό πλαίσιο επεξεργασίας (`onWindowCopy`).
* **Γραφιστικά, Κόμβοι Bézier, Boolean & Επιλογή (`ringToMinimalBezier.ts`, `shapeBooleanOps.ts`, `drawStrokeOnContext.ts`, `nodeAndOverlayHelpers.ts`, `renderStaticScene.ts`, `pointerDownSelectionAndTools.ts`, `canvasHitTestHelpers.ts`):**
  * **Ελάχιστοι Illustrator-grade Κόμβοι Bézier στα Boolean Σχήματα:** Ο νέος αλγόριθμος `ringToMinimalBezierPoints` μετατρέπει τα καμπύλα τμήματα Boolean (π.χ. Ένωση/Αφαίρεση κύκλου + παραλληλογράμμου) από `~58` πολυγωνικά σημεία σε μόλις **`7` καθαρούς κόμβους Bézier**.
  * **Πλήρεις Μωβ Λαβές Bézier & Προσθήκη/Διαγραφή Κόμβων:** Ζωντανή απόκριση custom μωβ λαβών σε κύκλους/ελλείψεις, εμφάνιση και των δύο λαβών σε πρώτο/τελευταίο κόμβο κλειστών σχημάτων, και προσθήκη/διαγραφή κόμβων σε Boolean πολύγωνα με ακριβή υποδιαίρεση de Casteljau (`0.00 px` αλλοίωση καμπύλης).
  * **Πάνω-Δεξιά Γωνία Επιλογής (`NE`), Alignment Snap & Circuits:** Καθαρός διαχωρισμός ζώνης Resize (τελίτσα + εσωτερικά) από το μεγαλύτερο εξωτερικό καμπύλο βέλος περιστροφής (`rotArcR = 15.5 px`), zoom-aware alignment snap (`Alt` απενεργοποιεί το snap), και απενεργοποίηση circuit wire snapping όταν το `Sim` panel είναι κλειστό.
* **Προσομοιώσεις, Max-Fit 2-Page Spread & Native 1:1 iPad Scroll (`gravityRenderer.ts`, `gravityPhysicsStep.ts`, `EditorNavHeader.tsx`, `canvasTouchAndWheelEffect.ts`, `undoRedoAndPageOps.ts`):**
  * **Προοδευτικό Start → End Σβήσιμο Τροχιάς Μηχανικής:** Μόλις σταματήσει το σώμα, η τροχιά εξαφανίζεται γρήγορα (`0.08 s` καθυστέρηση + `0.55 s` sweep) σταδιακά από την αρχή προς το τέλος της.
  * **Διαγράμματα Θερμότητας:** Σωστή αρχική τοποθέτηση εντός οθόνης και μετακίνηση με κλικ πάνω στους άξονες.
  * **Max-Fit 2-Page Spread:** Το κουμπί 2 σελίδων προσαρμόζει άμεσα 2 σελίδες δίπλα-δίπλα στο μέγιστο πλάτος κάθε οθόνης.
  * **Native 1:1 iPad Touch Scroll & Ομαλό Φρενάρισμα:** Κατάργηση τεχνητού πολλαπλασιαστή 4.2×, αληθινό 1:1 tracking δαχτύλου, όριο εκτόξευσης `4.5 px/ms` και ομαλό φρενάρισμα `0.925`/frame.

---

### ✨ Προηγούμενες Βελτιώσεις (`v1.2.5` — 9 Δεκεμβρίου 2026): Νέα Χειρόγραφη Γραμματοσειρά «Νίκη» (Regular & Bold), Α4 Πρόσφατα Ανοιγμένα (2–8 κάρτες), Zero-Flash Δημόσιος Φάκελος & Wave 6 Modular Refactoring (`43` Νέα Modules)
* **Νέα Custom Χειρόγραφη OpenType Γραμματοσειρά «Νίκη» (`public/fonts/ExplainBoardsNiki.otf`, `ExplainBoardsNikiBold.otf` — `v3`, `index.html`, `EditorTopToolbar.tsx`, `EditorPagesWorkspace.tsx`, `textFormattingAndLayout.tsx`, `src/services/pdfAndDrive/pdfTextAndKatexRenderer.ts`):**
  * Δημιουργία πλήρους ελληνικής & λατινικής χειρόγραφης γραμματοσειράς **«Νίκη»** (Regular `400` & Bold `700`, `295` Unicode χαρακτήρες με όλους τους τόνους/διαλυτικά, καθαρές μονοκοντυλιές `ς`, `Ο`, `Ό`, `Μ`, `Σ`, ψηφία `0–9` & σύμβολα), τοποθετημένης αμέσως **μετά το «Πένα»** στον επιλογέα γραμματοσειρών, στο πλωτό μενού πλαισίου κειμένου, στο PDF export και στο idle font preload (`editorIdlePrefetch.ts`).
* **Βιβλιοθήκη — Α4 Αναλογία Πρόσφατων (2–8 Κάρτες) & Zero-Flash Δημόσιος Φάκελος (`RecentlyOpenedStrip.tsx`, `LibraryWorkspaceView.tsx`, `localAndIdbSync.ts`, `publicShowcaseLogic.ts`, `publicShowcaseSyncEffect.ts`):**
  * **Δυναμικά `2–8` Α4 Πρόσφατα σε Πλήρες Πλάτος:** Όταν όλες οι πρόσφατες σημειώσεις είναι κατακόρυφες, κλειδώνουν στην αληθινή αναλογία **Α4 (`210/297`)** και γεμίζουν δυναμικά όλο το φάρδος με όσες κάρτες χωράνε (`2` έως `8`, αύξηση fast shelf cache από `6 → 8`), ενώ όταν υπάρχει έστω 1 οριζόντια σημείωση διατηρείται 100% ανέγγιχτος ο αναλογικός συνδυασμός `16fr / 9fr`.
  * **Zero-Flash «Σημειώσεις» (Δημόσιο) στο Refresh:** Προσθήκη `localStorage` cache (`loadCachedPublicShowcaseMeta` / `saveCachedPublicShowcaseMeta`) και ενημέρωση προεπιλογών σε Γκρι-Μπλε (`#475569`) + `clipboard`, εξαλείφοντας το 1s πορτοκαλί flash κατά το refresh.
* **Wave 6 Μεγάλη Αρθρωτή Διάσπαση (`43` Νέα Domain Modules, `0` Regressions στα 120Hz / React 19 / Undo-First):**
  * **Φάση 1 (Backend, PDF/Drive, OCR, Lifecycle Effects):** `functions/src/index.ts` (`1.708 → 9` γρ. → `5` modules), `googleDrivePdfSync.ts` (`5.059 → 14` γρ. → `6` modules στο `src/services/pdfAndDrive/`), `lassoOcrAndMathHandlers.ts` (`2.875 → 9` γρ. → `4` modules), `appLifecycleEffects.ts` (`2.813 → 9` γρ. → `4` modules στο `src/hooks/effects/`).
  * **Φάση 2 (UI Components & Panels):** `SimulationHostPanel.tsx` (`2.811 → 886` γρ. → `SpringControlPanel`, `ForceAndPendulumControlPanel`, `AtomReactionControlPanel`), `EditorTopToolbar.tsx` (`3.787 → 770` γρ. → `5` sub-bar components), `LibraryWorkspaceView.tsx` (`4.575 → 2.537` γρ. → `LibraryGridView`, `LibraryListView`, `LibraryFileGearDropdown`), `EditorPagesWorkspace.tsx` (`4.305 → 1.356` γρ. → `PageTextBoxesOverlay`, `PageSelectionAndStudioOverlays`).
  * **Φάση 3 (Renderers):** `HeatRenderer.ts` (`5.624 → 396` γρ. → `5` Canvas2D render modules).
  * **Φάση 4 (120Hz Zero-Allocation Pointer Handlers & `App.tsx`):** `handleCanvasPointerMove.ts` (`6.350 → 985` γρ. → `3` pre-bound 0-allocation modules), `handleCanvasPointerDown.ts` (`3.775 → 1.163` γρ. → `2` pre-bound 0-allocation modules), και εξαγωγή `computeSimRelevantStrokesSig` (`src/hooks/actions/appSimRelevantStrokesSig.ts`).

---

### ✨ Νέες Βελτιώσεις (`v1.2.4` — 6 Δεκεμβρίου 2026): Βήμα-βήμα (`0,01–0,10 s`) σε Μηχανική / Εκκρεμές / Ταλάντωση, 6 Διαγράμματα Μηχανικής ανά Σελίδα, Διάγραμμα `K, U(t)` στα Ελατήρια, Αυτόματη Παύση σε Ακινησία & Έξυπνη Μετατόπιση Σελίδας
* **Βήμα-βήμα Αναπαραγωγή (`◀ / ▶` & Slider `0,01–0,10 s`) σε 3 Προσομοιώσεις (`src/simulations/ui/SimStepPlaybackCard.tsx`, `gravityStepHistory.ts`, `GravityControlPanel.tsx`, `SimulationHostPanel.tsx`, `appLifecycleEffects.ts`):**
  * Κοινό Warm Studio panel βήματος που εμφανίζεται αυτόματα σε **Παύση** για **Μηχανική (`GravityLab`)**, **Απλό Εκκρεμές** και **Ταλάντωση (Α.Α.Τ. / Ελατήρια)**.
  * Δύο κουμπιά με γεμάτα τριγωνάκια **`◀`** (προηγούμενο στιγμιότυπο) και **`▶`** (επόμενο στιγμιότυπο), ένδειξη χρόνου `t` και διακριτό slider που σκαλώνει ακριβώς ανά **`0,01 s`** (`0,01`–`0,10 s`). Στη Μηχανική διατηρεί ιστορικό στιγμιοτύπων ανά `0,01 s` (`15s`) συγχρονίζοντας σώμα, δυνάμεις, ενέργεια, τροχιά και διαγράμματα· σε Εκκρεμές & Ταλάντωση εκτελεί ακριβή χρονοαντιστρεπτή/αναλυτική μετατόπιση.
* **6 Διαγράμματα Μηχανικής (`x-t`, `y-t`, `u-t`, `uₓ-t`, `uᵧ-t`, `K, U - t`) & Νέο Διάγραμμα Ενέργειας `K, U(t)` στα Ελατήρια (`gravityGraphsRenderer.ts`, `renderSpringOverlay.ts`, `src/types/note.ts`, `src/App.tsx`, `renderStaticScene.ts`):**
  * **Νέα διαγράμματα Μηχανικής:** Προσθήκη **`y - t`**, **`uₓ - t`** και **`uᵧ - t`** σε πλέγμα 3×2 + επιλογή αρχής αξόνων **`Αρχή (0,0): Έδαφος / Εκκίνηση`** με διακριτικό σταυρουδάκι `(0,0)` πάνω στον καμβά όσο είναι ανοιχτό το `x-t` ή `y-t`.
  * **Νέο διάγραμμα ενέργειας `K, U(t)` στα Ελατήρια (Α.Α.Τ.):** 1ο τεταρτημόριο ($E \ge 0$) με διακεκομμένη γραμμή ολικής ενέργειας $E = K + U$, καμπύλες $K(t) = E\cos^2(\omega t + \varphi_0)$ & $U(t) = E\sin^2(\omega t + \varphi_0)$, drag, resize, Lasso & `Στοίχιση`.
  * **Ανεξάρτητη Αποθήκευση ανά Σελίδα (`NotePage.gravityGraphs`):** Κάθε σελίδα αποθηκεύει δικά της διαγράμματα, θέσεις `(x, y)`, μεγέθη και `Αρχή (0,0)` — ανεξάρτητα και σε 2-Page Spread View και στο Cloud Sync.
  * **Καθαρή Αλληλεπίδραση Διαγραμμάτων:** Χωρίς ενοχλητικό περίγραμμα σε κανονική χρήση· διακριτικό στρογγυλεμένο μπλε περίγραμμα **μόνο** όταν επιλέγονται με **Λάσο**, άμεση αποεπιλογή με κλικ έξω (`renderStaticScene` deps & `activeOverlaySig`), διαγραφή + ξετσεκάρισμα με **`Delete` / `Backspace`** (ακόμη και με focused checkbox/slider), και σταθερός κάτω άξονας `t` κατά το κάθετο resize `↕`.
* **Βελτιώσεις Φυσικής Μηχανικής (`gravityPhysicsStep.ts`, `gravityRenderer.ts`, `appLifecycleEffects.ts`):**
  * **Αυτόματη Παύση σε Πλήρη Ακινησία:** Μόλις όλα τα δυναμικά σώματα σταματήσουν (`0,75 s` ακινησία λόγω τριβής/αντίστασης/ανελαστικής κρούσης), σταματούν αυτόματα ο χρόνος `t` και τα διαγράμματα, η τροχιά ολοκληρώνει το ομαλό fade-out και ανοίγει η μπάρα βήματος `◀ / ▶`.
  * **Φυσική Κλίμακα Κάθετης Αντίδρασης `N` & `W`:** Το `N` κλιμακώνεται ως ακριβής λόγος προς το βάρος `W = mg` (ίσο με `W` σε οριζόντιο επίπεδο, ευδιάκριτα έξω από τη σφαίρα σε κεκλιμένα, και μεγαλύτερο από `W` στον πυθμένα καμπύλης λόγω κεντρομόλου $m u^2/R$), με το γράμμα `W` μετατοπισμένο δεξιά από το βέλος.
  * **Ανώτερο Επίπεδο Διατήρησης Ενέργειας, Χαμηλή Τριβή & Τεταρτοκύκλιο:** Checkbox **`Ανώτερο Επίπεδο`** (default OFF) με πράσινη γραμμή ισοϋψών κορυφών (`700 ms` zero-`shadowBlur`), αφαίρεση τεχνητού deadband χαμηλής τριβής ώστε η σφαίρα να καταλήγει στον πυθμένα, και ακριβής κατακόρυφη εκτόξευση από τεταρτοκύκλιο.
* **Αυτόματη Μετατόπιση Σελίδας, Διατήρηση Παραθύρων στο Refresh & Λαβή Περιστροφής (`floatingPanelPageShift.ts`, `useFloatingPanelPageShiftEffect.ts`, `ShapeLibraryPanel.tsx`, `LayersFloatingPanel.tsx`, `SimulationHostPanel.tsx`):**
  * Όταν ανοίγει το **`Sim`**, η **`Συλλογή Εικόνων`** ή τα **`Layers`**, η σελίδα σπρώχνεται ομαλά στο διαθέσιμο γκρι περιθώριο ώστε να μη σκεπάζεται (ενώ το **iPad HDMI & Live TV 16:9** παραμένουν πάντα κεντραρισμένα!).
  * Τα ανοιχτά παράθυρα (`Sim`, `Συλλογή`, `Layers`), η θέση τους και οι ρυθμίσεις τους **επαναφέρονται αυτόματα στο refresh** (με τις προσομοιώσεις πάντα σε παύση).
  * Νέα κυρτή λαβή περιστροφής επιλογής στην **πάνω-δεξιά γωνία (`NE`)** με πράσινο hover και διευρυμένη ζώνη μετακίνησης για μικρά/μεγάλα σχήματα.

---

### ✨ Προηγούμενες Βελτιώσεις (`mechanisDiagrammsReady` — `v1.2.3` / `pkg v1.1.10` — 4–5 Δεκεμβρίου 2026): Διάφανα Διαγράμματα Μηχανικής (`x-t`, `u-t`, `K, U - t`), Μαγνητικό Κλείδωμα Ταλάντωσης στη Θ.Ι., Warm Liquid Glass `Lasso Crop` + Auto-Crop Εικόνων, Inline Επεξεργασία Χημικών Αντιδράσεων & iPad Clipboard
* **Προσομοίωση Μηχανικής (`GravityLab`) — Διάφανα Διαγράμματα `x-t`, `u-t`, `K, U - t` & Εικόνες ως Σώματα (`src/simulations/modules/gravity/gravityGraphsRenderer.ts`, `types.ts`, `GravityControlPanel.tsx`, `gravitySceneBuilder.ts`, `renderStaticScene.ts`, `appLifecycleEffects.ts`):**
  * **Νέα Διάφανα Διαγράμματα πάνω στο Χαρτί:** Επιλογή από την ενότητα **`ΔΙΑΓΡΑΜΜΑΤΑ`** του dashboard Μηχανικής για **`x - t`** (θέση – χρόνος, καφέ καμπύλη `#92400e`, αυτόματη προσαρμογή σε οριζόντια ή κατακόρυφη κίνηση), **`u - t`** (ταχύτητα – χρόνος, μωβ `#9333ea`, καθαροί άξονες χωρίς μπλε οριζόντιες γραμμές), και **`K, U - t`** (κινητική `K` μπλε `#2563eb` & δυναμική `U` πράσινη `#059669` **στο ίδιο διάγραμμα**).
  * **Πλήρης Διαδραστικότητα:** Resize handles `↔` / `↕`, άμεσο drag, multi-select με Λάσο για κοινή μετακίνηση, βελάκια πληκτρολογίου, Delete/Backspace για κλείσιμο, και αυτόματο reset με την Επαναφορά.
  * **Εικόνες & Stickers ως Δυναμικά Σώματα:** Επικολλημένες εικόνες (π.χ. αυτοκινητάκια) και αντικείμενα από τη Συλλογή (`ImageObject`) αναγνωρίζονται πλέον αυτόματα ως δυναμικά στερεά σώματα στη Μηχανική.
* **Διαγράμματα Ταλάντωσης (`x-t`, `u-t`, `a-t`) — Ελεύθερη Μετακίνηση, Multi-Select & Μαγνητικό Κλείδωμα στη Θ.Ι. (`renderSpringOverlay.ts`, `handleCanvasPointerDown.ts`, `handleCanvasPointerMove.ts`, `finalizeLassoSelection.ts`, `canvasHitTestHelpers.ts`, `handleEditorKeyboardShortcuts.ts`):**
  * **Πλήρες Drag & Multi-Select:** Αποκατάσταση μετακίνησης & resize των διαγραμμάτων ταλάντωσης ακόμα και όταν το Sim panel είναι κλειστό, με κοινή επιλογή πολλών διαγραμμάτων μέσω Λάσου (`selectedSpringGraphKeys`) και ταυτόχρονη μετακίνηση (drag ή βελάκια).
  * **Μαγνητικό Κλείδωμα στη Θέση Ισορροπίας (`±14 px`):** Όταν σύρεις διάγραμμα ταλάντωσης και ο άξονας `t` πλησιάσει το ύψος της Θ.Ι., κλειδώνει αυτόματα πάνω της με πράσινη διακεκομμένη γραμμή ευθυγράμμισης & ετικέτα **`Θ.Ι.`**.
* **Επεξεργασία Εικόνων — Warm Liquid Glass `Lasso Crop` Dropdown, Auto-Crop & Καθαρό `Transparent BG` (`src/components/toolbar/ImageCropDropdown.tsx`, `EditorTopToolbar.tsx`, `imageSegmentationAndSobel.ts`, `selectionTransformAndCrop.ts`):**
  * **Warm Liquid Glass `Lasso Crop` Dropdown (`ImageCropDropdown.tsx`):** Ενοποιημένο μενού με **Απλό Λάσο** (`freehand`), **Κύκλο** (`circle` — πάτημα στη μία άκρη & σύρσιμο διαμέτρου προς την απέναντι με live οδηγό) και **Μαγνητικό Λάσο** (`magnetic`).
  * **Αυτόματο Auto-Crop σε `Transparent BG` & `Magic Wand` (`removeImageBackgroundWithTrim`):** Κόβει αυτόματα όλα τα διαφανή περιθώρια (`+2 px`) διατηρώντας το αντικείμενο στο ακριβές σημείο του καμβά (ιδανικό για τη Μηχανική!), εξαλείφει το γκρι πέπλο φωτογραφημένου χαρτιού με 8-point median border sampling, και συγχρονίζει το `originalDataUrl` μετά από κάθε Crop ώστε να μην παραμορφώνεται ποτέ η εικόνα.
* **Χημικές Αντιδράσεις (`ChemOCR`) — Άμεση Inline Επεξεργασία, Πολυχρωμία & Μικρογραφίες (`InlineReactionTextEditor.tsx`, `chemReactionColorExtractor.ts`, `renderSvgAtomReactionsPreview.tsx`, `SelectionAlignDropdown.tsx`, `renderAtomOverlay.ts`, `applyColorToSelection.ts`):**
  * **Διάφανη Inline Επεξεργασία με Διπλό Κλικ:** Επεξεργασία κειμένου & χρωματισμός επιλεγμένου τμήματος απευθείας πάνω στον καμβά με την ακριβή διάταξη της αντίδρασης, διατήρηση πολλαπλών χρωμάτων χειρογράφου (ομαδοποίηση IUPAC στοιχείων), απόδοση αντιδράσεων στις SVG μικρογραφίες Βιβλιοθήκης/σελίδων, πλήρης στοίχιση και Delete/Backspace με 1-click Undo.
* **Κάθετη Αριθμητική σε KaTeX & Frosted Warm Liquid Glass Dropdowns (`aiHandwrittenMathEval.ts`, `geometryAndAlgorithms.ts`, `LassoOcrButtons.tsx`, `SelectionAlignDropdown.tsx`):**
  * **Κάθετες Πράξεις (`\begin{array}{r}...\hline...\end{array}`):** Οι κάθετες προσθέσεις/αφαιρέσεις αποδίδονται σε καθαρό δεξιά-στοιχισμένο KaTeX, ενώ η `splitAndCleanMathLatexLines` διατηρεί πλέον ακέραια όλα τα αυτοτελή LaTeX περιβάλλοντα (`array`, `cases`, `matrix`).
  * **Crisp Frosted Liquid Glass (`bg-[#fdfbf7]/92`):** Αναβάθμιση αναγνωσιμότητας στα dropdowns `Math ▾`, `Chem ▾`, `Στοίχιση` & `Lasso Crop`.
* **Universal Clipboard & iPad Chrome / Safari PWA Paste (`clipboardAndSelectionOps.ts`, `appLifecycleEffects.ts`, `handleEditorKeyboardShortcuts.ts`, `EditorTopToolbar.tsx`, `ios/App/App/AppDelegate.swift`):**
  * Αόρατο offscreen paste sink (`getOrCreateHiddenPasteSink`, `inputMode="none"`) για άμεσο **`Cmd+V`** σε iPad Chrome & Safari Home Screen PWA χωρίς έξτρα μενού, προτίμηση `PNG/JPEG/WebP` έναντι `TIFF`, υποστήριξη `text/uri-list`, αυτόματο CORS retry για εξωτερικές web εικόνες, και αποτροπή ανάστασης παλιού εσωτερικού copy όταν υπάρχει νεότερο εξωτερικό clipboard.

---

### ✨ Νέες Βελτιώσεις (`v1.2.2` — 3 Δεκεμβρίου 2026): Floating Liquid Glass Μπάρα Εργαλείων, Responsive Mobile/Tablet Cascade, Ομαλό iPad Scroll/Drag, «Αγαπημένα» Αντικειμένων, Γραμματοσειρά «Πένα» v16 & Ακριβής Αναπήδηση Μηχανικής
* **Floating Two-Tier Liquid Glass Μπάρα & Όλα τα Μενού (`src/App.tsx`, `src/components/toolbar/EditorTopToolbar.tsx`, `.agents/rules/bestnotes-project-rules.md`):**
  * **Επιπλέουσα Διπλού Επιπέδου Liquid Glass Μπάρα (Πρότυπο για Όλα τα Μελλοντικά Μενού):** Η πάνω μπάρα εργαλείων επιπλέει (`h-0 overflow-visible`) πάνω από τον καμβά ώστε το χαρτί, οι τίτλοι και τα σχέδια να γλιστρούν απαλά από κάτω: διάφανο φόντο μπάρας (`bg-[#f7f5f0]/38 backdrop-blur-xl backdrop-saturate-180 border-b border-white/60`) στα κενά σημεία και απαλό γυαλί (`bg-[#fdfbf7]/68 backdrop-blur-md border-white/85`) στα κουτάκια κουμπιών, απόλυτα εναρμονισμένο με τα contextual sub-bars & floating bars.
  * **Κάτω Όριο Scroll & Viewport-Anchored Μαγνήτης Νέας Σελίδας (`pullToAddPageController.ts`, `undoRedoAndPageOps.ts`, `EditorPagesWorkspace.tsx`):** Όλα τα κάτω scroll clamps (`computeBottomMinPanY`, `applyPaperTransformDirect`, `startScrollMomentum`) συνυπολογίζουν πάντα το `workspaceTopPad = 98` (`pt-[98px]`) + `Math.max(48, Math.round(56 * zoom))` ώστε η κάτω άκρη της τελευταίας σελίδας και το `+ Σελίδα Μετά` να φαίνονται καθαρά σε κάθε zoom (`100%`, `123%`, `150%+`), ενώ ο μαγνήτης **«Τράβηξε & κράτα για Νέα Σελίδα»** είναι αγκυρωμένος στο κάτω κέντρο του viewport (`bottom-5`) σε κλίμακα 1:1.
  * **Σταδιακή Responsive Προσαρμογή χωρίς Απώλεια Λειτουργικών Εργαλείων:** Από `640px` και πάνω μένουν **πάντα ορατά** όλα τα 16 εργαλεία, η διακεκομμένη, το `Γεμάτο`/`Διάφανο` και το `%` διαφάνειας — μειώνονται σταδιακά μόνο τα προτεινόμενα χρώματα (`5 → 4 → 3 → 2 → 1 → 0`) και τα πάχη (`3 → 2 → 1`), με καθαρό οριζόντιο swipe/scroll αν στενέψει κι άλλο, ενώ στο κινητό (`< 640px`) εμφανίζεται συμπαγής 1-γραμμής μπάρα (`Pencil`/`All`, Μολύβι, Σβήστρα, Υπογραμμιστής, Κείμενο, Λάσο, 1ο πάχος + `px` dropdown + color picker).
* **Ομαλό iPad Touch Scroll, Long-Press Drag & Drop & Συντόμευση `X / Χ` στη Βιβλιοθήκη (`src/App.tsx`, `src/hooks/appLifecycleEffects.ts`, `src/features/library/LibraryWorkspaceView.tsx`, `RecentlyOpenedStrip.tsx`, `LibraryFolderTreeSidebar.tsx`):**
  * **Ξεχωριστό Scroll vs Drag-and-Drop σε iPad/Touch:** Η μεταφορά σημειώσεων με αφή (`pointerType !== 'mouse'`) απαιτεί πλέον σταθερό κράτημα **`320 ms`** (ενώ με ποντίκι παραμένει άμεση στα `8 px`). Κίνηση `≥ 10 px`, multi-touch ή scroll ακυρώνει το drag, επιτρέποντας 100% φυσικό native touch scrolling πάνω από τις μικρογραφίες (`[-webkit-touch-callout:none]`, χωρίς `touch-none`).
  * **Συντόμευση `X / Χ` (Επιστροφή σε Γονικό Φάκελο):** Μέσα στη Βιβλιοθήκη, πατώντας **`X`** ή **`Χ`** (`KeyX`) ενώ είστε σε οποιονδήποτε φάκελο ή υποφάκελο, ανεβαίνετε ένα επίπεδο πίσω βήμα-βήμα μέχρι την κεντρική `Βιβλιοθήκη` (απενεργοποιείται αυτόματα σε πεδία κειμένου/modals).
* **Συλλογή Εικόνων & Σχημάτων — «Αγαπημένα», Αστεράκια & Ρυθμιζόμενο Ύψος (`src/components/panels/ShapeLibraryPanel.tsx`, `EditorTopToolbar.tsx`, `RichHoverTooltip.tsx`, `librarySyncAndFolderOps.ts`, `lassoOcrAndMathHandlers.ts`):**
  * **Μετονομασία `Στοιχεία μου` → `Αγαπημένα`** σε όλα τα tabs, κουμπιά, tooltips & ειδοποιήσεις, με αποθηκευμένο `sourceCatalogKey` για αποφυγή διπλοτύπων.
  * **Αστεράκι Αγαπημένων (`<Star />`) σε Όλες τις Κατηγορίες (`Επιστήμες`, `Σκίτσα`, `Εικονίδια`, `Αγαπημένα`):** Κενό/γεμάτο κεχριμπαρένιο αστεράκι για 1-κλικ προσθήκη ή αφαίρεση από τα `Αγαπημένα`, με το `✏️` τακτοποιημένο ακριβώς από κάτω (`w-6 h-6`).
  * **Ψηλότερο & 120Hz Resizable Παράθυρο:** Επέκταση ύψους (`top: 116px`, `max-h-[calc(100vh-132px)]`), `content-start auto-rows-max` σε όλα τα grids (χωρίς τέντωμα καρτών), κάτω λαβή αλλαγής ύψους (`cursor-ns-resize`, διπλό κλικ για επαναφορά) με αποθήκευση ανά συσκευή & προσανατολισμό (`bestnotes_shape_lib_height_v1:<touch|desktop>_<portrait|landscape>`), και συμπαγής προεπισκόπηση έως 6 `Αγαπημένων` στο tab `Όλα` (με `Δες όλα →` και χωρίς διπλό scrollbar).
* **Γραμματοσειρά «Πένα» (`ExplainBoardsPen.otf` & `ExplainBoardsPenBold.otf` — `v16`, `index.html`):**
  * Επανασχεδιασμός των ψηφίων **`1`**, **`2`**, **`8`** πιο κοντά στις αναλογίες της «Χειρόγραφο» (`Playpen Sans`), προσθήκη κλασικής ελληνικής οριζόντιας γραμμής στο **`7`**, και πιο γλυκιά εσωτερική καμπύλη στο πάνω αριστερό τόξο του **`2`** (`?v=16`).
* **Admin Dashboard — Πραγματικοί Μοναδικοί Επισκέπτες, Ακριβής Χρέωση Blaze Hosting CDN, AI/OCR Layout & Drive Backup `30 λεπτών` (`functions/src/index.ts`, `src/firebase.ts`, `src/services/trafficService.ts`, `src/hooks/useAppTelemetry.ts`, `src/features/admin/AdminTrafficView.tsx`, `AdminOcrAnalyticsView.tsx`, `AdminFirebaseBillingView.tsx`, `AdminDashboard.tsx`):**
  * **Πραγματικοί Μοναδικοί Επισκέπτες (`recordUniqueVisitor`, 2nd Gen `europe-west1`, `€0` / GDPR-safe):** Καταγράφει μοναδικές συσκευές (`uniqueVisitors`) και ανωνυμοποιημένα ημερήσια SHA-256 IP hashes (`uniqueIps`) στο `daily_traffic_unique/{YYYY-MM-DD}` → `daily_traffic/{YYYY-MM-DD}`. Φιλτράρει bots/crawlers, link previews & Live TV (`?tv=`), απαιτεί πραγματική παρουσία (`≥ 4s` ορατή καρτέλα ή αλληλεπίδραση), και **εξαιρεί αυτόματα όλες τις συσκευές και IP του Admin** (`bestnotes_is_admin_device_v1` + `app_config/admin_excluded_ips`, ακόμα και σε Incognito). Προστέθηκε πράσινη κάρτα KPI **`Πραγματικοί (Μοναδικοί)`** και στήλες `Πραγματικοί` / `Μοναδικές IPs` στον πίνακα & στο CSV export.
  * **Ακριβής Υπολογισμός Firebase Hosting CDN (`Blaze 10 GB/μήνα`):** Διόρθωση της δωρεάν βαθμίδας από `360 MB/ημέρα` (Spark) σε σωρευτικά **`10 GB/μήνα`** (`monthHostingBytesAccum`) στο `getAdminFirebaseUsageStats` & στον πίνακα χρεώσεων.
  * **Ενοποίηση AI/OCR Αναλυτικών:** Μεταφορά της ενότητας `Google AI Studio — Gemini API Usage` απευθείας κάτω από την `Ημερήσια Χρήση AI` στο `AdminOcrAnalyticsView.tsx`.
  * **Αυξημένο Διάστημα Google Drive PDF Backup (`2 λεπτά → 30 λεπτά`):** Αλλαγή του περιοδικού backup προς Google Drive σε `30 λεπτά` (`1800s`) σε `App.tsx`, `appLifecycleEffects.ts` και `perform*DrivePdfSync.ts`, διατηρώντας τον ζωντανό συγχρονισμό Firestore (Mac ↔ iPad) ταχύτατο (`10s` idle + άμεσο flush).
* **Προσομοίωση Βαρύτητας — Ακριβής Αναπήδηση & Οριζοντίωση Γραμμών σε Κόμβο (`src/simulations/modules/gravity/gravityPhysicsStep.ts`, `src/canvas-tools/pointer/handleCanvasPointerMove.ts`):**
  * **Καθαρή Αναπήδηση Ελεύθερης Πτώσης (`gravityPhysicsStep.ts`):** Διορθώθηκε bug όπου το `b.onGround = true` μηδένιζε τον συντελεστή αναπήδησης (`eEff = 0`) σε σώματα που έπεφταν από τον αέρα. Πλέον τα σώματα αναπηδούν πιστά βάσει `config.restitution` (αμείωτη ελαστική στο `e = 1.0`, φθίνουσα στο `e < 1`, πλαστική στο `e = 0`) και κάθε σχεδόν οριζόντιο δάπεδο (`< 1,8°`) κανονικοποιείται σε ακριβές κάθετο `(0, -1)` για απόλυτα κατακόρυφη αναπήδηση.
  * **Αυτόματο Αλφάδιασμα Hold-to-Snap σε Κόμβο (`handleCanvasPointerMove.ts`):** Όταν το τελικό άκρο μιας ευθείας κουμπώνει σε υπάρχοντα κόμβο (`endSnapHit`) με απόκλιση `< 4°` από οριζόντια/κατακόρυφη θέση, κρατά το άκρο κλειδωμένο στον κόμβο και ευθυγραμμίζει το ελεύθερο αρχικό άκρο σε ακριβές `0°` / `90°`.

---

### 📱 Νέες Βελτιώσεις (`ipadOSIntroScreeen v1.2.1`): Native iPadOS App, Ομαλή Προβολή HDMI / AirServer Cast (`16:9`), Ζωντανές Προσομοιώσεις & Ακέραιη Διαχείριση Τετραδίου
* **Ομαλή Προβολή `16:9` σε HDMI & AirServer Cast (Μηδενικό Lag — `src/utils/liveTvSync.ts`, `src/services/liveTv/useLiveTvSenderAndHdmiEffects.ts`, `src/services/liveTv/liveTvReceiverEffect.ts`, `src/features/ipadNative/attachIpadNativeBridge.ts`, `ios/App/App/AppDelegate.swift`):**
  * **Ενιαίο Καθαρό Κανάλι IPC (χωρίς διπλή αποστολή):** Αφαίρεση του legacy διπλού push `__bnNativeHdmiSend` ώστε κάθε αλλαγή να ταξιδεύει μία μόνο φορά προς την εξωτερική οθόνη (`ExternalDisplayViewController`).
  * **`O(1)` `stroke-add` Delta & Base64 Deduplication Cache (`__EB_HDMI_CACHED__`):** Κατά τη γραφή αποστέλλεται μόνο η νέα μολυβιά (`stroke-add`) αντί ολόκληρου του τετραδίου, ενώ οι μεγάλες εικόνες/φόντα μεταδίδονται μία φορά ανά session και αντικαθίστανται από lightweight cache token (`__EB_HDMI_CACHED__`) στα επόμενα frames.
  * **Έξυπνο IPC Coalescing:** Περιορισμός ροής στα **`30fps`** για viewport (`vp`), ζωντανό μελάνι (`ink`) και κίνηση σωμάτων (`gravity`), και στα **`10fps`** για πλήρη updates σελίδων (`pages`), διατηρώντας 100% βελούδινη κίνηση τόσο σε καλώδιο HDMI όσο και σε ασύρματο **AirServer Cast**.
* **Ομαλή Ζωντανή Προβολή όλων των 6 Κατηγοριών Προσομοιώσεων & Χρονομέτρων σε HDMI / Live TV (`src/simulations/engine/simCanvasLoopEffect.ts`, `src/simulations/ui/StopwatchWidget.tsx`, `src/components/panels/EditorFloatingPanelsHost.tsx`, `src/hooks/appLifecycleEffects.ts`):**
  * **Live `30fps` Streaming Μηχανικής/Βαρύτητας (`t: 'gravity'`):** Μετάδοση θέσεων/γωνιών σωμάτων σε πραγματικό χρόνο στην εξωτερική οθόνη, μαζί με πλήρη συγχρονισμό για **Δυνάμεις** (`forceSimAnim`), **Άτομα/Αντιδράσεις** (`atomReactionAnim`), **Θερμότητα** (`heatSimRunning`), **Επαναφορά Εκκρεμούς**, **Ελατήρια/Α.Α.Τ.** και **Κυκλώματα**, με ενεργό `isSimInteractionLive` και στο `isTvReceiverMode`.
  * **Καθρεφτισμός Χρονομέτρων (`readOnly`):** Τα χρονόμετρα **Εκκρεμούς** και **Θερμότητας** προβάλλονται καθαρά σε `readOnly` λειτουργία στην εξωτερική οθόνη HDMI / Live TV.
  * **Αυτόματη Παύση Cloud Sync κατά την Εκτέλεση Προσομοιώσεων (`pageDirtyTrackingAndIncrementalJson.ts`, `src/App.tsx`):** Το Firestore auto-sync παγώνει όσο τρέχει ενεργή προσομοίωση και το `cleanSinglePageForStorage` κανονικοποιεί `forceSims[].isPaused = true`, αποτρέποντας frame drops και περιττά writes.
* **Ακέραιη & Ομαλή Διαχείριση Τετραδίου, Apple Pencil & Offline-First iPadOS (`src/utils/notebookRepairAndFolders.tsx`, `src/utils/geometry/coreStrokePrimitives.ts`, `src/services/storage/cloudFirestoreSyncEffect.ts`, `public/sw.js`, `src/services/storage/authBootstrapEffect.ts`):**
  * **Μηδενικό «Κόψιμο» Γραμμάτων (`Δ`, `Μ`) κατά το Cloud Sync:** Αφαίρεση αναδρομικής αποκοπής σημείων (`repairFreehandStrokeTeleportSpikes` / in-memory compaction από το `repairNotebookPagesAndMetrisiMazas` και `filterFreehandTeleportSpikes` από το `smoothStrokeToBezier`).
  * **Προστασία Ενεργής Γραφής στο `onSnapshot`:** Self-echo guard (`rem.deviceId === deviceIdRef.current`), `hasNotebookCloudDirtyPages` και `isDrawingRef` guards ώστε οι ζωντανές μολυβιές του Apple Pencil να μην επικαλύπτονται ποτέ από καθυστερημένο Firestore echo.
  * **Offline-First iPadOS & Web (`public/sw.js`, `WKAppBoundDomains`):** Service Worker (Network-First `2,2s` timeout για navigations, Cache-First για hashed assets/fonts) + αυτόματο IndexedDB hydration fallback όταν το iPad ανοίγει χωρίς internet.
  * **Καθαρό Liquid Glass UI:** Contextual sub-bar blur περιορισμένο αυστηρά στο πλάτος των κουμπιών και μεταφορά του `<LazyEditorFloatingPanelsHost />` εκτός `workspaceRef`.
* **Native iPadOS Split-View Welcome Screen (`src/features/ipadNative/IpadNativeWelcomeScreen.tsx`, `welcomeIntroReelAndMusic.ts`, `public/welcome-reel/`):**
  * Εμφανίζεται αποκλειστικά στο native iPadOS app (`?ipadWelcome=1` για δοκιμή — το Web Landing Page παραμένει 100% ανέγγιχτο).
  * `68% / 32%` split-view με **30s 2.4× Retina showcase** και των 14 πρωτότυπων σελίδων των `Γενικά` (ανοιχτό `1/2–1/3` κάδρο χωρίς γκρι λωρίδες ή περίγραμμα), συνέχεια στα 3 πλήρη βίντεο (`Κύκλος Νερού` από `10s` → `Νόμος Hooke` → `Διαφορά Δυναμικού`) με `3,8s` Ken Burns τελικό αποτέλεσμα ανάμεσα, **αληθινή studio μουσική παρουσίασης** (`presentation-music.m4a`) με κουμπί ήχου ON/OFF, Google/Apple Sign-In με αυτόματη άντληση `displayName` & `photoURL`, και Email/Κωδικός με ματάκι ON/OFF.

---

### 🎬 Νέες Βελτιώσεις (`minorVideoFixes v1.1.9`): 100% Αυθεντικά Μενού σε όλα τα Βίντεο Οδηγιών, Σκηνή Student Live PDF, OCR Fail-Fast & Native iPadOS App
* **100% Αυθεντικά Μενού Εφαρμογής στα 3 Βίντεο Οδηγιών (`public/tutorial-videos/*`, `demos/videos/*.html`, `docs/VIDEO_CREATION_GUIDE.md` §9):** Πραγματική κεντρική μπάρα (`Pencil Only`, τα 16 εικονίδια, `▶ Sim`, `Διάφανο`, `90% ▾`), πραγματικό Selection Sub-bar (`T textOCR | Σ Math ▾ | ⚗ Chem ▾`), οριζόντιο υπομενού Σχημάτων/Αντικειμένων (`△□○`), πλήρες 2-ενοτήτων popover `Διαφάνεια Γεμίσματος` + `Διαβάθμιση`, αυθεντικό `Sim` panel 6 κατηγοριών και γενική Βιβλιοθήκη Εικόνων με αναζήτηση `κύκλος νερού`.
* **Νέα Σκηνή `Live PDF` Μαθητή στο «Διαφορά Δυναμικού» (`1:54`, `s7.m4a` + `s8.m4a`):** Επίδειξη μετάβασης σε αυθεντικό περιβάλλον μαθητή (`⚡ ΚΥΚΛΩΜΑ`, `e⁻ Ηλεκτρόνια`, `Διακόπτης ON`, ζωντανή φωτοβολία δίπλα στη θεωρία + αντιγραφή link & εκτυπώσιμο `.pdf`).
* **OCR Resilience (`functions/src/index.ts`, `src/utils/geometryAndAlgorithms.ts`, `src/services/ai/geminiClientProxy.ts`):** Fail-fast `7.5s` server timeout + `18s` client timeout + αυτόματο 3-λεπτο skip σε `500/502/503/504` υπερφόρτωση μοντέλων Gemini.

### 🚀 Νέες Προσθήκες: Live PDF Share Links & Προβολή Μαθητή (`Student View`), «Τα Στοιχεία μου» (Drag & Drop), Code-Splitting `< 280 KB`, Gemini Cloud Proxy & Vitest Suite (`64` Tests)
* **Διαδραστικό `Live PDF` Μαθητή — Άμεσο Link Διαμοιρασμού (`?live=...`), Ακριβής `Προβολή Μαθητή (Student View)` & Συλλογή `Live PDF` (`src/features/livePdf/livePdfCloudService.ts`, `StudentLivePdfHeader.tsx`, `useLivePdfController.ts`, `firestore.rules`):**
  * **Link Διαμοιρασμού Live PDF (`https://explainboards.web.app/?live=<slug>`):** Με 1 κλικ από την επάνω μπάρα του Editor (`🔗 Link Live`), από την κάψουλα προεπισκόπησης καθηγητή ή από το μενού `⚙️` / κουμπί `🔗` κάθε κάρτας στη Βιβλιοθήκη, δημοσιεύεται (ή ενημερώνεται) read-only στιγμιότυπο της σημείωσης στο `public_live_pdfs/{liveId}` (single-doc & multi-chunk `> 750 KB`, ενώ οι Δημόσιες Σημειώσεις `Σημειώσεις` αξιοποιούν τα υπάρχοντα δημόσια έγγραφά τους με `0` επιπλέον αποθήκευση) και αντιγράφεται έτοιμο link για μαθητές χωρίς απαίτηση σύνδεσης.
  * **1:1 `Προβολή Μαθητή (Student View)` (`StudentLivePdfHeader.tsx`):** Πατώντας **`Live PDF`** στον Editor ή **`Προβολή Μαθητή (Live PDF)`** στη Βιβλιοθήκη, οι μπάρες και τα εργαλεία του καθηγητή αντικαθίστανται 100% από την ακριβή μπάρα του μαθητή (`LIVE PDF`, τίτλος, `Play/Παύση`, `↺ Επαναφορά`, `📏 Χάρακας`, `▶ Βίντεο`, σελίδες `1/N`, zoom `- 100% +`) + διακριτική κάψουλα καθηγητή κάτω δεξιά (`Δημοσίευση & Αντιγραφή Link`, `.html`, `.pdf`, `Διακοπή Link`, `Επιστροφή στην Επεξεργασία` — αόρατη στους εξωτερικούς μαθητές του `?live=`).
  * **Πλήρης Αλληλεπίδραση Χωρίς Κίνδυνο Αλλοίωσης (`Zero-Persistence Sandbox`):** Ο μαθητής (και ο καθηγητής στη δοκιμή) μπορεί να κρεμά/ξεκρεμά βαρίδια `0,1 kg` στα ελατήρια (`Νόμος Hooke`), να τραβά το σώμα Α.Α.Τ., να ανοιγοκλείνει διακόπτες κυκλωμάτων `ON/OFF`, να κινεί διανύσματα δυνάμεων/εκκρεμές/καυστήρες θερμότητας/3D μόρια και τον Χάρακα — χωρίς **κανένα** εργαλείο γραφής/σβήστρας/διαγραφής, με `0` εγγραφές σε `Undo` / `localStorage` / `IndexedDB` / `Firestore` και 1-κλικ **`↺ Επαναφορά`** στην αρχική κατάσταση του καθηγητή.
  * **Ένδειξη `LIVE PDF` & Συλλογή `Live PDF (N)` στη Βιβλιοθήκη (`LibraryWorkspaceView.tsx`, `LibraryFolderTreeSidebar.tsx`, `RecentlyOpenedStrip.tsx`):** Ορθογώνιο σήμα **`LIVE PDF`** (`rounded-[5px]`) σε όλες τις κάρτες (Grid, List, Πρόσφατα Ανοιγμένα & Δέντρο Φακέλων) και ειδική συλλογή **`Live PDF`** τόσο στην επάνω μπάρα φίλτρων όσο και στο αριστερό Δέντρο Φακέλων.
* **Άμεσα Links Διαμοιρασμού (`Share Link` — `src/features/share/deepLinkSharing.ts`, `useInitialDeepLinkHandler.ts`):**
  * Κουμπί **«Αντιγραφή Συνδέσμου» (`Link2`)** στις Δημόσιες Σημειώσεις (`Σημειώσεις` — τόσο στη Βιβλιοθήκη όσο και στον Editor) και στις κάρτες/player των **Βίντεο Οδηγιών** που παράγει καθαρά URLs (π.χ. `https://explainboards.web.app/?showcase=nomos-hooke`, `?showcase=i-fotosynthesi`, `?video=diafora-dynamikou`).
  * Μαθητές και επισκέπτες (Guests & Συνδεδεμένοι) ανοίγουν τον σύνδεσμο απευθείας στη σημείωση (έτοιμη για ανάγνωση & ζωντανές προσομοιώσεις `Sim`) ή στο βίντεο, παρακάμπτοντας το Landing Page.
* **«Τα Στοιχεία μου» με Universal 120Hz Drag & Drop (`src/features/snippets/customSnippetsEngine.ts`, `ShapeLibraryPanel.tsx`):**
  * Επιλογή οποιουδήποτε μικτού συνόλου από **σχήματα, μολυβιές, κείμενα και εικόνες** με το Λάσο → αιωρούμενο κουμπί **`+ Στοιχεία μου`** (και στην επάνω μπάρα) → αποθήκευση στη Βιβλιοθήκη Αντικειμένων με Retina WebP μικρογραφία, όνομα & `#tags`.
  * **Universal 120Hz Pointer Drag & Drop** (ποντίκι, trackpad, iPad δάχτυλο & Apple Pencil με GPU `translate3d` ghost preview και `0` React re-renders) απευθείας στο ακριβές σημείο της σελίδας με **100% 1-Click Undo**, αποθήκευση υψηλής χωρητικότητας σε `IndexedDB` + συγχρονισμό Firestore (`shapeLibraryJson`).
* **Cold-Start `< 280 KB` gzip (`272,7 KB` συνολικό κρίσιμο JS, `-70,9%` / `3,4×` ταχύτερη εκκίνηση), Modular Αποδόμηση Μονολίθων (`-64,5%`), Server-Side Gemini Cloud Proxy + App Check & Vitest Suite (`61` tests):**
  * **Ακαριαίο Cold Start Βιβλιοθήκης (`272,7 KB` gzip συνολικά στο `dist/index.html` αντί `~938 KB`):**
    * Dynamic `import()` για ολόκληρο τον πυρήνα του Editor (`editorEnginesRuntime`: `canvas-tools` + `simulations` `165,9 kB` gzip μέσω `lazyEditorEngines.ts` & `editorAppBridge.ts`), τα `EditorTopToolbar` (`31,8 kB` gzip), `EditorPagesWorkspace` (`26,1 kB` gzip), `EditorFloatingPanelsHost` (`6,3 kB` gzip), το `KaTeX` (`vendor-math` `77,6 kB` gzip + δυναμικό `katex.min.css` μέσω `lazyKatex.ts`) και το `vendor-firebase` (`212,9 kB` gzip μέσω `firebaseLazy.ts` μετά το Frame-0 render από `localStorage`).
    * Αφαίρεση των 4 ταυτόχρονων `<link rel="preload">` `.otf` fonts και των 8 Editor Google Fonts από το `index.html` (μη-ανασταλτική φόρτωση μόνο του `Plus Jakarta Sans` στη Βιβλιοθήκη), και **κλιμακωτό αθόρυβο `requestIdleCallback` prefetch (`editorIdlePrefetch.ts`)** τόσο του Editor όσο και των `.otf` γραμματοσειρών χειρογράφου αμέσως μόλις εμφανιστούν οι φάκελοι!
  * **Σπάσιμο των 4 μεγάλων μονολίθων σε καθαρές θεματικές ενότητες (`33.846 → 12.018` γραμμές συνολικά, `-64,5%`):**
    * [`src/App.tsx`](./src/App.tsx): **`9.623 → 7.624` γραμμές** (`-20,8%` — δομημένα view contexts μέσω `useWorkspaceViewContexts.ts`, εξαγωγή `AppGlobalModalsHost.tsx`, `EditorFloatingPanelsHost.tsx`, `useEditorOcrGraphAndImportActions.ts`, `useEditorWetInkAndNodeOverlays.ts`, `useLiveTvSenderAndHdmiEffects.ts` & `simPageSelectorsAndCrossJump.ts`).
    * [`src/utils/geometryAndAlgorithms.ts`](./src/utils/geometryAndAlgorithms.ts): **`8.561 → 2.184` γραμμές** (`-74,5%` — διαχωρισμός σε `geometry/coreStrokePrimitives.ts`, `geometry/physicsStencilsAndShapeRecognition.ts`, `geometry/bezierNodesAndCircleErase.ts`, `geometry/shaded3DShapesAndShadows.ts`, `image/imageSegmentationAndSobel.ts` & `search/greekSmartNotebookSearch.ts`, με το προστατευμένο `textOCR` prompt 100% ανέπαφο).
    * [`src/stem-engines/mathGraphs/oscillationAndGraphPlotter.ts`](./src/stem-engines/mathGraphs/oscillationAndGraphPlotter.ts): **`8.270 → 2.191` γραμμές** (`-73,5%` — διαχωρισμός σε `mathEquationParserAndEvaluator.ts`, `curriculumGasAndPhysicsDiagrams.ts`, `cartesianMathGraphBuilder.ts` & `mathGraphDrawingAnimation.ts`).
    * [`src/simulations/modules/circuits/circuitEngine.ts`](./src/simulations/modules/circuits/circuitEngine.ts): **`7.392 → 13` γραμμές** barrel (`-99,8%` — διαχωρισμός σε `circuitSymbolClassifierAndTerminals.ts`, `circuitHandDrawnRecognizer.ts`, `circuitAutoAlignAndPictorial.ts` & `circuitKirchhoffSolver.ts`).
  * **Θωρακισμένο `geminiGenerateProxy` στο `europe-west1` + Firebase App Check (`functions/src/index.ts`, `functions/src/geminiQuotaAndPlanGuard.ts`, `src/services/ai/geminiClientProxy.ts`, `src/firebase.ts`, `firestore.rules`):**
    * **0% Έκθεση Κεντρικού Κλειδιού στον Client:** Πλήρης αφαίρεση όλων των shared κλειδιών Gemini από το client bundle (`dist/`) και από το client-side διάβασμα του `/app_config/gemini` (κλειδωμένο πλέον σε `isAdmin()` στο `firestore.rules`), διατηρώντας 100% προαιρετική BYOK υποστήριξη (`bestnotes_user_byok_gemini_key`).
    * **Server-Side Έλεγχος Πλάνου & Ημερήσιων/Εβδομαδιαίων AI Ορίων ΠΡΙΝ την Κλήση Gemini:** Επαλήθευση `user_profiles/{uid}.planId` + `app_plans/{planId}` (`FREE: 3/ημ., 10/εβδ.`, `PLUS: 5/ημ., 20/εβδ.`, `ULTRA / Admin: απεριόριστα + allowAutoTags`, ζώνη ώρας `Europe/Athens`), έλεγχος CORS origin & **Firebase App Check** (`ReCaptchaEnterpriseProvider` / `request.app`), και ατομική ενημέρωση `user_profiles/{uid}` (`db.runTransaction` μόνο σε `200 OK`, με `operationId` deduplication ώστε 1 κλικ χρήστη να χρεώνει το πολύ 1 μονάδα ακόμα κι αν δοκιμαστούν πολλαπλά μοντέλα).
  * **On-Demand Φόρτωση Ορατού Εύρους PDF (`150+` σελίδες), Page-Level Dirty Tracking & Incremental `JSON.stringify` (`src/services/storage/pageDirtyTrackingAndIncrementalJson.ts`, `src/utils/pdfVisibleRangeController.ts`, `indexedDb.ts` `v2`):**
    * Lazy `pdfDoc.getPage(n)` απόδοση **αποκλειστικά για το ορατό εύρος** (`activePageIndex ± 2`, με `pdfSourceId` ανά εισαγόμενο PDF), αυτόματη ακύρωση εκκρεμών renders εκτός παραθύρου κατά το γρήγορο scroll, αυστηρό όριο cache `10` full-res σελίδων (`-94%` μνήμη WebKit από `160`), και `contain: strict` placeholders για σελίδες εκτός οθόνης.
    * **Incremental Per-Page `WeakMap` `JSON.stringify` & Page-Sharded `IndexedDB v2`:** Σε σχολικό βοήθημα 150 σελίδων, η γραφή στη Σελίδα 42 κάνει `JSON.stringify` και `IndexedDB.put` **αποκλειστικά στη 1 τροποποιημένη σελίδα** (`149` `O(1)` `WeakMap` hits, `0` Structured Clone στις υπόλοιπες 149 σελίδες, `0` `JSON.stringify` στα `250 ms` μέσω `hasNotebookCloudDirtyPages`, και fast `estimateNotebookJsonChars` bailout πριν το `localStorage`).
  * **Δίχτυ Ασφαλείας `Vitest` — `64` Γρήγορα Unit Tests (`src/__tests__/`, `~400 ms`):** Πλήρης κάλυψη για **Live PDF Share Links & Zero-Persistence Student Sandbox**, **Cold-Start `< 280 KB` gzip Budget & `requestIdleCallback` Prefetch**, **Server-Side Gemini Plan/Daily-Weekly Quota & App Check Guard (`europe-west1`)**, **150-σελ. PDF Visible-Range & Page-Level Dirty Tracking**, **Sync & Monotonic Timestamps**, **Undo/Redo & `suppressNextUndoRecordRef`**, **Κυκλώματα Kirchhoff MNA (`analyzeCircuitForSimulation`, αμπερόμετρο/βολτόμετρο/διακόπτης)**, **OCR JSON/LaTeX/Ψευδογλώσσα ΑΕΠΠ & Κύματα 2 μεταβλητών**, **Smart Ελληνική/Greeklish Αναζήτηση**, **Custom Snippets Drag & Drop** και **Share Deep Links**.

---

### 🎬 Τι Νέο Προστέθηκε στην Έκδοση `videoInstrunctios v1.1.8` (Ενσωματωμένα 60fps Βίντεο Οδηγιών, YouTube-Style Player & UI Βιβλιοθήκης)
* **Ενσωματωμένοι Progressive 60fps Βίντεο Οδηγοί (`public/tutorial-videos/`, `src/features/tutorials/`, `docs/VIDEO_CREATION_GUIDE.md`):**
  * **Σταδιακή Φόρτωση (`~0,51–0,57 MB` συνολικά / `0 KB` σε idle / `€0,00/μήνα` Firebase Hosting):** 3 διαδραστικά 60fps Retina tutorials (*Διαφορά Δυναμικού*, *Κύκλος Νερού*, *Νόμος Hooke*) με ελληνική αφήγηση **`Gemini 3.8 Flash TTS`** (`voice_ckna8fkwednk`), γραμματοσειρά **«Πένα»** (`ExplainBoardsPen*.otf` μέσω `FontFace` API), ουδέτερη WebAudio μουσική (`< 920 Hz` low-pass + voice ducking), ηχητικά εφέ κλικ/OCR και καθαρούς λευκούς/πορτοκαλί Karaoke υποτίτλους (`ON/OFF`). Κατεβάζουν ακαριαία μόνο τη Σκηνή 1 (`~46–88 KB` `36 kbps AAC` `.m4a`) ενώ οι επόμενες σκηνές προφορτώνονται στο παρασκήνιο.
  * **Καθαρός YouTube-Style Player (`TutorialVideoModal.tsx`):** Καθαρό edge-to-edge βίντεο πάνω από θολό γκρι φόντο (χωρίς περιττές μπάρες/κείμενα), **αναλογικό resize (`1280:926`) από τις 4 γωνίες** σε desktop, και διάφανο κάτω overlay με **μόνο `Play/Pause`, Μπάρα Χρόνου & `CC` Υπότιτλους (`ON/OFF`)** (εμφάνιση/απόκρυψη με hover σε υπολογιστή και tap σε iPad/κινητό).
  * **Πτυσσόμενες Ζώνες «ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ» & «ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ» (`TutorialVideosStrip.tsx`, `RecentlyOpenedStrip.tsx`):**
    * Πτυσσόμενο βελάκι ομαλής σύμπτυξης μπροστά από τον τίτλο και δεξί κουμπί εναλλαγής προβολής (**Οριζόντιες Κάρτες ↔ Μικρογραφίες**), με αποθήκευση κατάστασης ανά συσκευή σε `localStorage` (`0` Firestore writes).
    * **3 Τυποποιημένα Πεδία Κάρτας + Μονόχρωμη Σειρά Εικονιδίων (`TutorialTopicIcons.tsx`):** Λεπτό ορθογώνιο γαλάζιο tag (`rounded-[5px]`, ευθυγραμμισμένο αριστερά με το κείμενο) με μονόχρωμο θεματικό εικονίδιο (`battery` / `layers` / `spring`), καθαρός μαύρος τίτλος χωρίς παρενθέσεις, και σύντομη επεξήγηση του tag.
    * **Καθαρές Edge-to-Edge Μικρογραφίες (`thumb-wide.jpg` `640×463`):** Πλήρης περικοπή των γκρι πλαϊνών περιθωρίων του καμβά ώστε να φαίνεται καθαρά ο τίτλος και το φύλλο εργασίας από άκρη σε άκρη, χωρίς επάνω γκρι κορδέλα (μόνο η κάτω γκρι Liquid Glass κορδέλα με tag & διάρκεια/μέγεθος).
  * **Αυστηρή Αντιστοίχιση 1-προς-1 σε Αρχεία, Αυτόματη Δημοσίευση στις «Σημειώσεις» & 3D Liquid Glass Bookmark (`tutorialVideosCatalog.ts`, `tutorialShowcaseSync.ts`, `VideoBookmarkBadge.tsx`, `ShowcaseTutorialFloatingPill.tsx`):**
    * Κάθε βίντεο συνδέεται αυστηρά σε **1 ακριβές αρχείο** (`EXACT_NOTEBOOK_TITLE_TO_VIDEO`) και **αντιγράφεται αυτόματα στις Δημόσιες Σημειώσεις (`Σημειώσεις` / `public_showcase_notebooks`) με το καθαρό όνομα του βίντεο (`shortTitle`)** αν δεν υπάρχει ήδη — ώστε όλα τα βίντεο και τα αντίστοιχα τετράδιά τους να είναι **100% δημόσια για επισκέπτες και εγγεγραμμένους χρήστες**.
    * Πάνω αριστερά στη μικρογραφία των αρχείων με βίντεο εμφανίζεται **3D γυριστό γκρι Liquid Glass bookmark** (`-top-[6px]`, πίσω γύρισμα ακριβώς στο επάνω όριο του τετραδίου, απόκρυψη της επάνω γραμμής του τετραδίου πίσω από το γυαλί, μπλε Play απευθείας στο γυαλί), ομοιόμορφο λευκό Play κουμπί στην κάτω μπάρα, και αιωρούμενο κουμπί κάτω από το **`Pencil Only`** στον Editor με ελαστικό pure-CSS hover.
  * **Αυτόνομα `60fps` `.mp4` (`H.264 + AAC`):** Ντετερμινιστική εξαγωγή καρέ-καρέ (`1280×926`, `60fps`) στον φάκελο `demos/videos/mp4/` (Headless Chrome + hardware Apple Silicon `AVAssetWriter`) για YouTube, Reels & Social Media.

---

### 🏗️ Τι Νέο Προστέθηκε στην Έκδοση `coderRstructure v1.2.0` (Modular Domain Restructure & Library UX)
* **Ριζική Διασπορά `src/App.tsx` ανά Domain — Waves 1–5 (`79.140 → 18.728` γραμμές, `-76,3%` / `4,2×` μικρότερο):**
  * **Canvas & Pointer Engine (`src/canvas-tools/`):** Διαχωρισμός σε `renderer/` (`drawStrokeOnContext`, `renderStaticScene`), `pointer/` (`handleCanvasPointerDown`, `finalizeLassoSelection`, `handleCanvasPointerMove`, `handleCanvasPointerUp`), `nodes/` (`nodeAndOverlayHelpers`), `selection/` (`selectionTransformAndCrop`, `handleZOrderSelected`, `applyColorToSelection`, `convertSelectedStrokesToPolygon`), `hitTest/` (`canvasHitTestHelpers`), `gestures/` (`canvasTouchAndWheelEffect`), `geometry/` (`computeParallelNodeSnap`) και `text/` (`textInteractionHelpers`).
  * **UI Views & Lazy Panels (`src/components/`, `src/features/library/`):** Εξαγωγή `LibraryWorkspaceView` (`4.205` γρ.), `EditorPagesWorkspace` (`4.126` γρ.), `EditorTopToolbar` (`3.662` γρ.), `EditorNavHeader` (`1.448` γρ.) και **`React.lazy`** φόρτωση βαριών panels/modals (`SimulationHostPanel` `62,5 kB`, `ShapeLibraryPanel` `45,7 kB`, `LayersFloatingPanel`, `PeriodicTableWindow`, `PageThumbnailsModal`, `MathLatexModal`, `AiAnimateStudioModal`, `LandingPage`, `AuthModal`).
  * **Simulation Modules & Overlays (`src/simulations/`):** Εξαγωγή `engine/` (`simCanvasLoopEffect`, `simAttachAndRegistration`), `circuits/circuitCompletionController`, `springs/renderSpringOverlay`, `forces/` (`renderForceOverlay`, `forceSimActions`, `createOrActivateForceSim`), `atoms/` (`renderAtomOverlay`, `atomSimActions`) και **lazy** `gravity/lazyGravityEngine` (`21,9 kB`).
  * **STEM Engines & AI (`src/stem-engines/` + `-53,6%` στο `geometryAndAlgorithms.ts`):** Το `geometryAndAlgorithms.ts` έπεσε από `18.417 → 8.536` γραμμές (με το `textOCR` prompt 100% ανέπαφο), εξάγοντας **lazy** `mathGraphs/oscillationAndGraphPlotter` (`127,7 kB`), **lazy** `ai/smartSketchAnimator` (`28,2 kB`) και `ocr/lassoOcrAndMathHandlers` (`2.642` γρ.).
  * **Cloud, Drive, Live TV, Import & Shortcuts (`src/services/`, `src/hooks/`):** `storage/` (`authBootstrapEffect`, `cloudFirestoreSyncEffect`, `publicShowcaseSyncEffect`), `drive/` (`performDrivePdfSync`, `performAllNotebooksDrivePdfSync`, `handleSyncFolderTreeToGoogleDrive`), `liveTv/liveTvReceiverEffect`, `import/importFilesAsDocument` και `hooks/handleEditorKeyboardShortcuts` (με νέα συντόμευση **`X / Χ`** για άμεσο Close αρχείου!).
* **Daily Feature Usage Log (`src/utils/featureUsageTracker.ts` & `AdminPerformanceView.tsx`):**
  * Τοπικό κυλιόμενο ημερολόγιο χρήσης 30 ημερών (`localStorage`, 0 Firestore writes, 0ms επίπτωση) + κονσόλα `window.__explainboardsUsageReport()` για αντικειμενικό εντοπισμό ενεργών vs ανενεργών υποσυστημάτων.
* **Αναβαθμίσεις Βιβλιοθήκης & UI (`LibraryWorkspaceView.tsx`, `RecentlyOpenedStrip.tsx`, `localAndIdbSync.ts`, `RichHoverTooltip.tsx`):**
  * **0-CLS Συγχρονισμένα «Πρόσφατα Ανοιγμένα»:** Πλήρες shimmer skeleton μέχρι να φορτώσουν όλα τα top-6 πρόσφατα (ταυτόχρονη εμφάνιση όλων των καρτών μαζί, ποτέ 1η κάρτα μόνη της, 0px layout jump) + σωστή ταξινόμηση `RECENT_SHELF_CACHE_KEY` με `Math.max(recentOpenedAtMap, updatedAt)`.
  * **Έξυπνος Κάδος Ανακύκλωσης:** Εικονίδιο κουβά μπροστά από το **Πλάνο**, λειτουργία drag-and-drop προσωρινού φακέλου, και αυτόματη απόκρυψη όταν είναι άδειος (εμφανίζεται δυναμικά μόλις σύρεις κάποια σημείωση).
  * **«+ Νέος Φάκελος» Modal & `Sim` Tooltip:** Το `+ Νέος Φάκελος` ανοίγει απευθείας το `FolderEditModal` σε λειτουργία `Δημιουργία Φακέλου`, ενώ το `Sim` hover tooltip κυλάει συνεχώς εφαπτομενικά πάνω στην καμπύλη τροχιά.
* **Ενσωματωμένοι Progressive 60fps Βίντεο Οδηγοί & Πτυσσόμενη Ζώνη «Βίντεο Οδηγιών» (`public/tutorial-videos/`, `src/features/tutorials/`, `TutorialVideosStrip.tsx`, `TutorialVideoModal.tsx`, `VideoBookmarkBadge.tsx`, `ShowcaseTutorialFloatingPill.tsx`):**
  * **Σταδιακή Φόρτωση (`~0,52–0,57 MB` συνολικά / `0 KB` σε idle):** 3 διαδραστικά 60fps Retina tutorials (*Διαφορά Δυναμικού*, *Κύκλος Νερού*, *Νόμος Hooke*) με ελληνική αφήγηση Gemini TTS, γραμματοσειρά **«Πένα»**, μουσική/SFX και καθαρούς λευκούς/πορτοκαλί Karaoke υποτίτλους (`ON/OFF`). Ξεκινούν ακαριαία κατεβάζοντας μόνο τη Σκηνή 1 (`~46–88 KB` `.m4a`) ενώ οι επόμενες σκηνές φορτώνουν στο παρασκήνιο (`€0,00/μήνα` Firebase Hosting).
  * **Καθαρός YouTube-Style Player (`TutorialVideoModal.tsx`):** Χωρίς περιττά κείμενα/μπάρες — μόνο το βίντεο πάνω από θολό γκρι φόντο, διάφανο κάτω overlay με **Play/Pause, Μπάρα Χρόνου & Υπότιτλους (`CC`)** (hover σε υπολογιστή / tap σε iPad & κινητό) και **αναλογικό resize από τις 4 γωνίες** σε desktop.
  * **Πτυσσόμενες Ζώνες Βιβλιοθήκης & 1-προς-1 Ενσωμάτωση στα Αρχεία:** Νέα ζώνη **«Βίντεο Οδηγιών»** πριν από τα **«Πρόσφατα Ανοιγμένα»** (και οι δύο με μικρό γκρι βελάκι ομαλής σύμπτυξης που αποθηκεύεται ανά συσκευή σε `localStorage`), κάρτες ίδιου λευκού πλαισίου με μικρογραφίες τελικού αποτελέσματος & 3 τυποποιημένα πεδία (*Γαλάζιο Tag κατηγορίας*, *Καθαρός Τίτλος*, *Σύντομη Επεξήγηση*), **αυστηρή αντιστοίχιση 1-προς-1** στα 3 ακριβή αρχεία με γκρι Liquid Glass **bookmark** πάνω αριστερά + μπλε Play button στις κάρτες, και αιωρούμενο κουμπί κάτω από το **`Pencil Only`** στον Editor.
  * **Αυτόνομα Αρχεία `.mp4` (`H.264 + AAC` στα `60fps`):** Παράλληλη εξαγωγή έτοιμων αρχείων `.mp4` στον φάκελο `demos/videos/mp4/` για YouTube, Reels & Social Media.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `precisionNodes & inclineFlex v1.1.5`
* **Εργαλείο Κόμβων Ακριβείας 1000% & Συμμετρικά Bézier Handles (`src/App.tsx`):**
  * **Zoom Ακριβείας έως `1000%`** με σταθερού μεγέθους (screen-space) λαβές κόμβων/χερουλιών και ασφαλή προτεραιότητα hit-testing.
  * **Retina Liquid Glass DOM Κουμπιά:** Κρυστάλλινα κουμπιά πάνω από τον εστιασμένο κόμβο χωρίς κανένα blur σε υψηλό zoom, με **έξυπνη collision-free τοποθέτηση κάψουλας** ώστε να μην καλύπτει ποτέ τα Bézier handles.
  * **Μαγνητικό Μέσο & Συμμετρία:** Αυτόματο snap & παλμικό κόκκινο `+` στο ακριβές μέσο ευθύγραμμων τμημάτων, μαγνητικό κλείδωμα μεσοκαθέτου, και διακόπτης **`⇄` / `Shift`** για επιλογή μεταξύ ανεξάρτητων Bézier handles (`⇄ OFF`) και πλήρους συμμετρικού καθρεφτισμού (`⇄ ON` ή `Shift`).
* **Ευέλικτη Προσομοίωση Κεκλιμένου Επιπέδου (`+ Νέο Κεκλιμένο` — `src/App.tsx`, `src/utils/googleDrivePdfSync.ts`):**
  * **Ανοιχτό Κεκλιμένο `∠` (2 ευθείες ή 1 polyline):** Αναγνωρίζει πλέον τόσο κλειστά τρίγωνα όσο και ανοιχτές γωνίες `∠` (οριζόντια βάση + κεκλιμένη χωρίς κάθετη πλευρά), διατηρώντας την ανοιχτή εμφάνιση (`twist: 888`) κατά το drag της γωνίας $\theta$ και στην εξαγωγή PDF.
  * **Με ή Χωρίς Σώμα:** Λειτουργεί τόσο όταν επιλεγεί κεκλιμένο + σώμα (συμπεριλαμβανομένων περιστραμμένων τετραπλεύρων/πολυγώνων με διατήρηση θέσης `tCenter`) όσο και όταν επιλεγεί **μόνο το κεκλιμένο** (αυτόματη προσθήκη `incline-block`), με 100% 1-click Undo.
* **Βιβλιοθήκη GPU FLIP Sidebar & Firestore Rules (`src/App.tsx`, `firestore.rules`):**
  * **Ομαλό GPU FLIP `scaleX` Animation** ανοίγματος/κλεισίματος της πλαϊνής μπάρας Βιβλιοθήκης χωρίς κανένα τελικό jump, και πιο κομψές/στενές κάρτες φακέλων (έως 6 στήλες σε desktop).
  * Ενημέρωση `firestore.rules` για υποστήριξη `ocrApi1Count`, `ocrApi2Count` & `ocrCustomKeyCount` στο `daily_traffic`.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `animatedBackground v1.1.3`
* **Δυναμικό Κινούμενο Φόντο Βιβλιοθήκης (`LibraryAmbientArcDial.tsx`, `src/index.css`) με Επιλογέα 3 Καταστάσεων (`Δακτύλιοι` / `Κόμβοι` / `OFF`):**
  * **1. `Δακτύλιοι` (default, ~1,2 KB gzip, 0% JS / 0 RAF):** Responsive, αντίρροπα περιστρεφόμενα γεωμετρικά τόξα (Pure CSS GPU `transform: rotate`) αγκυρωμένα στην κάτω δεξιά γωνία (`0px` bottom edge) με απαλή radial fade-out μάσκα προς τους φακέλους, πάνω-αριστερή ζεστή μπεζ–γκρι διαβάθμιση (`bn-library-ambient-topleft-glow`), και **δυναμική τρίχρωμη παλέτα** (μπεζ + απαλό γκρι + αποκορεσμένος τόνος από το χρώμα του εκάστοτε φακέλου, με `550ms` βελούδινη μετάβαση).
  * **2. `Κόμβοι` (3D Ελαστικό Σεντόνι Κόμβων & Ακμών):** Τρισδιάστατο προοπτικό πλέγμα (`30×19` desktop / `18×14` mobile, 0 allocations/frame σε `Float32Array`, 30fps cap, 0 pointer listeners) που πάλλεται απαλά σαν ελαστικό ύφασμα με υπέρθεση 3 κυμάτων, τυχαίες διαγωνίους και προς τις 2 κατευθύνσεις, μπροστινή ακμή κλειδωμένη πάντα κάτω από το κάτω όριο της σελίδας και απαλή σβήση προς τον ορίζοντα.
  * **3. `OFF`:** Πλήρης απενεργοποίηση (0 DOM / 0 GPU). Όλα τα εφέ σέβονται το `prefers-reduced-motion`, παύουν σε ανενεργή καρτέλα και κάνουν **πλήρες unmount** εκτός Βιβλιοθήκης (`0,00 ms` επίπτωση στη 120Hz γραφή).
* **Αναβάθμιση Μενού Προφίλ & Google Login Avatar (`src/App.tsx`):**
  * **Φωτογραφία Προφίλ Google Login:** Αυτόματη εμφάνιση της φωτογραφίας λογαριασμού (`photoURL` με `referrerPolicy="no-referrer"` + ασφαλές fallback εικονίδιο) τόσο στο κουμπί προφίλ πάνω δεξιά όσο και στο στρογγυλό avatar του dropdown.
  * **Καθαρότερο Dropdown:** Μεταφορά του κουμπιού **`Αλλαγή Λογαριασμού`** αμέσως μετά το **`Logout (Αποσύνδεση)`**, αφαίρεση του πλαισίου `Αυτόματος Συγχρονισμός` από το UI (ο αυτόματος συγχρονισμός παραμένει ενεργός στο παρασκήνιο), και προσθήκη του επιλογέα **`Κινούμενο Φόντο: Δακτύλιοι | Κόμβοι | OFF`** (`localStorage`) για όλους τους χρήστες.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `adminPanelRefresh v1.1.2`
* **Σύστημα Πλάνων (`ULTRA` / `PLUS` / `FREE`), Λειτουργία Επισκέπτη & Liquid Upgrade Modal (`src/features/plans/`):**
  * **3 δυναμικά πλάνα στο Firestore (`app_plans/{planId}`)** με πλήρη διαχείριση & δημιουργία νέων πλάνων από το Admin Panel (**Πλάνα & Όρια**) και άμεση αλλαγή πλάνου ανά χρήστη στον πίνακα **Χρήστες & Αρχεία**:
    * **ULTRA (Admin):** Απεριόριστα αρχεία, σελίδες, χώρος & AI κλήσεις, Αυτόματα `#tags` (Auto-Tags), Google Drive Sync, Live PDF/Αναμετάδοση & Live Simulation Links.
    * **PLUS:** 20 αρχεία, έως 10 σελίδες ανά δικό μας αρχείο (PDF πολλών σελίδων ανοίγουν κανονικά εντός ορίου MB), 10 MB χώρος, 5 AI/ημ. ή 20/εβδ., Google Drive Sync (PDF), Live PDF & Live Αναμετάδοση.
    * **FREE (default για κάθε νέα εγγραφή):** 5 αρχεία, έως 4 σελίδες/δικό μας αρχείο, 5 MB χώρος, 3 AI/ημ. ή 10/εβδ.
  * **Λειτουργία Επισκέπτη (Guest):** 1 προσωρινό αρχείο έως 3 σελίδες, 0 AI κλήσεις, μηδενική αποθήκευση (με κλείσιμο/έξοδο χάνονται όλα), με όλα τα τοπικά εργαλεία & προσομοιώσεις ενεργά.
  * **Liquid Upgrade Modal (`LiquidUpgradeModal.tsx`):** Όλα τα AI/Drive/Live κουμπιά ανοίγουν το liquid-glass modal με ζωντανή σύγκριση πλάνων, τρέχουσα χρήση και επικοινωνία στο `FreiderikosKostas@gmail.com`. Το κουμπί **`Live (Προβολή 16:9)`** μεταφέρθηκε από το Landing Page μέσα στο μενού προφίλ (γκρι όταν ανενεργό, πράσινο όταν ενεργό, μόνο για **PLUS & ULTRA**), ενώ τα κουμπιά **`Idle`** και **`Admin`** είναι αυστηρά Admin-only.
* **Δημόσιος Demo Φάκελος «Σημειώσεις» & Αντίγραφο σε Φάκελο (`publicShowcaseLogic.ts`, `publicShowcaseSync.ts`):**
  * Δημόσιος read-only φάκελος **`Σημειώσεις`** (`public_showcase_meta/config` + `public_showcase_notebooks`), ορατός σε Επισκέπτες & Συνδεδεμένους χωρίς να μετράει στα όρια αρχείων/MB.
  * Sandbox επεξεργασία χωρίς αποθήκευση (επαναφορά στην αρχική κατάσταση με κλείσιμο/επιστροφή), αυτόματο seed 8 εκπαιδευτικών σημειώσεων από τον Admin, ζωντανή ενημέρωση ονόματος/χρώματος/αρχείων μόνο από Admin, και **δέντρο επιλογής φακέλου προορισμού** στο **`Αντίγραφο`** (όπως στη `Μετακίνηση`).
* **Καθαρή Αλυσίδα 7 Μοντέλων Gemini (`1.100` Δωρεάν Κλήσεις/Ημέρα) & Google AI Studio Monitoring:**
  * Αφαίρεση Groq/Mistral — καθαρή αλυσίδα Gemini στο `geometryAndAlgorithms.ts`: **`gemini-4-hydrogen` (20)** → **`gemini-3.8-flash` (20)** → **`gemini-3.6-flash` (20)** → **`gemini-3-flash-preview` (20)** → **`gemini-3.5-flash-lite` (500)** → **`gemini-3.1-flash-lite` (500)** → **`gemini-2.5-flash` (20)** (με το `textOCR` prompt 100% ανέπαφο).
  * **Admin Panel Refresh (`AdminUsageCharts.tsx`, `AdminFirebaseBillingView.tsx`, `AdminOcrAnalyticsView.tsx`, `functions/src/index.ts`):**
    * **Cross-Project Gemini API Monitoring (`FreiderikosK`):** Η Cloud Function `getAdminFirebaseUsageStats` διαβάζει επίσημα Google Cloud Monitoring metrics (`generativelanguage.googleapis.com`) και από ξεχωριστό GCP project (`Monitoring Viewer`), μαζί με ζωντανό **Firebase Hosting Storage (GB vs 10 GB)**.
    * **Νέα Διαγράμματα SVG:** Firebase Build 7-ήμερη σύγκριση (Αυτή η εβδομάδα vs Προηγούμενη) για Hosting Downloads, Functions, Firestore Reads & Writes, διαγράμματα Google AI Studio (Requests, Success Rate %, Errors), οριζόντιες μπάρες προόδου στα καρτελάκια σύνοψης, και **στοιβαγμένο ιστόγραμμα AI ανά μοντέλο** (κύρια μπάρα 80 Flash + δυναμική διπλανή μπάρα 1.020 Lite από `24/11/2026`, διακριτά χρώματα ανά τύπο AI).
* **Βελτιστοποίηση Κόστους Firebase (-90–95% Reads/Writes, Hosting `€0,00/μήνα`) & Auto-Freeze Προσομοιώσεων:**
  * **Ασφαλής μείωση Firestore Reads/Writes** με 100% διατήρηση άμεσου συγχρονισμού Mac↔iPad: `10s` idle debounce (άμεσο flush σε διαγραφή/μετονομασία/μετακίνηση/αλλαγή αρχείου/κλείσιμο), `persistentLocalCache` multi-tab sharing, chunk-level diffing χωρίς άχρηστα `getDocFromServer` / διπλό `chunk_0`, WebRTC-first Live TV (**0 Firestore writes** με ανοιχτό P2P, πάντα κλειστό στην εκκίνηση), κατάργηση `onSnapshot` compaction echo-loop & `refreshUserDocFromServerOnWake`, IndexedDB cache για το `Σημειώσεις`.
  * **Μοναδικό Hosting Site (`explainboards.web.app`):** Διαγραφή του `mybestnotes`, απενεργοποίηση του `bestnotes-2026`, retention `2` releases + Artifact Registry cleanup policy (`keep 2`) → Hosting Storage από `16.4 GB` σε `< 0.4 GB` (**€0,00/μήνα**).
  * **Αυτόματο Πάγωμα Προσομοιώσεων (`0% CPU / 0 RAF`):** Το πάνελ **Sim** και όλες οι προσομοιώσεις ξεκινούν πάντα κλειστές και παγώνουν αυτόματα μόλις κλείσει το Sim, αλλάξει σελίδα/σημείωση ή επιστρέψει στη Βιβλιοθήκη.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `buttonHoverAnimations v1.1.2`
* **Photoshop-Style Live SVG Hover Animations (`RichHoverTooltip.tsx`, `OcrHoverPreviewCard.tsx`):**
  * Μηδενικής επιβάρυνσης (`0% CPU` σε idle, pure CSS `@keyframes`) κινούμενες προεπισκοπήσεις σε όλη την κύρια μπάρα εργαλείων, στα μενού OCR (`textOCR`, `Σ Math ▾`, `⚗ Chem ▾`), στη Σβήστρα (`Stroke` corner-tap & `Pixel` partial-side erase), στο Κείμενο (`α, β, γ` typing), στην Ορθογώνια Επιλογή, στο Ελεύθερο Λάσο (κλειστό περίγραμμα από το μηδέν), στον γκρι Χάρακα, στα Σκίτσα (θαυμαστικό → φύλλο), στο 3D Extrude (κύκλος → κύλινδρος), Mirror, +Βιβλιοθήκη, Z-Order, Align & Group — με αφαίρεση περιττών dark native tooltips.
* **Boolean Pathfinder, Κοπή Σχημάτων & Μόνιμες Πράσινες Γωνίες (`shapeBooleanOps.ts`, `shapeSliceOps.ts`, `interactiveAngleTool.ts`):**
  * **Συνδυασμός (`Συνδυασμός ▾`)**: Ένωση, Τομή, Αφαίρεση, Εκτός Τομής, Τεμαχισμός με 72-pt ellipse sampling, καθαρές εσωτερικές οπές `twist: 888` χωρίς bridge lines & εγγυημένο Undo.
  * **Κόψιμο (`✂️ Κόψιμο ▾`)**: Μαχαίρι (γραμμή/γωνία), `¼ + ¾`, Ίσα Κομμάτια (`2, 3, 4, 6, 8`) και επιλογή **`🍕 Κλειστά κομμάτια` | `〰️ Μόνο περίγραμμα`**.
  * **Διαδραστικές Γωνίες με Διπλό Κλικ στην Κορυφή**: Μόνιμη απαλή πράσινη γωνία (`page.angleMarks`) με ακέραιη τιμή (`1°..180°`, τετραγωνάκι στις `90°`), σύρσιμο πλευρών ως 100% ευθείες & ήπιο κλείδωμα `±0.85°` στις **`30°, 45°, 60°, 90°, 120°`**.
  * **Ακρίβεια Εργαλείων**: Χάρακας με ισχυρό `±10°` H/V κλείδωμα + κουμπί `0°/90°`, Κόμβοι ευθειών με `±3.1° / 8px` H/V κλείδωμα, Διαφάνεια Γεμίσματος έως **`0%`** (100% συμπαγές).
* **Μηχανική & Βαρύτητα (`GravityLabEngine` Modular Architecture):**
  * Ακριβές Oriented Bounding Box (`getOrientedHalfExtents`) για κεκλιμένα ορθογώνια σώματα χωρίς αρχική απομάκρυνση από τη ράμπα, **ομαλή περιστροφή προσανατολισμού (`45° ↔ 0°`)** ανάλογα με την κλίση της επιφάνειας, inline επεξεργασία αρχικής ταχύτητας `u = ... m/s` χωρίς αλλαγή μήκους βέλους (με double-pulse flash highlight), και απόκρυψη του μπλε διανύσματος `u₀` όταν η Ταχύτητα είναι OFF.
* **Εφαρμογές Ελατηρίων (`public/sketches/springs/`) & Cross-Device Sync Hardening:**
  * Νέα υποκατηγορία **«Εφαρμογές Ελατηρίων»** με **10 μονόχρωμα χαρακτικά SVG** (δυναμόμετρο, ποδήλατο, ζυγαριά, αμορτισέρ, όργανο γυμναστικής, στυλό, πλήκτρα, παιχνίδι, αποσβεστήρας ανελκυστήρα, στρώμα) + εμπλουτισμένα tags για τον Robert Hooke.
  * **Bulletproof Cross-Device Sync & iPad Safari Fixes**: Monotonic timestamps (`getMonotonicIsoTimestamp`), άμεσο push σε rename/μετακίνηση φακέλου/tags/αγαπημένα, οριστική διαγραφή Κάδου με `deleteDoc` fallback, per-folder persistent sorting, και διόρθωση iPad Safari alpha-WebP & bit-8 PNG overflow.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `v1.1 — simPDFFixes`
* **4-Axis Audit Packages A + B + C (`b6f78d2`):**
  * **Lazy `data-seeds` (`-888.7 KB` gzip στο αρχικό boot):** Απομόνωση των string IDs στο `src/data/seedIds.ts` ώστε τα 11 έτοιμα εκπαιδευτικά τετράδια (`~1.22 MB` base64 assets) να μην κατεβαίνουν ποτέ στην αρχική εκκίνηση αν δεν απαιτείται provisioning.
  * **Ασφάλεια & Συγχρονισμός:** Θωρακισμένοι κανόνες `firestore.rules`, **singleton IndexedDB connection cache** (`src/services/storage/indexedDb.ts`), διόρθωση redirect `_vcheck` (`index.html`), καθώς και διορθώσεις σε ελληνικό LaTeX, ιστορικό Undo και UI καρτελών `Sim`.
* **Βελτιώσεις Προσομοιώσεων Κυκλωμάτων (`c09a552`, `14587c8`):**
  * **Ζωντανή Βελόνα Βολτομέτρου Πηγής (`V_πηγής`) με Ανοιχτό Διακόπτη:** Σεβασμός του Kirchhoff `m.active` ώστε το βολτόμετρο που είναι συνδεδεμένο στους πόλους της μπαταρίας να διατηρεί ενεργή/ζωντανή βελόνα ακόμα και όταν ο κύριος διακόπτης του κυκλώματος είναι ανοιχτός.
  * **Αυτόματη Γεφύρωση Λαμπτήρα (`bulb-bridge`):** Αυτόματη κατακόρυφη γεφύρωση μεταξύ ασύμμετρων εικονιστικών ακροδεκτών λαμπτήρα και κύριου αγωγού (`src/simulations/modules/circuits/circuitEngine.ts`).
* **Αναβάθμιση OCR & Ριζική Αναδόμηση Εξαγωγής PDF / `Live PDF` (`c453bca`):**
  * **Επαναφορά `textOCR` & Ξεχωριστό `Math → Κώδικας` OCR:** Επαναφορά του `textOCR` στη σταθερή συμπεριφορά προ `80e282d` και μεταφορά της αναγνώρισης ψευδογλώσσας ΑΕΠΠ / κώδικα με αυτόματες εσοχές σε ξεχωριστή επιλογή **`Κώδικας`** μέσα στο dropdown `Σ Math ▾` (`LassoOcrButtons.tsx`).
  * **PDF Export Overhaul (`googleDrivePdfSync.ts`):**
    * **Κυκλώματα (Option A):** Καμία αυθαίρετη αυτόματη ανίχνευση σε μη καταχωρημένα σκίτσα — εξαγωγή μόνο των καταχωρημένων `circuitSims` με σεβασμό στα αποθηκευμένα per-circuit `switchClosed` / `showElectrons` και συνεχείς αλυσίδες σωματιδίων.
    * **Γραμματοσειρές PDF:** Απόλυτη ισοδυναμία font stack & πάχους (weight parity) με τον Editor + προφόρτωση μέσω `document.fonts.load` πριν από το rendering.
    * **Εκκρεμές & `Live PDF`:** Επικύρωση `forceSims`, απόκρυψη στατικών strokes, πλήρης διανυσματική ισοδυναμία (full vector parity) και διόρθωση φόντου στο `Live PDF`.
* **Sim-Gated Snapping Ελατηρίων, Ενιαία Pills & Multi-Key Gemini OCR Failover (`fcf607f`):**
  * **Sim-Gated (`Sim → Ελατήρια`) Snapping:** Αυτόματο μαγνητικό κούμπωμα βαριδίου και δείκτη σε άφορτο ελατήριο αποκλειστικά όταν είναι ενεργή η καρτέλα `Sim → Ελατήρια`.
  * **Ενιαία Χρωματική Κατάσταση Sim Pills:** Πράσινα ενεργά / μαύρα ανενεργά pills σε όλες τις **5 καρτέλες `Sim`** (`Κυκλώματα`, `Ελατήρια`, `Δυνάμεις`, `Άτομο`, `Θερμότητα`).
  * **Multi-Key Gemini OCR Failover:** Κλιμακωτή εναλλαγή κλειδιών (`Admin key → VITE_GV_PRIMARY → VITE_GV_A/B`) με ρητό χειρισμό `HTTP 402` και κατάργηση της σιωπηλής αλλοίωσης χειρογράφων (`beautifyHandwritingStrokes`) σε περίπτωση αποτυχίας OCR.

---

### 🚀 Τι Νέο Προστέθηκε στην Έκδοση `v1.05 — mainFixes`
* **Zero-Slowdown Simulation Engine & Live Performance Telemetry (`perfTelemetry.ts`, `AdminPerfPill.tsx`, `AdminPerformanceView.tsx`):**
  * 5-Πυλώνες βελτιστοποίησης κινητήρα (`0.00 ms / 0 RAF/sec` σε παγωμένες προσομοιώσεις, `O(1)` circuit cache χωρίς κόφτη 96 strokes, viewport culling, `-75% VRAM` στο iPad με lazy `simCanvas`, zero-re-render drag).
  * Ζωντανός **Admin Μετρητής Απόδοσης** πάνω-δεξιά (ms/frame, ενεργές live προσομοιώσεις με κουμπί **⏸ Παύση Όλων**, Long Tasks `>50ms`, RAM & Canvas VRAM, ανοιχτά tabs) + ειδική καρτέλα **«Απόδοση & Προσομοιώσεις»** στο Admin Dashboard.
  * Θεσμοθέτηση του **Zero-Slowdown Performance Charter** στο [`docs/SIMULATION_GUIDELINES.md`](./docs/SIMULATION_GUIDELINES.md) ώστε καμία μελλοντική προσομοίωση να μην επιβραδύνει την εφαρμογή ούτε στο ελάχιστο.
* **Αθόρυβος Συγχρονισμός Google Drive (`Blaze` Cloud Functions `europe-west1`) & Έξυπνο Πρόγραμμα Sync:**
  * Μόνιμη σύνδεση με Google Drive χωρίς αναδυόμενα λευκά παράθυρα (`exchangeDriveAuthCode`, `getFreshDriveAccessToken`) + έξυπνο πρόγραμμα `08:00–14:00` (κάθε 1 ώρα) & `14:00–20:00` (κάθε 2 ώρες).
  * Νέα σελίδα **«Κλήσεις & Κόστος Firebase»** στο Admin Panel με ζωντανές επίσημες μετρήσεις Google Cloud Monitoring (Firestore, Hosting, Cloud Functions & Gemini OCR API) και μπάρα budget `€5,00`.
* **Συμμόρφωση Google OAuth 2.0 & Βελτιώσεις OCR Ψευδογλώσσας Γ' Λυκείου (ΑΕΠΠ):**
  * Επίσημες δίγλωσσες σελίδες [`/privacy`](./public/privacy.html) (με Google API Limited Use Policy) και [`/terms`](./public/terms.html) με συνδέσμους στο footer της αρχικής σελίδας.
  * Unicode-safe ελληνικό word-boundary RegExp για σωστή στοίχιση εσοχών ψευδογλώσσας (`Για`, `Αν`, `Τέλος_αν`, `Τέλος_επανάληψης`) χωρίς λανθασμένους δείκτες (`Τέλος_αν`).

Το **BestNotes / ExplainBoards** είναι μια προηγμένη εφαρμογή χειρόγραφων σημειώσεων, διδασκαλίας Μαθηματικών/Φυσικής/Χημείας και διανυσματικής σχεδίασης για **iPad (με Apple Pencil Pro)**, **Android Tablets** και **Web**, που συνδυάζει:
1. Το οικείο, ταχύτατο περιβάλλον και την αίσθηση γραφής $120\text{Hz}$ του **Goodnotes 6** με **Premium Minimalist Monochrome UI**, **Ιεραρχικούς Φακέλους/Υποφακέλους (`customFolders`)** με δίχρωμες κάρτες, 10 χρώματα, 20 εικονίδια, Αγαπημένα (`⭐`) & **1-Click Δελταϊκό Συγχρονισμό Φακέλου με Google Drive**, **Native Reader & Highlighter Mode** για μεγάλα βιβλία PDF (`13 MB` / `170+` σελίδες) και **Ζωντανή Μετάδοση `Live TV` (`16:9`)** από το iPad στον Διαδραστικό Πίνακα της τάξης,
2. Εγγενή διανυσματικά εργαλεία από το **Adobe Illustrator** (`Group/Ungroup`, `Direct Node Editing`, `Magnetic Endpoint Welding`, `Smart Red Alignment Guides` σε σχήματα & πλαίσια κειμένου, `Μικρο-Κινήσεις με Βελάκια Πληκτρολογίου`, `Αυτόματη Συγχώνευση Χειρόγραφης Μύτης Βέλους`, `Κράτημα Παρένθεσης`, `Mirror`, `Layers`, `Z-Order`, `2D/3D Σχήματα`, `Ηλεκτρικά Κυκλώματα`, `Κεκλιμένο Επίπεδο` & `Διαγράμματα Ταλαντώσεων`),
3. **Ζωντανές Διαδραστικές Προσομοιώσεις Φυσικής & Χημείας (`v0.98`)** απευθείας πάνω στο χαρτί των σημειώσεων:
   * **⚛️ Άτομα (Bohr), Περιοδικός Πίνακας (`H–Rn`), Χημικοί Δεσμοί (`2D`), `ChemOCR`, `3D.OCR` & 3D Μόρια:** Κανόνες Lewis/Hund ηλεκτρονίων σθένους για όλα τα στοιχεία, ιοντικοί/ομοιοπολικοί δεσμοί, αυτόματη στοιχειομετρική ισοστάθμιση αντιδράσεων με επεξήγηση διόρθωσης με κλικ και περιστρεφόμενα 3D μόρια με νέφη φορτίου.
   * **🏹 Δυνάμεις (`Ανάλυση`, `Σύνθεση`, `Κεκλιμένο Επίπεδο`, `Εκκρεμές`):** Χειρόγραφη συναρμολόγηση με κινούμενο μολύβι, μαγνητικές Πυθαγόρειες ακέραιες τριάδες, $F_x = F\sigma\upsilon\nu(\theta)$ / $F_y = F\eta\mu(\theta)$ και κανόνας παραλληλογράμμου.
   * **🌀 Ελατήρια (Α.Α.Τ. & Νόμος του Hooke):** Αλυσιδωτή ανάρτηση σταθμών `0,1 kg`, μαγνητικός δείκτης ελατηρίου με κατακόρυφο χάρακα (`cm`), διαδραστικός πίνακας τιμών $(m, W, \Delta l)$ και live διάγραμμα $F_{\text{ελ}} - \Delta l$ στον καμβά.
   * **⚡ Ηλεκτρικά Κυκλώματα (`electricSimV0.1`):** Αδιάλειπτη ροή ηλεκτρονίων/ενέργειας (ανάλογη της περιμέτρου του κυκλώματος), διακόπτης, φωτοβολία λαμπτήρα με βαθμιδωτή δεξιά επαφή, φτερωτή και αυτόματη ολοκλήρωση κυκλώματος.
4. **Αυτόματη Σχεδίαση Μαθηματικών & Φυσικών Διαγραμμάτων (`Διάγραμμα` — Βιβλιοθήκη Φυσικής Γυμνασίου–Λυκείου)** από χειρόγραφες ή πληκτρολογημένες εξισώσεις: περιλαμβάνει ενέργειες ταλάντωσης $K(t) = \frac{1}{2}mu_{\max}^2\sigma\upsilon\nu^2(\omega t)$ & $U(t) = \frac{1}{2}DA^2\eta\mu^2(\omega t)$, φθίνουσα ταλάντωση $x = A_0 e^{-\Lambda t}\sigma\upsilon\nu(\omega t)$, καταστατική εξίσωση αερίων $PV = nRT$ ($P-V, P-T, V-T$), καθολική ιεραρχία μεταβλητών `t → x → u` και ενσωματωμένη βιβλιοθήκη εξισώσεων Φυσικής με ρεαλιστικό **animation σχεδίασης με στυλό (`0.7s` άξονες + `2.0s` καμπύλη)**,
5. **AI MathOCR ($\LaTeX$ / `KaTeX`), `Text2Math`, `ChemOCR` & `textOCR`** με **6 ελληνικές γραμματοσειρές** (`Καλλιγρ.`, `Πένα`, `Μαρκ.`, `Χειρ.`, `Ρέουσα`, `Τυπωμ.`) + `Fun`/`Diary` και **καθαρή αλυσίδα 7 δωρεάν μοντέλων Gemini Vision (`1.100 RPD`)**,
6. Εργαλεία επεξεργασίας εικόνας από το **Adobe Photoshop** (`1-Click Transparent Background`, `Freehand Lasso Crop`, `Magnetic Lasso`), θωρακισμένο συγχρονισμό πολλαπλών συσκευών με **Cloud Firestore (20s)** & **Google Drive PDF Sync**, **Κάδο Ανακύκλωσης (Cloud + IndexedDB)**, και εξαγωγή **PDF με πλήρες στιγμιότυπο προσομοιώσεων** καθώς και διαδραστικό **`Live PDF` (`.live.html`)**.

---

## 📚 Αρχεία Τεκμηρίωσης (Documentation)

* 🗺️ **[`CODEBASE_INDEX.md`](./CODEBASE_INDEX.md)** & **[`docs/CODEBASE_INDEX.md`](./docs/CODEBASE_INDEX.md):** **Master Code Index, Πίνακας Πλοήγησης & Χάρτης Ενοτήτων (`v1.2.0 — coderRstructure`)** για όλα τα domains (`canvas-tools/`, `simulations/`, `stem-engines/`, `components/`, `features/`, `services/`, `hooks/`, `utils/`, `data/`, `functions/`) και το slim [`src/App.tsx`](./src/App.tsx) (`18.728` γραμμές).
* 📘 **[`ARCHITECTURE_AND_ROADMAP.md`](./ARCHITECTURE_AND_ROADMAP.md):** Πλήρης τεχνική αρχιτεκτονική, Κανόνας Σχεδίασης **Warm Studio & Liquid Glass**, Reverse Engineering του `.goodnotes`, μαθηματικοί/διανυσματικοί αλγόριθμοι, κατάσταση **`v1.2.0`**, και το **Roadmap `v1.2+`** (Internal Split-View, Global Search, Αριθμητικά Κυκλώματα $V,I,R$, Capacitor Native).
* 🕰️ **[`docs/SIMULATIONS_GUIDE.md`](./docs/SIMULATIONS_GUIDE.md):** Οδηγός προδιαγραφών και ελέγχου των ζωντανών προσομοιώσεων Φυσικής & Χημείας (Κυκλώματα, Ελατήρια, Δυνάμεις/Εκκρεμές/Κεκλιμένο, Άτομο, Θερμότητα, Χρονόμετρο & Laser).
* ⚡ **[`docs/SIMULATION_GUIDELINES.md`](./docs/SIMULATION_GUIDELINES.md):** Υποχρεωτικός Κανόνας Απόδοσης **Zero-Slowdown Charter** (`0.00 ms / 0 RAF` σε παύση) & αρχή *"Pencil & Shapes First"*.
* 🎬 **[`docs/VIDEO_CREATION_GUIDE.md`](./docs/VIDEO_CREATION_GUIDE.md)** & **[`demos/videos/`](./demos/videos/README.md):** Πλήρης τεχνικός οδηγός & φάκελος έτοιμων **Screen-Record Βίντεο 60fps (`.webm`)** για **Demo, YouTube, Landing Page & Οδηγούς Νέων Χρηστών** ([`nomos-hooke-tutorial.html`](./demos/videos/nomos-hooke-tutorial.html), [`kyklos-nerou-layers-tutorial.html`](./demos/videos/kyklos-nerou-layers-tutorial.html) & [`diafora-dynamikou-kykloma-tutorial.html`](./demos/videos/diafora-dynamikou-kykloma-tutorial.html)) — **Script-First** έγκριση σεναρίου, απαλή κινηματογραφική κάμερα **Auto-Zoom** χωρίς τραντάγματα (ανοιχτό κάδρο γραφής `1.38×–1.64×`, χρονικό φίλτρο Hann `±0.42s`, `0.00px` jitter), μεγάλοι καθαροί λευκοί **Karaoke υπότιτλοι με σκιά & πορτοκαλί τονισμό της εκφωνούμενης λέξης** (`ON/OFF` πριν την εξαγωγή `.webm`), γυναικεία ελληνική αφήγηση **Gemini TTS** (`24 kHz FLAC`), γραμματοσειρά **«Πένα»**, απαλή μουσική & εφέ κλικ/μαγικού OCR.
* ⌨️ **[`SHORTCUTS.md`](./SHORTCUTS.md):** Πλήρης οδηγός συντομεύσεων πληκτρολογίου **Ελληνικά (GR) & Αγγλικά (EN)** (συμπεριλαμβανομένων **`X / Χ`** Close αρχείου, **`O / Ο`** Πλαίσιο με Σκιά, **`A / Α`** Βελάκι, **`B / Β`** Μπαταρία, **`G / Γ`** Ελατήριο / Group, **`BB/RR/GG/CC`** γρήγορα χρώματα με **καθυστέρηση `280ms` / bypass** της μονής ενέργειας ώστε τα διπλά πατήματα να μην ενεργοποιούν ποτέ Μπαταρία/Ελατήριο/Group/Χάρακα/Crop) + αλληλεπιδράσεις καμβά `v1.2.2`.

### 🧭 Πίνακας Πλοήγησης & Χάρτης Ενοτήτων (`v1.2.0 — coderRstructure`)

| Domain / Ενότητα | Διαδρομή | Ρόλος & Βασικά Σύμβολα |
| :--- | :--- | :--- |
| **Κύριος Orchestrator (`App.tsx`)** | [`src/App.tsx`](./src/App.tsx) (`7.627` γρ.) | Slim state/refs shell, Auth/Cloud/Drive bindings, Static Renderer, Gestures, Sim & Pointer bindings, δομημένα View Contexts (`useWorkspaceViewContexts.ts`), `EditorFloatingPanelsHost.tsx` & `AppGlobalModalsHost.tsx`. |
| **Canvas Engine & Pointer (`canvas-tools`)** | [`src/canvas-tools/`](./src/canvas-tools/) | `renderer/` (`drawStrokeOnContext`, `renderStaticScene`), `pointer/` (`Down/Move/Up`, `finalizeLassoSelection`), `nodes/` (`nodeAndOverlayHelpers`, `useEditorWetInkAndNodeOverlays`), `selection/` (`selectionTransformAndCrop`, `handleZOrderSelected`, `applyColorToSelection`, `convertSelectedStrokesToPolygon`), `hitTest/`, `gestures/`, `geometry/`, `text/`. |
| **Προσομοιώσεις (`simulations`)** | [`src/simulations/`](./src/simulations/) | `engine/` (`simCanvasLoopEffect`, `simAttachAndRegistration`, `simPageSelectorsAndCrossJump`), `circuits/` (`circuitSymbolClassifierAndTerminals`, `circuitHandDrawnRecognizer`, `circuitAutoAlignAndPictorial`, `circuitKirchhoffSolver`, `circuitCompletionController`), `springs/`, `forces/`, `atoms/`, lazy `gravity/`, `heat/`, `mechanics/pendulum/`. |
| **STEM, OCR & AI (`stem-engines`)** | [`src/stem-engines/`](./src/stem-engines/) | `ocr/` (`lassoOcrAndMathHandlers`, `OcrPrompts`), lazy `mathGraphs/` (`oscillationAndGraphPlotter`, `mathEquationParserAndEvaluator`, `curriculumGasAndPhysicsDiagrams`, `cartesianMathGraphBuilder`, `mathGraphDrawingAnimation`), lazy `ai/` (`smartSketchAnimator`), `chemistry/periodicTableData`, `math/physicsEquationsLibrary`. |
| **UI Views & Lazy Panels (`components`)** | [`src/components/`](./src/components/) | `header/EditorNavHeader`, lazy `toolbar/EditorTopToolbar`, lazy `workspace/EditorPagesWorkspace`, `panels/` (`EditorFloatingPanelsHost`, lazy `SimulationHostPanel`, `ShapeLibraryPanel`, `LayersFloatingPanel`, `PeriodicTableWindow`), `modals/` (`AppGlobalModalsHost`, lazy `PageThumbnailsModal`, `MathLatexModal`, `AiAnimateStudioModal`, `PageSettingsModal`, `TutorialVideoModal`), `LandingPage`. |
| **Βιβλιοθήκη, Share & Snippets (`features`)** | [`src/features/`](./src/features/) | `library/LibraryWorkspaceView` (0-CLS Recents, Tutorials, Folders), `share/` (`deepLinkSharing`, `useInitialDeepLinkHandler`), `snippets/` (`customSnippetsEngine`), `tutorials/` (`tutorialVideosCatalog`). |
| **Storage, Drive, Live TV & AI Proxy (`services`)** | [`src/services/`](./src/services/) | `storage/` (`authBootstrapEffect`, `cloudFirestoreSyncEffect`, `publicShowcaseSyncEffect`, `tutorialShowcaseSync`, `indexedDb`, `firestoreSync`, `localAndIdbSync`), `ai/geminiClientProxy`, `drive/`, `liveTv/` (`liveTvReceiverEffect`, `useLiveTvSenderAndHdmiEffects`), `import/`. |
| **Hooks & Shortcuts (`hooks`)** | [`src/hooks/`](./src/hooks/) | `handleEditorKeyboardShortcuts.ts`, `undoRedoAndPageOps.ts`, `useWorkspaceViewContexts.ts`, `useEditorOcrGraphAndImportActions.ts`. |
| **Admin Panel (`feature-admin`, lazy)** | [`src/features/admin/`](./src/features/admin/) | `AdminPortal`, `AdminDashboard`, `AdminPlansView`, `AdminUsersTable`, `AdminFirebaseBillingView`, `AdminUsageCharts`, `AdminOcrAnalyticsView`, `AdminPerformanceView`. |
| **Πλάνα & Όρια (`ULTRA`/`PLUS`/`FREE`)** | [`src/features/plans/`](./src/features/plans/) | `types.ts`, `quotaLogic.ts`, `plansService.ts`, `LiquidUpgradeModal.tsx`, Guest Mode. |
| **Core Utilities & Vitest (`utils`, `__tests__`)** | [`src/utils/`](./src/utils/) & [`src/__tests__/`](./src/__tests__/) | `geometryAndAlgorithms.ts` (`2.187` γρ., 7-model Gemini chain + protected `textOCR`), `geometry/*`, `image/*`, `search/greekSmartNotebookSearch.ts`, **Vitest Suite (`42` tests σε 7 αρχεία)**. |
| **Data, Vectors & Lazy Seeds (`data`)** | [`src/data/`](./src/data/) | `seedIds.ts` + lazy `seeds/` (`-888.7 KB` gzip boot), `vectors/`, lazy `mindMapsCatalog.ts`, lazy `stickersCatalog.ts`, lazy `bannerFramesCatalog.ts`. |
| **Cloud Functions & Rules** | [`functions/src/index.ts`](./functions/src/index.ts) & [`firestore.rules`](./firestore.rules) | Drive OAuth refresh, Cloud Monitoring Firebase/Gemini stats & Firestore security rules. |

---

## 🕰️🎯⏱️ Τι Νέο Προστέθηκε στην Έκδοση `v0.99 — pendulumSimFullyFunctional`

### 1. Πλήρως Λειτουργική Προσομοίωση Απλού Εκκρεμούς (`🕰️ Εκκρεμές`)
* **Φυσικά Ακριβές Εύρος Μήκους Νήματος ($0.3\text{m} \le L \le 2.0\text{m}$):**
  * Δυνατότητα ρύθμισης τόσο μέσω του **slider & steppers** στον πίνακα ελέγχου όσο και απευθείας **με το χέρι/γραφίδα στο χαρτί** σύροντας κατακόρυφα το σφαιρίδιο πάνω-κάτω κατά μήκος της Θέσης Ισορροπίας ($\text{Θ.Ι.}$).
  * Αυτόματο μαγνητικό snap στο πλέγμα του χαρτιού: **10 κουτάκια = 1.0 μέτρο** ($23\text{px} = 0.1\text{m}$).
  * Απόλυτη συμφωνία περιόδου και συχνότητας με τους νόμους της Φυσικής: $T = 2\pi\sqrt{\frac{L}{g}}$ και $f = \frac{1}{T}$.
* **Φυσικά Ακριβής Τάση Νήματος ($\vec{T}$):**
  * Υπολογισμός τάσης βάσει της δυναμικής εξίσωσης $T = mg(3\cos\theta - 2\cos\theta_{\max})$.
  * Οπτικός περιορισμός ώστε το διάνυσμα της τάσης να μην διαπερνά ποτέ μη-ρεαλιστικά το ταβάνι ανάρτησης.
* **Αυτόματη Βηματική Σύνθεση Συνισταμένης ($\Sigma\vec{F}$) σε 3 Βήματα με Κινούμενο Μολύβι:**
  * Με το πάτημα του κουμπιού **`Συνισταμένη (ΣF)`**, εκτελείται αυτόματο animation 3 βημάτων σχεδίασης με το μολυβάκι (Pencil PNG):
    1. Χάραξη 1ης διακεκομμένης παράλληλης από την αιχμή του Βάρους $\vec{B}$ παράλληλα προς την Τάση $\vec{T}$.
    2. Χάραξη 2ης διακεκομμένης παράλληλης από την αιχμή της Τάσης $\vec{T}$ παράλληλα προς το Βάρος $\vec{B}$.
    3. Σχεδίαση της πράσινης συνισταμένης $\Sigma\vec{F}$ από το κέντρο της σφαίρας στο σημείο τομής.
* **Διαδραστική Ανάλυση Δυνάμεων & Άξονες Συντεταγμένων ($x, y$):**
  * Πράσινοι διακεκομμένοι άξονες $x, y$ που κεντράρονται δυναμικά στο σφαιρίδιο. Ο άξονας $y$ φτάνει έως το μισό της ακτίνας προς το ταβάνι, ενώ ο άξονας $x$ είναι επαρκώς μακρύς ώστε να διαχωρίζεται καθαρά η ετικέτα "$x$" από το διάνυσμα "$B_x$".
  * **Ελεύθερη Σύρση σε Παύση:** Κατά την παύση, η σφαίρα μπορεί να μετακινηθεί μπρος-πίσω χωρίς να ξεκινά αυτόματα η ταλάντωση: οι δυνάμεις και οι άξονες αναπροσανατολίζονται ομαλά σε πραγματικό χρόνο και το σύστημα περιμένει ρητό πάτημα `Συνέχεια`.
* **Δυναμική Κάρτα Πλάτους ($\theta_{\max}$):** Εμφανίζεται αποκλειστικά εφόσον ξεκινήσει η ταλάντωση ή εκτραπεί χειροκίνητα η σφαίρα, αποφεύγοντας περιττή πληροφορία στη Θ.Ι.

### 2. Αναβαθμισμένο Ψηφιακό Χρονόμετρο Ακριβείας (`⏱️ Χρονόμετρο`)
* **Αλλαγή Μεγέθους από τις Δύο Κάτω Γωνίες (Dual-Corner Resize):**
  * Λαβή κάτω-δεξιά (`se-resize`) και λαβή κάτω-αριστερά (`sw-resize`) με αντίστοιχα διανυσματικά εικονίδια γωνίας.
  * Στο κάτω-αριστερό resize, το δεξί άκρο παραμένει ακλόνητο (`rightEdge`), εξασφαλίζοντας φυσική και σταθερή συμπεριφορά.
* **Έξυπνη Αρχική Θέση & Μνήμη (Persistence):**
  * Τοποθετείται αυτόματα ακριβώς κάτω από τον πίνακα προσομοίωσης με ίδιο πλάτος ($304\text{px}$).
  * Αποθηκεύει και διατηρεί τις συντεταγμένες και το μέγεθός του στο `localStorage` ακόμα και μετά από κλείσιμο ή ανανέωση της σελίδας.
* **Δυναμικές Καταστάσεις Κουμπιών:**
  * Εμφάνιση **`▶ Έναρξη`** όταν $t = 00:00.0$, **`❚❚ Παύση`** κατά την κίνηση και **`▶ Συνέχεια`** όταν είναι παγωμένο με $t > 0$.
  * Το κουμπί **`↺ Μηδεν.`** μηδενίζει το χρόνο και επαναφέρει το εκκρεμές στο αρχικό σημείο εκκίνησης.
* **Αμφίδρομος Συγχρονισμός Εκκρεμούς ↔ Χρονομέτρου:**
  * Απελευθέρωση σφαιριδίου $\rightarrow$ εκκίνηση χρονομέτρου.
  * Παύση χρονομέτρου $\rightarrow$ πάγωμα εκκρεμούς.
  * Μηδενισμός χρονομέτρου $\rightarrow$ επαναφορά εκκρεμούς στη θέση απελευθέρωσης.

### 3. Καθολικό Κόκκινο Laser Παρουσίασης & Presentation Lock (`🔴 Laser`)
* **Σχεδίαση σε Ολόκληρο το Browser Viewport (`z-[100000]`):**
  * Ο εκπαιδευτικός μπορεί να κυκλώνει και να υπογραμμίζει οπουδήποτε στην οθόνη, συμπεριλαμβανομένων των πινάκων ελέγχου, των floating modals και του χρονομέτρου.
* **Presentation Lock (Κλείδωμα Παρουσίασης):**
  * Προστασία από ανεπιθύμητα taps: όταν είναι επιλεγμένο το Laser, οι κινήσεις πάνω από τα dashboards σχεδιάζουν ίχνη χωρίς να ενεργοποιούν διακόπτες ή να μετακινούν τα παράθυρα.
  * Η κύρια εργαλειοθήκη παραμένει άμεσα προσβάσιμη στην κορυφή (`z-[100002]`) για άμεση επιστροφή σε στυλό ή άλλο εργαλείο.
* **Live TV Broadcast:** Αυτόματη αναμετάδοση των ιχνών του laser σε πραγματικό χρόνο στον πίνακα προβολής της αίθουσας.

---

## 🏛️🎨🔘 Τι Νέο Προστέθηκε στην Έκδοση `v0.99 — WarmStudio`

### 1. Ενιαία Χρωματική Παλέτα Warm Studio & Minimal Navy (`#0066ff`)
* **Κατάργηση "χτυπητών" χρωμάτων:** Πλήρης αντικατάσταση των παλιών πολύχρωμων highlights (neon μπλε `#0066ff`, έντονο πράσινο `#22c55e`, μωβ `#7c3aed`, ροζ `#ec4899`) σε όλες τις εργαλειοθήκες, υπο-μπάρες, αιωρούμενα κουμπιά και dashboards προσομοιώσεων.
* **Warm Studio Tokens:** Θερμό φόντο `#f7f5f0` στις μπάρες εργαλείων, `#fdfbf7` στις επιφάνειες, κάρτες και popovers, λεπτά περιγράμματα `#dfd8cb` και hairlines `#e8e2d6`.
* **Minimal Navy Active State:** Κάθε ενεργό εργαλείο, ενεργή καρτέλα, ενεργός διακόπτης, slider και active selection ring ακολουθεί αυστηρά το **Navy Blue `#0066ff`** με λευκό κείμενο (`text-white`), ενώ τα ανενεργά στοιχεία έχουν απαλό φόντο `#fdfbf7` με περίγραμμα `#dfd8cb` και διακριτικό κείμενο `#2c3e50` / `#475569`.
* **Gentle Danger State:** Τα κουμπιά διαγραφής (`Trash`) χρησιμοποιούν απαλό ροζέ φόντο `#fdf6f6` με περίγραμμα `#f3d4d4` και κόκκινο κείμενο `#b91c1c` (χωρίς κραυγαλέα κόκκινα).

### 2. Ενοποίηση Εργαλείων OCR σε Ακριβώς 3 Κουμπιά στο Λάσο
Αντί για 7 διάσπαρτα κουμπιά που κούραζαν το μάτι, η υπο-μπάρα Λάσο διαθέτει πλέον **ακριβώς 3 εργονομικά κουμπιά**:
1. **`T textOCR` (Άμεσο πάτημα):** 1 πάτημα για άμεση μετατροπή χειρόγραφου κειμένου στην επιλεγμένη γραμματοσειρά (`Πένα`, `Καλλιγραφική`, `Μαρκαδόρος`, `Χειρόγραφο`, `Ρέουσα`, `Τυπωμένο`).
2. **`Σ Math ▾` (Dropdown Popover):** Συγκεντρώνει `Εξίσωση` (MathOCR / LaTeX), `Διάγραμμα` (Συναρτήσεις / Άξονες) και `Πολύγωνο` (Ένωση ευθειών).
3. **`⚗ Chem ▾` (Dropdown Popover):** Συγκεντρώνει `Αντιδράσεις` (ChemOCR με αυτόματη ισοστάθμιση), `3D Μόριο` (3D.OCR περιστρεφόμενο με νέφη) και `2D (Άτομο)` (Μοντέλο Bohr & Περιοδικός Πίνακας).

### 3. Ανασχεδιασμός Dashboards Προσομοίωσης (Option B Warm Studio)
* **Warm Compact Shell:** Ενιαίο παράθυρο `#fdfbf7` με περίγραμμα `#dfd8cb` και καθαρό header με διακριτικό δείκτη ενεργής κατάστασης.
* **Warm Category Track:** Καρτέλες `Κυκλώματα | Ελατήρια | Δυνάμεις | Άτομο` σε διαδρομή `#efebe3` με ενεργό tab `#0066ff`.
* **iOS-Style Διακόπτες `WarmStudioToggle`:** Αντικατέστησαν όλα τα native browser checkboxes σε όλες τις καρτέλες με ενιαίο tactile switch (`#0066ff` ενεργό / `#dfd8cb` ανενεργό).
* **Μονόχρωμα Διανυσματικά Εικονίδια:** Καθαρά διανυσματικά SVG σύμβολα (`currentColor`) αντικατέστησαν τα παλιά emojis μέσα στα κουμπιά ελέγχου.

### 4. Ανασχεδιασμός Οθονών Βιβλιοθήκης (Screens 1 & 2)
* Εναρμόνιση Navy Blue `#0066ff` και Dot-Grid `#f8f7f4`.
* Εμφάνιση `Πρόσφατα Ανοιγμένα` με μεγαλύτερες κάθετες μικρογραφίες (`76×102px`) για γρήγορη αναγνώριση σημειώσεων.
* Δυναμικά φίλτρα θεματικών μαθημάτων και `#tags` με αυτόματο φιλτράρισμα **πλήθους $\ge 3$**.
* Διπλό κόκκινο βελάκι συγχρονισμού (`RefreshCw`) στη θέση του παλιού `✓ Drive`, το οποίο εμφανίζεται **αποκλειστικά όταν εκκρεμεί συγχρονισμός**.
* Ακαριαίο desktop mouse-hover preview 1ης σελίδας πάνω από οποιαδήποτε μικρογραφία σημείωσης.

---

## 🛠️☁️📐🌍 Τι Νέο Προστέθηκε στην Έκδοση `v0.98 — mainFixes`

### 1. Έξυπνος Δελταϊκός Συγχρονισμός Φακέλων με Google Drive (`RefreshCw`) & Auto-Resume Μετά από Refresh
* **🔄 Κουμπί Συγχρονισμού ανά Φάκελο (Ορατό Αποκλειστικά με Google Drive Login):**
  * Τοποθετήθηκε δεξιά από το Αστέρι (`⭐`) σε κάθε φάκελο (σε προβολή **Εικονιδίων** και **Λίστας**) και εμφανίζεται **μόνο** εφόσον ο χρήστης έχει συνδεθεί στο Google Drive.
  * **Χρωματική Κατάσταση Συγχρονισμού & Μετρητής Εκκρεμών Αρχείων:** Εμφανίζεται με **κόκκινα βελάκια + κόκκινο κυκλάκι με τον αριθμό αρχείων (`pendingDriveCount`)** όταν υπάρχουν εσωτερικά αρχεία ή υποφάκελοι με αλλαγές που εκκρεμούν για συγχρονισμό, **περιστρέφεται με κόκκινο** όσο διαρκεί ο συγχρονισμός (ενημερώνοντας ζωντανά το υπόλοιπο), και επιστρέφει σε **γκρι/μαύρα βελάκια χωρίς κυκλάκι** (όπως το μολύβι επεξεργασίας) όταν όλα τα περιεχόμενα είναι πλήρως ενημερωμένα.
  * **Δελταϊκός Συγχρονισμός (`Delta Sync`) & Checkpoint Auto-Resume:** Ενημερώνει αποκλειστικά όσα αρχεία έχουν τροποποιηθεί από τον τελευταίο συγχρονισμό τους (επί τόπου `PATCH` στο ίδιο Google Drive file ID χωρίς διαγραφή ή διπλότυπα) και αποθηκεύει checkpoint στο `localStorage`, ώστε αν γίνει `Refresh` στη μέση του συγχρονισμού να **συνεχίζει αυτόματα** μαζί με την περιστροφή του εικονιδίου.
  * **Δια-συσκευαστικός Συγχρονισμός Κατάστασης Drive (`drive_sync_meta_v1`):** Τα timestamps και οι εγγραφές συγχρονισμού κάθε αρχείου/φακέλου αποθηκεύονται στο Cloud Firestore και συγχωνεύονται μεταξύ όλων των συνδεδεμένων συσκευών του λογαριασμού (π.χ. Mac mini ↔ iPad), ώστε ό,τι συγχρονιστεί από μία συσκευή να φαίνεται αμέσως ενημερωμένο χωρίς κόκκινα κυκλάκια εκκρεμότητας στις υπόλοιπες.

### 2. Πραγματική Απόδοση `MathOCR` (`KaTeX`) στην Εξαγωγή & Συγχρονισμό PDF (`drawKatexMathObjectForPdf`)
* **🧮 100% Αυθεντική Τυπογραφία `KaTeX` στο PDF:**
  * Κάθε μαθηματική παράσταση `MathOCR` (`\simeq`, `\,`, κλάσματα `\frac`, ρίζες `\sqrt` μέσω native `Path2D`, διανύσματα `\vec`, εκθέτες/δείκτες, ελληνικά σύμβολα) αποδίδεται πλέον στον 2D PDF Canvas με τις αυθεντικές γραμματοσειρές και την ακριβή διάταξη του `KaTeX` (χωρίς `<foreignObject>` tainting ή `visibility: hidden` culling σε Safari/iPadOS/Chrome, με αυτόματο native fallback), ταυτιζόμενη απόλυτα με την εικόνα του Editor.
  * Αναβαθμίστηκε επίσης η προεπισκόπηση μαθηματικών συμβόλων και εκθετών/δεικτών στις SVG μικρογραφίες της Βιβλιοθήκης.

### 3. Κόκκινες Γραμμές Ευθυγράμμισης σε Πλαίσια Κειμένου, Μικρο-Κινήσεις με Βελάκια & Βελτιώσεις Εργαλείων
* **📏 Λεπτές Κόκκινες Γραμμές Ευθυγράμμισης (`Smart Alignment Guides`) στα Πλαίσια Κειμένου:** Κατά τη μετακίνηση πλαισίου κειμένου (είτε απευθείας από το πλαίσιο/`✥` είτε μέσω Λάσο), εμφανίζονται αυτόματα οι λεπτές κόκκινες γραμμές ευθυγράμμισης (`#ef4444`) **πάνω, κάτω, αριστερά, δεξιά και στο κέντρο** ως προς κοντινά πλαίσια κειμένου, σχήματα ή εικόνες.
* **⌨️ Μικρο-Κινήσεις με Βελάκια Πληκτρολογίου (`↑ ↓ ← →`):** Κάθε επιλεγμένο αντικείμενο (πλαίσιο κειμένου, σχήμα/group, εικόνα, άτομο/χημική αντίδραση, χάρακας) μετακινείται με ακρίβεια **`1.5px`** ανά πάτημα βέλους (ή **`5px`** με `Shift + Βελάκι`).
* **⚡ Περιορισμός Αναγνώρισης Κυκλωμάτων, Δυναμική Προσαρμογή Βρόχου Καλωδίων & Χρώμα Νήματος Λαμπτήρα:** Γράμματα όπως `η` ή `π` δεν μετατρέπονται ποτέ κατά λάθος σε πηγή ή μπαταρία κατά την απλή γραφή — η έξυπνη αναγνώριση στοιχείων κυκλώματος ενεργοποιείται αποκλειστικά όταν είναι ενεργή η προσομοίωση **`⚡ Κυκλώματα`**. Κατά τη μετακίνηση εξαρτημάτων (`bulb`, `battery` κ.λπ.) ή το τράβηγμα/μεγέθυνση καλωδίων (`move`, `scale-x`, `scale-y`), όλος ο συνδεδεμένος βρόχος και τα εξαρτήματα του κλάδου προσαρμόζονται ολόκληρα ενιαία χωρίς S-curve παραμορφώσεις, ενώ η αλλαγή χρώματος του λαμπτήρα ενημερώνει πλέον και το εσωτερικό νήμα/καλώδιό του (στον καμβά και στο PDF).
* **✒️ Προεπιλογή `Πένα` (χωρίς Bold) στο `textOCR` & Μετατροπή Ορθογωνίου σε Πλαίσιο Σκιάς (`title-box` 90% Διαφάνεια):** Το `textOCR` αποδίδει εξ ορισμού σε γραμματοσειρά **`Πένα`** (`ExplainBoardsPen.otf`, μη-έντονη). Το πλαίσιο τίτλου με 3D σκιά (`title-box`) δημιουργείται πάντα γεμάτο με **διαφάνεια `90%`**, ενώ σχεδιάζοντας μια εξωτερική ορθή γωνία `⌋` κάτω-δεξιά γύρω από οποιοδήποτε ορθογώνιο πλαίσιο μετατρέπεται αυτόματα σε στρογγυλεμένο **`title-box`** με σκιά.

### 4. Επέκταση Βιβλιοθήκης Σχεδιαγραμμάτων, Σκίτσων (`Mind Maps` & `Stickers`) & Έτοιμων Σημειώσεων Επιστημών
* **🌍 Νέα Διαφανή Σκίτσα Πλανήτη Γη & Πλούσια Βιβλιοθήκη STEM (Γυμνάσιο – Λύκειο):** Προστέθηκαν premium transparent σκίτσα της Γης (έγχρωμο 3D ανάγλυφο & μονόχρωμο bronze σκίτσο με tags `γη`, `πλανήτης`), εκατοντάδες εκπαιδευτικά διαγράμματα **Φυσικής, Χημείας, Βιολογίας & Γεωγραφίας**, **Smart Sketch Animations** και νέες διαδραστικές σημειώσεις (`Κύτταρο`, `Ηλεκτρικό Κύκλωμα`, `Ηλεκτρική Αντίσταση`, `Αγωγοί & Ρεύμα`, `Χημεία & Φάσεις Νερού`, `Da Vinci`, `Einstein`).

---

## 📁📡📖✨ Τι Νέο Προστέθηκε στην Έκδοση `v0.95 — customFoldersLiveTransmit`

### 1. Ιεραρχικοί Φάκελοι & Υποφάκελοι (`customFolders`), Δίχρωμες Κάρτες & Πολυ-Συσκευαστικός Συγχρονισμός Χωρίς Overwrites
* **📁 Δίχρωμες Σιλουέτες Φακέλων (`Two-Tone Folder Silhouettes`) με 10 Χρώματα & 20 Εικονίδια:**
  * Κάθε φάκελος στη Βιβλιοθήκη σχεδιάζεται ως αυθεντική δίχρωμη σιλουέτα φακέλου με πάνω γλωττίδα (tab) στο επιλεγμένο χρώμα (Πορτοκαλί, Σιέλ, Μπλε, Πράσινο, Μωβ, Κόκκινο κ.λπ.) και καθαρό διανυσματικό εικονίδιο χωρίς περίγραμμα (Φύλλο, Πύραυλος, Κεραυνός, Βιβλίο, Αστέρι, Άτομο κ.λπ.).
  * Πλήρης υποστήριξη **πολλαπλών επιπέδων υποφακέλων** (π.χ. `Γυμνάσιο Αρναίας > Α1`, `Β1`, `Β2`, `Γ1`, `Γ2`), διαδραστικό **Breadcrumb (`🏠 Βιβλιοθήκη > ...`)** που δέχεται και drag-and-drop για μετακίνηση προς τα έξω, φίλτρο **`⭐ Αγαπημένα`** και ζωντανό **Δέντρο Μετακίνησης Φακέλων (`├─` / `└─`)** μέσα στο παράθυρο επεξεργασίας φακέλου.
  * **Προβολή `Εικονίδια` vs `Λίστα` & Οριζόντια Εξώφυλλα Landscape (`16:9`):** Οι σημειώσεις Landscape εμφανίζονται με οριζόντιο εξώφυλλο τετραδίου και ακριβή `1:1` απόδοση πλαισίων κειμένου, ενώ η προβολή Λίστας διαθέτει μίνι σιλουέτα φακέλου, ευθυγραμμισμένη στήλη Αγαπημένων (`⭐`) και καθαρή εμφάνιση μεγέθους/ημερομηνίας.
* **🛡️ Θωρακισμένος Συγχρονισμός Πολλαπλών Συσκευών (`Multi-Device Anti-Overwrite Guard`):**
  * **Session Edit Lock (`userEditedFoldersInSessionRef` / `userEditedInSessionRef`):** Όταν ανοίγει μια δεύτερη συσκευή (π.χ. iPad μετά από αναμονή), απαγορεύεται αυστηρά να στείλει το παλιό τοπικό της `localStorage` state στο Cloud αν δεν έχει γίνει ρητή επεξεργασία στη συγκεκριμένη συνεδρία.
  * **Συγχώνευση ανά Φάκελο με Χρονοσφραγίδα (`mergeFolderListsByPath` & `foldersUpdatedAt`):** Η δομή, τα χρώματα, τα εικονίδια και τα αγαπημένα των φακέλων αποθηκεύονται τόσο στο `users/{uid}` όσο και ενσωματωμένα (`folderStyles`) στις σημειώσεις, ώστε κανένας υποφάκελος (ακόμα και με `0 αρχεία`, π.χ. `Β1`, `Γ2`) ή χρώμα να μη χάνεται ποτέ μεταξύ Mac mini και iPad.
  * **Συγχρονισμός Υποφακέλων στο Google Drive (`performDrivePdfSync`):** Αυτόματη δημιουργία και ενημέρωση της ίδιας ιεραρχίας υποφακέλων (`Α1`, `Β1`, `Β2`, `Γ1`, `Γ2`) σε PDF μέσα στον φάκελο του Google Drive (`GoodNotes/x Σ Χ Ο Λ Ε Ι Α/2025-2026/Γυμνάσιο Αρναίας`).

### 2. Ζωντανή Μετάδοση `Live TV` (`liveTvSync.ts`) από το iPad στον Διαδραστικό Πίνακα (`16:9`)
* **📡 Dual-Transport P2P + Cloud (`WebRTC DataChannel` + `Firestore Real-Time` + `BroadcastChannel`):**
  * Νέα μηχανή ζωντανής μετάδοσης (`src/utils/liveTvSync.ts`) που συνδέει το iPad του καθηγητή (`Sender`) με τον Διαδραστικό Πίνακα της τάξης (`Receiver`) με **1 κλικ** χωρίς κωδικούς ή ρυθμίσεις IP.
  * Αυτόματη διαπραγμάτευση **WebRTC P2P DataChannel** για ελάχιστη καθυστέρηση (`~5–15ms` στο τοπικό Wi-Fi) και ταυτόχρονο real-time fallback μέσω **Cloud Firestore (`live_tv/global_board`)** ώστε να λειτουργεί απρόσκοπτα ακόμα και σε σχολικά δίκτυα με αυστηρό firewall.
* **📺 1-Click Προβολή `Live 16:9` Χωρίς Login στον Διαδραστικό Πίνακα:**
  * Στο iPad πατάτε **`Live TV`** στην επάνω μπάρα για έναρξη εκπομπής.
  * Στον Διαδραστικό Πίνακα ανοίγετε το `explainboards.web.app` και πατάτε **`📺 Live 16:9`** απευθείας από την Αρχική Σελίδα (χωρίς Login): ο πίνακας μπαίνει αυτόματα σε **πλήρη οθόνη `16:9` χωρίς μπάρες εργαλείων** και προβάλλει ζωντανά τη γραφή την ώρα που γράφετε (`live wet-ink`), το **Laser Pointer**, το **Pan/Zoom** (με αυτόματη προσαρμογή κλίμακας στην ανάλυση του πίνακα), την αλλαγή σελίδας και όλες τις προσομοιώσεις!

### 3. Native Διαχείριση Μεγάλων Βιβλίων `.pdf` & Εικόνων + «Κόφτης» (`📖 Απλή Ανάγνωση & Υπογράμμιση`) + Auto Multi-Page Grid (`< 50%` Zoom)
* **📕 Native Αποθήκευση PDF στο IndexedDB (`saveRawPdfToIndexedDB` & `ensurePdfPageDataUrl`):**
  * Τα εισαγόμενα αρχεία `.pdf` (π.χ. σχολικό βιβλίο Φυσικής 170 σελίδων, `13.1 MB`) αποθηκεύονται αυτούσια ως binary `ArrayBuffer` στο IndexedDB και **δεν** μετατρέπονται προκαταβολικά σε Base64 εικόνες — διατηρώντας το ακριβές μέγεθός τους (**`13.1 MB`** αντί για `127 MB`) και την ένδειξη **`.pdf`** (ή **`.jpg / .png`**) στη Βιβλιοθήκη.
  * Οι σελίδες γίνονται render **on-demand** μόνο για τις ορατές σελίδες (με LRU cache 24 σελίδων), ενώ το `staticCanvas` παραμένει διάφανο πάνω από το hardware-accelerated `<img>` της σελίδας για ακαριαία γραφή $120\text{Hz}$ χωρίς διπλά bitmaps στη VRAM.
* **✂️ «Κόφτης» — Λειτουργία Απλής Ανάγνωσης & Υπογράμμισης (`isLightweightDocMode`):**
  * Ενεργοποιείται **αποκλειστικά** σε εξωτερικά αρχεία `.pdf` και `.image` (χωρίς να επηρεάζει ποτέ τα δικά μας αρχεία `.bestNotes`, ακόμα κι αν έχουν >10 σελίδες).
  * Απενεργοποιεί τα βαριά background συστήματα (AI Auto-Tags, Physics/Circuit Sim, Math/Chem OCR, Κόμβους, Layers, κουμπιά `+ Πριν / Διαγραφή / + Σελίδα Μετά`) και εμφανίζει καθαρή μπάρα μόνο με **Μολύβι** (με αυτόματο Πλαίσιο/Κύκλο στο κράτημα), **Highlighter**, **Γόμα**, **Επιλογή** και **Laser**.
* **🔢 Αυτόματο Πλέγμα Πολλών Σελίδων στον Editor όταν `Σελίδες > 5` και `Zoom < 50%`:**
  * Όταν σε αρχείο με πάνω από 5 σελίδες κατεβάσετε το zoom κάτω από `50%`, ο Editor γυρνάει αυτόματα σε **Multi-Page Grid (4 σελίδες ανά σειρά)** για ταχύτατο scroll, και με κλικ σε οποιαδήποτε σελίδα μεταβαίνει ακαριαία σε αυτήν σε κανονικό zoom ανάγνωσης.
* **🗑️ Ενιαίος Κάδος Ανακύκλωσης (Cloud + IndexedDB):** Τα διαγραμμένα αρχεία (ακόμα και μεγάλα τοπικά PDF) αποθηκεύονται και στο τοπικό IndexedDB (`${uid}__recycle_bin`) ώστε να εμφανίζονται πάντα στον `Κάδο`.

### 4. Χειρονομία 2-Finger Swipe Back/Forward, Ενιαία Πάνω Μπάρα & Βελτιώσεις iPadOS PWA
* **👆 2-Finger Swipe Αριστερά/Δεξιά (`← / →`) για Back / Forward:** Σύροντας οριζόντια με 2 δάχτυλα στην επάνω μπάρα ή στη Βιβλιοθήκη (σε Chrome, Safari και iPad PWA), επιστρέφετε αμέσως στην προηγούμενη/επόμενη σημείωση ή στη Βιβλιοθήκη.
* **🎛️ Ενιαία Τεχνοτροπία Πάνω Μπάρας & Κουμπιά Περιστροφής Σελίδας (`↺ / ↻`):** Τα κουμπιά `16:9`, `Synced`, `Λήψη`, `Live TV`, `Live PDF`, `Share` ακολουθούν ενιαία σκούρα τεχνοτροπία (`bg-[#263961]`), ενώ τα κουμπιά περιστροφής σελίδας `↺ / ↻` τοποθετήθηκαν πάνω δεξιά στη σελίδα (μετά το `+ Πριν`) με αυτόματο fade-in/fade-out.

---

## 🎨🏹🔤⚡ Τι Νέο Προστέθηκε στην Έκδοση `v0.93 — PremiumMinimalUI`

### 1. Premium Minimalist Monochrome UI & Κανόνας Μονόχρωμων Εικονιδίων
* **🎨 Λευκά-Μπεζ Κουμπιά (`#fdfbf7`) & Γράμματα Γκρι 80% (`#333333`):**
  * Όλα τα κουμπιά της αιωρούμενης μπάρας Κειμένου/Εξισώσεων (`Καλλιγρ./Πένα/...`, `B`, `A-`, `A+`, Στοίχιση, `xⁿ`, `xᵢ`, `Math`, `Γράφ.`, `Chem`, `3D`, Μολύβι Επεξεργασίας, Κάδος Διαγραφής) απέκτησαν ενιαίο **λευκό-μπεζ φόντο (`#fdfbf7`, hover `#efeadd`)** πάνω σε διακριτική μπεζ/stone μπάρα (`#f5f3ee/95`) και **γράμματα σε σκούρο γκρι 80% (`#333333`)**, απομακρύνοντας τα έντονα χρώματα.
* **🖤 Κανόνας Μονόχρωμων Διανυσματικών Εικονιδίων (`Monochrome Vector Icons`):**
  * Κάθε εικονίδιο που τοποθετείται στο UI σχεδιάζεται ως **μονόχρωμο μαύρο/σκούρο γκρι (`stroke="currentColor"`), απλό, καθαρό διανυσματικό SVG**:
    * Στο κουμπί **`Σχήματα`** τοποθετήθηκε η **μονόχρωμη Μπαταρία** μας (με τον θετικό πόλο και τα σύμβολα `+ / -`).
    * Στο κουμπί **`Σύμβολα`** τοποθετήθηκε η **μονόχρωμη Αντίσταση** (κλασικό ζιγκ-ζαγκ `resistor`).
    * Στη μπάρα ελέγχου κυκλώματος, η Έναρξη/Διακοπή έγινε **μικρό τετράγωνο κουμπί Play/Pause** (πράσινο/κόκκινο εικονίδιο χωρίς κείμενο) στην ίδια γραμμή δίπλα στα γκρι κουμπιά **`Ένωση`** και **`Ολοκλήρωση`**.

### 2. Διακριτικά Πλαίσια Επιλογής & Αυστηρή Επιλογή Μόνο Πάνω σε Γραμμή/Γράμμα
* **📏 Ενιαίο Απαλό Γκρι Διακεκομμένο Πλαίσιο (`#94a3b8`, `1px`, `[4, 3]`):**
  * Τα πλαίσια Κειμένου/Μαθηματικών και τα Σχήματα/Γραμμές χρησιμοποιούν πλέον το ίδιο διακριτικό γκρι διακεκομμένο πλαίσιο επιλογής.
  * Τα Σχήματα διαθέτουν **γκρι γωνιακές τελείες (`#94a3b8`)**, **πορτοκαλί μεσαίες τελείες stretch (`#f97316`)** χωρίς εξωτερικά βελάκια, και **συμπαγές γκρι κουμπί περιστροφής** πάνω από το άνω χερούλι.
* **🎯 Επιλογή Αποκλειστικά Πάνω σε Μελάνι ή Γράμμα (`Strict Ink/Glyph Hit-Testing`):**
  * Τα πλαίσια κειμένου επιλέγονται **μόνο** όταν κάνουμε κλικ πάνω σε πραγματικό γράμμα (`isPagePointOnTextGlyphs`) και τα σχήματα/γραμμές **μόνο** πάνω στη γραμμή τους ή σε γεμάτη επιφάνεια (`allowHollowInterior = false`), ώστε τα κλικ στο κενό εσωτερικό να μην ενεργοποιούν ποτέ κατά λάθος αντικείμενα.

### 3. Χειρόγραφη Μύτη Βέλους → Ενιαίο Βέλος & Κράτημα Παρένθεσης
* **🏹 Αυτόματη Συγχώνευση Χειρόγραφης Μύτης Βέλους (`tryMatchManualArrowheadOnLine`):**
  * Όταν μετά από μια αυτόματη ευθεία γραμμή σχεδιάζετε κοντά στην άκρη της μια μικρή μυτούλα (`>` ή τριγωνάκι), ενώνεται αυτόματα σε **1 ενιαίο διανυσματικό βέλος (`arrow` ή `double-arrow`)** με την καθαρή τριγωνική μύτη των βελών μας!
* **括号 Κράτημα Παρένθεσης `(` ή `)` (`recognizeAndSnapShape`):**
  * Σχεδιάζοντας μια παρένθεση `(` ή `)` και κρατώντας πατημένο το μολύβι στο τέλος, μετατρέπεται αυτόματα σε **καθαρή, κατακόρυφα ευθυγραμμισμένη συμμετρική παρένθεση (`arc`)** χωρίς να μαντεύει ευθεία ή έλλειψη.

### 4. 6 Ελληνικές Γραμματοσειρές, Μορφοποίηση Πολλαπλών Γραμμών, Αδιάλειπτα Φορτία & `16:9`
* **🔤 6 Ελληνικές Γραμματοσειρές & Μορφοποίηση Τμήματος Κειμένου:**
  * Επιλογή ανάμεσα σε 6 γραμματοσειρές: **`Καλλιγρ.`** (`ExplainBoardsHand`), **`Πένα`** (`Comfortaa`), **`Μαρκ.`** (`Mansalva`), **`Χειρ.`** (`ExplainBoardsPen`), **`Ρέουσα`** (`GFS Neohellenic`), **`Τυπωμ.`** (`Inter`), με δυνατότητα αλλαγής μεγέθους/χρώματος/γραμματοσειράς σε επιλεγμένες λέξεις ακόμα και σε πλαίσια πολλαπλών γραμμών (`applyStyleToTextRange`) και `Shift+Enter` για σφιχτή αλλαγή γραμμής.
* **⚡ Αδιάλειπτη Ροή Φορτίων & Βαθμιδωτός Λαμπτήρας:**
  * Εξάλειψη του κομπιάσματος/πηδήματος των φορτίων μέσω ενιαίου μονοτονικού ρολογιού (`simAnimOriginMsRef`), δυναμικό πλήθος φορτίων ανάλογα με την περίμετρο του κυκλώματος (`round(loopLen / 38)`), και αυτόματη τοποθέτηση του δεξιού καλωδίου του Λαμπτήρα πιο χαμηλά στη βιδωτή βάση (`bulb.rightTerm.y`).
* **📺 1-Click Πλήρης Οθόνη `16:9` & Καρτέλες Τετραδίων:**
  * Πατώντας το κουμπί **`16:9`** στην επάνω μπάρα ενεργοποιείται απευθείας το **Γέμισμα 100% Πλάτους & Πλήρης Οθόνη** για διαδραστικούς πίνακες/προβολείς, ενώ οι καρτέλες τετραδίων έχουν δυναμικό πλάτος (`w-fit`), πιο διακριτικές πάνω γωνίες (`rounded-t-lg`) και επιστρέφουν αξιόπιστα στη Βιβλιοθήκη όταν κλείσει η τελευταία καρτέλα.

---

## ⚛️🏹⚖️📈 Τι Νέο Προστέθηκε στην Έκδοση `v0.92 — AtomSimReady`

### 1. Διαδραστική Προσομοίωση Ατόμων (Bohr), Περιοδικός Πίνακας (`H–Rn`), Χημικοί Δεσμοί, `ChemOCR`, `3D.OCR` & 3D Μόρια
* **⚛️ Μοντέλο Bohr & Διαδραστικός Περιοδικός Πίνακας (`H` έως `Rn`, $Z = 1\dots 86$):**
  * **Δημιουργία & Μετασχηματισμός Ατόμων:** Σχεδιάστε ομόκεντρους κύκλους με ηλεκτρόνια και πατήστε **`Άτομο`** στο Λάσο, ή επιλέξτε οποιοδήποτε στοιχείο από τον συρόμενο και γωνιακά κλιμακούμενο **Περιοδικό Πίνακα**. Αν έχετε ήδη επιλεγμένο άτομο στον καμβά, πατώντας στοιχείο στον Περιοδικό Πίνακα το άτομο μετασχηματίζεται επιτόπου με ομαλό animation!
  * **Ισοτοπική Ετικέτα & Ιοντικά Φορτία:** Ετικέτα κάτω από τον πυρήνα (π.χ. ${}^{12}_{6}\text{C}, \text{Άνθρακας}$) με αληθινούς εκθέτες φορτίου ($\text{Ca}^{2+}, \text{O}^{2-}, \text{Na}^+, \text{Cl}^-$), επιλογή με Λάσο χωρίς διακεκομμένο πλαίσιο, διαγραφή με `Delete` και αναλογική αυξομείωση μεγέθους από τη διαφανή κυκλική λαβή διπλού βέλους (`↘`).
* **🧪 Κανόνες Ηλεκτρονίων Σθένους κατά Lewis / Hund σε Όλα τα Στοιχεία:**
  * Στην εξωτερική στιβάδα ($L, M, N, \dots$): για **1 έως 4 ηλεκτρόνια σθένους** (π.χ. $\text{Na}=1, \text{Mg/Ca}=2, \text{B/Al}=3, \text{C/Si}=4$) όλα τα ηλεκτρόνια τοποθετούνται **μονήρη** ($90^\circ$ συμμετρικά), ενώ για **5 έως 8 ηλεκτρόνια σθένους** σχηματίζονται $(n-4)$ **ζεύγη ηλεκτρονίων (lone pairs)** και $(8-n)$ **μονήρη ηλεκτρόνια** ($\text{N}=1\text{ ζεύγος}+3\text{ μονήρη}, \text{O}=2\text{ ζεύγη}+2\text{ μονήρη}, \text{F/Cl}=3\text{ ζεύγη}+1\text{ μονήρες}, \text{Ne/Ar}=4\text{ ζεύγη}$), διατηρώντας τα ασύζευκτα ζεύγη και κατά τον σχηματισμό ομοιοπολικών δεσμών (π.χ. $\text{CO}_2$).
* **🔗 Ζωντανός Ιοντικός & Ομοιοπολικός Δεσμός (`2D`) & Κουμπί `ChemOCR`:**
  * **Αυτόματη Στοιχειομετρική Ισοστάθμιση & Διόρθωση με Κλικ:** Το **`ChemOCR`** αναγνωρίζει χειρόγραφες ή πληκτρολογημένες χημικές αντιδράσεις, σχεδιάζει το βέλος αντίδρασης με animation ($2\text{s}$) και διορθώνει αυτόματα δείκτες και συντελεστές (π.χ. $\color{red}{2}\text{Ca} + \text{O}_2 \to \color{red}{2}\text{CaO}$). Οι διορθωμένοι συντελεστές εμφανίζονται με **κόκκινο χρώμα χωρίς πλαίσιο**· πατώντας πάνω σε οποιονδήποτε κόκκινο συντελεστή (ακόμη και με ενεργό το Λάσο) εμφανίζεται το μήνυμα **`Διόρθωση: ...`**, το οποίο κλείνει με κλικ οπουδήποτε αλλού!
  * **Επιλογή, Μετακίνηση & Resize Κάρτας Αντίδρασης με Λάσο:** Επιλέγοντας μια χημική αντίδραση με το Λάσο, εμφανίζονται **4 γωνιακές λαβές** για αναλογική μεγέθυνση/σμίκρυνση (όπως στις μαθηματικές εξισώσεις) και άμεσο σύρσιμο (drag) σε οποιοδήποτε σημείο της σελίδας.
  * **Διαδραστικά Αντιδρώντα & Προϊόντα:** Πατώντας πάνω σε οποιοδήποτε μόριο ή στοιχείο της αντίδρασης (π.χ. $\text{CH}_4$, $\text{CO}_2$, $\text{CaO}$, $\text{H}_2\text{O}$), δημιουργούνται αυτόματα τα άτομα στον καμβά και εκτελείται η μεταφορά ή συνεισφορά ηλεκτρονίων.
* **🧊 Διαδραστικά 3D Μόρια (`2D ↔ 3D` & `3D.OCR`) με Νέφη Φορτίου:**
  * Πατώντας το κουμπί **`2D` / `3D`** στην κάρτα αντίδρασης ή το **`3D.OCR`** στη μπάρα του Λάσο, εμφανίζεται το τρισδιάστατο μοντέλο του μορίου ($\text{H}_2\text{O}, \text{CH}_4, \text{CO}_2, \text{NH}_3, \text{NaCl}$, κ.λπ.) με συνεχή αυτόματη περιστροφή $360^\circ$, διαδραστική περιστροφή με την πένα, νέφη ηλεκτρονικής πυκνότητας ($\delta^+, \delta^-$) και διατήρηση στη σελίδα (με κουμπί επαναφοράς όλων των 3D μοντέλων).

### 2. Διαδραστική Προσομοίωση Δυνάμεων (`🏹 Δυνάμεις` — Ανάλυση, Σύνθεση, Κεκλιμένο Επίπεδο, Εκκρεμές)
* **🏹 Χειρόγραφη Συναρμολόγηση με Μολύβι & Κουμπιά Καμβά (`Άμεση`, `Βηματική`, `Ανάλυση` / `Σύνθεση`):**
  * **Ανάλυση Δύναμης σε Ορθογώνιους Άξονες $(x, y)$:** Σχεδιάστε ένα διάνυσμα δύναμης $\vec{F}$ και επιλέξτε `Άμεση` ή `Βηματική` ανάλυση: το κινούμενο μολύβι σχεδιάζει τους άξονες, τις διακεκομμένες προβολές και τις συνιστώσες **$F_x = F\sigma\upsilon\nu(\theta)$** και **$F_y = F\eta\mu(\theta)$**.
  * **Σύνθεση Δυνάμεων ($\vec{F}_1, \vec{F}_2 \to \vec{F}_{\text{ολ}}$):** Μαγνητική ένωση των αρχών δύο διανυσμάτων, εμφάνιση γωνίας $\theta$ και βηματική κατασκευή του παραλληλογράμμου και της συνισταμένης δύναμης.
  * **Περιστροφή $360^\circ$ από την Αιχμή & Μαγνητικές Πυθαγόρειες Ακέραιες Τριάδες:** Σέρνοντας την αιχμή του διανύσματος εμφανίζονται διακριτικές φωσφοριζέ πράσινες τελείες στο 1ο τεταρτημόριο όπου τα $(F_x, F_y, F)$ είναι όλα ακέραιοι αριθμοί, με προαιρετική κάρτα υπολογισμών που κλείνει αυτόματα με κλικ έξω.
  * **Κεκλιμένο Επίπεδο & Απλό Εκκρεμές:** Πλήρης ανάλυση βάρους $\vec{W}$ σε $\vec{W}_x, \vec{W}_y$, κάθετη αντίδραση $\vec{N}$, τριβή $\vec{T}$ και προσομοίωση εκκρεμούς.

### 3. Νόμος του Hooke (`F_ελ - Δl`), Συρμός Σταθμών `0,1 kg`, Μαγνητικός Δείκτης & Κατακόρυφος Χάρακας (`cm`)
* **⚖️ Εναλλαγή `Ταλάντωση` ↔ `Νόμος Hooke` στα Ελατήρια:**
  * **Αλυσιδωτή Ανάρτηση Σταθμών `0,1 kg` (`hooked-weight`):** Κρεμάστε ένα ή περισσότερα σταθμά `0,1 kg` το ένα κάτω από το άλλο στο ελατήριο (και ξεκρεμάστε τα σέρνοντας αριστερά/δεξιά με το Λάσο). Το ελατήριο εκτελεί αποσβενόμενη ταλάντωση $2.35\text{s}$ και επιμηκύνεται κατά ακριβώς **$1\text{cm}$ ($10\text{mm}$) ανά σταθμό `0,1 kg`**.
  * **Μαγνητικός Κόκκινος Δείκτης (`spring-pointer`) & Κατακόρυφος Χάρακας (`90°`, `cm`):** Ο δείκτης κουμπώνει μαγνητικά στο ελατήριο και στέλνει κινούμενη διακεκομμένη γραμμή προβολής στον κατακόρυφο χάρακα, εμφανίζοντας την ένδειξη σε `cm` στο χρώμα του βέλους.
  * **Διαδραστικός Πίνακας Τιμών $(m, W = m\cdot 10, \Delta l)$ & Live Διάγραμμα $F_{\text{ελ}} - \Delta l$:** Κάθε νέο σταθμό ενημερώνει αυτόματα τον πίνακα (με γαλάζιο highlight), προσθέτει σημείο στο διάγραμμα $F_{\text{ελ}} - \Delta l$ και σχεδιάζει την ευθεία του Νόμου του Hooke με animation μολυβιού $2\text{s}$!

### 4. Επέκταση Μηχανής Διαγραμμάτων Φυσικής (`K-t`, `U-t`, Ιεραρχία `t → x → u`, `PV = nRT` & Βιβλιοθήκη Φυσικής)
* **📈 Διαγράμματα Ενέργειας – Χρόνου ($K - t$ & $U - t$) με $\sigma\upsilon\nu^2(\omega t)$ / $\eta\mu^2(\omega t)$:**
  * Αναγνωρίζει τις εξισώσεις $K = \frac{1}{2} m u_{\max}^2 \sigma\upsilon\nu^2(\omega t)$ (ακόμη κι αν γραφτεί ως `u^2_max`, $K = K_{\max}\sigma\upsilon\nu^2(\omega t)$, $K = \frac{1}{2}DA^2\sigma\upsilon\nu^2(\omega t)$ ή $K - t$) και $U = \frac{1}{2} D A^2 \eta\mu^2(\omega t)$ ($U = U_{\max}\eta\mu^2(\omega t)$, $U - t$), σχεδιάζοντας μη-αρνητικούς ($\ge 0$) λοβούς ενέργειας με οριζόντιο άξονα $t$ χαμηλά, οδηγό κορυφής `E, K_max` / `E, U_max` και υποδιαιρέσεις `T/2, 1T, 1.5T`.
* **📉 Φθίνουσα Ταλάντωση ($x = A_0 e^{-\Lambda t}\sigma\upsilon\nu(\omega t)$ & $A = A_0 e^{-\Lambda t}$):**
  * Σχεδίαση φθίνουσας αρμονικής ταλάντωσης με συμμετρικές εκθετικά φθίνουσες μπλε διακεκομμένες περιβάλλουσες $\pm A_0 e^{-\Lambda t}$, καθώς και εκθετικής μείωσης πλάτους/ενέργειας.
* **🧭 Καθολική Ιεραρχία Ανεξάρτητης Μεταβλητής Φυσικής (`t` → `x` → `u`):**
  * Σε κάθε εξίσωση Φυσικής, αν στο δεξί μέλος υπάρχει ο χρόνος **`t`** (πολυώνυμο, εκθετική, τριγωνομετρική κ.λπ.), θεωρείται συνάρτηση του χρόνου $t$ και όλα τα άλλα σύμβολα είναι σταθερές παράμετροι· αν δεν υπάρχει `t` και υπάρχει **`x`**, θεωρείται συνάρτηση της θέσης $x$ (π.χ. $\Sigma F = -Dx$)· αν δεν υπάρχει ούτε `t` ούτε `x` και υπάρχει **`u`**, θεωρείται συνάρτηση της ταχύτητας $u$ (π.χ. $K = \frac{1}{2}mu^2$).
* **🌡️ Καταστατική Εξίσωση Ιδανικών Αερίων ($P V = n R T$) ανά Δύο Καταστατικές Μεταβλητές:**
  * **Ισόθερμη ($P - V$, $T = \text{σταθ.}$):** Από `PV = nRT`, `P = nRT/V`, `PV = σταθ`, `P - V` σχεδιάζεται υπερβολή 1ου τεταρτημορίου με μπλε διακεκομμένες προβολές σε δύο καταστάσεις $(V_1, P_1)$ και $(V_2, P_2)$.
  * **Ισόχωρη ($P - T$, $V = \text{σταθ.}$)** & **Ισοβαρής ($V - T$, $P = \text{σταθ.}$):** Ευθείες 1ου τεταρτημορίου από την αρχή των αξόνων με προβολές $(T_1, P_1)$ και $(T_1, V_1)$.
* **📚 Ενσωματωμένη Βιβλιοθήκη Εξισώσεων Φυσικής Γυμνασίου – Λυκείου (Ελέγχεται Πρώτη):**
  * Κινηματική (ΕΟΚ & ΕΟΜΚ: $x = ut, x = x_0 + ut, u = u_0 \pm at, x = \frac{1}{2}at^2, s = \frac{1}{2}gt^2, x = u_0 t \pm \frac{1}{2}at^2, u = \sqrt{2ax}, u = \sqrt{2gh}$), Δυναμική/Ορμή/Έργο/Ισχύς ($F = kx, F = ma, a = F/m, p = mu, W = Fx, P = Fu, T = \mu N$), Ηλεκτρισμός/Βαρύτητα/Κύματα/Διάσπαση ($I = V/R, V = IR, V_\pi = E - Ir, P = I^2R, U = \frac{1}{2}CV^2, U = \frac{1}{2}LI^2, F = k\frac{q_1 q_2}{r^2}, F = G\frac{m_1 m_2}{r^2}, E = k\frac{Q}{r^2}, V = k\frac{Q}{r}, B = k\frac{2I}{r}, \lambda = u/f, T = 1/f, N = N_0 e^{-\lambda t}, I = I_0 e^{-t/\tau}$).

### 5. Πλήρης Εξαγωγή Προσομοιώσεων σε PDF, Interactive `Live PDF`, Responsive Καμβάς & Συμπαγές UI
* **📄 Πιστή Εξαγωγή PDF & Interactive `Live PDF` (`.live.html`):**
  * Το εξαγόμενο PDF αποτυπώνει πλέον με ακρίβεια τα ενεργά κυκλώματα (κίτρινα ηλεκτρόνια, φωτοβολία λαμπτήρα, φτερωτή), τις καμπύλες Bezier ημιτόνων, τα σταθμά `0,1 kg`, τον πίνακα/διάγραμμα Hooke, τα άτομα Bohr και τους εκθέτες/δείκτες εξισώσεων.
  * Το κουμπί **`▶ Live PDF`** ανοίγει διαδραστική προβολή και εξάγει αυτόνομο αρχείο `.live.html` με ζωντανές προσομοιώσεις!
* **📱 Responsive Fit-to-Width Σελίδα & Συμπαγή Κουμπιά Λάσο:**
  * Όταν στενεύει το παράθυρο του browser, η σελίδα προσαρμόζει δυναμικά το zoom και το ύψος της ώστε να βλέπετε πάντα ολόκληρο το πλάτος της, ενώ τα κουμπιά του Λάσο (`+ Προσθήκη`, `Πολύγωνο`, `textOCR`, `MathOCR`, `ChemOCR`, `3D.OCR`, `Διάγραμμα`, `Άτομο`, `Group`) εμφανίζονται χωρίς περιττά εικονίδια για μέγιστη εξοικονόμηση χώρου.

---

## 🧮📈 Τι Προστέθηκε στην Έκδοση `v0.9 — mathOCR&GraphsV0.1`

### 1. Αυτόματη Σχεδίαση Μαθηματικών & Φυσικών Διαγραμμάτων (`Διάγραμμα` — Math & Physics Graph Plotter)
* **🟢 1-Click Κουμπί `Διάγραμμα` (σε Χειρόγραφα & Πλαίσια Κειμένου/Εξισώσεων):**
  * Επιλέγοντας με το Λάσο μία ή περισσότερες χειρόγραφες εξισώσεις (ή πατώντας **`Διάγραμμα`** πάνω σε πλαίσιο `Text` / `Math` με **0 κλήσεις AI** μέσω του τοπικού συμβολικού αναλυτή), σχεδιάζεται αυτόματα το ακριβές ποιοτικό ή ποσοτικό διάγραμμα δίπλα στην εξίσωση!
* **📐 Γεωμετρικές, Αλγεβρικές & Τριγωνομετρικές Καμπύλες (`parseAndPlotEquationGraph`):**
  * **Ευθείες, Παραβολές & Πολυώνυμα:** $y = ax + b$, $y = ax^2 + bx + c$, $y = ax^3 + \dots$ με αυτόματο υπολογισμό ριζών, κορυφής, σημείων τομής με τους άξονες και δυναμικό άνοιγμα απότομων ευθειών προς τα δεξιά.
  * **Κωνικές Τομές (Κλειδωμένη Αναλογία $1:1$):** Κύκλοι ($x^2 + y^2 = R^2$, $(x-x_0)^2 + (y-y_0)^2 = R^2$), Ελλείψεις ($\frac{x^2}{a^2} + \frac{y^2}{b^2} = 1$) και Υπερβολές ($xy = c$, $\frac{x^2}{a^2} - \frac{y^2}{b^2} = 1$) με αυτόματη κλιμάκωση ώστε να καταλαμβάνουν το $\sim 80\%$ των αξόνων και εμφάνιση των ημιαξόνων/ακτίνων πάνω στους άξονες.
  * **Τριγωνομετρικές Συναρτήσεις (Ελληνικές & Διεθνείς):** Πλήρης υποστήριξη $\sin(x), \cos(x), \eta\mu(x), \eta\mu(\chi), \sigma\upsilon\nu(x), \sigma\upsilon\nu(\chi)$ με οριζόντιους διακεκομμένους οδηγούς πλάτους και συμβολική αρίθμηση αξόνων ως πολλαπλάσια του $\pi$ (το $\pi$ αναγνωρίζεται αυστηρά ως μαθηματική σταθερά $3.14159\dots$ και ποτέ ως ελεύθερη μεταβλητή).
* **🔬 Ποιοτικά & Ποσοτικά Διαγράμματα Φυσικής (Α.Α.Τ. & Ενέργεια):**
  * **Χρονικές Εξισώσεις Ταλάντωσης ($x-t, u-t, a-t, F-t$):** Πλήρης ανάλυση πλάτους, κυκλικής συχνότητας $\omega$ και αρχικής φάσης $\phi_0$ — π.χ. $u = -u_{max}\eta\mu(\omega t)$ ή $u = u_{max}\sigma\upsilon\nu(\omega t + \frac{\pi}{2})$ (αρνητικό ημίτονο) — με αυτόματες υποδιαιρέσεις περιόδου ($\frac{T}{2}, 1T, 1.5T$ ή αριθμητικές τιμές $T = \frac{2\pi}{\omega}$) στον άξονα $t$ και κατακόρυφη μαύρη διακεκομμένη γραμμή στην $1T$ για τις κορυφές συνημιτόνου.
  * **Διαγράμματα Ενέργειας & Φάσης ($K-u, U-x, K-x, E-x, \Sigma F-x, a-x$):** Παραβολές κινητικής/δυναμικής ενέργειας (π.χ. $K = \frac{1}{2}mu^2$, $U = \frac{1}{2}Dx^2$, $K = E - \frac{1}{2}Dx^2$) με ενδείξεις κορυφής **$E, K_{max}$** / **$E, U_{max}$**, οδηγό-βέλος προβολής και ευθείες δύναμης/επιτάχυνσης ($\Sigma F = -Dx$, $a = -\omega^2 x$) με ακρότατα **$+\Sigma F_{max} / -\Sigma F_{max}$**.
* **🎨 Πολλαπλές Συναρτήσεις στο Ίδιο Σύστημα Αξόνων & Συγχρονισμός Χρωμάτων (`0 AI Calls`):**
  * Επιλέγοντας 2 ή περισσότερες εξισώσεις (χειρόγραφες σειρές ή γραμμές σε πλαίσιο κειμένου), σχεδιάζονται σε **κοινό σύστημα αξόνων** με δυναμικές ετικέτες ($y_1, y_2$ ή $u_1, u_2$).
  * Το χρώμα κάθε καμπύλης συγχρονίζεται αυτόματα με το χρώμα της αντίστοιχης εξίσωσης (και αντίστροφα), ενώ από την παλέτα του διαγράμματος μπορείτε να αλλάξετε χρώμα ή στυλ γραμμής (συνεχής/διακεκομμένη) σε κάθε καμπύλη ξεχωριστά.
* **✍️ Ρεαλιστικό Animation Σχεδίασης με Στυλό (`0.7s` Άξονες + `2.0s` Καμπύλη):**
  * Κατά τη δημιουργία οποιουδήποτε διαγράμματος, εμφανίζεται κινούμενο χέρι με πένα σε ανεξάρτητο double-buffered canvas (χωρίς React re-renders ή τρεμόπαιγμα) που σχεδιάζει προοδευτικά τους άξονες ($0.7\text{s}$) και τις καμπύλες ($2.0\text{s}$).
* **🔤 Ανεξάρτητα Neohellenic Labels & Διαδραστικές Λαβές Κλιμάκωσης:**
  * Όλες οι ετικέτες αξόνων, ακροτάτων ($+u_{max}, -u_{max}$) και αριθμητικών ticks τοποθετούνται ως ανεξάρτητα `TextObjects` (`GFS Neohellenic`) ακριβώς δίπλα στα ticks με αλγόριθμο αποφυγής σύγκρουσης με την καμπύλη, ενώ το διπλό διαγώνιο βέλος επιτρέπει διαδραστική αυξομείωση των καμπυλών.

---

### 2. Πολυ-παροχικό AI MathOCR ($\LaTeX$ / `KaTeX`), Ελληνική Φυσική & `Text2Math`
* **🧠 Εξειδικευμένο Ελληνικό MathOCR (`transcribeHandwrittenMathWithGemini` + `splitAndCleanMathLatexLines`):**
  * **Ελληνικές Τριγωνομετρικές Συναρτήσεις (`συν` & `ημ`):** Αναγνωρίζει με ακρίβεια το χειρόγραφο ελληνικό **`συν`** ($\sigma\upsilon\nu$, που στο χειρόγραφο μοιάζει με `6uv`) και το **`ημ`** ($\eta\mu$), χωρίς ποτέ να τα μπερδεύει με το αγγλικό `sin` ή με τη μονάδα μέτρησης `m/s` / $\mu$ (π.χ. $u = 10\eta\mu(2\pi t)$).
  * **Ταχύτητα $u = u_{max}$ vs Δυναμική Ενέργεια $U = U_{max}$:** Διατηρεί αυστηρά πεζό το $u$ και το πλάτος ταχύτητας $u_{max}$ στις εξισώσεις ταχύτητας ταλάντωσης και μορφοποιεί αυτόματα τους δείκτες `_{max}` και `_{min}`.
  * **Χειρόγραφο Ελληνικό $\pi$ στη Φάση Ταλάντωσης:** Αυτόματη αναγνώριση και διόρθωση του χειρόγραφου $\pi$ (όταν η δεξιά κάθετη γραμμή κατεβαίνει πιο χαμηλά και μοιάζει με $\eta$) μέσα σε φάσεις τριγωνομετρικών συναρτήσεων, κλάσματα φάσης και τύπους $2\pi$ — π.χ. $(5\pi t + \pi)$, $\frac{\pi}{2}$, $\phi_0 = \pi$.
  * **Φιλτράρισμα Τυχαίων Τελειών & Αποτροπή Ψευδούς 2ης Γραμμής:** Αγνοεί αυτόματα μικροσκοπικές τυχαίες τελείες πάνω/κάτω από την εξίσωση στον καμβά και αποτρέπει την επινόηση δεύτερης κομμένης γραμμής (όπως `u = 1`).
* **🛡️ Πολυ-παροχική Αλυσίδα Vision AI (Gemini + Groq + Mistral Fallback):**
  * Προτεραιότητα στα μοντέλα **Google Gemini Vision** (`gemini-2.5-flash`, `gemini-flash-latest`, `gemini-2.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-robotics-er-1.5-preview` με `thinkingBudget: 0` και οικονομία quota),
  * Αυτόματη μεταπήδηση σε **Groq Vision** (`meta-llama/llama-4-scout-17b-16e-instruct`) και **Mistral Pixtral Vision** (`ministral-14b-2512`, `ministral-8b-2512`, `pixtral-12b-2409`) σε περίπτωση εξάντλησης ορίου (HTTP 429) ή timeout, μαζί με θωρακισμένο pre-escaping εντολών $\LaTeX$ (`\frac, \nu, \theta, \text, \rho, \beta`) στο `safeParseVisionJson`.
* **🔄 Κουμπί `Text2Math`, Εκθέτες/Δείκτες (`xⁿ` / `xᵢ`) & Εξειδικευμένες Λαβές Resize:**
  * Κουμπί **`Text2Math`** στα πλαίσια κειμένου που μετατρέπει απλό κείμενο (π.χ. `x^2 + y^2 = 25`, `u = u_max συν(ωt + φ_0)`) σε τυπογραφική εξίσωση **KaTeX** (και κρύβεται αυτόματα μετά τη μετατροπή), ενώ κατά την επεξεργασία (`Edit`) επανέρχεται στην απλή μορφή με κουμπιά εκθέτη **`xⁿ` (`^`)** και δείκτη **`xᵢ` (`_`)**.
  * Στα πλαίσια **Math** εμφανίζονται **μόνο οι 4 μικρές γωνιακές κυκλικές λαβές (`10px`)** που κλιμακώνουν αναλογικά το μέγεθος της εξίσωσης, ενώ στα πλαίσια **Text** εμφανίζονται και οι 4 γωνιακές και οι 4 στενές πλαϊνές λαβές.

---

### 3. Διαδραστική Προσομοίωση Ελατηρίων & Απλής Αρμονικής Ταλάντωσης (`🌀 Ελατήρια`)
* **🌀 Κατηγορία `🌀 Ελατήρια` στο Παράθυρο Προσομοίωσης (`Sim`):**
  * Το κουμπί **`Sim`** στην επάνω εργαλειοθήκη είναι πλέον **γκρι** από προεπιλογή και γίνεται **πράσινο** μόνο όταν ενεργοποιηθεί κατηγορία προσομοίωσης (**`⚡ Κυκλώματα`** ή **`🌀 Ελατήρια`**) ή όταν τρέχει ενεργή προσομοίωση στη σελίδα.
* **🧲 Αυτόματος Μαγνητισμός Μάζας & Κλώνος Θέσης Ισορροπίας (Θ.Ι.):**
  * Σχεδιάζοντας ένα ορθογώνιο/τετράγωνο κοντά στο κάτω άκρο κατακόρυφου ελατηρίου, μαγνητίζεται αυτόματα ως μάζα $m$ με πράσινη ένδειξη σύνδεσης.
  * Με την ενεργοποίηση της προσομοίωσης (`sp01`, `sp02`, ...), δίπλα στο αρχικό ελατήριο φυσικού μήκους ($l_0$) δημιουργείται αυτόματα ο **κλώνος ταλάντωσης** που κατεβαίνει με ομαλή αποσβενόμενη κίνηση ($0.82\text{s}$) στη **Θέση Ισορροπίας ($\text{Θ.Ι.}, y = 0$)**!
* **📏 Οδηγοί $l_0$, $\text{Θ.Ι.}$, $+A$, $-A$, Κλίμακα Θέσης & Live Scrubbing:**
  * Οριζόντιες διακεκομμένες γραμμές για το φυσικό μήκος ($l_0$), τη Θ.Ι. ($0$) και τα συμμετρικά όρια πλάτους ($+A, -A$) με διαδραστικές λαβές διπλού βέλους (`↕`) πάνω στον καμβά.
  * Αριστερή διακριτική κλίμακα θέσης με συρόμενο δείκτη-βέλος και μαγνητικό κλείδωμα στα $+A, 0, -A$: σέρνοντας τη μάζα ή τον δείκτη, τα διαγράμματα $x(t), u(t), a(t)$ **προχωρούν ή γυρίζουν ζωντανά (Live Scrubbing)**!
  * **4 Επιλογές Αρχικής Θέσης / Φάσης ($\phi_0$):** `Από Θ.Ι. (υ↑)`, `Από Θ.Ι. (υ↓)`, `Από +A`, `Από -A` με ομαλή μετάβαση του ελατηρίου στην αρχική θέση.
* **🏹 Ζωντανά Διανύσματα Δυνάμεων ($\vec{W}, \vec{F}_{\text{ελ}}, \Sigma\vec{F}$) & Συζευγμένη Συχνότητα $f$:**
  * Τα διανύσματα **Βάρους $\vec{W}$** (μπλε) και **Δύναμης Ελατηρίου $\vec{F}_{\text{ελ}}$** (κόκκινο — μηδενίζεται ακριβώς στο φυσικό μήκος $l_0$ και φοράει προς τα κάτω όταν το ελατήριο συμπιέζεται πάνω από το $l_0$) σχεδιάζονται στην ίδια κατακόρυφη ευθεία, ενώ η **Συνισταμένη $\Sigma\vec{F}$** (πράσινο) εμφανίζεται δεξιά από τη μάζα.
  * Ενσωματωμένα live διαγράμματα **$x(t)$** (καφέ `#92400e`, ευθυγραμμισμένο 1:1 με τη Θ.Ι. και τα $+A/-A$), **$u(t)$** (μωβ) και **$a(t)$** (πράσινο, σε φάση με τη $\Sigma F = m\cdot a$) απευθείας πάνω στο τετραγωνισμένο χαρτί με συγχρονισμένες λαβές πλάτους/ύψους.
  * Ρυθμιστής συχνότητας $f = \frac{1}{2\pi}\sqrt{\frac{k}{m}}$ που μεταβάλλει κυρίως τη σταθερά ελατηρίου $k$ ($\sim 88\%$) και ελαφρά τη μάζα $m$ ($\sim 12\%$).

---

### 4. Βελτιώσεις Εργαλειοθήκης, Ενιαίας Μετακίνησης & Βιβλιοθήκης
* **✥ Ενιαία Μετακίνηση Πολλαπλών Αντικειμένων (Move-Only Multi-Selection):** Όταν το Λάσο ή το Ορθογώνιο Επιλογής περικλείει ταυτόχρονα πλαίσιο `Text`/`Math` μαζί με διάγραμμα, γραμμές ή εικόνες (ή 2+ πλαίσια `Text`/`Math`), εμφανίζεται ενιαίο πλαίσιο **αποκλειστικά για μετακίνηση όλων μαζί** χωρίς περιττά κουμπιά ή λαβές παραμόρφωσης.
* **📋 Έξυπνο `Paste` & Γαλάζια `Cut` / `Copy`:** Το κουμπί `Paste` εμφανίζεται **μόνο** όταν έχουμε επιλεγμένο το Λάσο ή το Ορθογώνιο Επιλογής **χωρίς** ενεργή επιλογή (και επικολλούνται τα στοιχεία ακριβώς στο σημείο όπου κάναμε κλικ), ενώ τα `Cut` και `Copy` στην επάνω μπάρα έχουν διακριτικό γαλάζιο χρώμα.
* **💾 Πλήρης Διατήρηση Συνεδρίας (`sessionStorage`) & Μεγέθη Αρχείων (`KB / MB`):** Αυτόματη αποθήκευση και επαναφορά σελίδας, zoom/scroll, ενεργού εργαλείου και παραθύρων προσομοίωσης στο Refresh, καθώς και εμφάνιση μεγέθους (`KB / MB`) δίπλα σε κάθε σημειωματάριο και φάκελο στη Βιβλιοθήκη.

---

## ⚡ Τι Προστέθηκε στην Έκδοση `v0.8 — electricSimV0.1`

### 1. Ονοματισμένες Προσομοιώσεις Κυκλωμάτων ανά Τετράδιο (`sim01`, `sim02`, `sim03`, ...)
* **🎯 Αυτόματη Αναγνώριση & Επιλογή με Λάσο (`Sim`):**
  * Επιλέγοντας με το Λάσο ένα κλειστό ηλεκτρικό κύκλωμα (που περιέχει τουλάχιστον 1 Μπαταρία ή Πηγή Τάσης) και πατώντας **`Sim`**, ή αυτόματα μόλις ολοκληρωθεί ένα κλειστό κύκλωμα σε οποιαδήποτε σελίδα του τετραδίου, δημιουργείται καταχώρηση **`sim01`**, **`sim02`**, **`sim03`** κ.ο.κ. στην αριστερή καρτέλα προσομοίωσης.
  * Μόλις ξεκινήσει η προσομοίωση, το πλαίσιο επιλογής του Λάσο **κρύβεται αυτόματα** ώστε να μη δημιουργεί οπτικό θόρυβο γύρω από το κύκλωμα.
* **🔘 1 Ενεργή Προσομοίωση τη Φορά & Ομαλό Scroll (`scrollToCircuitSim`):**
  * Τα κουμπιά `sim01`, `sim02`, `sim03` εμφανίζονται σε διακριτική γκρι απόχρωση (`bg-slate-200`) με ενσωματωμένο μολυβάκι μετονομασίας (**`✎`**) και κουμπί διαγραφής (**`✕`**).
  * Πατώντας πάνω σε οποιοδήποτε `sim01` / `sim02`, η σελίδα εκτελεί **ομαλό scroll (`420ms` cubic ease-out)** κεντράροντας το αντίστοιχο κύκλωμα στην οθόνη και ενεργοποιώντας αποκλειστικά αυτό!

### 2. Έξυπνη Αυτόματη Ολοκλήρωση Κυκλώματος (`✨ Ολοκλήρωση`)
* **🪄 1-Click Πρόταση Ολοκλήρωσης & Ευθυγράμμισης:**
  * Ακόμα κι αν έχετε τοποθετήσει μόνο τα στοιχεία (π.χ. Μπαταρία, Λαμπτήρα, Φτερωτή) χωρίς καθόλου καλώδια — ή αν έχετε σχεδιάσει μόνο μέρος των καλωδίων — πατώντας το κουμπί **`✨ Ολοκλήρωση`** στο παράθυρο προσομοίωσης:
    1. Τα στοιχεία στον πάνω και κάτω κλάδο **ευθυγραμμίζονται αυτόματα** οριζόντια και οι υπάρχουσες γραμμές ενώνονται.
    2. Προτείνεται ο υπόλοιπος βρόχος του κυκλώματος με **μαύρη διακεκομμένη γραμμή (`#111827`)** μαζί με **προτεινόμενο Διακόπτη** στον αριστερό κατακόρυφο αγωγό.
    3. Με την αποδοχή (**`✓ Αποδοχή`**), αν υπήρχαν μόνο στοιχεία χωρίς καλώδια, τα νέα καλώδια γίνονται **μαύρη συνεχής γραμμή**, ενώ αν υπήρχε ήδη σχεδιασμένο τμήμα κυκλώματος, τα νέα καλώδια **κληρονομούν αυτόματα το ακριβές χρώμα, πάχος, στυλ γραμμής (`solid`/`dashed`/`dotted`), τύπο πένας και διαφάνεια** των υπαρχόντων καλωδίων!
    4. Το ολοκληρωμένο κύκλωμα καταχωρείται αυτόματα ως νέο **`sim02` / `sim03`** και ξεκινά να λειτουργεί.
* **✥ 4 Γωνιακοί Κόμβοι Ολίσθησης Καλωδίων & Κλάδων (`tl`, `tr`, `br`, `bl`):**
  * Κατά την προεπισκόπηση της ολοκλήρωσης εμφανίζονται **4 γωνιακοί κόμβοι**:
    * **Οριζόντιο σύρσιμο (`↔`):** Γλιστράει τους κατακόρυφους αγωγούς αριστερά/δεξιά χωρίς να παραμορφώνει ή να μετακινεί τα ηλεκτρικά στοιχεία.
    * **Κατακόρυφο σύρσιμο (`↕`):** Γραπώνει την οριζόντια γραμμή **μαζί με όλα τα ηλεκτρικά στοιχεία που βρίσκονται πάνω σε αυτόν τον κλάδο** (`topCompStrokeIds` / `botCompStrokeIds`) και τα μετακινεί ενιαία πάνω/κάτω!
* **✓ Κουμπί `✓ Αποδοχή` & `✕` Ακύρωση Πάνω στο Σχήμα:** Εμφανίζεται απευθείας στο κέντρο του προτεινόμενου κυκλώματος για άμεση αποδοχή με το Apple Pencil.

### 3. Ζωντανή Φυσική Κυκλωμάτων $60\text{fps}$ (Ηλεκτρόνια, Διακόπτης, Λαμπτήρας, Φτερωτή, Σύμβολα)
* **🔵 Ροή Ηλεκτρονίων / Ενέργειας σε Σειρά & Παράλληλους Κλάδους:**
  * Επιλογή **Πραγματικής Φοράς ($e^- : - \to +$)** ή **Συμβατικής Φοράς ($I : + \to -$)**, στυλ **Μπλε Ηλεκτρονίων** ή **Πράσινης Ενέργειας**, ρυθμιστικό ταχύτητας (`0.3x` – `2.5x`) και προαιρετικός **Σκούρος Σωλήνας Καλωδίων**.
  * Τα ηλεκτρόνια κινούνται σε όλους τους ενεργούς παράλληλους κλάδους (ακόμα και σε κλάδους χωρίς φορτίο) και **ακολουθούν πιστά τα ζιγκ-ζαγκ δόντια των αντιστατών (`resistor`)**!
* **🟢 Διαδραστικός Διακόπτης (`Switch`):** Ανοίγει και κλείνει είτε πατώντας απευθείας πάνω στον διακόπτη στον καμβά, είτε από το συμπαγές κουμπί **`🟢 Διακόπτης: Κλειστός` / `🔴 Διακόπτης: Ανοιχτός`** στο αριστερό panel.
* **🔄 1-Click Μετατροπή `Σχήματα` ↔ `Σύμβολα`:**
  * Αυτόματη εναλλαγή όλου του κυκλώματος (ή των επιλεγμένων στοιχείων) ανάμεσα σε **Εικονιστικά Σχήματα** (Μπαταρία, Λαμπτήρας, Φτερωτή) και **Ηλεκτρικά Σύμβολα** (Πηγή Τάσης, Αντιστάτες) με **αμετάβλητο `circuitBox`** και αυτόματη γεφύρωση των ακροδεκτών ώστε να μη μένουν ποτέ κενά στα καλώδια.
* **⚡ Στιγμιαία Αναλαμπή Ευθυγράμμισης (`0.56s` Wire Flash):** Πατώντας **`📐 Ένωση & Ευθυγράμμιση Αγωγών`**, οι γραμμές του κυκλώματος κάνουν μια ηλεκτρική κυανή αναλαμπή $0.56\text{s}$ που επιβεβαιώνει οπτικά την ένωση.
* **🧩 Διατήρηση Στοιχείων σε `Group` (`Sim Group`) & Έξυπνο Γέμισμα Φτερωτής (`Fan`):**
  * Όταν κάνετε **`Group`** σε ολόκληρο κύκλωμα, η προσομοίωση αναγνωρίζει κανονικά τον Διακόπτη, τη Φτερωτή, τον Λαμπτήρα και την Μπαταρία μέσα στο `sim group` (και στο `Ungroup` διατηρεί τα επιμέρους στοιχεία ενωμένα).
  * Το γέμισμα (`Fill`) και η αλλαγή χρώματος στη **Φτερωτή (`fan`)** αλλάζουν **μόνο τα πτερύγια και το εξωτερικό κυκλικό περίγραμμα**, κρατώντας το εσωτερικό φόντο απαλό γκρι (`#cbd5e1`).
* **⬜ Ορθογώνιο Πλαίσιο Επιλογής (`rect`) ως Προεπιλογή:** Κάθε φορά που επιλέγετε το εργαλείο Select/Lasso από άλλο εργαλείο, προεπιλέγεται αυτόματα το **Ορθογώνιο Πλαίσιο Επιλογής (`rect`)**.

---

## 🚀 Τι Προστέθηκε στην Έκδοση `v0.7 — mainVectorFeaturesUpdated`

### 1. Νέα Σχήματα Φυσικής, Ηλεκτρισμού & Ταλαντώσεων
* **📈 Διάγραμμα Ταλάντωσης / Κύματος (`wave-axes`):**
  * Έτοιμο σύστημα αξόνων (κατακόρυφος άξονας με βέλος + κεντρικός οριζόντιος άξονας ισορροπίας με βέλος) μαζί με **2 απολύτως παράλληλες οριζόντιες διακεκομμένες γραμμές πλάτους ($+A$ / $-A$)**.
  * Ειδικά χερούλια πάνω στον καμβά για **ανεξάρτητη κατακόρυφη μετακίνηση (`↕`)** της κάθε διακεκομμένης ή **συμμετρική αυξομείωση πλάτους (`⇕ ±A`)** χωρίς να αλλοιώνονται οι άξονες, καθώς και **ανεξάρτητη παλέτα χρωμάτων** για τις 2 διακεκομμένες γραμμές.
* **💡 Λαμπτήρας (`bulb`):** Γυάλινος θόλος που στενεύει ομαλά σε βιδωτή βάση με σπείρες.
* **🔋 Μπαταρία (`battery`):** Οριζόντιο σώμα μπαταρίας με προεξέχοντα θετικό πόλο και σύμβολα `+` (αριστερά) και `-` (δεξιά).
* **⚡ Πηγή Τάσης (`voltage-source`):** Σύμβολο συνεχούς ηλεκτρικής πηγής τάσης με οριζόντιους ακροδέκτες, μακριά θετική πλάκα (`+`) και κοντή/παχύτερη αρνητική πλάκα (`-`).
* **📐 Κεκλιμένο Επίπεδο με Σώμα (`inclined-plane`):**
  * Ορθογώνιο τρίγωνο κεκλιμένου επιπέδου (με απαλό γκρι γέμισμα) και μπλε ορθογώνιο σώμα που πατάει ακριβώς πάνω στην υποτείνουσα.
  * **Έξυπνη Γεωμετρική Προσαρμογή (`computeInclinedPlaneBlockPoints`):** Ακόμα κι αν στενέψετε ή ψηλώσετε το κεκλιμένο επίπεδο με τα πορτοκαλί χερούλια (`scale-x` / `scale-y`), το σώμα **δεν παραμορφώνεται** σε πλάγιο παραλληλόγραμμο αλλά επαναϋπολογίζεται ώστε να παραμένει **πάντα αληθινό ορθογώνιο $90^\circ$** πάνω στη νέα γωνία κλίσης!
* **🎯 Αυτόματη Επιλογή & Άμεση Μετάβαση σε Λάσο:** Μόλις σχεδιάσετε οποιοδήποτε σχήμα από το εργαλείο Σχημάτων και σηκώσετε το Apple Pencil, το σχήμα **επιλέγεται αυτόματα** και το ενεργό εργαλείο **γυρνάει κατευθείαν στο Λάσο (`lasso`)** για άμεσο resize, stretch, περιστροφή, Mirror ή μετακίνηση.

### 2. Μαγνητική Συγκόλληση Σχημάτων (`1s Weld`), 5-Κόμβων Ημίτονα & Υπο-Pixel Ακρίβεια
* **🧲 Μαγνητική Ένωση Ακρών (`1s Hold Welding`) σε Λάσο & Κόμβους:**
  * Όταν πλησιάζετε την άκρη μιας ανοιχτής γραμμής, καμπύλης ή ημιτόνου στην άκρη μιας άλλης (είτε σέρνοντας ολόκληρο το αντικείμενο με το **Λάσο**, είτε σέρνοντας έναν **Κόμβο**), οι άκρες μαγνητίζονται και εμφανίζεται κυκλικός δακτύλιος προόδου $1\text{s}$ που τις **συγκολλά σε ενιαίο διανυσματικό αντικείμενο** (και αν κλείσει ο βρόχος, μετατρέπεται σε κλειστό σχήμα που δέχεται `Fill`!).
* **⬠ 1-Click Μετατροπή Γραμμών σε Κλειστό Πολύγωνο (`Πολύγωνο`):** Κουμπί στη μπάρα του Λάσο που ενώνει αυτόματα ξεχωριστές ευθείες γραμμές στο πλησιέστερο κλειστό πολύγωνο.
* **〰️ Ημίτονο & Συνημίτονο 5 Κόμβων (`5-Node Sine/Cosine`):** Προστέθηκαν κόμβοι αρχής, μέσου και τέλους (επιπλέον των 2 κόμβων κορυφής/κοιλίας) χωρίς ενοχλητικές ετικέτες, καθώς και αυτόματη μαγνητική ένωση διαδοχικών κυμάτων στο Λάσο.
* **🔬 Υπο-Pixel Ακρίβεια σε Stretch & Μετακίνηση (`Sub-Pixel Fine Control`):**
  * Αφαιρέθηκε το offset των $10\text{px}$ στα πορτοκαλί χερούλια (`scale-x`/`scale-y`), ώστε η πραγματική κορυφή της καμπύλης (π.χ. ημίτονο) να εφάπτεται με μηδενική απόκλιση πάνω στις διακεκομμένες γραμμές.
  * Μειώθηκε το βήμα μαγνητισμού (`2.2px`) και προστέθηκε υπο-pixel ευαισθησία (`0.58x`–`0.65x`) στις αργές κινήσεις του μολυβιού.
* **📏 Μαγνητικοί Οδηγοί Παραλληλίας (`//`), Συμμετρίας & Κλείδωμα 1:1 (Κύκλος/Τετράγωνο):** Οπτικοί οδηγοί `//` όταν μια πλευρά γίνεται παράλληλη με άλλη, μαγνητισμός ισοσκελούς τριγώνου/τραπεζίου, και αυτόματο κλείδωμα `1:1` σε τέλειο Κύκλο ή Τετράγωνο.
* **🪞 Καθρεφτισμός (`Mirror Horizontal ↔` & `Mirror Vertical ↕`):** Άμεση οριζόντια ή κάθετη αναστροφή οποιουδήποτε σχήματος, ομάδας (π.χ. μπαταρία, πηγή τάσης, κεκλιμένο επίπεδο) ή εικόνας.
* **⬜ Ορθογώνια Επιλογή (`Rectangular Marquee`) & Διπλό `S`:** Νέο εργαλείο ορθογώνιας επιλογής δίπλα στο Ελεύθερο Λάσο (και εναλλαγή μεταξύ τους πατώντας ξανά το πλήκτρο `S` / `Σ`).

### 3. Εργονομία Μολυβιού & Απροβλημάτιστη Χειρόγραφη Γραφή
* **✏️ Αυτόματη Επιλογή Λεπτότερης Μύτης (`2.0px`):** Κάθε φορά που επιστρέφετε στο Μολύβι / Πένα, επιλέγεται αυτόματα το **πιο λεπτό από τα 3 πάχη γραμμής** για άνετη γραφή.
* **⏱️ Βελτιστοποιημένο `Hold-to-Snap` (`0.56s` & ελάχιστη διαγώνιος `28px`):** Αυξήθηκε ο χρόνος κρατήματος στα $0.56\text{s}$ και μπήκε φίλτρο μεγέθους ώστε όταν γράφετε γρήγορα απλό κείμενο ή μικρά γράμματα (`ο`, `α`, `Δ`) να **μην** μετατρέπονται ποτέ κατά λάθος σε κύκλους ή τρίγωνα.
* **🛡️ Καθαρή Συμπεριφορά Αφής iPadOS:** Αφαιρέθηκε πλήρως το πειραματικό "Κράτημα 1 Δαχτύλου + Apple Pencil" που προκαλούσε ακύρωση της γραφής από το iPadOS multi-touch, ενώ προστέθηκε πλήρης υποστήριξη **Apple Pencil Double-Tap** και **Barrel Roll (`twist`)**.

### 4. Χειρόγραφο OCR Κειμένου, MathOCR ($\LaTeX$) & Ελληνικές Γραμματοσειρές
* **🔤 Text OCR & Ελληνικές Χειρόγραφες Γραμματοσειρές (`ExplainBoardsHand.otf` & `ExplainBoardsPen.otf`):** Μετατροπή χειρόγραφων σημειώσεων σε επεξεργάσιμο κείμενο με επιλογή γραμματοσειράς **Καλλιγραφική**, **Πένα** ή **Τυπογραφική**, και αυτόματο reflow / προσαρμογή μεγέθους γραμματοσειράς από 8 χερούλια.
* **🧮 MathOCR ($\LaTeX$ / `KaTeX`):** Ξεχωριστό κουμπί στη μπάρα του Λάσο για μετατροπή χειρόγραφων εξισώσεων, κλασμάτων, διανυσμάτων και μονάδων μέτρησης σε τυπωμένο $\LaTeX$ (με υποστήριξη πολλαπλών σειρών και κουμπί διαχωρισμού 2 γραμμών).

### 5. Cloud Firestore (30s), Google Drive PDF Sync (2 min) & Κάδος Ανακύκλωσης
* **☁️ Αυτόματος Συγχρονισμός Cloud Firestore (κάθε 30s) & Google Drive PDF (κάθε 2 λεπτά).**
* **🗑️ Κάδος Ανακύκλωσης Cloud (`Cloud Recycle Bin`):** Επαναφορά διαγραμμένων τετραδίων με 1 κλικ ή οριστική διαγραφή / άδειασμα κάδου, καθώς και παράθυρο επιβεβαίωσης πριν τη διαγραφή.
* **📂 Drag-and-Drop Τετραδίων σε Φακέλους & Άμεση Κοινοποίηση Καθαρού PDF σε Viber / AirDrop.**

---

## 📍 Πού Βρισκόμαστε & Τι Χρωστάμε Ακόμα από τα Αρχικά Ζητούμενα

Από τις 6 Φάσεις του αρχικού σχεδιασμού, **πάνω από το 90% έχει ήδη υλοποιηθεί και τρέχει παραγωγικά**! Αναλυτικά τι εκκρεμεί ακόμα από τα αρχικά ζητούμενα και τι χρειάζεται περαιτέρω βελτίωση:

| Κατάσταση | Αρχικό Ζητούμενο / Περιοχή Βελτίωσης | Τι Έχει Γίνει & Τι Απομένει να Ολοκληρώσουμε |
| :---: | :--- | :--- |
| **⏳ Εκκρεμεί** | **1. Κοινή Χρήση με Ζωντανό Link (`Viewers` & `Collaborators`)** | Έχουμε έτοιμο το Firebase Auth, το Firestore Sync και την εξαγωγή PDF σε Viber/Drive. Απομένει το κουμπί **«🔗 Κοινή Χρήση Link (`?doc=...`)»** ώστε μαθητές να βλέπουν το τετράδιο ζωντανά σε Read-Only (`Viewer`) mode ή να γράφουν ταυτόχρονα (`Collaborator`). |
| **⏳ Εκκρεμεί** | **2. Boolean Shape Builder (`Unite` / `Subtract` / `Intersect`)** | Έχουμε ήδη τη μαγνητική συγκόλληση ανοιχτών γραμμών (`1s Weld`) και το κουμπί `Πολύγωνο`. Απομένει η πράξη **Ένωσης (`Unite`)** και **Αφαίρεσης (`Subtract`)** μεταξύ δύο επικαλυπτόμενων κλειστών σχημάτων (π.χ. κύκλος μείον ορθογώνιο = κοίλος/κυρτός φακός ή μαγνήτης). |
| **⏳ Εκκρεμεί** | **3. Προαιρετικό «Στρώσιμο Χειρογράφου» (`Tidy Greek Handwriting`) στο Λάσο** | Ο αλγόριθμος `beautifyHandwritingStrokes` υπάρχει στον κώδικα, αλλά τον απενεργοποιήσαμε κατά τη γραφή για να μη χαλάει τον γραφικό χαρακτήρα. Απομένει να μπει ως **προαιρετικό κουμπί στο Λάσο** που θα ισιώνει μόνο τη νοητή γραμμή (baseline) επιλεγμένων λέξεων χωρίς να αλλοιώνει τα γράμματα. |
| **⏳ Εκκρεμεί** | **4. Πλήρες Offline PWA Service Worker & Native iPadOS Wrapper (Capacitor)** | Η εφαρμογή λειτουργεί ήδη ως Full-Screen Home Screen Web App στο iPad. Απομένει ο Service Worker για 100% offline άνοιγμα χωρίς δίκτυο και το Capacitor native πακέτο για το **Apple Pencil Pro Squeeze gesture**. |
| **🔧 Βελτίωση** | **5. Αυτόματη Σύνδεση Ακροδεκτών Κυκλωμάτων (Circuit Wire Routing)** | Όταν ενώνουμε Μπαταρία, Πηγή Τάσης, Αντιστάτη και Λαμπτήρα, οι γραμμές σύνδεσης να παραμένουν «κολλημένες» στους ακροδέκτες ακόμα κι αν μετακινήσουμε ένα εξάρτημα του κυκλώματος. |

---

## 🗺️ Roadmap (`v1.3+`) & Προτεραιότητες Code Restructure (Wave 6)

> Όλα τα αρχικά ορόσημα (`v0.8–v1.2`: 6 ζωντανές STEM προσομοιώσεις, Live Διαγράμματα, Βήμα-βήμα `0,01–0,10 s`, Live PDF Μαθητή, Native iPadOS + HDMI `16:9`, Cold-Start `< 280 KB`, Gemini Cloud Proxy & Vitest) έχουν **ολοκληρωθεί**.

### 🚀 Επόμενα Προϊοντικά Ορόσημα (`v1.3+`)
1. **Αποθήκευση Κλειδωμένων Προσομοιώσεων Μηχανικής ανά Σελίδα (`NotePage.gravityScene`):** Αποθήκευση των συνδεδεμένων σωμάτων/επιφανειών Μηχανικής (όπως ήδη γίνεται για Ελατήρια, Δυνάμεις, Κυκλώματα & Διαγράμματα) ώστε ανοίγοντας τη σελίδα να είναι αμέσως έτοιμη για `▶ Έναρξη` χωρίς ξανά επιλογή με Λάσο.
2. **Global Search σε Όλα τα Τετράδια & Φακέλους:** Άμεση αναζήτηση χειρογράφου/OCR, κειμένων, ετικετών και τίτλων σε ολόκληρη τη Βιβλιοθήκη.
3. **Internal Split-View (2 Τετράδια Δίπλα-Δίπλα):** Ταυτόχρονη προβολή θεωρίας/PDF αριστερά και λύσης ασκήσεων δεξιά μέσα στον ίδιο Editor.
4. **Επέκταση Βίντεο Οδηγιών & Live PDF Διαδραστικότητας:** Νέοι 60fps οδηγοί (Μηχανική & Διαγράμματα, Χημικές Αντιδράσεις) + υποστήριξη Μηχανικής (`GravityLab`) μέσα στο Student Live PDF Sandbox.
5. **Αριθμητικά Κυκλώματα ($V, I, R$) & Εικονικό Πολύμετρο:** Ζωντανή ανάγνωση τάσης/έντασης σε κάθε κόμβο και κλάδο κυκλώματος.

### 🏗️ Προτεραιότητες Code Restructure (Wave 6 — Μείωση Μεγάλων Αρχείων)
Συνολικά το `src/` αριθμεί ~`250k` γραμμές (με ~`55k` να είναι στατικοί κατάλογοι data/seeds). Τα **5 αρχεία κώδικα** που ωφελούνται περισσότερο από στοχευμένο σπάσιμο σε μικρότερα domain modules είναι:

| Προτεραιότητα | Αρχείο | Γραμμές | Προτεινόμενο Σπάσιμο (Restructure Plan) |
| :---: | :--- | :---: | :--- |
| **P1** | `src/App.tsx` | `8.343` | Εξαγωγή **`useGravityLabController.ts`** (~350 γρ.), **`useLibraryAndFolderActions.ts`** (~600 γρ.) και **`useEditorSelectionAndToolState.ts`** (~450 γρ.) ώστε το `App.tsx` να πέσει `< 6.500` γρ. |
| **P2** | `src/canvas-tools/pointer/handleCanvasPointerMove.ts` | `6.350` | Διαχωρισμός σε 4 καθαρούς sub-handlers: `pointerMoveSimDragAndResize.ts` (Sim/Graphs/Pendulum/Springs), `pointerMoveSelectionTransform.ts` (move/scale/rotate/crop), `pointerMoveNodeEdit.ts` (Bézier & parallel snap) και `pointerMoveInkAndEraser.ts` (hot 120Hz drawing). |
| **P3** | `src/simulations/modules/heat/HeatRenderer.ts` | `5.624` | Διαχωρισμός σε `heatBeakerAndLiquidRenderer.ts`, `heatBurnerAndThermometerRenderer.ts`, `heatGraphOverlayRenderer.ts` και thin coordinator `HeatRenderer.ts`. |
| **P4** | `src/canvas-tools/pointer/handleCanvasPointerDown.ts` | `3.775` | Εξαγωγή `pointerDownSimHitTest.ts` (Springs, Gravity, Forces, Circuits, Heat, Atoms) και `pointerDownSelectionHandles.ts` (rotate/scale/crop/nodes). |
| **P5** | `src/components/panels/SimulationHostPanel.tsx` | `2.811` | Εξαγωγή ξεχωριστών lazy panels `SpringsControlPanel.tsx`, `ForcesAndPendulumControlPanel.tsx` και `AtomControlPanel.tsx` (όπως ήδη είναι τα `GravityControlPanel`, `CircuitControlPanel`, `HeatControlPanel`). |


---

## 🎨 Warm Studio + Minimal Navy Design Constitution

Όλα τα νέα και υφιστάμενα παράθυρα (modals), αναδυόμενα μενού (popovers), αιωρούμενοι πίνακες (panels) και μπάρες εργαλείων ακολουθούν ενιαία αρχιτεκτονική αισθητικής και λειτουργικότητας:

* **Backgrounds:** `#fdfbf7` (επιφάνειες διαλόγων και καρτών), `#f7f5f0` (toolbars & sub-toolbars), `#efebe3` (ανενεργές καταστάσεις, tracks, κουμπιά).
* **Borders:** `#dfd8cb` (κομψά hairlines 1px με διακριτική σκίαση `shadow-2xl` ή `shadow-xs`).
* **Active Accent:** Navy `#0066ff` με λευκό κείμενο (`text-white`) και ήπιο hover `#0055d4`.
* **Danger / Actions:** `#fdf6f6` φόντο, `#f3d4d4` περίγραμμα και `#b91c1c` κείμενο.
* **Toggles:** Χρήση του component `WarmStudioToggle` αντί για browser checkboxes.
* **Layers & Panels Clamping:** Τα πλωτά παράθυρα προστατεύονται από το `getStickyNavBottom()` ώστε να μην επικαλύπτονται ποτέ από τις sticky μπάρες πλοήγησης και τα εργαλεία της εφαρμογής.
