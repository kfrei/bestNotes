import { EN_CORE_AND_MODALS } from './en/coreAndModals';
import { EN_EDITOR_AND_SIMS } from './en/editorAndSims';
import { EN_CHEMISTRY_AND_ELEMENTS } from './en/chemistryAndElements';
import { EN_TEACHER_PORTAL } from './en/teacherPortal.en';

/**
 * English UI translation dictionary for ExplainBoards.
 * Keys are exact Greek UI strings so Greek ('el') has 0 overhead and English ('en')
 * — plus fallback for future languages ('de', 'fr', 'es') — renders clean, natural English everywhere.
 */
const EN_BASE_DICT: Readonly<Record<string, string>> = {
  // === Navigation, Auth & General ===
  'Βιβλιοθήκη': 'Library',
  'Επισκέπτης': 'Guest',
  'Χρήστης': 'User',
  'Κλείσιμο': 'Close',
  'Κλείσιμο παραθύρου': 'Close window',
  'Ακύρωση': 'Cancel',
  '✕ Ακύρωση': '✕ Cancel',
  '✓ Αποδοχή': '✓ Accept',
  'Αποθήκευση': 'Save',
  'Διαγραφή': 'Delete',
  'Επαναφορά': 'Restore',
  'Εμφάνιση': 'Show',
  'Απόκρυψη': 'Hide',
  'Έναρξη': 'Start',
  'Εκκίνηση': 'Start',
  'Παύση': 'Pause',
  'Συνέχεια': 'Resume',
  'Έξοδος': 'Exit',
  'Γενικά': 'General',
  'Προβολή →': 'View →',
  'Παρακαλώ περιμένετε...': 'Please wait...',
  'Νομικές πληροφορίες': 'Legal info',
  'Σύνδεση (Sign In)': 'Sign In',
  'Δημιουργία Λογαριασμού': 'Create Account',
  'Δημιουργία Λογαριασμού (Sign Up)': 'Sign Up',
  'Σύνδεση στο ExplainBoards': 'Sign in to ExplainBoards',
  'Σύνδεση στο BestNotes': 'Sign in to ExplainBoards',
  'Συνέχεια με Google': 'Continue with Google',
  'Εγγραφή με Google / Email': 'Sign up with Google / Email',
  'Αποσύνδεση (Logout)': 'Sign Out',
  'Αποσύνδεση': 'Sign Out',
  'Σύνδεση': 'Sign In',
  'Εγγραφή': 'Sign Up',
  'Δωρεάν Έναρξη στον Καμβά': 'Start Free on Canvas',
  'Τουλάχιστον 6 χαρακτήρες': 'At least 6 characters',
  'π.χ. Φρειδερίκος Κ.': 'e.g. Alex Morgan',
  'Ο κωδικός πρέπει να έχει τουλάχιστον 6 χαρακτήρες.': 'Password must be at least 6 characters.',
  'Αυτό το email χρησιμοποιείται ήδη. Επίλεξε «Σύνδεση» για να μπεις στον λογαριασμό σου.':
    'This email is already in use. Select "Sign In" to access your account.',
  'Λάθος email ή κωδικός πρόσβασης. Έλεγξε τα στοιχεία σου ή κάνε Εγγραφή.':
    'Incorrect email or password. Check your details or Sign Up.',
  'Παρουσιάστηκε σφάλμα κατά τη σύνδεση.': 'An error occurred while signing in.',
  'Το παράθυρο σύνδεσης Google έκλεισε πριν ολοκληρωθεί.':
    'Google sign-in window was closed before completing.',
  'Το domain προετοιμάζεται στο Firebase Auth — δοκίμασε ξανά σε λίγα δευτερόλεπτα ή συνδέσου με Email.':
    'Domain is being provisioned in Firebase Auth — please try again in a few seconds or sign in with Email.',

  // === Landing Page ===
  '«ζωντανεύουν» κατευθείαν από το μολύβι σας': 'come alive straight from your pen',
  'Φυσικής, Χημείας, Βιολογίας & Μαθηματικών': 'Physics, Chemistry, Biology & Mathematics',
  'Φυσικής, Χημείας, Βιολογίας &amp; Μαθηματικών': 'Physics, Chemistry, Biology & Mathematics',
  'Βίντεο Οδηγοί (Ζωντανά)': 'Interactive Video Guides',
  'Βίντεο Κατασκευής (Layers)': 'Creation Video (Layers)',
  'Μετάβαση στη Ζώνη': 'Jump to Section',
  '↑ Όλες οι Ενότητες': '↑ All Sections',
  'Πλήρες Zoom': 'Full Zoom',
  'Κλείσιμο Zoom': 'Close Zoom',
  '✋ Σύρε με ποντίκι': '✋ Drag with mouse',
  '✋ Σύρε την εικόνα ή Πάτα για Zoom': '✋ Drag image or Click to Zoom',
  '✋ Σύρε τον Καμβά ή Κάνε Κλικ για Zoom': '✋ Drag Canvas or Click to Zoom',
  '1. Whiteboard • Κύκλος Νερού': '1. Whiteboard • Water Cycle',
  '2. PDF • Φωτοσύνθεση': '2. PDF • Photosynthesis',
  '3. Documents • Τα Οξέα': '3. Documents • Acids',
  '4. Notebooks • Αιμοφόρα Αγγεία': '4. Notebooks • Blood Vessels',
  '5. Φυσική • Η Μάζα': '5. Physics • Mass',
  'Ο Κύκλος του Νερού': 'The Water Cycle',
  'Ο Κύκλος του Νερού — Διαδραστικό Whiteboard': 'The Water Cycle — Interactive Whiteboard',
  '1. Εξάτμιση ➔ 2. Συμπύκνωση ➔ 3. Κατακρήμνιση': '1. Evaporation ➔ 2. Condensation ➔ 3. Precipitation',
  '4. Συγκέντρωση σε λίμνες, ποτάμια & θάλασσες': '4. Collection in lakes, rivers & oceans',
  'Γεωγραφία & Φυσική': 'Geography & Physics',
  '☀️ Εξάτμιση & Συμπύκνωση Η₂Ο': '☀️ Evaporation & Condensation of H₂O',
  'Η Φωτοσύνθεση': 'Photosynthesis',
  'Η Φωτοσύνθεση — Υπογράμμιση PDF με Apple Pencil': 'Photosynthesis — PDF Highlighting with Apple Pencil',
  '6CO₂ + 6H₂O ➔ C₆H₁₂O₆ (Γλυκόζη) + 6O₂': '6CO₂ + 6H₂O ➔ C₆H₁₂O₆ (Glucose) + 6O₂',
  'Χλωροπλάστης • Θυλακοειδή & Grana': 'Chloroplast • Thylakoids & Grana',
  'Βιολογία': 'Biology',
  'Τα Οξέα (Χημεία)': 'Acids (Chemistry)',
  'Τα Οξέα — Μικρά στη γεύση, μεγάλα σε δράση!': 'Acids — Small in taste, big in action!',
  'HA ➔ H⁺ + A⁻ (Ιοντισμός Οξέων σε Διάλυμα)': 'HA ➔ H⁺ + A⁻ (Acid Ionization in Solution)',
  'HCl, H₂SO₄, CH₃COOH • Δείκτες pH & Μέταλλα': 'HCl, H₂SO₄, CH₃COOH • pH Indicators & Metals',
  'Χημεία': 'Chemistry',
  'Αιμοφόρα Αγγεία': 'Blood Vessels',
  'Αιμοφόρα Αγγεία — Αρτηρίες, Φλέβες & Τριχοειδή': 'Blood Vessels — Arteries, Veins & Capillaries',
  'Αρτηρίες (O₂) ➔ Τριχοειδή (Ανταλλαγή) ➔ Φλέβες (CO₂)': 'Arteries (O₂) ➔ Capillaries (Exchange) ➔ Veins (CO₂)',
  'Ροή Πίεσης & Βαλβίδες Φλεβικής Επιστροφής': 'Pressure Flow & Venous Return Valves',
  '❤️ Αρτηρίες • Φλέβες • Τριχοειδή': '❤️ Arteries • Veins • Capillaries',
  'Ανατομία & Βιολογία': 'Anatomy & Biology',
  'Τι είναι η Μάζα': 'What is Mass',
  'Τι είναι η Μάζα και Πώς την Μετράμε': 'What is Mass and How We Measure It',
  'Η μάζα είναι η ποσότητα ύλης που περιέχει ένα σώμα': 'Mass is the amount of matter an object contains',
  '1. Με ζυγό ισορροπίας • 2. Με ηλεκτρονική ζυγαριά (185.4 g)': '1. With a balance scale • 2. With a digital scale (185.4 g)',
  '⚖️ m = 185.4 g (Σταθερή Παντού)': '⚖️ m = 185.4 g (Constant Everywhere)',
  'Φυσική & Μετρήσεις': 'Physics & Measurements',
  'Φυσική • Ηλεκτρισμός': 'Physics • Electricity',
  'Φυσική • Μηχανική': 'Physics • Mechanics',
  'Φυσική • Ταλαντώσεις': 'Physics • Oscillations',
  'Χημεία • Άτομα & Δεσμοί': 'Chemistry • Atoms & Bonds',
  'Ηλεκτρικά Κυκλώματα': 'Electric Circuits',
  '⚡ Ηλεκτρικά Κυκλώματα': '⚡ Electric Circuits',
  '⚡ Κυκλώματα': '⚡ Circuits',
  '⚡ Αντιστάτης R': '⚡ Resistor R',
  '⚡ I = V / R • Ροή e⁻': '⚡ I = V / R • e⁻ Flow',
  'Ηλεκτρικά Κυκλώματα από το Μολύβι σε Ζωντανή Ροή Ηλεκτρονίων':
    'Electric Circuits from Pen Sketch to Live Electron Flow',
  'Πηγή V, Διακόπτης, Λαμπτήρας, Αντιστάτης R & Μοτέρ με αυτόματη στοίχιση':
    'Voltage Source V, Switch, Bulb, Resistor R & Motor with auto-alignment',
  'Κλείσε τον διακόπτη στον καμβά ➔ Ροή Ηλεκτρονίων (e⁻) & Φωτεινός Λαμπτήρας':
    'Close the switch on canvas ➔ Electron Flow (e⁻) & Glowing Bulb',
  'Σχεδίασε με το χέρι ένα ηλεκτρικό κύκλωμα στον πίνακα. Με ένα κλικ στο Sim, το κύκλωμα ευθυγραμμίζεται, ο διακόπτης γίνεται διαδραστικός και τα ηλεκτρόνια αρχίζουν να ρέουν ανάβοντας τον λαμπτήρα!':
    'Sketch an electric circuit freehand on the board. With one click in Sim, wires align automatically, the switch becomes interactive, and electrons flow to light up the bulb!',
  'Ελατήρια & Ταλαντώσεις': 'Springs & Oscillations',
  '🌀 Ελατήρια': '🌀 Springs',
  '🌀 Ελατήρια & Ταλάντωση': '🌀 Springs & Oscillation',
  '🌀 Ελατήριο (F = -kx)': '🌀 Spring (F = -kx)',
  '🌀 x(t) = A·ημ(ωt)': '🌀 x(t) = A·sin(ωt)',
  'Απλή Αρμονική Ταλάντωση, Νόμος του Hooke & Γραφήματα x(t), υ(t), α(t)':
    'Simple Harmonic Motion, Hooke’s Law & Live x(t), v(t), a(t) Graphs',
  'Fελ = -k·x  •  Ζωντανή Ταλάντωση & Συγχρονισμένα Διαγράμματα x(t), υ(t), α(t)':
    'F = -k·x  •  Live Oscillation & Synchronized x(t), v(t), a(t) Graphs',
  'Τράβηξε το σώμα m από τη Θέση Ισορροπίας (+A / -A) και άφησέ το να ταλαντωθεί!':
    'Pull mass m away from Equilibrium (+A / -A) and release it to oscillate!',
  'Ζωγράφισε στήριγμα, ελατήριο και μάζα με το μολύβι σου! Το σχέδιό σου μετατρέπεται αμέσως σε ζωντανό ταλαντωτή με διανύσματα δυνάμεων (Fελ, B), πίνακα μετρήσεων Νόμου του Hooke και γραφήματα θέσης, ταχύτητας και επιτάχυνσης σε πραγματικό χρόνο.':
    'Draw a support, spring, and mass with your pen! Your sketch instantly turns into a live oscillator with force vectors, Hooke’s Law measurement table, and real-time position, velocity, and acceleration graphs.',
  'Δυνάμεις & Ανάλυση F': 'Forces & Vector Resolution',
  '🎯 Δυνάμεις': '🎯 Forces',
  '🎯 Δυνάμεις & Ανάλυση': '🎯 Forces & Resolution',
  'Ανάλυση & Σύνθεση Δυνάμεων, Κεκλιμένο Επίπεδο & Εκκρεμές':
    'Force Resolution & Composition, Inclined Plane & Pendulum',
  'Fx = F·συν(θ),  Fy = F·ημ(θ)  &  Μαγνητικό Κλείδωμα Πυθαγορείων Τριάδων':
    'Fx = F·cos(θ),  Fy = F·sin(θ)  &  Magnetic Snap to Pythagorean Triples',
  'Σύρε την άκρη της δύναμης F στον καμβά • Αυτόματοι Υπολογισμοί Συνιστωσών':
    'Drag the tip of force F on canvas • Automatic Component Calculations',
  'Σχεδίασε με το μολύβι ένα ή δύο διανύσματα, ένα κεκλιμένο επίπεδο ή ένα εκκρεμές και δες τα να ζωντανεύουν! Κούνησε ελεύθερα την άκρη της δύναμης με μαγνητικό κλείδωμα σε ακέραιες τιμές (π.χ. 6 N, 8 N, 10 N) και εμφάνισε βήμα-βήμα τους υπολογισμούς.':
    'Sketch one or two force vectors, an inclined plane, or a pendulum and watch them come alive! Drag vector tips freely with magnetic snapping to integer values (e.g. 6 N, 8 N, 10 N) and display step-by-step calculations.',
  'Δομή Ατόμου & Χημεία': 'Atomic Structure & Chemistry',
  '⚛️ Άτομο & Χημεία': '⚛️ Atom & Chemistry',
  'Άτομο & Χημεία': 'Atom & Chemistry',
  '⚛️ Δομή Ατόμου & ChemOCR': '⚛️ Atomic Structure & ChemOCR',
  'Δομή Ατόμου (Bohr), Περιοδικός Πίνακας, Δεσμοί & ChemOCR Αντιδράσεων':
    'Bohr Atomic Model, Periodic Table, Chemical Bonds & Reaction ChemOCR',
  'Ζευγαράκια Ηλεκτρονίων 2-2 σε Αργή Περιστροφή • Ετεροπολικός & Ομοιοπολικός Δεσμός':
    'Rotating Electron Pairs • Ionic & Covalent Bonding',
  'Γράπωσε εξωτερικό e⁻ σε διπλανό άτομο ή πάτα το βέλος ➔ για 2s Animation Αντίδρασης!':
    'Drag a valence e⁻ to a neighboring atom or click ➔ for a 2s Reaction Animation!',
  'Ζωγράφισε πυρήνα και τροχιές, επίλεξε στοιχείο από τον Draggable Περιοδικός Πίνακα (H έως Rn) με πλήρη συμβολισμό ᴬᶻX, σύρε ηλεκτρόνια σθένους για δημιουργία δεσμών ή αναγνώρισε χειρόγραφες χημικές αντιδράσεις με ChemOCR!':
    'Draw a nucleus and shells, pick any element from the draggable Periodic Table (H to Rn) with full ᴬᶻX notation, drag valence electrons to form bonds, or recognize handwritten chemical equations with ChemOCR!',
  'Ημίτονα & 3D': 'Sine Waves & 3D',
  '3D Κυβόλιθος': '3D Cube',
  '3D Κύλινδρος': '3D Cylinder',
  '3D Πυραμίδα': '3D Pyramid',
  '3D Σφαίρα + Κύμα': '3D Sphere + Wave',
  'Υπερβολή (P·V = σταθ.)': 'Hyperbola (P·V = const.)',
  'Layers & Groups (Βαράκια)': 'Layers & Groups (Weights)',
  'Πείραμα Ελατηρίων & Ομαδοποίηση (Ελατήριο + Βελάκι + Βαράκια σε Group)':
    'Spring Experiment & Grouping (Spring + Pointer + Weights in Group)',
  'Σταδιακό κρέμασμα βαρών με ταλάντωση πάνω-κάτω • Χάρακας cm • Πίνακας & Γράφημα Fελ - Δl':
    'Step-by-step hanging weights with oscillation • cm Ruler • F–Δl Table & Graph',
  '⚖️ Κρέμασμα Βαρών (0,1 kg) & Ταλάντωση...': '⚖️ Hanging Weights (0.1 kg) & Oscillating...',
  '🔗 Group: Ελατήριο + Βελάκι + Βαράκια': '🔗 Group: Spring + Pointer + Weights',
  '🔗 Επιλεγμένο Group: Ελατήριο + Βελάκι + 3 Βαράκια!': '🔗 Selected Group: Spring + Pointer + 3 Weights!',
  '🔗 Επιλογή (Select) Ελατήριο + Βελάκι + 3 Βαράκια (0,1 kg) σε 1 Ενιαίο Group!':
    '🔗 Select Spring + Pointer + 3 Weights (0.1 kg) into 1 Unified Group!',
  '✓ Αυτόματο γέμισμα με κράτημα μολυβιού': '✓ Auto-fill with pen hold',
  '✓ Διαφάνεια 25% / 45% / 90%': '✓ Opacity 25% / 45% / 90%',
  '✓ Κλείδωμα οριζόντιου άξονα': '✓ Horizontal axis lock',
  '✓ Κόψιμο με ✂️ Ψαλίδι σε 2 ημίτονα': '✓ Slice with ✂️ Scissors into 2 sine waves',
  'Συνδύασε χειρόγραφες σημειώσεις σε τετραγωνισμένο χαρτί με εικονογραφήσεις, βέλη ροής, φωσφορούχο υπογραμμιστήριο και σύρε ελεύθερα τις κάρτες με το ποντίκι.':
    'Combine handwritten notes on grid paper with illustrations, flow arrows, highlighter strokes, and freely drag cards.',
  'Υπογράμμισε με φωσφορούχο μαρκαδόρο τις χημικές εξισώσεις της φωτοσύνθεσης, κύκλωσε τον χλωροπλάστη και το φυτικό κύτταρο και κάνε zoom σε κάθε λεπτομέρεια.':
    'Highlight photosynthesis chemical equations, circle chloroplasts and plant cells, and zoom into every detail.',
  'Οργάνωσε πολύχρωμα φύλλα Χημείας με ξύδι, λεμόνι, γαλακτικό & υδροχλωρικό οξύ, μετατροπή εξισώσεων με MathOCR και φωσφορούχες επισημάνσεις.':
    'Organize colorful Chemistry sheets with acids, MathOCR equation conversion, and vibrant highlights.',
  'Μελέτησε το κυκλοφορικό σύστημα με ζωντανή υπογράμμιση Apple Pencil, ορθογώνιο λάσο επιλογής και ανεξάρτητα Layers για εξάσκηση.':
    'Study the circulatory system with live Apple Pencil highlighting, rectangular selection, and independent practice Layers.',
  'Σχεδίασε πειράματα μέτρησης μάζας με ζυγό ισορροπίας, σταθμά (100g, 50g, 20g, 5g) και ηλεκτρονική ζυγαριά με αυτόματο zoom και MathOCR.':
    'Design mass measurement experiments with balance scales, standard weights (100g, 50g, 20g, 5g), and digital scales with MathOCR.',
  'Οργάνωσε τον καμβά σου σε Layers και ένωσε με το Λάσο το Ελατήριο, το Βελάκι δείκτη και τα Βαράκια (0,1 kg) σε ένα ενιαίο Group για να τα μετακινείς ή να τα αντιγράφεις όλα μαζί!':
    'Organize your canvas into Layers and group the Spring, Pointer, and Weights (0.1 kg) together to move or duplicate them as one!',

  // === Library Workspace ===
  'ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ': 'RECENTLY OPENED',
  'Πρόσφατα Ανοιγμένα': 'Recently Opened',
  'Άνοιγμα «Πρόσφατα Ανοιγμένα»': 'Expand "Recently Opened"',
  'Σύμπτυξη «Πρόσφατα Ανοιγμένα»': 'Collapse "Recently Opened"',
  'Φόρτωση πρόσφατων σημειώσεων': 'Loading recent notes',
  'ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ': 'TUTORIAL VIDEOS',
  'Βίντεο Οδηγιών': 'Tutorial Videos',
  'Άνοιγμα «Βίντεο Οδηγιών»': 'Expand "Tutorial Videos"',
  'Σύμπτυξη «Βίντεο Οδηγιών»': 'Collapse "Tutorial Videos"',
  'Πάτα για προβολή μικρογραφιών βίντεο': 'Click to switch to video thumbnails',
  'Πάτα για εναλλαγή σε οριζόντιες κάρτες': 'Click to switch to horizontal cards',
  'Πάτα για εναλλαγή σε κάθετες μικρογραφίες': 'Click to switch to vertical thumbnails',
  'Εναλλαγή σε μεγάλες κάρτες': 'Switch to large cards',
  'Εναλλαγή σε οριζόντιες κάρτες': 'Switch to horizontal cards',
  'Διαδραστικό Live PDF Μαθητή': 'Interactive Student Live PDF',
  'Νέα Σημείωση': 'New Note',
  'Νέος Φάκελος': 'New Folder',
  '+ Νέος Φάκελος': '+ New Folder',
  'Δημιουργία Φακέλου': 'Create Folder',
  'Όνομα νέου φακέλου (π.χ. Γυμνάσιο Αρναίας, Άλγεβρα)...': 'New folder name (e.g. Physics Grade 10, Algebra)...',
  'Αναζήτηση σε σημειώσεις, φακέλους ή #tags...': 'Search notes, folders, or #tags...',
  'Αγαπημένα': 'Favorites',
  'Προβολή μόνο των Αγαπημένων φακέλων και σημειώσεων': 'Show only Favorite folders and notes',
  'Εικονίδια': 'Grid',
  'Λίστα': 'List',
  'Προβολή σε Εικονίδια (Grid)': 'Grid View',
  'Προβολή σε Λίστα (List)': 'List View',
  'Ημερομηνία': 'Date',
  'Αλφαβητικά': 'Name',
  'Μέγεθος': 'Size',
  'Ταξινόμηση Αλφαβητικά (2ο κλικ: Αύξουσα Α→Ω ↔ Φθίνουσα Ω→Α)': 'Sort Alphabetically (click again to reverse)',
  'Ταξινόμηση κατά Ημερομηνία (2ο κλικ: Φθίνουσα ↔ Αύξουσα)': 'Sort by Date (click again to reverse)',
  'Ταξινόμηση κατά Μέγεθος (2ο κλικ: Φθίνουσα ↔ Αύξουσα)': 'Sort by Size (click again to reverse)',
  'Κάδος': 'Trash',
  'Άδειασμα Κάδου': 'Empty Trash',
  'Κλείσιμο Κάδου': 'Close Trash',
  'Κάδος Ανακύκλωσης (προσωρινός φάκελος — σύρε εδώ οποιοδήποτε αρχείο ή πάτησε για άνοιγμα)':
    'Recycle Bin (drag any note here or click to open)',
  'Κάδος — Διαγραμμένες Σημειώσεις (πάτησε Επαναφορά για ανάκτηση)':
    'Trash — Deleted Notes (click Restore to recover)',
  'Ο Κάδος είναι άδειος — σύρε οποιαδήποτε σημείωση πάνω στο κουμπί «Κάδος» για μεταφορά':
    'Trash is empty — drag any note onto the "Trash" button to move it here',
  'Οριστική διαγραφή όλων των σημειώσεων από τον Κάδο': 'Permanently delete all notes from Trash',
  '🗑️ Μεταφορά στον Κάδο': '🗑️ Move to Trash',
  '🗑️ Ο Κάδος άδειασε οριστικά!': '🗑️ Trash permanently emptied!',
  'Άνοιγμα Δέντρου Φακέλων': 'Open Folder Tree',
  'Άνοιγμα Δέντρου Φακέλων & Αρχείων (Drag & Drop)': 'Open Folder & File Tree (Drag & Drop)',
  'Κλείσιμο Δέντρου Φακέλων': 'Close Folder Tree',
  'Μετάβαση στην Αρχική Βιβλιοθήκη': 'Go to Library Home',
  'Προβολή πλάνου & ορίων': 'View plan & limits',
  'Συλλογή Live PDF: Προβολή όλων των διαδραστικών αρχείων με σύνδεσμο μαθητή (?live=...)':
    'Live PDF Collection: View all interactive files with student link (?live=...)',
  'Φάκελος': 'Folder',
  'Σημείωση': 'Note',
  'Σελίδα 1': 'Page 1',
  'σελ.': 'p.',
  'σελίδα': 'page',
  'σελίδες': 'pages',
  'Δημόσιο': 'Public',
  'στη Βιβλιοθήκη σου': 'in your Library',
  '↪ Μετακίνηση · +Shift Αντιγραφή': '↪ Move · +Shift Copy',
  '➕ Αντιγραφή (σύρε σε φάκελο)': '➕ Copy (drag into folder)',

  // === Editor Top Toolbar & Style Pill ===
  'Πένα / Μολύβι': 'Pen / Pencil',
  'Ελεύθερη γραφή & Hold-to-Snap': 'Freehand writing & Hold-to-Snap',
  'Σβήστρα': 'Eraser',
  'Σβήσιμο γραμμών ή τμημάτων': 'Erase strokes or segments',
  'Stroke Σβήστρα': 'Stroke Eraser',
  'Αγγίζει μια γωνία/γραμμή & σβήνει όλο το σχήμα': 'Touches any stroke & erases the entire shape',
  'Pixel Σβήστρα': 'Pixel Eraser',
  'Σβήνει με ακρίβεια μόνο το τμήμα που ακουμπάει': 'Precisely erases only the touched segment',
  'Υπογραμμιστής': 'Highlighter',
  'Ημιδιαφανής τονισμός κειμένου': 'Translucent text highlighting',
  'Σχήματα & Γεωμετρία': 'Shapes & Geometry',
  'Ευθείες, κύκλοι, βελάκια, τεταρτοκύκλιο': 'Lines, circles, arrows, arcs',
  'Κείμενο': 'Text',
  'Πλαίσια κειμένου, LaTeX & ελληνικές γραμματοσειρές': 'Text boxes, LaTeX & handwritten fonts',
  'Ορθογώνια Επιλογή': 'Rectangular Select',
  'Σύρε ορθογώνιο πλαίσιο από τη γωνία για επιλογή': 'Drag a rectangle from corner to select',
  'Λάσο Επιλογής': 'Lasso Select',
  'Ελεύθερη επιλογή, μετακίνηση, OCR & συνδυασμός': 'Freehand select, move, OCR & group',
  'Επεξεργασία Κόμβων': 'Edit Nodes',
  'Κίνηση κορυφών & καμπυλότητας Bézier': 'Move vertices & Bézier curves',
  'Ταινία Απόκρυψης': 'Masking Tape',
  'Κάλυψη & αποκάλυψη απαντήσεων με 1 κλικ': 'Hide & reveal answers with 1 click',
  'Laser Παρουσίασης': 'Presentation Laser',
  'Κόκκινος δείκτης που σβήνει απαλά': 'Red pointer that fades smoothly',
  'Εισαγωγή Αρχείου': 'Import File',
  'Εικόνες, PDF ή .goodnotes / .bestnotes': 'Images, PDF, or .goodnotes / .bestnotes',
  'Εισαγωγή Εικόνας, PDF ή .goodnotes': 'Import Image, PDF, or .goodnotes',
  'Επικόλληση': 'Paste',
  'Άμεση Επικόλληση': 'Quick Paste',
  'Επικόλληση από το πρόχειρο (Paste)': 'Paste from clipboard',
  'Σκίτσα & Εικονίδια': 'Sketches & Icons',
  'Συλλογή Εικόνων & Σχημάτων': 'Image & Shape Library',
  'STEM εικονίδια, σκίτσα & 53 επιστήμονες': 'STEM icons, sketches & 53 scientists',
  'Χάρακας': 'Ruler',
  'Χάρακας & Μοιρογνωμόνιο': 'Ruler & Protractor',
  'Μέτρηση αποστάσεων & ακριβείς ευθείες': 'Measure distances & draw straight lines',
  'Επιστημονική Αριθμομηχανή': 'Scientific Calculator',
  'Υπολογισμοί & αντιγραφή αποτελέσματος': 'Calculations & copy result',
  'LaTeX & Επίλυση Εξίσωσης (CAS)': 'LaTeX & Equation Solver (CAS)',
  'Επίπεδα (Layers)': 'Layers',
  'Layers (Επίπεδα)': 'Layers',
  'Οργάνωση, κλείδωμα & ορατότητα επιπέδων': 'Organize, lock & toggle layer visibility',
  'Προσομοίωση Φυσικής': 'Physics Simulation',
  'Προσομοιώσεις': 'Simulations',
  'Προσομοιώσεις Φυσικής': 'Physics Simulations',
  'Πίνακας': 'Table',
  'Εισαγωγή πίνακα (κενός ή με κεφαλίδες, Fill & Resize)': 'Insert a table (blank or with headers, Fill & Resize)',
  'Δημιουργία Infographic ή κινούμενου Animation από θέμα': 'Generate an Infographic or animated sketch from a topic',
  'Διδακτικά Σενάρια': 'Teaching Scenarios',
  'Εργαλειοθήκη Καθηγητή: φύλλα εργασίας & δραστηριότητες': 'Teacher Toolkit: interactive worksheets & activities',
  'Ορθογώνιο Παραλληλόγραμμο': 'Rectangle',
  'Κύκλος / Έλλειψη': 'Circle / Ellipse',
  'Ισοσκελές Τρίγωνο': 'Isosceles Triangle',
  'Διαχείριση': 'Manage',
  'Διαχείριση Τάξης, Μαθητών, Στατιστικών & Κωδικού Καθηγητή': 'Manage Classes, Students, Statistics & Teacher Code',
  'Κοινότητα': 'Community',
  'Κοινότητα Καθηγητών & Κοινόχρηστο Υλικό': 'Teacher Community & Shared Resources',
  'Σώμα (Ορθογώνιο)': 'Block (Rectangle)',
  'Σφαιρίδιο': 'Sphere / Ball',
  'Αγωγός / Καλώδιο': 'Wire / Conductor',
  'Βαρίδιο 0,1 kg': '0.1 kg Hooked Weight',
  'Εναλλάξ γκρι': 'Zebra 10%',
  'Κείμενο κελιών': 'Cell texts',
  'Μηχανική, Κυκλώματα, Ελατήρια, Δυνάμεις, Θερμότητα, Άτομο':
    'Mechanics, Circuits, Springs, Forces, Heat, Atom',
  'Play / Stop Όλων': 'Play / Stop All',
  'Εκκίνηση / Παύση όλων των προσομοιώσεων της σελίδας': 'Start / Pause all simulations on this page',
  'Στρώσιμο': 'Straighten',
  'Κλασικό PDF (.pdf)': 'Classic PDF (.pdf)',
  'Λήψη κλασικού στατικού αρχείου PDF (.pdf) με στιγμιότυπο όλων των προσομοιώσεων':
    'Download static PDF (.pdf) with snapshots of all simulations',
  'Palm Rejection: Όταν είναι ON, μόνο το Apple Pencil γράφει':
    'Palm Rejection: When ON, only Apple Pencil draws',
  'Pen (Μολύβι / Στυλό + Αυτόματο Πλαίσιο/Κύκλος με κράτημα) — P / Π':
    'Pen (Freehand + Auto-Shape on hold) — P',
  'Erase (Σβήστρα) — E / Ε': 'Eraser — E',
  'Highlight (Υπογραμμιστής) — H / Η': 'Highlighter — H',
  'Objects (Σχήματα) — O / Ο': 'Shapes & Objects — O',
  'Text (Κείμενο) — T / Τ': 'Text — T',
  'Rectangular Select (Επιλογή με Ορθογώνιο πλαίσιο)': 'Rectangular Select',
  'Select (Ελεύθερη Επιλογή Λάσο) — S / Σ': 'Freehand Lasso Select — S',
  'Nodes (Κόμβοι) — N / Ν': 'Edit Nodes — N',
  'Laser (Κόκκινο Laser) — L / Λ': 'Red Presentation Laser — L',
  'Justification / Κεντράρισμα & Στοίχιση Αντικειμένων — J / Ξ': 'Align & Distribute Objects — J',

  // === Stroke & Fill Pill + Popovers ===
  'Γεμάτο': 'Filled',
  'Διάφανο': 'Transparent',
  'Διαφάνεια Γεμίσματος': 'Fill Opacity',
  'Διαβάθμιση': 'Gradient',
  'Πάχος Γραμμής (12 Επιλογές)': 'Stroke Width (12 Options)',
  'Παλέτα Χρωμάτων': 'Color Palette',
  'Παλέτα Υπογραμμιστή': 'Highlighter Palette',
  'Όλα τα Χρώματα & Στυλ Γραμμής': 'All Colors & Line Styles',
  'Ακριβής Ρύθμιση:': 'Fine Tune:',
  'Επιλογή Νέου Χρώματος:': 'Pick Custom Color:',
  'Κλικ για επιλογή απόχρωσης από το φάσμα': 'Click to pick a shade from the spectrum',
  'Εναλλαγή Γεμάτο / Διάφανο (Συντόμευση: F / Φ)': 'Toggle Filled / Transparent (Shortcut: F)',
  'Συνεχής Γραμμή (Κλικ για Διακεκομμένη Γραμμή)': 'Solid Line (Click for Dashed Line)',
  'Διακεκομμένη Γραμμή (Κλικ για Συνεχή Γραμμή)': 'Dashed Line (Click for Solid Line)',
  'Άνοιγμα όλων των 12 επιλογών πάχους γραμμής': 'Open all 12 stroke width options',
  'Αύξηση διαφάνειας (+5%)': 'Increase opacity (+5%)',
  'Μείωση διαφάνειας (-5%)': 'Decrease opacity (-5%)',
  'Αύξηση διαβάθμισης (+5%)': 'Increase gradient (+5%)',
  'Μείωση διαβάθμισης (-5%)': 'Decrease gradient (-5%)',
  '5 Βασικά Χρώματα — Σύρετε για τα 5 Πρόσφατα': '5 Core Colors — Swipe for 5 Recent',
  '5 Πρόσφατα Χρώματα — Σύρετε για τα 5 Βασικά': '5 Recent Colors — Swipe for 5 Core',

  // === Text Format SubBar ===
  'Έντονα Γράμματα (Bold)': 'Bold',
  'Διακριτική Απαλή Σκιά Γραμμάτων (Shadow)': 'Soft Text Shadow',
  'Μεγαλύτερη γραμματοσειρά (+1px)': 'Increase font size (+1px)',
  'Μικρότερη γραμματοσειρά (-1px)': 'Decrease font size (-1px)',
  'Σύρε για περισσότερες γραμματοσειρές': 'Swipe for more fonts',
  'Καλλιγραφική': 'Calligraphic',
  'Πένα': 'Pen',
  'Νίκη': 'Niki',
  'Ακριβή': 'Akrivi',
  'Μαρκαδόρος': 'Marker',
  'Χειρόγραφο': 'Handwritten',
  'Ρέουσα': 'Flowing',
  'Τυπωμένο': 'Sans',

  // === Shapes & Objects SubBar ===
  'Πλαίσιο Τίτλου με Σκιά (Ελαφρώς Στρογγυλεμένες Γωνίες)': 'Title Frame with Shadow (Lightly Rounded)',
  '╱ Ευθεία': '╱ Line',
  '▭ Ορθογώνιο': '▭ Rectangle',
  '△ Τρίγωνο': '△ Triangle',
  '◯ Έλλειψη (4 Κόμβοι)': '◯ Ellipse (4 Nodes)',
  'Παραλληλόγραμμο': 'Parallelogram',
  'Τραπέζιο': 'Trapezoid',
  'Τεταρτοκύκλιο (90° Τόξο)': 'Quarter Circle (90° Arc)',
  'Διπλό Βέλος': 'Double Arrow',
  'Άξονες Συντεταγμένων': 'Coordinate Axes',
  'Ημίτονο (Sine)': 'Sine Wave',
  'Συνημίτονο (Cosine)': 'Cosine Wave',
  'Παραβολή': 'Parabola',
  'Υπερβολή': 'Hyperbola',
  'Κύλινδρος 3D': '3D Cylinder',
  'Παραλληλεπίπεδο / Κύβος 3D': '3D Box / Cube',
  'Πυραμίδα 3D': '3D Pyramid',
  'Σφαίρα 3D': '3D Sphere',
  'Φωτοσκιασμένος Κύβος 3D': 'Shaded 3D Cube',
  'Φωτοσκιασμένος Κύλινδρος 3D': 'Shaded 3D Cylinder',
  'Φωτοσκιασμένη Πυραμίδα 3D': 'Shaded 3D Pyramid',
  'Φωτοσκιασμένη Σφαίρα 3D': 'Shaded 3D Sphere',
  'Φωτοσκιασμένο Βέλος Δύναμης 3D': 'Shaded 3D Force Arrow',
  'Φωτοσκιασμένο Δάπεδο 3D': 'Shaded 3D Floor',
  'Φωτοσκιασμένο Κεκλιμένο 3D (Σφήνα)': 'Shaded 3D Inclined Plane (Wedge)',
  'Αντικείμενα Ηλεκτρικών Κυκλωμάτων': 'Electric Circuit Objects',
  'Μπαταρία (+ / -) (Ηλεκτρικά Κυκλώματα)': 'Battery (+ / −) (Electric Circuits)',
  'Πηγή Τάσης (+ / -) (Ηλεκτρικά Κυκλώματα)': 'Voltage Source (+ / −) (Electric Circuits)',
  'Λαμπτήρας (Ηλεκτρικά Κυκλώματα)': 'Light Bulb (Electric Circuits)',
  'Αντιστάτης (Ηλεκτρικά Κυκλώματα)': 'Resistor (Electric Circuits)',
  'Αμπερόμετρο (A — Σύνδεση σε Σειρά)': 'Ammeter (A — Series Connection)',
  'Βολτόμετρο (V — Σύνδεση Παράλληλα)': 'Voltmeter (V — Parallel Connection)',
  'Φτερωτή / Προπέλα (Ηλεκτρικός Κινητήρας)': 'Fan / Motor Propeller',
  'Αντικείμενα Μηχανικής & Ελατηρίων': 'Mechanics & Spring Objects',
  'Ελατήριο (Νόμος του Hooke & Απλή Αρμονική Ταλάντωση)': 'Spring (Hooke’s Law & SHM)',
  'Βαρίδιο 0,1 kg με τσιγκελάκι πάνω & κάτω (κρεμιούνται σε σειρά στο ελατήριο)':
    '0.1 kg Hooked Weight (hangs in series on spring)',
  'Διάνυσμα Δύναμης / Βέλος / Δείκτης Επιμήκυνσης Ελατηρίου (με Μαγνήτη)':
    'Force Vector / Arrow / Spring Pointer (Magnetic)',
  'Κεκλιμένο Επίπεδο με Σώμα (Προσομοίωση Δυνάμεων)': 'Inclined Plane with Block (Forces Sim)',
  'Διάγραμμα Ταλάντωσης / Κύματος (Άξονες + 2 Διακεκομμένες ±A)': 'Oscillation / Wave Graph (Axes + ±A Dashed)',
  'Αντικείμενα Θερμότητας & Εργαστηρίου': 'Heat & Lab Objects',
  'Καμινέτο Bunsen (Προσομοίωση Θερμότητας)': 'Bunsen Burner (Heat Sim)',
  'Τρίποδας Εργαστηρίου με Πυράντοχο Πλέγμα (Προσομοίωση Θερμότητας)': 'Lab Tripod with Wire Gauze (Heat Sim)',
  'Ποτήρι Ζέσεως (Προσομοίωση Θερμότητας)': 'Beaker (Heat Sim)',
  'Κωνική Φιάλη Erlenmeyer (Προσομοίωση Θερμότητας)': 'Erlenmeyer Flask (Heat Sim)',
  'Πλατιά Λεκάνη / Υδατόλουτρο (Προσομοίωση Θερμότητας)': 'Wide Basin / Water Bath (Heat Sim)',
  'Εργαστηριακό Θερμόμετρο 0–100°C (Προσομοίωση Θερμότητας)': 'Lab Thermometer 0–100°C (Heat Sim)',

  // === Lasso Selection SubBar & Alignment ===
  'Ζωντάνεμα': 'Animate',
  'Ζωντάνεμα: Άμεσο Ζωντανό Σκίτσο με Ήχο στην τεχνοτροπία σας!': 'Animate: Instant Live Sketch Playback with Sound!',
  '+ Αγαπημένα': '+ Favorites',
  '+Αγαπημένα': '+Favorites',
  'Αποθήκευση στα «Αγαπημένα» σχήματα': 'Save to "Favorite" shapes',
  'Αντίγραφο': 'Duplicate',
  'Αντιγραφή (Copy)': 'Copy',
  'Αποκοπή (Cut)': 'Cut',
  'Κείμενο μόνο': 'Text Only',
  'Ομαδοποίηση (Group)': 'Group',
  'Ένωση επιλεγμένων σε ενιαίο σύνολο': 'Combine selected items into one group',
  'Group (Ομαδοποίηση) — Συντόμευση: G / Γ': 'Group — Shortcut: G',
  'Ungroup (Διαχωρισμός ομάδας) — Συντόμευση: G / Γ': 'Ungroup — Shortcut: G',
  '2D → 3D Μετατροπή': '2D → 3D Extrude',
  'Μετατροπή 2D σχήματος σε 3D': 'Convert 2D shape to 3D',
  'Ενεργό 3D (κλικ για επιστροφή σε 2D)': '3D Active (click to return to 2D)',
  'Εξώθηση επιπέδου σχήματος σε 3D (π.χ. Κύλινδρος, Κύβος)': 'Extrude flat shape into 3D (e.g. Cylinder, Cube)',
  'Αριστερά': 'Left',
  'Δεξιά': 'Right',
  'Πάνω': 'Top',
  'Κάτω': 'Bottom',
  'Κέντρο X': 'Center X',
  'Κέντρο Y': 'Center Y',
  'Κέντρο X+Y': 'Center X+Y',
  'Στοίχιση Αριστερά': 'Align Left',
  'Στοίχιση Δεξιά': 'Align Right',
  'Στοίχιση Πάνω': 'Align Top',
  'Στοίχιση Κάτω': 'Align Bottom',
  'Ευθυγράμμιση αριστερών άκρων': 'Align left edges',
  'Ευθυγράμμιση δεξιών άκρων': 'Align right edges',
  'Ευθυγράμμιση επάνω άκρων': 'Align top edges',
  'Ευθυγράμμιση κάτω άκρων': 'Align bottom edges',
  'Οριζόντια στοίχιση στον ίδιο άξονα': 'Align horizontally on same axis',
  'Κατακόρυφη στοίχιση στην ίδια γραμμή': 'Align vertically on same line',
  'Ομόκεντρη ευθυγράμμιση σχημάτων': 'Concentric shape alignment',
  'Οριζόντιο Mirror': 'Flip Horizontal',
  'Κατακόρυφο Mirror': 'Flip Vertical',
  'Κατοπτρισμός Αριστερά ↔ Δεξιά': 'Flip Left ↔ Right',
  'Κατοπτρισμός Πάνω ↕ Κάτω': 'Flip Top ↕ Bottom',
  'Μπροστά (+1)': 'Bring Forward (+1)',
  'Πίσω (-1)': 'Send Backward (-1)',
  'Τέρμα Μπροστά': 'Bring to Front',
  'Τέρμα Πίσω': 'Send to Back',
  'Ανέβασμα κατά ένα επίπεδο': 'Move up one layer',
  'Κατέβασμα κατά ένα επίπεδο': 'Move down one layer',
  'Μεταφορά μπροστά από όλα τα αντικείμενα': 'Bring in front of all objects',
  'Μεταφορά πίσω από όλα τα αντικείμενα': 'Send behind all objects',
  '─── Συνεχής': '─── Solid',
  '- - - Διακεκομμένη': '- - - Dashed',
  '⬠ Πολύγωνο': '⬠ Polygon',
  'Λεπτή (6px)': 'Thin (6px)',
  'Κανονική (13px)': 'Normal (13px)',
  'Ευρεία (46px)': 'Wide (46px)',
  'Μικρή': 'Small',
  'Μεσαία': 'Medium',
  'Μεγάλη': 'Large',
  'Σε Αντιστάτη': 'To Resistor',
  'Σε Λαμπτήρα': 'To Light Bulb',
  'Σε Μπαταρία': 'To Battery',
  'Σε Πηγή': 'To Source',
  'Ανοιχτός (OFF)': 'Open (OFF)',
  'Κλειστός (ON)': 'Closed (ON)',
  'Επαναφορά εικόνας': 'Reset Image',
  'Διαγραφή εικόνας': 'Delete Image',
  '🖍️ Μόνο Μαρκαδόρος': '🖍️ Highlighter Only',

  // === Simulation Host & Control Panels ===
  'Προσομοίωση': 'Simulation',
  'Σύρε από εδώ για μετακίνηση του παραθύρου Προσομοίωσης': 'Drag here to move the Simulation panel',
  'Κυκλώματα': 'Circuits',
  'Ελατήρια': 'Springs',
  'Μηχανική': 'Mechanics',
  'Δυνάμεις': 'Forces',
  'Θερμότητα': 'Heat',
  'Άτομο': 'Atom',
  'Έναρξη Προσομοίωσης': 'Start Simulation',
  'Διακοπή Προσομοίωσης': 'Stop Simulation',
  'Ένωση': 'Align',
  'Ολοκλήρωση': 'Complete',
  'Αφαίρεση': 'Remove',
  'Λάσο': 'Lasso',
  'Διακόπτης: Ανοιχτός': 'Switch: Open',
  'Διακόπτης: Ανοιχτός (OFF)': 'Switch: Open (OFF)',
  'Διακόπτης: Κλειστός': 'Switch: Closed',
  'Διακόπτης: Κλειστός (ON)': 'Switch: Closed (ON)',
  'Σχήματα': 'Shapes',
  'Σύμβολα': 'Symbols',
  'Ηλεκτρόνια / Φορτία': 'Electrons / Charges',
  'Πραγματική φορά': 'Electron Flow',
  'Συμβατική Φορά': 'Conventional',
  'Σκούρος Σωλήνας Καλωδίων': 'Dark Wire Tube',
  'Κάνε κλικ στον διακόπτη ή πάτα εδώ για Άνοιγμα/Κλείσιμο': 'Click the switch or here to Open/Close',
  'Ευθυγραμμίζει αυτόματα τους οριζόντιους/κάθετους αγωγούς του ενεργού κυκλώματος':
    'Auto-aligns horizontal/vertical wires of the active circuit',
  'Προτείνει αυτόματη ολοκλήρωση του κυκλώματος με διακεκομμένη γραμμή, διακόπτη και 4 κόμβους ρύθμισης καλωδίων':
    'Suggests auto-completing the circuit with dashed wire, switch, and 4 adjustable nodes',
  'Αποδοχή του προτεινόμενου κυκλώματος': 'Accept suggested circuit',
  'Ακύρωση πρότασης ολοκλήρωσης': 'Cancel completion preview',

  // Springs
  '🌀 ΕΛΑΤΗΡΙΑ': '🌀 SPRINGS',
  'Νόμος Hooke': 'Hooke’s Law',
  '〰 Ταλάντωση (Α.Α.Τ.)': '〰 Oscillation (SHM)',
  '🌀 Σταθερά Ελατηρίου (k):': '🌀 Spring Constant (k):',
  '⚖ Μάζα Σώματος (m):': '⚖ Mass (m):',
  '▶ Έναρξη Αμείωτης Ταλάντωσης': '▶ Start Undamped Oscillation',
  '■ Διακοπή & Επαναφορά': '■ Stop & Reset',
  '❚❚ Παύση': '❚❚ Pause',
  '▶ Συνέχεια': '▶ Resume',
  'Καθαρισμός': 'Clear',
  'Από +A': 'From +A',
  'Από -A': 'From -A',
  'Από 0 (υ↑)': 'From 0 (v↑)',
  'Από 0 (υ↓)': 'From 0 (v↓)',
  'Φυσικό Μήκος (l₀)': 'Natural Length (l₀)',
  'Κλίμακα & Πλάτος (+A / -A)': 'Scale & Amplitude (+A / -A)',
  'Διανύσματα Δυνάμεων (W, Fελ, ΣF)': 'Force Vectors (W, Fs, ΣF)',
  'Θέση – Χρόνος x(t)': 'Position – Time x(t)',
  'Ταχύτητα – Χρόνος υ(t)': 'Velocity – Time v(t)',
  'Επιτάχυνση – Χρόνος α(t)': 'Acceleration – Time a(t)',
  'Ενέργεια – Χρόνος K, U(t)': 'Energy – Time K, U(t)',
  'Πίνακας Τιμών Fελ – Δl (στον καμβά)': 'F – Δl Data Table (on canvas)',
  'Διάγραμμα Fελ – Δl (στον καμβά)': 'F – Δl Graph (on canvas)',

  // Forces & Pendulum
  'Ανάλυση F': 'Resolve F',
  'Σύνθεση F₁+F₂': 'Add F₁+F₂',
  'Κεκλιμένο': 'Inclined Plane',
  'Εκκρεμές': 'Pendulum',
  'Μήκος Νήματος:': 'String Length:',
  'Πλάτος Ταλάντωσης:': 'Amplitude:',
  'Συνισταμένη (ΣF)': 'Net Force (ΣF)',
  'Τροχιά': 'Trajectory',
  'Υπολογισμοί': 'Calculations',
  'Χρονόμετρο': 'Stopwatch',
  '↺ Επαναφορά': '↺ Reset',
  '➕ Μετατροπή σε Σύνθεση': '➕ Switch to Composition',
  '➕ Σύνθεση Δυνάμεων (ΣF)': '➕ Force Composition (ΣF)',
  '📐 Ανάλυση Δύναμης (Fx, Fy)': '📐 Force Resolution (Fx, Fy)',

  // Gravity / Mechanics
  'Όρια Σελίδας': 'Page Bounds',
  'Αντίσταση Αέρα': 'Air Resistance',
  'Τριβή Επιφάνειας (μ)': 'Surface Friction (μ)',
  'Ελαστικές Κρούσεις': 'Elastic Collisions',
  'Διανύσματα': 'Vectors',
  'Διαγραμματα': 'Graphs',
  'Ταχύτητα': 'Velocity',
  'Δύναμη': 'Force',
  'Συνισταμένη ΣF': 'Net Force ΣF',
  'Μηχανική Ενέργεια': 'Mechanical Energy',
  'Τροχιά-Οδηγός': 'Guide Track',
  'Ορισμός ως Ακίνητο Δάπεδο': 'Pin as Static Floor',
  '📌 Δάπεδο': '📌 Floor',
  '🟢 Κινούμενο': '🟢 Moving',
  'Επίλεξε με Λάσο & Πάτα εδώ': 'Select with Lasso & Click here',
  'Επαναφορά στην αρχική θέση': 'Reset to initial position',
  '0 N (Ισορροπία)': '0 N (Equilibrium)',
  'OFF (Ελεύθερο)': 'OFF (Free)',
  'OFF (Ιδανικό)': 'OFF (Ideal)',
  'OFF (Κενό)': 'OFF (Vacuum)',
  'ON (Ιδανικό)': 'ON (Ideal)',

  // Heat
  'Θερμοκρασία Περιβάλλοντος': 'Ambient Temperature',
  'Εκκίνηση Θέρμανσης & Χρονομέτρου': 'Start Heating & Stopwatch',
  'Παύση Προσομοίωσης & Χρονομέτρου': 'Pause Simulation & Stopwatch',
  'Επαναφορά αρχικών θερμοκρασιών, χρόνου & χρονομέτρου': 'Reset temperatures, time & stopwatch',
  'Ελαιόλαδο': 'Olive Oil',
  '💡 Εργαστηριακός Οδηγός:': '💡 Lab Guide:',

  // Atoms
  '+ Νέο Άτομο': '+ New Atom',
  'Περιοδικός Πίνακας': 'Periodic Table',
  'Ομοιοπολικό': 'Covalent',
  'Ετεροπολικό': 'Ionic',
  'Όλες': 'All',
  'Μόνο εξωτ.': 'Valence only',
  'Αυτόματα (≤3)': 'Auto (≤3)',
  'Περιστροφή ζευγών e⁻ (2-2)': 'Rotate e⁻ pairs (2-2)',
  'Χρωματικό νέφος φορτίου (δ⁻ / δ⁺)': 'Charge density cloud (δ⁻ / δ⁺)',
  'Αριθμοί Οξείδωσης (Α.Ο.)': 'Oxidation Numbers',
  'Αριθμοί Οξείδωσης (Α.Ο.): Εμφανείς ✓': 'Oxidation Numbers: Visible ✓',
  'Εμφάνιση Αντίδρασης από τα Άτομα': 'Show Reaction from Atoms',
  'Απόκρυψη Εξίσωσης Αντίδρασης': 'Hide Reaction Equation',
  'Εμφάνιση 3D Μορίου & Νέφους Φορτίου (δ⁺/δ⁻)': 'Show 3D Molecule & Charge Cloud (δ⁺/δ⁻)',
  'Απόκρυψη 3D Μορίου & Νέφους Φορτίου': 'Hide 3D Molecule & Charge Cloud',
  'Εμφάνιση Δομής Ατόμων κάτω από την Αντίδραση': 'Show Atomic Structure under Reaction',
  'Απόκρυψη Δομής Ατόμων κάτω από την Αντίδραση': 'Hide Atomic Structure under Reaction',

  // Layers
  'Απόκρυψη Layer': 'Hide Layer',
  'Εμφάνιση Layer': 'Show Layer',
  'Κλείδωμα Layer': 'Lock Layer',
  'Ξεκλείδωμα Layer': 'Unlock Layer',
  'Κλείσιμο παραθύρου Layers': 'Close Layers panel',
  'Κλικ για μετονομασία του Layer': 'Click to rename Layer',
  'Διαγραφή Layer (σβήνει το Layer και ό,τι περιέχει!)': 'Delete Layer (deletes Layer and all its contents!)',
  'Εκκίνηση αποθηκευμένου Live αυτού του Layer': 'Start saved Live animation on this Layer',
  'Παύση Live αυτού του Layer': 'Pause Live animation on this Layer',
  'Σύρετε από εδώ για να μετακινήσετε το παράθυρο των Layers': 'Drag here to move Layers panel',
  'Σύρε πάνω/κάτω (Πάνω = Μπροστά)': 'Drag up/down (Top = Front)',
  'Σύρε πάνω/κάτω για αλλαγή σειράς του Layer (ή κάνε κλικ στο όνομα για μετονομασία)':
    'Drag up/down to reorder Layer (or click name to rename)',
  'Layers (Επίπεδα Σελίδας)': 'Page Layers',
  'Σχήμα Άσκησης': 'Exercise Diagram',
  'Πράξεις & Λύση': 'Work & Solution',

  // === Rich Hover Tooltip SVG Samples ===
  'Φυσική': 'Physics',
  'Αβγ': 'Abc',

  // === Library & Header Missing Strings ===
  'Οργάνωσε τις σημειώσεις και τους φακέλους σου (σύρε οποιαδήποτε σημείωση μέσα σε φάκελο)':
    'Organize your notes and folders (drag any note into a folder)',
  'Λήψη': 'Download',
  'Βιβλιοθήκη — Επιστροφή στην Αρχική Βιβλιοθήκη': 'Library — Return to Home Library',
  'Επόμενη Σελίδα': 'Next Page',
  'Προηγούμενη Σελίδα': 'Previous Page',
  'Μεγέθυνση (Zoom In — ή Cmd + / Ctrl +)': 'Zoom In (Cmd + / Ctrl +)',
  'Σμίκρυνση (Zoom Out — ή Cmd - / Ctrl -)': 'Zoom Out (Cmd - / Ctrl -)',
  'Εναλλαγή Προσαρμογής Πλάτους (Fit Width) / Ολόκληρης Σελίδας (Fit Full Page)':
    'Toggle Fit Width / Fit Full Page',
  'Πάτησε για Προβολή Μικρογραφιών Σελίδων (Grid View)': 'Click for Page Thumbnails Grid View',
  'Προβολή Πολλών Σελίδων Δίπλα-Δίπλα (μεταβαίνει σταδιακά σε 1 ↔ 2 ↔ 3 ↔ 4 ↔ 5+ σελίδες ανά γραμμή ανάλογα με το Zoom!)':
    'Multi-page Side-by-Side View (automatically adjusts columns based on Zoom)',
  'Νέα Σημείωση σε νέα καρτέλα (Ctrl+T / Alt+T / Cmd+T)': 'New Note in new tab (Ctrl+T / Cmd+T)',
  'Κλείσιμο καρτέλας εγγράφου (X / Χ ή Ctrl+W / Alt+W / Cmd+W)': 'Close note tab (X or Ctrl+W / Cmd+W)',
  'Undo (ή Tap με 2 δάχτυλα)': 'Undo (or 2-finger tap)',
  'Redo (ή Tap με 3 δάχτυλα)': 'Redo (or 3-finger tap)',
  'Logout (Αποσύνδεση)': 'Sign Out',
  'Εγγραφή / Σύνδεση': 'Sign Up / Sign In',
  'Σύνδεση ή Εγγραφή για μόνιμη αποθήκευση στο Cloud': 'Sign In or Sign Up for permanent Cloud sync',
  'Προβολή Μαθητή (Live PDF): Δες ακριβώς ό,τι βλέπει ο μαθητής & πάρε το Link διαμοιρασμού (?live=...)':
    'Student View (Live PDF): Preview what students see & copy share link (?live=...)',
  'Ρυθμίσεις Χαρτιού, Προσανατολισμού (Portrait/Landscape) & Apple Pencil':
    'Paper, Orientation (Portrait/Landscape) & Apple Pencil Settings',
  'Live (Προβολή 16:9)': 'Live (16:9 TV View)',
  '«Live (Προβολή 16:9)»': '"Live (16:9 TV View)"',
  'Διακοπή Μετάδοσης TV': 'Stop TV Broadcast',
  'Ζωντανή Προβολή 16:9 στον Διαδραστικό Πίνακα (PLUS & ULTRA)':
    'Live 16:9 Broadcast to Interactive Whiteboard (PLUS & ULTRA)',
  'Διαθέσιμο στα πλάνα PLUS & ULTRA': 'Available on PLUS & ULTRA plans',
  'Άνοιγμα στο Drive': 'Open in Drive',
  'Άνοιγμα του συγχρονισμένου PDF στο Google Drive': 'Open synced PDF in Google Drive',
  'Λογαριασμός Google Drive:': 'Google Drive Account:',
  'Φάκελος Προορισμού Google Drive:': 'Google Drive Destination Folder:',
  'Αλλαγή ή ανανέωση λογαριασμού Google Drive': 'Switch or refresh Google Drive account',
  'Διαδρομή φακέλου στο Google Drive (ή επικόλληση Link φακέλου Drive)':
    'Google Drive folder path (or paste Drive folder link)',
  '⚡ Μόνιμη Αθόρυβη Σύνδεση (1 φορά — χωρίς παράθυρα)': '⚡ Silent Persistent Connect (1-time setup)',

  // === TextFormatSubBar & Lasso / Page Controls ===
  'B Έντονα': 'B Bold',
  'Έντονα': 'Bold',
  'S Σκιά': 'S Shadow',
  'Σκιά': 'Shadow',
  'Πίσω': 'Back',
  'Μπροστά': 'Front',
  '+ Πριν': '+ Before',
  'Διαγραφή αυτής της σελίδας': 'Delete this page',
  'Διαγραφή κόμβου': 'Delete node',
  'Διπλασιασμός αυτής της σελίδας': 'Duplicate this page',
  'Περιστροφή Σελίδας 90° Αριστερά (-90°)': 'Rotate Page 90° Left (-90°)',
  'Περιστροφή Σελίδας 90° Δεξιά (+90°)': 'Rotate Page 90° Right (+90°)',
  'Προσθήκη νέας σελίδας ΠΡΙΝ από αυτή τη σελίδα': 'Add new page BEFORE this page',
  'Προσθήκη νέας σελίδας μετά από αυτή τη σελίδα': 'Add new page after this page',
  'Σύρε (ή 3-finger drag) για αλλαγή σειράς σελίδας': 'Drag (or 3-finger drag) to reorder page',
  'Σύρε πάνω-κάτω για αστραπιαία μετάβαση σε οποιαδήποτε σελίδα (1 έως 170+)':
    'Drag up/down to jump instantly to any page',
  'Άμεση δημιουργία αντιγράφου λίγο πιο κάτω και λίγο πιο δεξιά': 'Instantly duplicate slightly offset',
  'Άνοιγμα / Κλείσιμο Διακόπτη Κυκλώματος': 'Open / Close Circuit Switch',
  'Ένωση των επιλεγμένων διακριτών ευθειών στο πιο κοντινό κλειστό Πολύγωνο':
    'Join selected lines into the nearest closed Polygon',
  'Αποθήκευση της επιλογής στα «Αγαπημένα» (διαθέσιμο παντού με Drag & Drop)':
    'Save selection to "Favorites" (available everywhere via Drag & Drop)',
  'Διατήρηση μόνο των επιλεγμένων κειμένων για επεξεργασία': 'Keep only selected text objects',
  'Εναλλαγή Συνεχούς (───) / Διακεκομμένης (- - -) γραμμής για την επιλεγμένη καμπύλη':
    'Toggle Solid (───) / Dashed (- - -) line style',
  'Επαναφορά στις πραγματικές αρχικές αναλογίες (Aspect Ratio) της εικόνας':
    'Reset image to its original Aspect Ratio',
  'Μετατροπή Μπαταρίας ↔ Πηγής Τάσης και Λαμπτήρα ↔ Αντιστάτη με 1 κλικ!':
    'Convert Battery ↔ Voltage Source and Bulb ↔ Resistor with 1 click!',
  'Εγγενές Στρώσιμο Ελληνικού Χειρογράφου & Συμβόλων (=, κλάσματα)':
    'Native Handwriting & Symbol Straightening (=, fractions)',
  'Ενεργός Κόφτης για PDF / Εικόνες: Γρήγορη ανάγνωση, υπογράμμιση και αυτόματο πλαίσιο/κύκλος':
    'Lightweight PDF/Image Mode: Fast reading, highlighting & auto-shapes',
  'Επιστροφή στα εργαλεία σχεδίασης και επεξεργασίας': 'Return to drawing & editing tools',

  // === PageSettingsModal ===
  'Ρυθμίσεις Σελίδας & Apple Pencil': 'Page & Apple Pencil Settings',
  'Προσανατολισμός & Περιστροφή Σελίδας:': 'Page Orientation & Rotation:',
  'Κάθετη (Portrait)': 'Portrait',
  'Κάθετη Διάταξη Σελίδας (Portrait)': 'Portrait Page Layout',
  'Οριζόντια (Landscape)': 'Landscape',
  'Οριζόντια Διάταξη Σελίδας (Landscape)': 'Landscape Page Layout',
  'Περιστροφή -90° Αριστερά': 'Rotate -90° Left',
  'Περιστροφή +90° Δεξιά': 'Rotate +90° Right',
  'Χρώμα & Πρότυπο Χαρτιού (Paper Color & Template):': 'Paper Color & Template:',
  'Λευκό → Απαλό Γκρι': 'White → Soft Gray',
  'Μπεζ Ανοιχτό → Vintage (ήπιοι τόνοι)': 'Light Cream → Vintage (soft tones)',
  'Κρεμ Ανοιχτό': 'Light Cream',
  'Σκούρο Χαρτί': 'Dark Paper',
  'Τετραγων.': 'Grid',
  'Γραμμές': 'Ruled',
  'Τελείες': 'Dotted',
  'Κενό': 'Blank',
  'Hold-to-Snap (Αυτόματο σχήμα σε 0.3s)': 'Hold-to-Snap (Auto-shape in 0.3s)',
  'Scribble-to-Erase (Μουτζούρωμα για σβήσιμο)': 'Scribble-to-Erase',
  'Double-Tap σε Κενό (Μολύβι ↔ Σβήστρα)': 'Double-Tap Empty Space (Pen ↔ Eraser)',
  'Συντομεύσεις Πληκτρολογίου (EN / GR):': 'Keyboard Shortcuts:',
  'Χειρονομίες Apple Pencil & Καμβά:': 'Apple Pencil & Canvas Gestures:',
  'Pen (Μολύβι)': 'Pen',
  'Erase (Σβήστρα)': 'Eraser',
  'Objects (Σχήματα)': 'Shapes',
  'Arrow (Βελάκι)': 'Arrow',
  'Battery (Μπαταρία)': 'Battery',
  'Spring (Ελατήριο)': 'Spring',
  'Laser (Κόκκινο Laser)': 'Red Laser',
  'Fill (Γέμισμα)': 'Fill',
  'Select (Λάσο)': 'Lasso Select',
  'Crop (Ξάκρισμα)': 'Crop',
  'Nodes (Κόμβοι)': 'Edit Nodes',
  'Images (Συλλογή)': 'Image Library',
  'Ruler (Χάρακας)': 'Ruler',
  'Highlight (Υπογραμμιστής)': 'Highlighter',
  'Text (Κείμενο)': 'Text',
  'Group (2+ Επιλ.)': 'Group (2+ Sel.)',
  'Μαύρο (Black)': 'Black',
  'Κόκκινο (Red)': 'Red',
  'Πράσινο (Green)': 'Green',
  'Μπλε (Ciel)': 'Blue',
  'Close (Κλείσιμο Αρχείου)': 'Close Tab',
  'Escape (Κλείσιμο)': 'Escape (Close)',
  'Μολύβι ↔ Σβήστρα': 'Pen ↔ Eraser',
  '2× Κενό': '2× Empty',
  'Βέλος σε Γραμμή': 'Arrow on Line',
  '2× Άκρο': '2× Tip',
  'Μέτρηση Γωνίας': 'Measure Angle',
  '2× Κορυφή': '2× Vertex',
  'Αυτόματο Σχήμα': 'Auto-Shape',
  'Κράτημα': 'Hold',

  // === MathLatexModal ===
  'Μετατροπή σε LaTeX & Offline CAS Solver': 'LaTeX Editor & Offline CAS Solver',
  'Μετατροπή σε LaTeX &amp; Offline CAS Solver': 'LaTeX Editor & Offline CAS Solver',
  'Επίλυση Εξίσωσης Φυσικής / Μαθηματικών (100% Εγγενώς & Offline CAS):':
    'Physics / Math Equation Solver (100% Native & Offline CAS):',
  'Λύσε': 'Solve',
  'Κώδικας LaTeX (πατήστε Enter για νέα σειρά εξίσωσης):': 'LaTeX Code (press Enter for a new line):',
  '↵ Χωρισμός σε 2 σειρές': '↵ Split into 2 lines',
  'Αυτόματος χωρισμός μεγάλης συνεπαγωγής σε 2 σειρές': 'Auto-split long implication into 2 lines',
  'Γράψτε μία εξίσωση ανά σειρά (πατήστε Enter για νέα σειρά)...': 'Type one equation per line (press Enter for new line)...',
  'π.χ. 15 * t = 90 ή 20 * 3600 / 1000': 'e.g. 15 * t = 90 or 20 * 3600 / 1000',
  '⌨️ Βασική κωδικοποίηση LaTeX:': '⌨️ Quick LaTeX Snippets:',
  'Βασική κωδικοποίηση LaTeX:': 'Quick LaTeX Snippets:',
  '(Πατήστε για αυτόματη εισαγωγή)': '(Click to insert)',
  'Κλάσμα': 'Fraction',
  'Κλάσμα:': 'Fraction:',
  'Δείκτης': 'Subscript',
  'Εκθέτης': 'Superscript',
  'Δείκτης / Εκθέτης:': 'Subscript / Superscript:',
  'Συνεπάγεται': 'Implies',
  'Συνεπάγεται & Βέλος:': 'Implies & Arrow:',
  'Συνεπάγεται &amp; Βέλος:': 'Implies & Arrow:',
  'Βέλος': 'Arrow',
  'Επί': 'Times',
  'Πολλαπλασιασμός:': 'Multiplication:',
  'Δέλτα': 'Delta',
  'Ρίζα': 'Root',
  'Συν/Πλην': 'Plus/Minus',
  'Μονάδα': 'Unit',
  'Μονάδες μέτρησης:': 'Units:',
  'Νέα σειρά:': 'New line:',
  'Πατήστε': 'Press',
  'για ξεχωριστές γραμμές': 'for separate lines',
  '💡 Πώς γράφουμε σε LaTeX:': '💡 How to write in LaTeX:',
  'Εισαγωγή + Διάγραμμα δίπλα': 'Insert + Graph Beside',
  '+ Εισαγωγή Εξίσωσης στη Σελίδα': '+ Insert Equation on Page',

  // === ShapeLibraryPanel ===
  'Σύρε τον τίτλο για μετακίνηση • Πάτα σε εικόνα για εισαγωγή': 'Drag title to move • Click any item to insert',
  'Σύρε από εδώ για μετακίνηση του παραθύρου': 'Drag here to move window',
  'Κλείσιμο Συλλογής Εικόνων': 'Close Image Library',
  'Αναζήτηση σε όλα (π.χ. φορτίο, βάρκα, τροφή, κύτταρο, βέλος)...': 'Search all (e.g. charge, boat, cell, arrow)...',
  'Αναζήτηση (π.χ. κύτταρο, δύναμη, φορτίο, τροφή, χάρτης)...': 'Search (e.g. cell, force, charge, map)...',
  'Αναζήτηση στα αγαπημένα (όνομα ή #tag)...': 'Search favorites (name or #tag)...',
  'Τα Αγαπημένα είναι κενά': 'Favorites is empty',
  'Φόρτωση Βιβλιοθήκης...': 'Loading Library...',
  'Καθαρισμός αναζήτησης': 'Clear search',
  'Εμφάνιση όλων των Premium εικονιδίων': 'Show all Premium icons',
  'Αφαίρεση από τα Αγαπημένα': 'Remove from Favorites',
  'Διαγραφή αυτού του σχήματος από τη Βιβλιοθήκη': 'Delete this shape from Library',
  'Επεξεργασία ονόματος & tags': 'Edit name & tags',
  'Μετονομασία & επεξεργασία tags': 'Rename & edit tags',
  'Κλείσιμο επεξεργασίας': 'Close editor',
  'Επαναφορά στο προεπιλεγμένο χρώμα μαρκαδόρου': 'Reset to default highlight color',
  'Σύρε πάνω/κάτω για αλλαγή ύψους (αποθηκεύεται ανά συσκευή) • Διπλό κλικ για επαναφορά':
    'Drag up/down to resize height • Double-click to reset',
  '«+ Αγαπημένα»': '"+ Favorites"',
  'για να είναι διαθέσιμα παντού με Drag & Drop!': 'to make them available everywhere via Drag & Drop!',
  'π.χ. Ελατήριο με μάζα, Κύκλωμα...': 'e.g. Spring with mass, Circuit...',
  'π.χ. φυσική, ταλάντωση, ελατήριο...': 'e.g. physics, oscillation, spring...',

  // === Simulations — Complete Multi-Fragment Lab Guides & Controls ===
  'Ενεργό Ελατήριο:': 'Active Spring:',
  'ΕΝΕΡΓΟ ΕΛΑΤΗΡΙΟ:': 'ACTIVE SPRING:',
  'Ενεργό Κύκλωμα:': 'Active Circuit:',
  'ΕΝΕΡΓΟ ΚΥΚΛΩΜΑ:': 'ACTIVE CIRCUIT:',
  'Ενεργή Δύναμη:': 'Active Force:',
  'Ενεργό Άτομο:': 'Active Atom:',
  'όλα τα στοιχεία & τις γραμμές του κυκλώματος και πατήστε': 'all circuit components & wires and click',
  'στο χαρτί όλα τα αντικείμενα του συστήματος (ταβάνι/πάτωμα, ελατήριο, σώμα) και πατήστε':
    'on canvas all system objects (ceiling/floor, spring, mass) and click',
  'Επιλέξτε στο χαρτί τα στοιχεία και τις γραμμές του κυκλώματος και πατήστε εδώ για δημιουργία νέου κυκλώματος':
    'Select the circuit elements and wires on canvas and click here to create a new circuit',
  'Μετατρέπει τις Μπαταρίες σε Πηγές Τάσης και τους Λαμπτήρες & τη Φτερωτή σε Αντιστάτες στο ενεργό κύκλωμα':
    'Converts Batteries to Voltage Sources and Bulbs/Motors to Resistors in the active circuit',
  'Μετατρέπει τις Πηγές σε Μπαταρίες και τους Αντιστάτες σε Λαμπτήρες/Φτερωτή στο ενεργό κύκλωμα':
    'Converts Sources to Batteries and Resistors to Bulbs/Motors in the active circuit',
  'Διακοπή ταλάντωσης και καθαρισμός διαγραμμάτων': 'Stop oscillation and clear graphs',
  'Επαναφέρει τα διαγράμματα δίπλα στο ελατήριο': 'Restores graphs next to the spring',
  'Επιλέξτε στο χαρτί όλα τα αντικείμενα του ελατηρίου (στήριγμα, ελατήριο, σώμα) και πατήστε για δημιουργία νέας προσομοίωσης':
    'Select all spring objects on canvas (support, spring, mass) and click to create a new simulation',
  'Καθαρισμός των καμπυλών στα διαγράμματα': 'Clear curves on graphs',
  'Καθαρισμός των καμπυλών στα διαγράμματα x(t), υ(t), α(t)': 'Clear curves on x(t), v(t), a(t) graphs',
  'Μελέτη Απλής Αρμονικής Ταλάντωσης με κλίμακα θέσης (+A / 0 / -A), πλάτος και διαγράμματα x(t), υ(t), α(t)':
    'Study Simple Harmonic Motion with position scale (+A / 0 / -A), amplitude & x(t), v(t), a(t) graphs',
  'Μελέτη Ελαστικής Παραμόρφωσης & Νόμου του Hooke (Fελ = k·Δl) με χάρακα, πίνακα τιμών και διάγραμμα Fελ–Δl':
    'Study Elastic Deformation & Hooke’s Law (F = k·Δl) with ruler, data table & F–Δl graph',
  'Εμφάνιση / Απόκρυψη ψηφιακού χρονομέτρου για το εκκρεμές': 'Show / Hide digital stopwatch for the pendulum',
  'Επιλέξτε όλα τα σχετικά αντικείμενα/γραμμές στο χαρτί με το Λάσο και πατήστε για δημιουργία προσομοίωσης':
    'Select all relevant objects/lines on canvas with Lasso and click to create simulation',
  'πράσινη λαβή': 'green handle',
  'στην κορυφή του κεκλιμένου (0°–90°) για αλλαγή γωνίας θ.': 'at the top of the incline (0°–90°) to change angle θ.',
  'Επιλέξτε με το Λάσο στο χαρτί το διάνυσμα δύναμης και πατήστε «+ Νέα Δύναμη».':
    'Select the force vector on canvas with Lasso and click "+ New Force".',
  'Επιλέξτε με το Λάσο στο χαρτί τα 2 διανύσματα δυνάμεων και πατήστε «+ Νέες Δυνάμεις».':
    'Select the 2 force vectors on canvas with Lasso and click "+ New Forces".',
  'Επιλέξτε με το Λάσο στο χαρτί το κεκλιμένο επίπεδο (με ή χωρίς σώμα) και πατήστε «+ Νέο Κεκλιμένο».':
    'Select the inclined plane (with or without block) with Lasso and click "+ New Incline".',
  'Επιλέξτε με το Λάσο στο χαρτί το ταβάνι, το νήμα και το σφαιρίδιο και πατήστε «+ Νέο Εκκρεμές».':
    'Select the ceiling, string, and bob with Lasso and click "+ New Pendulum".',

  // Gravity info box fragments
  'Επίλεξε με το': 'Select with',
  'μόνο το σώμα και το δάπεδο/καμπύλη που θέλεις να μελετήσεις και πάτα':
    'only the body and floor/curve you want to study and click',
  '«Φόρτωση από Λάσο»': '"Load from Lasso"',
  '(ή απευθείας': '(or directly',
  '(Νήμα)': '(String)',
  'Ανώτερο Επίπεδο': 'Upper Level',
  'Καθαρισμός ενεργής σκηνής Μηχανικής': 'Clear active Mechanics scene',
  'Καρφίτσωμα επιλεγμένου σχήματος ως ακίνητο δάπεδο/τροχιά (π.χ. εξωτερικός κύκλος, τεταρτοκύκλιο)':
    'Pin selected shape as static floor/track (e.g. outer circle, quarter arc)',
  'Κλικ για επεξεργασία αρχικής ταχύτητας u₀': 'Click to edit initial velocity u₀',
  'Μηδενισμός δύναμης': 'Reset force to zero',
  'Το (0,0) είναι η αρχική θέση του σώματος (μετατόπιση Δx, Δy)':
    '(0,0) is the body’s initial position (displacement Δx, Δy)',
  'Το (0,0) είναι στο αριστερότερο και κατώτερο σημείο της τροχιάς (x ≥ 0, y = ύψος ≥ 0)':
    '(0,0) is at the bottom-left of the track (x ≥ 0, y = height ≥ 0)',
  'Φόρτωση μόνο των σχημάτων που έχεις επιλέξει με το Λάσο': 'Load only the shapes selected with Lasso',

  // Heat Lab Guide fragments
  'Η': 'The',
  'δρα ως σταθερή δεξαμενή θερμότητας: ζεστά δοχεία (π.χ. 50°C) ψύχονται αργά προς τη θερμοκρασία του χώρου (Νόμος Ψύξης Νεύτωνα), ενώ κρύα θερμαίνονται.':
    'acts as a constant thermal reservoir: hot containers (e.g. 50°C) cool slowly toward room temperature (Newton’s Law of Cooling), while cold ones warm up.',
  'Κάνε κλικ στο αχνό μολυβάκι (': 'Click the faint pencil (',
  ') δίπλα σε κάθε δοχείο για επιλογή υγρού, όγκου και αρχικής θερμοκρασίας.':
    ') next to each container to choose liquid, volume, and initial temperature.',
  'Κάνε κλικ στη σταγόνα (': 'Click the droplet (',
  ') ή στο γράφημα (': ') or graph (',
  ') δίπλα στο δοχείο για άμεσο γέμισμα ή δυναμικό διάγραμμα.':
    ') next to the container to fill immediately or open a live graph.',
  'Κάνε κλικ στη φλόγα (': 'Click the flame (',
  ') δίπλα στο καμινέτο για άναμμα ή σβήσιμο.': ') next to the burner to turn the flame on or off.',
  'Το': 'The',
  '(c = 2.0 J/g°C) θερμαίνεται': '(c = 2.0 J/g°C) heats up',
  'διπλάσια γρήγορα': 'twice as fast',
  'από το νερό!': 'as water!',
  'Σύρε το ποτήρι μέσα στην': 'Drag the beaker into the',
  'πλατιά λεκάνη': 'wide basin',
  'για παρατήρηση Θερμικής Ισορροπίας με 2 δυναμικές καμπύλες.':
    'to observe Thermal Equilibrium with 2 live curves.',
  'Αναγνωρίζει το επιλεγμένο σκίτσο (καμινέτο, τρίποδας, ποτήρι, θερμόμετρο) και το μετατρέπει σε διαδραστικό αντικείμενο θερμότητας':
    'Recognizes the selected sketch (burner, tripod, beaker, thermometer) and converts it into an interactive heat object',
  'Εμφάνιση / Απόκρυψη ψηφιακού χρονομέτρου (ίδιο με το εκκρεμές)': 'Show / Hide digital stopwatch',

  // Atom panel fragments
  'Επιλέξτε με το Λάσο το σχέδιο ατόμου (πυρήνα & τροχιές) στο χαρτί και πατήστε για δημιουργία νέας προσομοίωσης':
    'Select the atom sketch (nucleus & shells) on canvas with Lasso and click to create a new simulation',
  'Προσθήκη νέου ατόμου δίπλα στο υπάρχον για χημικό δεσμό': 'Add a new atom next to the current one to form a bond',
  'Αφαίρεση αυτού του ατόμου': 'Remove this atom',
  'εξωτερικό ηλεκτρόνιο': 'valence electron',
  'σε διπλανό άτομο για': 'to a neighboring atom for',
  'δεσμό.': 'bond.',
  'και πάτα': 'and click',
  ', ή επίλεξε στοιχείο από τον Περιοδικό Πίνακα!': ', or pick an element from the Periodic Table!',
  'ή': 'or',

  // Landing Page small fragments
  'απευθείας στη δική της ξεχωριστή ζώνη παρουσίασης!': 'directly to its dedicated showcase section!',
  'μικρές κάρτες ενοτήτων': 'compact section cards',
  'ομαλή κύλιση (smooth scroll)': 'smooth scroll',
  'παρακάτω για': 'below for',
  '↔ Άκρο': '↔ End',
  '↕ Κορυφή': '↕ Peak',
  'μόνο αριστερά/δεξιά, ή σχεδίασε ασυμπτωτική': 'left/right only, or draw an asymptotic',
  'μόνο πάνω/κάτω για το πλάτος και το': 'up/down only for amplitude and',
  'για να είναι διαθέσιμα παντού με Drag &amp; Drop!': 'to make them available everywhere via Drag & Drop!',
  'και': 'and',
  'και πατήστε': 'and click',
  'μέσα στον φάκελο του GoodNotes σου, χωρίς να διαγράφεται τίποτα.': 'inside your GoodNotes folder without deleting anything.',
  'με το Google Drive διατίθεται αποκλειστικά στα πλάνα': 'with Google Drive is available exclusively on plans',
};

