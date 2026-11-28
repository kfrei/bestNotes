# 🎬 Οδηγός Δημιουργίας Εκπαιδευτικών Screen-Record Βίντεο (`ExplainBoards Video Pipeline`)

> **Σκοπός:** Πλήρης τεκμηρίωση της μεθοδολογίας μετατροπής οποιασδήποτε έτοιμης σελίδας σημειώσεων του **BestNotes / ExplainBoards** σε αυτοτελές, ρεαλιστικό **60fps Screen-Record Animation & `.webm` Video Exporter** (από λευκή σελίδα μέχρι το τελικό αποτέλεσμα), με φυσική γυναικεία ελληνική αφήγηση studio ποιότητας, αυθεντική γραμματοσειρά **«Πένα»**, απαλή ουδέτερη μουσική και συγχρονισμένους ελληνικούς υπότιτλους.

---

## 🚦 1. Χρυσός Κανόνας Ροής Εργασίας: «Πρώτα Ελέγχουμε το Κείμενο, Μετά Ξεκινάμε» (`Script-First Gate`)

Πριν από **οποιαδήποτε** κλήση TTS ή κατασκευή HTML/βίντεο, ακολουθούμε **υποχρεωτικά** τα εξής 4 διαδοχικά βήματα:

1. **Βήμα 1 — Ανάλυση Εικόνας & Παρουσίαση Κειμένου Αφήγησης (Αναμονή Έγκρισης):**
   - Αναλύουμε το screenshot της σελίδας σημειώσεων (τίτλος, σχήματα, προσομοιώσεις, χάρακας/πίνακες/διαγράμματα, χειρόγραφες σημειώσεις, μαθηματικοί τύποι).
   - Χωρίζουμε τη ροή σε **6–8 σύντομες σκηνές** (`~5–8.5s` η καθεμία, μία ιδέα ανά ανάσα).
   - Παρουσιάζουμε **ΠΡΩΤΑ** στον χρήστη το προτεινόμενο ελληνικό κείμενο του voice-over αριθμημένο ανά σκηνή **και περιμένουμε τις διορθώσεις/έγκρισή του πριν προχωρήσουμε**.
2. **Βήμα 2 — Φωνητική Προσαρμογή Συμβόλων & Παραγωγή Ήχου (`Gemini 3.8 Flash TTS`):**
   - Διαχωρίζουμε το `subtitle` (ό,τι διαβάζει ο θεατής στην οθόνη, π.χ. `Fελ = k · l`, `Hooke`, `0,1 kg`) από το `spoken` (ό,τι εκφωνεί η αφηγήτρια, π.χ. `<short pause> Εφ ελατηρίου ίσον κάπα επί ελ`, `Χουκ`, `μηδέν κόμμα ένα κιλό`).
   - Παράγουμε τα ηχητικά αποσπάσματα ανά σκηνή σε `24 kHz WAV`, τα μετατρέπουμε σε **lossless `24 kHz FLAC`** και μετράμε την ακριβή διάρκεια (`afinfo`) κάθε σκηνής.
3. **Βήμα 3 — Κατασκευή Σκηνών & Ακριβής Χρονικός Συγχρονισμός:**
   - Κλειδώνουμε τα χρονικά παράθυρα κάθε σκηνής (`sceneStart .. sceneEnd`) πάνω στις **πραγματικές διάρκειες** των ηχητικών κλιπ (`+0.50s` intro, `+0.55s` ανάσα μεταξύ σκηνών, `+2.35s` μουσικό κλείσιμο στο τέλος).
   - Ελέγχουμε συντακτικά τον παραγόμενο κώδικα JavaScript με `node --check`.
4. **Βήμα 4 — Προεπισκόπηση & 1-Click Εξαγωγή `.webm` (VP9 + Opus):**
   - Παράδοση του αυτοτελούς HTML player με δυνατότητα άμεσης αναπαραγωγής, scrubbing, ανεξάρτητων διακοπτών (`🎙 Φωνή`, `🎵 Μουσική`, `💬 Υπότιτλοι`) και εγγραφής `.webm` στα `60fps`.

