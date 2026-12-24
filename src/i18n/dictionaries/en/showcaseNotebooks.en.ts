/**
 * Isolated lazy-loaded English (`en`) content dictionary for the 10 Public Showcase
 * notebooks (`Σημειώσεις` / `Notes` in `public_showcase_notebooks`).
 *
 * Loaded ONLY on demand when `locale !== 'el'` (0 KB impact in Greek).
 * Keeps 100% of all notebook illustrations (`images`), drawings (`strokes`), and
 * live simulations intact while localizing titles, `#tags`, layer names, formulas,
 * and all 272 `TextObject` boxes on canvas and in Library card previews.
 */

export interface ShowcaseTextTranslation {
  text: string;
  latex?: string;
  fontSize?: number;
}

export interface ShowcaseWorksheetBlockTranslation {
  title?: string;
  prompt?: string;
  statement?: string;
  template?: string;
  distractors?: readonly string[];
  sentence?: string;
  piecesById?: Readonly<Record<string, string>>;
  verbAlternatives?: readonly string[];
  variableAlternatives?: readonly string[];
  optionsById?: Readonly<Record<string, string>>;
  columns?: readonly string[];
  xLabel?: string;
  yLabel?: string;
}

export interface ShowcaseNotebookTranslation {
  title: string;
  pageTitle?: string;
  tags: readonly string[];
  textsById: Readonly<Record<string, string | ShowcaseTextTranslation>>;
  worksheetBlocksById?: Readonly<Record<string, ShowcaseWorksheetBlockTranslation>>;
}

export const SHOWCASE_LAYER_NAMES_EN: Readonly<Record<string, string>> = {
  'Κείμενα': 'Texts',
  'Κειμενα': 'Texts',
  'Εικόνες': 'Images',
  'Εικονες': 'Images',
  'Σχήματα': 'Shapes',
  'Σχηματα': 'Shapes',
  'Κείμενα & Σχήματα': 'Texts & Shapes',
  'Σχήμα Άσκησης': 'Problem Diagram',
  'Πράξεις & Λύση': 'Steps & Solution',
};

export const SHOWCASE_TAG_FALLBACK_EN: Readonly<Record<string, string>> = {
  'φυσική': 'physics',
  'χημεία': 'chemistry',
  'βιολογία': 'biology',
  'γεωγραφία': 'geography',
  'ιστορία': 'history',
  'επιστήμη': 'science',
  'ηφαίστειο': 'volcano',
  'μάγμα': 'magma',
  'λάβα': 'lava',
  'φωτοσύνθεση': 'photosynthesis',
  'χλωροπλάστης': 'chloroplast',
  'φυτικό κύτταρο': 'plant cell',
  'ηλεκτρική αντίσταση': 'electrical resistance',
  'αντίσταση': 'resistance',
  'νόμος του Ohm': "Ohm's law",
  'ηλεκτρικό πεδίο': 'electric field',
  'ελεύθερα ηλεκτρόνια': 'free electrons',
  'ιόντα μετάλλου': 'metal ions',
  'συγκρούσεις': 'collisions',
  'φαινόμενο Joule': 'Joule heating',
  'αγωγός': 'conductor',
  'κύκλος': 'water cycle',
  'νερό': 'water',
  'εξάτμιση': 'evaporation',
  'συγκέντρωση': 'collection',
  'ντα βίντσι': 'da vinci',
  'αναγέννηση': 'renaissance',
  'εφευρέσεις': 'inventions',
  'ανατομία': 'anatomy',
  'αϊνστάιν': 'einstein',
  'σχετικότητα': 'relativity',
  'φωτοηλεκτρικό': 'photoelectric',
  'νόμπελ': 'nobel',
  'επιστήμονες': 'scientists',
  'κύτταρο': 'cell',
  'ευκαρυωτικό': 'eukaryotic',
  'προκαρυωτικό': 'prokaryotic',
  'οργανίδια': 'organelles',
  'ζωικό κύτταρο': 'animal cell',
  'κυτταρική θεωρία': 'cell theory',
  'φάσεις νερού': 'water phases',
  'τήξη': 'melting',
  'πήξη': 'freezing',
  'βρασμός': 'boiling',
  'συμπύκνωση': 'condensation',
  'εξάχνωση': 'sublimation',
  'β γυμνασίου': 'middle school',
  'διαφορά': 'potential',
  'δυναμικό': 'voltage',
  'διαφορά δυναμικού': 'potential difference',
  'φορτίο': 'charge',
  'κύκλωμα': 'circuit',
  'σκληρότητα': 'stiffness',
  'υλικό': 'material',
  'ιδιότητα': 'property',
  'ελαστικότητα': 'elasticity',
};