export const EN_UI_DICT: Readonly<Record<string, string>> = {
  ...EN_CORE_AND_MODALS,
  ...EN_EDITOR_AND_SIMS,
  ...EN_CHEMISTRY_AND_ELEMENTS,
  ...EN_TEACHER_PORTAL,
  ...EN_BASE_DICT,
};

function translateSimInstanceToken(name: string): string {
  return name
    .replace(/^κύκλωμα(\d+)$/i, 'circuit$1')
    .replace(/^ελατήριο(\d+)$/i, 'spring$1')
    .replace(/^δύναμη(\d+)$/i, 'force$1')
    .replace(/^δυνάμεις(\d+)$/i, 'forces$1')
    .replace(/^κεκλιμένο(\d+)$/i, 'incline$1')
    .replace(/^εκκρεμές(\d+)$/i, 'pendulum$1')
    .replace(/^θερμότητα(\d+)$/i, 'heat$1')
    .replace(/^άτομο(\d+)$/i, 'atom$1');
}

/**
 * Pattern-based translator for dynamic Greek labels containing numbers/counters.
 */
export function translatePatternToEn(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // Dynamic section headers: "ΦΑΚΕΛΟΙ (4)", "ΑΡΧΕΙΑ (12)", "ΣΗΜΕΙΩΣΕΙΣ (6)"
  let m = s.match(/^ΦΑΚΕΛΟΙ\s*\((\d+)\)$/);
  if (m) return `FOLDERS (${m[1]})`;
  m = s.match(/^ΑΡΧΕΙΑ\s*\((\d+)\)$/);
  if (m) return `FILES (${m[1]})`;
  m = s.match(/^ΣΗΜΕΙΩΣΕΙΣ\s*\((\d+)\)$/);
  if (m) return `NOTES (${m[1]})`;
  m = s.match(/^ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ\s*\((\d+)\)$/);
  if (m) return `RECENTLY OPENED (${m[1]})`;

  // File/folder/subfolder count summaries:
  // "5 υποφάκελοι •", "1 υποφάκελος •", "5 υποφάκελοι • 57 αρχεία (4.01 MB)", "10 αρχεία (1.82 MB)"
  m = s.match(/^(\d+)\s+υποφάκελο[ις](\s*[•&·]\s*)?$/);
  if (m) {
    const n = Number(m[1]);
    return `${n} ${n === 1 ? 'subfolder' : 'subfolders'}${m[2] || ''}`;
  }
  m = s.match(/^(\d+)\s+υποφάκελο[ις]\s*([•&·])\s*(\d+)\s+(?:αρχεί[αο]|files?)(\s*\([^)]+\))?$/);
  if (m) {
    const ns = Number(m[1]);
    const nf = Number(m[3]);
    return `${ns} ${ns === 1 ? 'subfolder' : 'subfolders'} ${m[2]} ${nf} ${nf === 1 ? 'file' : 'files'}${m[4] || ''}`;
  }
  m = s.match(/^(\d+)\s+αρχεί[αο](\s*\([^)]+\))?$/);
  if (m) {
    const n = Number(m[1]);
    return `${n} ${n === 1 ? 'file' : 'files'}${m[2] || ''}`;
  }
  m = s.match(/^(\d+)\s*\/\s*(\d+)\s+αρχεί[αο](\s*\([^)]+\))?$/);
  if (m) return `${m[1]} / ${m[2]} files${m[3] || ''}`;

  // Relative dates on Recently Opened cards: "Σήμερα · 14:30", "Χθες · 19:05"
  m = s.match(/^Σήμερα\s*·\s*(.+)$/);
  if (m) return `Today · ${m[1]}`;
  m = s.match(/^Χθες\s*·\s*(.+)$/);
  if (m) return `Yesterday · ${m[1]}`;

  // Pages, strokes, images, texts, simulations, sketches counts:
  m = s.match(/^(\d+(?:\s*\/\s*\d+)?)\s+σελίδ(?:α|ες)(\s*\([^)]+\))?$/);
  if (m) {
    const isOne = m[1].trim() === '1';
    const suffix = (m[2] || '').replace('Επισκέπτης', 'Guest');
    return `${m[1]} ${isOne ? 'page' : 'pages'}${suffix}`;
  }
  m = s.match(/^(\d+)\s+σελ\.?$/);
  if (m) return `${m[1]} p.`;
  m = s.match(/^(\d+)\s+εικόν(?:α|ες)$/);
  if (m) return `${m[1]} ${Number(m[1]) === 1 ? 'image' : 'images'}`;
  m = s.match(/^(\d+)\s+σκίτσ(?:ο|α)$/);
  if (m) return `${m[1]} ${Number(m[1]) === 1 ? 'sketch' : 'sketches'}`;
  m = s.match(/^(\d+)\s+γραμμ(?:ή|ές)$/);
  if (m) return `${m[1]} ${Number(m[1]) === 1 ? 'stroke' : 'strokes'}`;
  m = s.match(/^(\d+)\s+κείμεν(?:ο|α)$/);
  if (m) return `${m[1]} ${Number(m[1]) === 1 ? 'text box' : 'text boxes'}`;
  m = s.match(/^(\d+)\s+προσομοίωσ(?:η|εις)$/);
  if (m) return `${m[1]} ${Number(m[1]) === 1 ? 'simulation' : 'simulations'}`;

  // AI Quota & Plan counters:
  m = s.match(/^(\d+\s*\/\s*\d+)\s+κλήσεις σήμερα$/);
  if (m) return `${m[1]} calls today`;
  m = s.match(/^(\d+\s*\/\s*\d+)\s+κλήσεις αυτή την εβδομάδα$/);
  if (m) return `${m[1]} calls this week`;
  m = s.match(/^(\S+)\/ημέρα ή (\S+)\/εβδομάδα$/);
  if (m) return `${m[1]}/day or ${m[2]}/week`;
  m = s.match(/^(\d+)\s+MB\s*\(Επισκέπτης\)$/);
  if (m) return `${m[1]} MB (Guest)`;
  m = s.match(/^🔗?\s*Group\s*\((\d+)\s+αντικείμεν[αο]\)$/);
  if (m) return `🔗 Group (${m[1]} ${Number(m[1]) === 1 ? 'item' : 'items'})`;

  // Chemical bond counters in Atom simulation:
  m = s.match(/^(\d+)\s+Απλοί Ομοιοπολικοί Δεσμοί\s*\((\d+)\s+κοινά ζεύγη e⁻\)$/);
  if (m) return `${m[1]} Single Covalent Bonds (${m[2]} shared e⁻ pairs)`;
  m = s.match(/^(\d+)\s+Διπλοί Ομοιοπολικοί Δεσμοί\s*\((\d+)\s+κοινά ζεύγη e⁻\)$/);
  if (m) return `${m[1]} Double Covalent Bonds (${m[2]} shared e⁻ pairs)`;
  m = s.match(/^(\d+)\s+Ετεροπολικοί Δεσμοί$/);
  if (m) return `${m[1]} Ionic Bonds`;

  // Page indicator: "Σελίδα 2 / 5" or "Σελίδα 2"
  m = s.match(/^Σελίδα\s+(\d+)(\s*\/\s*\d+)?$/);
  if (m) return `Page ${m[1]}${m[2] || ''}`;

  // "+ Σελίδα Μετά" / "+ Σελίδα Πριν"
  if (s === '+ Σελίδα Μετά' || s === '+ Σελίδα') return '+ Add Page';
  if (s === '+ Σελίδα Πριν') return '+ Page Before';

  // Plan badge: "Πλάνο ULTRA", "Πλάνο PLUS", "Πλάνο FREE"
  m = s.match(/^Πλάνο\s+(.+)$/);
  if (m) return `${m[1]} Plan`;

  // Trash count: "Κάδος (3)"
  m = s.match(/^Κάδος\s*\((\d+)\)$/);
  if (m) return `Trash (${m[1]})`;

  // Layer object count: "157 αντικείμενα", "1 αντικείμενο"
  m = s.match(/^(\d+)\s+αντικείμεν[αο]$/);
  if (m) {
    const n = Number(m[1]);
    return `${n} ${n === 1 ? 'item' : 'items'}`;
  }

  // Gravity status: "Σώματα: 0 · Επιφάνειες: —"
  m = s.match(/^Σώματα:\s*(\d+)\s*·\s*Επιφάνειες:\s*(.+)$/);
  if (m) return `Bodies: ${m[1]} · Surfaces: ${m[2]}`;

  // ShapeLibraryPanel tabs & badges: "Όλα (1865)", "Επιστήμες (1249)", "Σκίτσα (176)", "Εικονίδια (430)", "Αγαπημένα (10)"
  m = s.match(/^Όλα\s*\((\d+)\)$/);
  if (m) return `All (${m[1]})`;
  m = s.match(/^Επιστήμες\s*\((\d+)\)$/);
  if (m) return `Science (${m[1]})`;
  m = s.match(/^Επιστήμες & Σχεδιαγράμματα\s*\((\d+)\)$/);
  if (m) return `Science & Diagrams (${m[1]})`;
  m = s.match(/^Σκίτσα\s*\((\d+)\)$/);
  if (m) return `Sketches (${m[1]})`;
  m = s.match(/^Εικονίδια\s*\((\d+)\)$/);
  if (m) return `Icons (${m[1]})`;
  m = s.match(/^Αγαπημένα\s*\((\d+)\)$/);
  if (m) return `Favorites (${m[1]})`;
  m = s.match(/^Εικονίδια & 3D\s*\((\d+)\)(.*)$/);
  if (m) return `Icons & 3D (${m[1]})${(m[2] || '').replace('Online αναζήτηση...', 'Online search...')}`;
  m = s.match(/^Εμφάνιση περισσότερων\s*\((\d+)\s+από\s+(\d+)\)$/);
  if (m) return `Show more (${m[1]} of ${m[2]})`;
  m = s.match(/^Δεν βρέθηκαν αποτελέσματα για «(.+)»$/);
  if (m) return `No results found for "${m[1]}"`;
  m = s.match(/^Φιλτράρισμα με\s+(.+)$/);
  if (m) return `Filter by ${m[1]}`;
  m = s.match(/^Χρώμα:\s*(.+)$/);
  if (m) {
    const colorMap: Record<string, string> = {
      Κόκκινο: 'Red',
      Μπλε: 'Blue',
      Πράσινο: 'Green',
      Πορτοκαλί: 'Orange',
      Μωβ: 'Purple',
      Κίτρινο: 'Yellow',
      Μαύρο: 'Black',
    };
    return `Color: ${colorMap[m[1]] || m[1]}`;
  }
  m = s.match(/^Σύρε στη σελίδα \(Drag & Drop\) ή πάτα για εισαγωγή:\s*«(.+)»$/);
  if (m) return `Drag onto page or click to insert: "${m[1]}"`;
  m = s.match(/^[📚🎨✨🎀🤸]\s*Προστέθηκε(?: 3D Vector)?:\s*«(.+)»(.*)$/);
  if (m) return `✨ Added "${m[1]}"`;
  m = s.match(/^⭐ Προστέθηκε το «(.+)» στα Αγαπημένα!$/);
  if (m) return `⭐ Added "${m[1]}" to Favorites!`;
  m = s.match(/^☆ Αφαιρέθηκε το «(.+)» από τα Αγαπημένα\.$/);
  if (m) return `☆ Removed "${m[1]}" from Favorites.`;
  m = s.match(/^⏳ Φόρτωση «(.+)»\.\.\.$/);
  if (m) return `⏳ Loading "${m[1]}"...`;
  m = s.match(/^Δες όλα\s*\((\d+)\)\s*→$/);
  if (m) return `See all (${m[1]}) →`;
  m = s.match(/^(\d+)\s+επιστήμες$/);
  if (m) return `${m[1]} science`;
  m = s.match(/^(\d+)\s+εικονίδια$/);
  if (m) return `${m[1]} icons`;
  m = s.match(/^(\d+)\s+αγαπημένα$/);
  if (m) return `${m[1]} favorites`;
  m = s.match(/^(\d+)\s+σύνολο$/);
  if (m) return `${m[1]} total`;
  m = s.match(/^Σύνολο:\s*(.+)$/);
  if (m) {
    const rest = m[1]
      .replace(/ενέργειες/g, 'actions')
      .replace(/σελίδες\s*•\s*Πάτησε για μετάβαση/g, 'pages • Click to jump')
      .replace(/σελίδα\s*•\s*Πάτησε για μετάβαση/g, 'page • Click to jump');
    return `Total: ${rest}`;
  }

  // Bilingual keyboard shortcut badges: "P / Π" -> "P", "BB / ΒΒ" -> "BB", "C / Ψ" -> "C"
  m = s.match(/^([A-Z]{1,2})\s*\/\s*[Α-Ω]{1,2}$/);
  if (m) return m[1];

  // Speed labels: "Ταχύτητα (1.0x):", "Ταχύτητα (2x)"
  m = s.match(/^Ταχύτητα\s*\(([^)]+)\)(:?)$/);
  if (m) return `Speed (${m[1]})${m[2]}`;

  // Load from Lasso: "Φόρτωση από Λάσο (3)"
  m = s.match(/^Φόρτωση από Λάσο\s*\(([^)]+)\)$/);
  if (m) return `Load from Lasso (${m[1]})`;

  // Circuit / Spring / Force / Incline / Pendulum / Heat / Atom "Νέο ..." or "+ Νέο ..." buttons
  m = s.match(/^(\+\s*)?Νέο Κύκλωμα\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Circuit (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέο Ελατήριο\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Spring (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέα Δύναμη\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Force (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέες Δυνάμεις\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Forces (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέο Κεκλιμένο\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Incline (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέο Εκκρεμές\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Pendulum (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέο Άτομο\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Atom (${translateSimInstanceToken(m[2])})`;
  m = s.match(/^(\+\s*)?Νέα Θερμότητα(?: από Επιλογή)?\s*\(([^)]+)\)$/);
  if (m) return `${m[1] ? '+ ' : ''}New Heat (${translateSimInstanceToken(m[2])})`;

  const tok = translateSimInstanceToken(s);
  if (tok !== s) return tok;

  // Dynamic interpolated tooltips & toasts
  m = s.match(/^Ταχύτητα προσομοίωσης:\s*(\S+)\s*\(Κάνε κλικ για εναλλαγή (.+)\)$/);
  if (m) return `Simulation speed: ${m[1]} (Click to cycle ${m[2]})`;
  m = s.match(/^Κοινοποίηση PDF «(.+)» \((.+)\)$/);
  if (m) return `Share PDF "${m[1]}" (${m[2].replace('Αρχεία', 'Files')})`;
  m = s.match(/^Λήψη PDF \(\.pdf\) ή Πρωτοτύπου \(\.bestnotes\) «(.+)»$/);
  if (m) return `Download PDF (.pdf) or Original (.bestnotes) "${m[1]}"`;
  m = s.match(/^Επιλογές αρχείου «(.+)» \(.+\)$/);
  if (m) return `File options for "${m[1]}" (Share, PDF, Favorite, Duplicate, Move)`;
  m = s.match(/^Επεξεργασία φακέλου "(.+)" \(.+\)$/);
  if (m) return `Edit folder "${m[1]}" (Name, Color, Icon, Move)`;
  m = s.match(/^Διαγραφή σημείωσης "(.+)"$/);
  if (m) return `Delete note "${m[1]}"`;
  m = s.match(/^Διαγραφή φακέλου "(.+)"$/);
  if (m) return `Delete folder "${m[1]}"`;
  m = s.match(/^Διαγραφή προσομοίωσης "(.+)"$/);
  if (m) return `Delete simulation "${translateSimInstanceToken(m[1])}"`;
  m = s.match(/^Αφαίρεση προσομοίωσης "(.+)" \(τα σχήματα παραμένουν στη σελίδα\)$/);
  if (m) return `Remove simulation "${translateSimInstanceToken(m[1])}" (drawings remain on page)`;
  m = s.match(/^Αφαίρεση "(.+)"(?: από τη λίστα προσομοιώσεων)?$/);
  if (m) return `Remove "${translateSimInstanceToken(m[1])}"`;
  m = s.match(/^Μετονομασία "(.+)"$/);
  if (m) return `Rename "${translateSimInstanceToken(m[1])}"`;

  // Teacher Portal dynamic strings
  m = s.match(/^σε (\d+) τμήματα?$/);
  if (m) return `across ${m[1]} ${m[1] === '1' ? 'class' : 'classes'}`;
  m = s.match(/^από (\d+) προσπάθειες?$/);
  if (m) return `from ${m[1]} ${m[1] === '1' ? 'attempt' : 'attempts'}`;
  m = s.match(/^(\d+) εγγραφές$/);
  if (m) return `${m[1]} entries`;
  m = s.match(/^(\d+) μαθητές$/);
  if (m) return `${m[1]} students`;
  m = s.match(/^(\d+) υποβολές$/);
  if (m) return `${m[1]} submissions`;
  m = s.match(/^Πραγματικά \((\d+)\)$/);
  if (m) return `Real (${m[1]})`;
  m = s.match(/^Διαθέσιμο \(@(.+)\) ✓$/);
  if (m) return `Available (@${m[1]}) ✓`;
  m = s.match(/^Βήμα (\d+)$/);
  if (m) return `Step ${m[1]}`;
  m = s.match(/^Τμήμα (.+)$/);
  if (m) return `Class ${m[1]}`;
  m = s.match(/^Παρέμβαση (\d+)$/);
  if (m) return `Intervention ${m[1]}`;
  m = s.match(/^Μαθητής: (.+)$/);
  if (m) return `Student: ${m[1]}`;
  m = s.match(/^📋 Αντιγράφηκε ο κωδικός καθηγητή: (.+)$/);
  if (m) return `📋 Copied teacher code: ${m[1]}`;
  m = s.match(/^✅ Το προφίλ καθηγητή \(@(.+)\) αποθηκεύτηκε!$/);
  if (m) return `✅ Teacher profile (@${m[1]}) saved!`;

  return null;
}