---

## 🎙️ 2. Ακριβής Διαμόρφωση Φωνής (`Gemini 3.8 Flash TTS` + `Voice Design el-GR`)

> [!IMPORTANT]
> **Ποτέ μην χρησιμοποιείς `gTTS` (Google Translate) ή συνθετικές φωνές συστήματος** — ακούγονται ρομποτικές και δεν αποδίδουν φυσικό επιτονισμό. Χρησιμοποιούμε αποκλειστικά το **Gemini 3.8 Flash TTS**.

### 2.1 Στοιχεία Μοντέλου & Αποθηκευμένης Ελληνικής Φωνής
- **Primary Model:** `gemini-3.8-flash-tts` (`POST https://generativelanguage.googleapis.com/v1beta/interactions`)
- **Burst-Limit Fallback Model:** `gemini-3.8-flash-lite-tts` *(ίδιο ακριβώς schema και ίδιο `voice_id` αν εμφανιστεί `HTTP 429` λόγω του ορίου 3 RPM στο Free Tier)*
- **Persistent Designed Voice ID:** `voice_ckna8fkwednk`
- **Display Name:** `ExplainBoards Warm Greek Educator`
- **Γλώσσα & Φύλο:** `language_code: "el-GR"`, `gender: "female"`, `type: "prompted"`, `store: true` *(το TTL 1 έτους ανανεώνεται αυτόματα σε κάθε σύνθεση)*

### 2.2 Prompt Δημιουργίας της Φωνής (`POST /v1beta/voices` — μόνο αν χρειαστεί αναδημιουργία)
```json
{
  "store": true,
  "voice": {
    "model": "gemini-3.8-flash-tts",
    "type": "prompted",
    "display_name": "ExplainBoards Warm Greek Educator",
    "gender": "female",
    "language_code": "el-GR",
    "prompted": {
      "input": "A warm, natural, expressive native Greek woman in her early 30s from Athens, with a clear, soothing, studio-recorded voice, speaking effortless conversational Modern Greek like an inspiring educator."
    }
  }
}
```

### 2.3 Ακριβές Payload Σύνθεσης Αφήγησης (`POST /v1beta/interactions`)
Το `gemini-3.8-flash-tts` αντιμετωπίζει το `text` ως **καθαρό κείμενο προς εκφώνηση** (verbatim transcript). Οι οδηγίες ύφους μπαίνουν **αυστηρά** στο `annotations[].style`, ενώ στιγμιαίες παύσεις μπαίνουν inline με `<short pause>`:

```json
{
  "model": "gemini-3.8-flash-tts",
  "store": false,
  "input": [
    {
      "type": "user_input",
      "content": [
        {
          "type": "text",
          "text": "Τέλος, η μαθηματική αναγνώριση αποδίδει άψογα τον χειρόγραφο τύπο: <short pause> Εφ ελατηρίου ίσον κάπα επί ελ.",
          "annotations": [
            {
              "type": "speech_metadata",
              "style": "warm, calm, natural conversational Greek narration"
            }
          ]
        }
      ]
    }
  ],
  "response_format": { "type": "audio" },
  "generation_config": {
    "speech_config": [{ "voice": "voice_ckna8fkwednk" }]
  }
}
```

### 2.4 Ασυμπίεστη Συμπίεση Ήχου (`WAV 24kHz` → `FLAC 24kHz`) & Μέτρηση Διάρκειας
Η έξοδος `steps[].content[].data` είναι `24 kHz, 16-bit mono WAV`. Με το ενσωματωμένο εργαλείο `afconvert` του macOS τη μετατρέπουμε σε **100% lossless `FLAC`** (μειώνει το μέγεθος κατά ~45% χωρίς καμία απώλεια ποιότητας και αποκωδικοποιείται εγγενώς από `AudioContext.decodeAudioData` σε Chrome, Electron, Safari και Firefox):