export const SHOWCASE_NOTEBOOKS_EN: Readonly<Record<string, ShowcaseNotebookTranslation>> = {
  // ---------------------------------------------------------------------------
  // 1. Η Δημιουργία Ηφαιστείου -> Volcano Formation
  // ---------------------------------------------------------------------------
  'showcase-seed-0': {
    title: 'Volcano Formation',
    pageTitle: 'How a Volcano Forms',
    tags: ['volcano', 'magma', 'lava', 'geography', 'physics'],
    textsById: {
      'volc-txt-title': 'How a Volcano Forms',
      'volc-txt-step-1': 'Magma forms deep inside\nthe Earth due to intense\nheat and pressure.',
      'volc-txt-step-2': 'Magma rises toward the\nsurface through cracks in\nthe Earth’s crust.',
      'volc-txt-step-3': 'Reaching the surface, it\nerupts explosively as lava,\nash, and volcanic gases.',
      'volc-txt-step-4': 'The lava cools and hardens,\ngradually building up the\nvolcanic mountain.',
      'volc-txt-summary':
        'Volcanoes form when magma from deep inside the Earth\nrises, erupts, and its cooled materials build up on\nthe surface over time.',
    },
  },

  // ---------------------------------------------------------------------------
  // 2. Η Φωτοσύνθεση -> Photosynthesis
  // ---------------------------------------------------------------------------
  'showcase-seed-1': {
    title: 'Photosynthesis',
    pageTitle: 'Photosynthesis',
    tags: ['biology', 'photosynthesis', 'chloroplast', 'plant cell'],
    textsById: {
      'txt-photo-title': 'PHOTOSYNTHESIS',
      'txt-photo-sub': 'The process by which life makes its own food!',
      'txt-photo-def':
        'Photosynthesis is the process by which plants, algae, and certain bacteria use light energy to convert carbon dioxide and water into glucose and release oxygen.',
      'txt-photo-c1-h': '1. WHAT IS PHOTOSYNTHESIS?',
      'txt-photo-c1-p':
        'It is the process by which photosynthetic organisms produce organic food (glucose) from simple inorganic substances using light energy.',
      'txt-photo-simasia-h': 'IMPORTANCE',
      'txt-photo-simasia-list':
        '✓ Produces food for the organism.\n✓ Releases oxygen essential\n   for life on Earth.\n✓ Reduces atmospheric CO₂.\n✓ Forms the base of almost\n   all food chains.',
      'txt-photo-gluc-out': 'Glucose (C₆H₁₂O₆)',
      'txt-photo-c2-h': '2. CHEMICAL EQUATION OF PHOTOSYNTHESIS',
      'txt-photo-c2-sub': 'With the help of light (energy)',
      'txt-photo-eq-lbl1': 'Carbon\ndioxide',
      'txt-photo-eq-lbl2': 'Water',
      'txt-photo-eq-lbl3': 'Glucose\n(sugar)',
      'txt-photo-eq-lbl4': 'Oxygen',
      'txt-photo-chloro-h': 'CHLOROPLAST',
      'txt-photo-ch-l1': 'Outer\nmembrane',
      'txt-photo-ch-l2': 'Inner\nmembrane',
      'txt-photo-ch-r1': 'Inner\nmembrane',
      'txt-photo-ch-r2': 'Stroma',
      'txt-photo-ch-r3': 'Thylakoids\n(discs)',
      'txt-photo-ch-r4': 'Grana\n(thylakoid\nstacks)',
      'txt-photo-c3-h': '3. WHERE DOES IT OCCUR?',
      'txt-photo-c3-sub': 'Inside the chloroplasts of plant cells.',
      'txt-photo-cell-lbl': 'Plant cell',
    },
  },

  // ---------------------------------------------------------------------------
  // 3. Ηλεκτρική Αντίσταση -> Electrical Resistance
  // ---------------------------------------------------------------------------
  'showcase-seed-2': {
    title: 'Electrical Resistance',
    pageTitle: 'Electrical Resistance: What Happens Inside a Wire?',
    tags: [
      'physics',
      'electrical resistance',
      'resistance',
      "Ohm's law",
      'electric field',
      'free electrons',
      'metal ions',
      'collisions',
      'Joule heating',
      'conductor',
    ],
    textsById: {
      'txt-res-main-title': 'Electrical Resistance: Inside a Wire',
      'txt-res-subtitle':
        'The resistance of a conductor measures the opposition that free electrons encounter as they move through it.',
      'txt-res-field-arrow-label': 'Electric\nField',
      'txt-res-pill-1': '1. Electric Field: The Driving Push',
      'txt-res-desc-1':
        'Applying a voltage creates an electric\nfield that accelerates the free\nelectrons.',
      'txt-res-pill-2': '2. Microscopic Collisions',
      'txt-res-desc-2':
        'Moving electrons constantly collide\nwith the vibrating metal lattice ions.',
      'txt-res-red-arrow-label': 'Resistance',
      'txt-res-desc-3':
        'These collisions slow down the electrons,\ncreating the opposition to flow that\nwe call electrical resistance.',
      'txt-res-pill-3': '3. Resistance: The Result',
      'txt-res-left-summary-title': 'What does Resistance (R) cause?',
      'txt-res-left-summary-body':
        '• Limits the electric current (I)\n  flowing through the circuit.\n• Converts part of the electrical\n  energy into heat (Joule Heating)\n  due to electron–ion collisions.\n• The more frequent the collisions,\n  the greater the resistance R!',
      'txt-res-wire-caption': 'Copper Conductor Cross-Section (Cu)',
      'txt-res-c1-title': "DEFINITION & OHM'S LAW",
      'txt-res-c1-formula': 'R = V / I   ⇔   I = V / R\nSI Unit: 1 Ω = 1 V / 1 A',
      'txt-res-c1-body':
        "• R: Conductor resistance in Ohms (Ω)\n• V: Voltage across ends in Volts (V)\n• I: Electric current in Amperes (A)\n• Ohm's Law: At constant temperature,\n  current I through a metal conductor is\n  proportional to voltage V (R = const.).",
      'txt-res-c2-title': 'WHAT AFFECTS RESISTANCE?',
      'txt-res-c2-formula': 'Conductor Resistance Law:\nR = ρ · (ℓ / S)',
      'txt-res-c2-body':
        '1. Length (ℓ): Directly proportional\n   (↑ ℓ ⇒ ↑ R, more collisions along wire).\n2. Cross-Section (S): Inversely prop.\n   (↑ S ⇒ ↓ R, wider path for electrons).\n3. Material (ρ): Electrical resistivity\n   (Copper & Silver have very low ρ).\n4. Temperature (T): In metals, higher\n   temperature T ⇒ higher resistance R.',
      'txt-res-c3-title': 'CONDUCTORS, INSULATORS & HEAT',
      'txt-res-c3-body':
        '• Conductors (Low R): Metals (Cu, Ag,\n  Al) — rich in free electrons e⁻.\n• Insulators (Huge R): Glass, wood,\n  plastic, rubber (almost no free e⁻).\n• Joule Heating (Q = I² · R · t):\n  Resistor heating powers water heaters,\n  stoves, irons, toasters & light bulbs!',
      'txt-res-bottom-header': 'GOLDEN RULES FOR EXAMS',
      'txt-res-bottom-left':
        '✓ The resistance R of a metallic conductor does NOT\n  depend on voltage V or current I! The ratio V / I stays\n  constant as long as temperature remains constant.\n✓ Doubling the voltage (2V) across an ohmic resistor R\n  doubles the current (2I), while R stays unchanged!',
      'txt-res-bottom-right':
        "✓ Doubling length (ℓ' = 2ℓ) ⇒ R' = 2R.\n✓ Doubling cross-section area (S' = 2S) ⇒ R' = R / 2.\n✓ Resistance meter: Ohmmeter (or Multimeter).\n✓ Metal ions (orange): Vibrate around fixed lattice sites.\n  Free electrons (blue): Drift & collide with lattice ions!",
    },
  },

  // ---------------------------------------------------------------------------
  // 4. Κύκλος Νερού -> Water Cycle
  // ---------------------------------------------------------------------------
  'showcase-seed-3': {
    title: 'Water Cycle',
    pageTitle: 'Page 1',
    tags: ['water cycle', 'water', 'evaporation', 'collection'],
    textsById: {
      'wc-txt-title': 'The Water Cycle',
      'wc-txt-head-1': 'Evaporation',
      'wc-txt-body-1':
        'The sun warms the\nwater, turning it into\nwater vapor that rises\ninto the atmosphere.',
      'wc-txt-head-2': 'Condensation',
      'wc-txt-body-2':
        'Water vapor rises into\nthe air, cools down,\nand forms clouds.',
      'wc-txt-head-3': 'Precipitation\n(rain)',
      'wc-txt-body-3':
        'Water falls\nfrom clouds\nto Earth as\nrain, snow,\nor hail.',
      'wc-txt-head-4': 'Collection',
      'wc-txt-body-4':
        'Water returns to Earth\nand collects in lakes,\nrivers, and oceans.',
      'wc-txt-summary':
        'The Water Cycle is the continuous movement\nof water on Earth and in the atmosphere.',
    },
  },

  // ---------------------------------------------------------------------------
  // 5. DaVinci -> DaVinci
  // ---------------------------------------------------------------------------
  'showcase-seed-4': {
    title: 'DaVinci',
    pageTitle: 'Leonardo da Vinci (1452–1519)',
    tags: ['history', 'science', 'da vinci', 'renaissance', 'inventions', 'anatomy'],
    textsById: {
      'txt-dv-title': 'LEONARDO DA VINCI',
      'txt-dv-subtitle': 'ARTIST  •  INVENTOR  •  SCIENTIST  •  VISIONARY',
      'txt-dv-h1': 'EARLY LIFE',
      'txt-dv-b1':
        '• Born on April 15, 1452 in Anchiano\n(near Vinci), Republic of Florence.\n• Showed early brilliance in drawing &\nan endless curiosity about nature.',
      'txt-dv-map-ank': 'Anchiano\n(Vinci)',
      'txt-dv-map-fl': 'Florence',
      'txt-dv-map-it': 'ITALY',
      'txt-dv-h2': 'ARTISTIC GENIUS',
      'txt-dv-b2':
        '• Master of light (sfumato), perspective & expression.\n• His works remain timeless icons of beauty & mystery.',
      'txt-dv-mona-cap': 'Mona Lisa\nc. 1503–1506',
      'txt-dv-h3': 'ANATOMY & THE BODY',
      'txt-dv-b3':
        '• Performed detailed anatomical studies\n  of muscles, bones, organs & proportions.',
      'txt-dv-anat-cap': 'Studies of the human body\nfrom the Royal Collection',
      'txt-dv-h4': 'STUDIES OF NATURE',
      'txt-dv-b4':
        '• Observed and recorded the natural\n  world in extraordinary detail.',
      'txt-dv-nat-cap': 'Botanical, zoological & geological\nstudies from his notebooks',
      'txt-dv-h5': 'INVENTIONS & MACHINES',
      'txt-dv-b5':
        '• Designed flying & defense machines\n  centuries ahead of his time.',
      'txt-dv-heli-cap': 'Aerial Screw (Helicopter)',
      'txt-dv-tank-cap': 'Armored Fighting Vehicle',
      'txt-dv-h6': 'SCIENCE & ENGINEERING',
      'txt-dv-b6':
        '• Studied physics, hydraulics, optics, geology\n& mechanics.\n• Grounded his notebooks in observation,\nexperimentation & reason.',
      'txt-dv-sub-water-h': 'WATER FLOW',
      'txt-dv-sub-water-b': 'Studies of rivers,\neddies & waves.',
      'txt-dv-sub-opt-h': 'OPTICS',
      'txt-dv-sub-opt-b': 'Studies of light,\nreflection,\nand human vision.',
      'txt-dv-sub-opt-lbl': 'lens      eye',
      'txt-dv-sub-geo-h': 'GEOLOGY',
      'txt-dv-sub-geo-b': 'Studies of rocks,\nfossils, and\nEarth strata.',
      'txt-dv-tl-title': 'TIMELINE OF AN EXTRAORDINARY LIFE',
      'txt-dv-tl-1': '1452\nBorn in\nAnchiano',
      'txt-dv-tl-2': '1472\nMaster painter\nin Florence',
      'txt-dv-tl-3': '1482\nServes Duke\nSforza in Milan',
      'txt-dv-tl-4': '1513\nWorks in Rome\n& Clos Lucé',
      'txt-dv-tl-5': '1519\nDies May 2 at\nClos Lucé, France',
    },
  },

  // ---------------------------------------------------------------------------
  // 6. Einstein -> Einstein
  // ---------------------------------------------------------------------------
  'showcase-seed-5': {
    title: 'Einstein',
    pageTitle: 'Albert Einstein (1879–1955)',
    tags: ['physics', 'einstein', 'relativity', 'photoelectric', 'nobel', 'scientists'],
    textsById: {
      'txt-ein-title': 'ALBERT EINSTEIN',
      'txt-ein-subtitle': 'PHYSICIST  •  THEORIST  •  REVOLUTIONARY THINKER',
      'txt-ein-h1': 'THEORY OF RELATIVITY',
      'txt-ein-b1': 'Transformed our understanding\nof space, time, and\ngravity.',
      'txt-ein-b2':
        'The most famous equation in Physics:\nenergy equals mass times\nthe speed of light\nsquared.',
      'txt-ein-h3': 'PHOTOELECTRIC EFFECT',
      'txt-ein-b3':
        'Explained how light behaves as\nquanta (photons), earning the\n1921 Nobel Prize in Physics.',
      'txt-ein-h4': 'CHAMPION OF PEACE',
      'txt-ein-b4': 'Spoke out boldly against\nwar and in defense of\nhuman rights.',
      'txt-ein-h5': 'ENDLESS CURIOSITY',
      'txt-ein-b5': 'Believed in the power of\nimagination and asked questions\nthat changed the world.',
      'txt-ein-h6': 'GLOBAL LEGACY',
      'txt-ein-b6':
        'His work reshaped modern\nscience, technology, and how\nwe view the universe.',
      'txt-ein-tl-title': 'LIFE TIMELINE',
      'txt-ein-tl-1': '1879\nBorn in Ulm,\nGermany',
      'txt-ein-tl-2': '1905\n“Miracle Year”:\n4 landmark papers',
      'txt-ein-tl-3': '1915\nPresents General\nRelativity',
      'txt-ein-tl-4': '1921\nAwarded Nobel\nPrize in Physics',
      'txt-ein-tl-5': '1955\nPasses away in\nPrinceton, USA',
    },
  },

  // ---------------------------------------------------------------------------
  // 7. Το Κύτταρο -> The Cell
  // ---------------------------------------------------------------------------
  'showcase-seed-6': {
    title: 'The Cell',
    pageTitle: 'The Cell — The Unit of Life',
    tags: [
      'biology',
      'cell',
      'eukaryotic',
      'prokaryotic',
      'organelles',
      'plant cell',
      'animal cell',
      'cell theory',
    ],
    textsById: {
      'txt-cell-top-tag': 'THE CORE TOPIC IN BIOLOGY',
      'txt-cell-main-title': 'THE CELL',
      'txt-cell-sub-title': 'THE UNIT OF LIFE',
      'txt-cell-banner-text':
        'The cell is the basic structural and functional unit of all living organisms.',
      'txt-cell-c1-title': 'DISCOVERY OF THE CELL',
      'txt-cell-sci-1':
        '1665 – Robert Hooke: observed a\nthin slice of cork under a microscope\nand named the tiny chambers\n“cells”.',
      'txt-cell-sci-2':
        '1838 – Matthias Schleiden: proposed\nthat all plants are composed\nof cells.',
      'txt-cell-sci-3':
        '1839 – Theodor Schwann: proposed\nthat all animals are composed\nof cells.',
      'txt-cell-sci-4':
        '1855 – Rudolf Virchow: formulated\n“Omnis cellula e cellula”\n(Every cell arises from a\npre-existing cell).',
      'txt-cell-c2-title': 'TYPES OF CELLS',
      'txt-cell-prok-hdr': 'Prokaryotic Cell',
      'txt-cell-prok-bullets':
        '• No true nucleus.\n• No membrane-bound\n  organelles.\n• Smaller in size\n  (1–10 μm).\n• Example: Bacteria',
      'txt-cell-euk-hdr': 'Eukaryotic Cell',
      'txt-cell-euk-bullets':
        '• Has a true nucleus.\n• Has membrane-bound\n  organelles.\n• Larger in size\n  (10–100 μm).\n• Examples: Plant &\n  Animal cells',
      'txt-cell-prok-lbl-1': 'Nucleoid',
      'txt-cell-prok-lbl-2': 'Ribosomes',
      'txt-cell-prok-lbl-3': 'Plasma\nMembrane',
      'txt-cell-prok-lbl-4': 'Cell Wall',
      'txt-cell-prok-lbl-5': 'Flagellum',
      'txt-cell-c3-title': 'CELL THEORY',
      'txt-cell-th-1':
        '1. All living organisms are\n   composed of one or\n   more cells.',
      'txt-cell-th-2':
        '2. The cell is the basic unit\n   of structure and function\n   in living organisms.',
      'txt-cell-th-3':
        '3. All cells arise from\n   pre-existing cells.',
      'txt-cell-c4-title': 'PLANT CELL (EUKARYOTIC)',
      'txt-cell-plant-lbl-1': 'Cell Wall',
      'txt-cell-plant-lbl-2': 'Cell Membrane',
      'txt-cell-plant-lbl-3': 'Cytoplasm',
      'txt-cell-plant-lbl-4': 'Nucleus',
      'txt-cell-plant-lbl-5': 'Nucleolus',
      'txt-cell-plant-lbl-6': 'Rough ER',
      'txt-cell-plant-lbl-7': 'Smooth ER',
      'txt-cell-plant-lbl-8': 'Ribosomes',
      'txt-cell-plant-lbl-9': 'Golgi Apparatus',
      'txt-cell-plant-lbl-10': 'Chloroplast',
      'txt-cell-plant-lbl-11': 'Central Vacuole',
      'txt-cell-plant-lbl-12': 'Mitochondrion',
      'txt-cell-plant-lbl-13': 'Plasmodesmata',
      'txt-cell-c5-title': 'CELL ORGANELLES\nAND THEIR FUNCTIONS',
      'txt-cell-org-1': 'Nucleus: Control center,\nholds genetic material (DNA).',
      'txt-cell-org-2': 'Mitochondrion: Powerhouse,\nproduces cellular energy (ATP).',
      'txt-cell-org-3': 'Ribosomes: Site of protein\nsynthesis.',
      'txt-cell-org-4': 'Endoplasmic Reticulum:\nTransports cellular materials.',
      'txt-cell-org-5': 'Golgi Apparatus: Modifies,\npackages & secretes proteins.',
      'txt-cell-org-6': 'Lysosomes: Contain digestive\nenzymes for breakdown.',
      'txt-cell-org-7': 'Vacuole: Stores water &\nnutrients, maintains turgor.',
      'txt-cell-org-8': 'Chloroplast: Site of\nphotosynthesis (in plants).',
      'txt-cell-c6-title': 'ANIMAL CELL (EUKARYOTIC)',
      'txt-cell-animal-lbl-1': 'Cell Membrane',
      'txt-cell-animal-lbl-2': 'Cytoplasm',
      'txt-cell-animal-lbl-3': 'Nucleus',
      'txt-cell-animal-lbl-4': 'Nucleolus',
      'txt-cell-animal-lbl-5': 'Rough ER',
      'txt-cell-animal-lbl-6': 'Smooth ER',
      'txt-cell-animal-lbl-7': 'Ribosomes',
      'txt-cell-animal-lbl-8': 'Golgi Apparatus',
      'txt-cell-animal-lbl-9': 'Mitochondrion',
      'txt-cell-animal-lbl-10': 'Lysosomes',
      'txt-cell-animal-lbl-11': 'Centrioles',
      'txt-cell-animal-lbl-12': 'Vesicles',
      'txt-cell-c7-title': 'SIZE COMPARISON',
      'txt-cell-c7-bullets':
        '• Prokaryotic Cell: 1 – 10 μm\n  (e.g., Bacteria)\n• Eukaryotic Cell: 10 – 100 μm\n  (Plant & Animal cells)',
      'txt-cell-c8-title': 'IMPORTANCE OF CELLS',
      'txt-cell-c8-bullets':
        '✓ Basic building block of all life.\n✓ Performs all vital metabolic functions.\n✓ Drives growth, development, and\n  reproduction.\n✓ Cells work together to form tissues,\n  organs & organ systems.\n✓ Foundation of heredity and\n  biological diversity.',
      'txt-cell-c9-title': 'DID YOU KNOW?',
      'txt-cell-c9-bullets':
        '• The human body is made of\n  about 37 trillion cells!\n• Some nerve cells can reach\n  over 1 meter in length!',
    },
  },

  // ---------------------------------------------------------------------------
  // 8. Φάσεις & Μεταβολές του Νερού -> States & Phase Changes of Water
  // ---------------------------------------------------------------------------
  'showcase-seed-7': {
    title: 'States & Phase Changes of Water',
    pageTitle: 'States & Phase Changes of Water',
    tags: [
      'chemistry',
      'water phases',
      'melting',
      'freezing',
      'evaporation',
      'boiling',
      'condensation',
      'sublimation',
      'physics',
    ],
    textsById: {
      'txt-wphases-tr1-4': 'T < 0 °C',
      'txt-wphases-tr3-4': 'T > 100 °C',
      'txt-wphases-title-1': 'WATER',
      'txt-wphases-title-2': 'PHASES',
      'txt-wphases-subtitle':
        'States of Matter, Melting, Freezing, Evaporation, Boiling & Condensation',
      'txt-wphases-intro':
        'Water (H₂O) is the only natural substance\non Earth commonly found simultaneously in\nall three physical states (phases):\nsolid (ice), liquid (water) & gas (vapor),\ndepending on temperature and pressure!',
      'txt-wphases-axis-0': 'M.P. = 0 °C',
      'txt-wphases-axis-100': 'B.P. = 100 °C',
      'txt-wphases-axis-labels':
        '< 0 °C: Ice (s)       |   0–100 °C: Water (l)   |   > 100 °C: Steam (g)',
      'txt-wphases-dyk-title': 'DID YOU KNOW?',
      'txt-wphases-dyk-body':
        'During ice melting (0 °C)\nand water boiling\n(100 °C at 1 atm),\ntemperature remains\nCOMPLETELY CONSTANT\nuntil the entire sample\nchanges phase!',
      'txt-wphases-s1-title': 'THE 3 PHYSICAL STATES (s, l, g)',
      'txt-wphases-s1-b1':
        '1. Solid — Ice H₂O(s):\n• Definite mass & volume\n• Definite (fixed) shape',
      'txt-wphases-s1-b2':
        '2. Liquid — Water H₂O(l):\n• Definite mass & volume\n• Variable shape (container)',
      'txt-wphases-s1-b3':
        '3. Gas — Water Vapor H₂O(g):\n• Variable volume & shape\n• Expands to fill container',
      'txt-wphases-s2-title': 'MELTING POINT & BOILING POINT',
      'txt-wphases-s2-bullets':
        '• Melting Point (M.P. = 0 °C): temperature at which ice\n  melts (equals the Freezing Point = 0 °C at 1 atm).\n• Boiling Point (B.P. = 100 °C): temperature at which water\n  boils at 1 atm pressure (Condensation Point = 100 °C).\n• Evaporation vs Boiling: evaporation occurs only at the free\n  surface at any θ, whereas boiling occurs throughout at 100 °C!',
      'txt-wphases-s3-title': 'COMPARING THE 3 PHASES OF WATER',
      'txt-wphases-th-1': 'WATER PHASE',
      'txt-wphases-th-2': 'VOLUME &\nSHAPE',
      'txt-wphases-th-3': 'MOTION OF\nH₂O MOLECULES',
      'txt-wphases-th-4': 'TEMPERATURE\n(at P = 1 atm)',
      'txt-wphases-tr1-1': 'SOLID (s)\nIce',
      'txt-wphases-tr1-2': 'Fixed volume\nFixed shape',
      'txt-wphases-tr1-3': 'Vibrate in\nfixed lattice',
      'txt-wphases-tr2-1': 'LIQUID (l)\nLiquid Water',
      'txt-wphases-tr2-2': 'Fixed volume\nVariable shape',
      'txt-wphases-tr2-3': 'Slide past\none another',
      'txt-wphases-tr3-1': 'GAS (g)\nWater Vapor',
      'txt-wphases-tr3-2': 'Variable vol.\nVariable shape',
      'txt-wphases-tr3-3': 'Fast, free &\nrandom motion',
      'txt-wphases-table-foot':
        'During phase changes, H₂O molecules remain chemically unchanged (physical changes)!',
      'txt-wphases-s4-title': 'PHASE TRANSITIONS',
      'txt-wphases-s4-1': 'MELTING (s → l)\nIce melts into water\nat 0 °C (+Heat)',
      'txt-wphases-s4-2': 'FREEZING (l → s)\nWater freezes at 0 °C\n(-Heat, +Volume)',
      'txt-wphases-s4-3': 'VAPORIZATION (l → g)\nEvaporation (any θ) or\nBoiling at 100 °C (+Q)',
      'txt-wphases-s4-4': 'CONDENSATION (g → l)\nVapor liquefies on a\ncold surface (-Q)',
      'txt-wphases-s5-title': 'HEATING, COOLING & SUBLIMATION',
      'txt-wphases-s5-desc':
        'Absorbing or releasing heat (Q) drives every phase transition:',
      'txt-wphases-s5-wordeq':
        'Heating (+Q, endothermic):\nIce (s)  —[Melting 0 °C]→  Water (l)  —[Boiling 100 °C]→  Vapor (g)',
      'txt-wphases-s5-chemeq':
        'Cooling (-Q, exothermic):\nVapor (g)  —[Condensation 100 °C]→  Water (l)  —[Freezing 0 °C]→  Ice (s)',
      'txt-wphases-s5-lbl-h2': 'Sublimation (s → g)\nDirectly from ice\nto water vapor (+Q)',
      'txt-wphases-s5-lbl-o2': 'Deposition (g → s)\nDirectly from vapor\nto frost / snow (-Q)',
      'txt-wphases-s5-lbl-bat': 'At 0 °C & 100 °C\ntwo phases coexist!',
    },
  },

  // ---------------------------------------------------------------------------
  // 9. Διαφορά Δυναμικού -> Potential Difference
  // ---------------------------------------------------------------------------
  'showcase-tutorial-diafora-dynamikou': {
    title: 'Potential Difference',
    pageTitle: 'Page 1',
    tags: ['potential', 'voltage', 'potential difference', 'charge', 'circuit', 'physics'],
    textsById: {
      'txt-1794379940417-yukh': 'Potential Difference',
      'txt-1794380374349-dy23':
        'The battery creates a potential difference, which\nis the cause of electric current, meaning the\ndirected flow of free electrons.',
      'txt-1794380553893-12hk':
        'The source supplies energy to electrons (electrical\nenergy) by converting another form of energy\n(chemical, kinetic, light) into electrical energy.',
      'txt-1794384629102-fp75': 'battery ⟶ Source',
    },
  },

  // ---------------------------------------------------------------------------
  // 10. Νόμος Hooke -> Hooke's Law
  // ---------------------------------------------------------------------------
  'showcase-tutorial-nomos-hooke': {
    title: "Hooke's Law",
    pageTitle: 'Page 1',
    tags: ['stiffness', 'material', 'property', 'elasticity', 'physics'],
    textsById: {
      'txt-1793722462023-ravb': "Hooke's Law",
      'txt-1793722564249-0utd':
        'The elongation of a spring is directly proportional to the force applied to it',
      'txt-1793722926895-c9jt': 'Law of Elastic Deformation',
      'txt-1793728811565-liju':
        'Spring constant k\nShows how stiff or\nsoft the spring is',
      'math-1793732166984-qrsv': {
        text: 'F_s = k · l',
        latex: 'F_s = k \\cdot l',
      },
      'txt-1794340433695-fq2z': 'SPRING  FORCE',
    },
  },

  // ---------------------------------------------------------------------------
  // 11. Επίλυση Σεναρίου (Φύλλο Εργασίας - Πίεση) -> Student Scenario
  // ---------------------------------------------------------------------------
  'showcase-tutorial-epilysi-senariou': {
    title: 'Student Scenario',
    pageTitle: 'Page 1',
    tags: ['pressure', 'force', 'area'],
    textsById: {
      'txt-ws-1797612945209-67d7s':
        'In this worksheet we will study the concept of pressure, its relationship with force and surface area, as well as its S.I. units of measurement.',
      'txt-1797613084100-fcl4': 'AI Worksheet - Pressure',
    },
    worksheetBlocksById: {
      'ws-sec-mxt8c1mh-cv0s': { title: 'Introduction' },
      'ws-mc-mxt8c1mh-scu7': {
        title: 'Question 1',
        prompt: 'How is the pressure exerted on a surface defined?',
        optionsById: {
          'opt-0-3n5': 'As the ratio of surface area to perpendicular force',
          'opt-1-r8c': 'As the total force exerted on the entire body',
          'opt-2-up9': 'As the ratio of perpendicular force to surface area',
          'opt-3-k3q': 'As the product of perpendicular force times surface area',
        },
      },
      'ws-mc-mxt8c1mh-5ga8': {
        title: 'Question 2',
        prompt: 'What is the fundamental unit of pressure in the International System of Units (S.I.)?',
        optionsById: {
          'opt-0-awk': '1 Joule (1 J)',
          'opt-1-otb': '1 Kilogram (1 kg)',
          'opt-2-59d': '1 Newton (1 N)',
          'opt-3-caj': '1 Pascal (1 N/m²)',
        },
      },
      'ws-mc-mxt8c1mh-k7dr': {
        title: 'Question 3',
        prompt: 'Why do skiers wear wide snowshoes when walking on snow?',
        optionsById: {
          'opt-0-27t': 'To increase the force they exert on the snow',
          'opt-1-g9s': 'To increase surface area and reduce the pressure on the snow',
          'opt-2-sn7': 'To increase pressure so they glide faster',
          'opt-3-8gv': 'To reduce their weight so they do not sink',
        },
      },
      'ws-mc-mxt8c1mh-ya82': {
        title: 'Question 4',
        prompt: 'What is the fundamental difference between force and pressure?',
        optionsById: {
          'opt-0-2qi': 'Force is a vector quantity, whereas pressure is a scalar quantity',
          'opt-1-45n': 'Force is measured in Pascals, whereas pressure is measured in Newtons',
          'opt-2-sap': 'Force depends on area, whereas pressure depends only on mass',
          'opt-3-epb': 'Pressure has direction, whereas force has no direction',
        },
      },
      'ws-tf-mxt8c1mh-33nf': {
        title: 'Question 5',
        statement:
          'For a given perpendicular force, the pressure exerted on a surface is greater the smaller its area is.',
      },
      'ws-tf-mxt8c1mh-9zu0': {
        title: 'Question 6',
        statement:
          'Pressure is a vector physical quantity and always has the direction of the applied force.',
      },
      'ws-tf-mxt8c1mh-d3y7': {
        title: 'Question 7',
        statement: '1 kPa (kilopascal) equals 1000 Pa.',
      },
      'ws-cloze-mxt8c1mh-q0o5': {
        title: 'Question 8',
        template:
          'Pressure is defined as the ratio of the [force] applied perpendicularly to a surface over the [area] of that surface.',
        distractors: ['mass', 'volume'],
      },
      'ws-hyp-mxt8c1mh-fh1n': {
        title: 'Question 9',
        sentence: 'When surface area increases, then pressure decreases',
        piecesById: {
          'hp-0-1mi': 'When',
          'hp-1-1mi': 'increases',
          'hp-2-1mi': 'surface',
          'hp-3-1mi': 'area',
          'hp-4-1mi': ', then',
          'hp-5-1mi': 'decreases',
          'hp-6-1mi': 'pressure',
        },
        verbAlternatives: ['increases', 'stays constant'],
        variableAlternatives: ['force'],
      },
      'ws-tbl-mxt8c1mi-32qf': {
        title: 'Question 10 - Calculating Pressure',
        columns: ['Perpendicular Force F (N)', 'Area A (m²)', 'Pressure p (Pa)'],
      },
      'ws-grp-mxt8c1mi-p9uf': {
        title: 'Pressure vs. Area Graph',
        xLabel: 'Area A (m²)',
        yLabel: 'Pressure p (Pa)',
      },
      'ws-upl-mxt8c1mj-lud0': {
        title: 'Question 11',
        prompt:
          'Why do knives and scissors have very thin blades (small contact area)? Explain using the definition and formula of pressure.',
      },
    },
  },
};

export const SHOWCASE_TITLE_TO_ID_EN: Readonly<Record<string, string>> = {
  'η δημιουργια ηφαιστειου': 'showcase-seed-0',
  'η φωτοσυνθεση': 'showcase-seed-1',
  'φωτοσυνθεση': 'showcase-seed-1',
  'ηλεκτρικη αντισταση': 'showcase-seed-2',
  'κυκλος νερου': 'showcase-seed-3',
  'ο κυκλος του νερου': 'showcase-seed-3',
  'davinci': 'showcase-seed-4',
  'λεοναρντο ντα βιντσι': 'showcase-seed-4',
  'einstein': 'showcase-seed-5',
  'αλμπερτ αινσταιν': 'showcase-seed-5',
  'το κυτταρο': 'showcase-seed-6',
  'φασεις & μεταβολες του νερου': 'showcase-seed-7',
  'διαφορα δυναμικου': 'showcase-tutorial-diafora-dynamikou',
  'νομος hooke': 'showcase-tutorial-nomos-hooke',
  'επιλυση σεναριου': 'showcase-tutorial-epilysi-senariou',
  'φυλλο εργασιας - πιεση': 'showcase-tutorial-epilysi-senariou',
};