```bash
afconvert -f flac -d flac s1.wav s1.flac
afinfo s1.flac | grep "estimated duration:"
```

---

## ✍️ 3. Οπτική Μηχανή: Χειρόγραφο Προ-OCR, Γραμματοσειρά «Πένα» & Εργαλεία

### 3.1 Πραγματικό Ατελές Χειρόγραφο Πριν από το OCR (`Messy Human Stroke Engine`)
- Για να φαίνεται καθαρά η δύναμη του **AI Κείμενο OCR**, **ποτέ δεν χρησιμοποιούμε έτοιμη γραμματοσειρά υπολογιστή πριν το OCR**.
- Κάθε γράμμα σχεδιάζεται διανυσματικά γραμμή-γραμμή (`GLYPHS` polylines) με ντετερμινιστικό PRNG (`prng(seed)`), τυχαία κλίση (`slant`), ανομοιόμορφο ύψος/πλάτος, ελαφριά κυμάτωση baseline και μικρο-τρέμουλο χεριού, ακολουθούμενο σε πραγματικό χρόνο από την κεκλιμένη μύτη του Apple Pencil.

### 3.2 Αυθεντική Γραμματοσειρά «Πένα» Μετά το OCR (`Zero-Subsetting Rule`)
- Μετά το κύκλωμα με το διακεκομμένο **Lasso** και το κλικ στο κουμπί `✨ Κείμενο OCR (Πένα)`, το κείμενο εμφανίζεται με ελαστικό `easeOutBack` pop στη δική μας γραμματοσειρά **«Πένα»**:
  - Κανονικό βάρος (`400`): [`public/fonts/ExplainBoardsPen.otf`](../public/fonts/ExplainBoardsPen.otf) (`~61 KB`)
  - Έντονο βάρος (`700`): [`public/fonts/ExplainBoardsPenBold.otf`](../public/fonts/ExplainBoardsPenBold.otf) (`~62 KB`)
- **Κρίσιμος Τεχνικός Κανόνας (Όχι `fontTools.subset` σε CFF `.otf`):** Ενσωματώνουμε **ολόκληρα, ανέπαφα** τα αρχεία `ExplainBoardsPen.otf` & `ExplainBoardsPenBold.otf` σε Base64 και τα φορτώνουμε δυαδικά (`ArrayBuffer`) μέσω του `FontFace` API **πριν** από το πρώτο frame:
  ```js
  const fReg = new FontFace('ExplainBoardsPen', b64ToArrayBuffer(PEN_REG_B64), { weight: '400', style: 'normal' });
  const fBold = new FontFace('ExplainBoardsPenBold', b64ToArrayBuffer(PEN_BOLD_B64), { weight: '700', style: 'normal' });
  const [loadedReg, loadedBold] = await Promise.all([fReg.load(), fBold.load()]);
  document.fonts.add(loadedReg);
  document.fonts.add(loadedBold);
  await document.fonts.ready;
  ```
  Έτσι αποφεύγεται 100% οποιαδήποτε απόρριψη από τον OpenType Sanitizer (`OTS`) του Chrome/WebKit και δεν γίνεται ποτέ fallback σε Times/system-ui.
- **Δυναμικός Υπολογισμός Μαρκαδόρου:** Όταν υπάρχει υπογράμμιση με κίτρινο μαρκαδόρο (`highlighter`), μετράμε τα ακριβή πλάτη των λέξεων μέσω `ctx.measureText(...)` αφού φορτώσει η `ExplainBoardsPen`, ώστε ο μαρκαδόρος να αγκαλιάζει με ακρίβεια χιλιοστού τις λέξεις-κλειδιά.

### 3.3 Διάταξη Καμβά & Liquid Glass Υπότιτλοι Χωρίς Επικάλυψη (`1280 × 984`)
- **Header & Toolbars (`y = 0..86`):** Αυθεντική σκούρα μπλε μπάρα καρτελών (`#172b4d`) + κρεμ Liquid Glass εργαλειοθήκες (`#fdfbf7`, ενεργό εργαλείο & παλέτα χρωμάτων).
- **Φύλλο Εργασίας (`PAPER = { x: 102, y: 102, w: 1096, h: 806 }`):** Κρεμ τετραγωνισμένο χαρτί (`#fdfbf7` με `#efeae0` καρέ `22px`) — τελειώνει στο `y = 908`.
- **Αφιερωμένη Μπάρα Ελληνικών Υποτίτλων (`y = 918..970`):** Βρίσκεται ακριβώς **κάτω** από το χαρτί (0% επικάλυψη με διαγράμματα ή τύπους), περιέχει:
  - Αριστερό navy badge (`#1b2a4a`) με **4-bar live voice equalizer** που πάλλεται βάσει του πραγματικού `RMS` πλάτους της φωνής (`60fps Float32Array envelope`),
  - Αυτόματη αναδίπλωση κειμένου σε 1 ή 2 γραμμές χωρίς καμία οριζόντια παραμόρφωση γραμμάτων.

---

## 🎵 4. Απαλή Ουδέτερη Μουσική, Αυτόματο Ducking & Εξαγωγή `.webm`

### 4.1 Σύνθεση Ουδέτερης Μουσικής & Studio Ηχητικών Εφέ (`WebAudio`)
- **Ζεστό Ουδέτερο Ambient Pad (`Cmaj9 → Am9 → Fmaj9 → G6add9`):** Στερεοφωνικές ημιτονοειδείς συγχορδίες με ήπια αρμονική felt-piano, ομαλά raised-cosine crossfades (`1.8s`) και διακριτικές πεντατονικές νότες.
- **Καθαρό Φάσμα Φωνής (`950 Hz` Low-Pass Filter):** Το μουσικό χαλί φιλτράρεται με one-pole low-pass φίλτρο στα `950 Hz`, αφήνοντας την περιοχή `1–4 kHz` της ελληνικής γυναικείας άρθρωσης απόλυτα καθαρή.
- **Αυτόματο Voice Ducking:** Η ένταση της μουσικής χαμηλώνει ομαλά (`0.72 → 0.34`) `0.35s` πριν ξεκινήσει κάθε φωνητικό κλιπ, αναπνέει ελαφρά στα κενά, και ανεβαίνει απαλά στα τελευταία `2.35s` μετά την τελευταία λέξη πριν σβήσει ομαλά.
- **Διακριτικά Studio SFX:** Απαλή διπλή αρμονική λάμψη (`659 Hz → 988 Hz`) στις στιγμές μετατροπής OCR και διακριτικό μαγνητικό κλικ στα *Hold-to-Snap* / μαγνητικά βάρη.

### 4.2 Hardware-Clock Sync & Πολυκάναλη Εξαγωγή `.webm` (`60fps`)
- Τόσο το `voiceGainNode` όσο και το `musicGainNode` συνδέονται παράλληλα στο `audioCtx.destination` (ηχεία) **και** σε `audioCtx.createMediaStreamDestination()` (εγγραφή).
- Κατά την αναπαραγωγή, ο χρόνος `currentT` κλειδώνει απευθείας στο `audioCtx.currentTime` (**`0.00 ms` αποσυγχρονισμός** εικόνας–φωνής–υποτίτλων, ακόμα και μετά από pause/scrub/αλλαγή ταχύτητας).
- Το κουμπί **`Εγγραφή .webm (Εικόνα + Φωνή + Μουσική)`** ενώνει το `canvas.captureStream(60)` με το audio track του `MediaStreamDestination` σε `MediaRecorder` (`video/webm;codecs=vp9,opus`, `6.5 Mbps` video / `128 kbps` audio), κατεβάζοντας έτοιμο αρχείο βίντεο με ήχο.
