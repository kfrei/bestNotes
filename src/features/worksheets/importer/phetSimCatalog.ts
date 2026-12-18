/**
 * Curated whitelist of real PhET HTML5 simulations for the AI Worksheet Generator.
 * The model may ONLY pick an id from this list (or "none"), so it can never invent a broken link.
 * `fitsEl` / `notForEl` describe precisely which school topics each sim fits, so the model
 * can reject a near-miss (e.g. "Under Pressure" is hydrostatic pressure, NOT solid pressure p = F/A).
 */
export interface PhetSimEntry {
  id: string;
  slug: string;
  titleEl: string;
  fitsEl: string;
  notForEl?: string;
  keywords: string[];
}

export const PHET_SIM_CATALOG: PhetSimEntry[] = [
  {
    id: 'phet-under-pressure',
    slug: 'under-pressure',
    titleEl: 'Υπό Πίεση',
    fitsEl: 'Υδροστατική πίεση σε υγρά (p = ρ·g·h), ατμοσφαιρική πίεση, πίεση σε βάθος',
    notForEl: 'Για πίεση στερεών (p = F/A, εμβαδόν) ταιριάζει μόνο μερικώς — καλύπτει πίεση σε υγρά & αέρα',
    keywords: ['υδροστατικ', 'ατμοσφαιρ', 'πιεση', 'βαθος', 'ρευστ', 'υγρ', 'pressure'],
  },
  {
    id: 'phet-buoyancy',
    slug: 'buoyancy',
    titleEl: 'Άνωση',
    fitsEl: 'Άνωση, αρχή του Αρχιμήδη, πλεύση & βύθιση',
    keywords: ['ανωση', 'αρχιμηδ', 'πλευση', 'βυθισ', 'buoyancy'],
  },
  {
    id: 'phet-density',
    slug: 'density',
    titleEl: 'Πυκνότητα',
    fitsEl: 'Πυκνότητα ρ = m/V, μάζα & όγκος υλικών',
    keywords: ['πυκνοτ', 'ογκος', 'μαζα', 'density'],
  },
  {
    id: 'phet-forces-and-motion-basics',
    slug: 'forces-and-motion-basics',
    titleEl: 'Δυνάμεις και Κίνηση: Βασικά',
    fitsEl: 'Συνισταμένη δύναμη, ισορροπία, τριβή, νόμοι Νεύτωνα (βασικό επίπεδο)',
    keywords: ['δυναμ', 'συνισταμεν', 'ισορροπ', 'νευτων', 'τριβ', 'force'],
  },
  {
    id: 'phet-friction',
    slug: 'friction',
    titleEl: 'Τριβή',
    fitsEl: 'Τριβή σε μικροσκοπικό επίπεδο, θερμοκρασία από τριβή',
    keywords: ['τριβ', 'friction'],
  },
  {
    id: 'phet-hookes-law',
    slug: 'hookes-law',
    titleEl: 'Νόμος του Hooke',
    fitsEl: 'Ελατήρια, νόμος του Hooke F = k·Δx, σταθερά ελατηρίου',
    keywords: ['hooke', 'ελατηρ', 'επιμηκυνσ', 'σταθερα k'],
  },
  {
    id: 'phet-masses-and-springs-basics',
    slug: 'masses-and-springs-basics',
    titleEl: 'Μάζες και Ελατήρια: Βασικά',
    fitsEl: 'Ελατήρια με μάζες, επιμήκυνση, βάρος',
    keywords: ['ελατηρ', 'μαζα', 'βαρος', 'spring'],
  },
  {
    id: 'phet-pendulum-lab',
    slug: 'pendulum-lab',
    titleEl: 'Εργαστήριο Εκκρεμούς',
    fitsEl: 'Απλό εκκρεμές, περίοδος, ταλάντωση',
    keywords: ['εκκρεμ', 'περιοδ', 'ταλαντωσ', 'pendulum'],
  },
  {
    id: 'phet-energy-skate-park-basics',
    slug: 'energy-skate-park-basics',
    titleEl: 'Πάρκο Ενέργειας για Skateboard: Βασικά',
    fitsEl: 'Κινητική & δυναμική ενέργεια, διατήρηση μηχανικής ενέργειας',
    keywords: ['ενεργει', 'κινητικ', 'δυναμικ', 'μηχανικ', 'διατηρησ'],
  },
  {
    id: 'phet-energy-forms-and-changes',
    slug: 'energy-forms-and-changes',
    titleEl: 'Μορφές και Μετατροπές Ενέργειας',
    fitsEl: 'Μορφές ενέργειας, μετατροπές, θερμότητα, απόδοση',
    keywords: ['μορφες ενεργ', 'μετατροπ', 'θερμοτ', 'αποδοσ'],
  },
  {
    id: 'phet-states-of-matter-basics',
    slug: 'states-of-matter-basics',
    titleEl: 'Καταστάσεις της Ύλης: Βασικά',
    fitsEl: 'Στερεά, υγρά, αέρια, αλλαγές κατάστασης, μικρόκοσμος',
    keywords: ['καταστασ', 'τηξη', 'βρασμ', 'εξατμισ', 'στερε', 'αερι'],
  },
  {
    id: 'phet-gas-properties',
    slug: 'gas-properties',
    titleEl: 'Ιδιότητες Αερίων',
    fitsEl: 'Πίεση, όγκος, θερμοκρασία αερίων, νόμοι αερίων',
    keywords: ['αερι', 'θερμοκρασ', 'boyle', 'charles', 'νομοι αεριων'],
  },
  {
    id: 'phet-circuit-construction-kit-dc',
    slug: 'circuit-construction-kit-dc',
    titleEl: 'Κατασκευή Κυκλώματος (DC)',
    fitsEl: 'Ηλεκτρικό κύκλωμα, σύνδεση σε σειρά & παράλληλα, αμπερόμετρο, βολτόμετρο',
    keywords: ['κυκλωμ', 'ρευμα', 'λαμπτηρ', 'μπαταρ', 'σειρα', 'παραλληλ', 'circuit'],
  },
  {
    id: 'phet-ohms-law',
    slug: 'ohms-law',
    titleEl: 'Νόμος του Ohm',
    fitsEl: 'Νόμος του Ohm V = I·R, αντίσταση',
    keywords: ['ohm', 'ωμ', 'αντιστασ', 'ταση', 'ενταση'],
  },
  {
    id: 'phet-resistance-in-a-wire',
    slug: 'resistance-in-a-wire',
    titleEl: 'Αντίσταση σε Σύρμα',
    fitsEl: 'Αντίσταση αγωγού R = ρ·L/A, μήκος & διατομή',
    keywords: ['αντιστασ', 'αγωγ', 'συρμα', 'ειδικη αντιστασ'],
  },
  {
    id: 'phet-balloons-and-static-electricity',
    slug: 'balloons-and-static-electricity',
    titleEl: 'Μπαλόνια και Στατικός Ηλεκτρισμός',
    fitsEl: 'Ηλέκτριση με τριβή, φορτία, έλξη & άπωση',
    keywords: ['ηλεκτρισ', 'φορτι', 'στατικ', 'ελξη', 'απωση'],
  },
  {
    id: 'phet-coulombs-law',
    slug: 'coulombs-law',
    titleEl: 'Νόμος του Coulomb',
    fitsEl: 'Ηλεκτρική δύναμη μεταξύ φορτίων, νόμος Coulomb',
    keywords: ['coulomb', 'κουλομπ', 'ηλεκτρικη δυναμ'],
  },
  {
    id: 'phet-wave-on-a-string',
    slug: 'wave-on-a-string',
    titleEl: 'Κύμα σε Χορδή',
    fitsEl: 'Κύματα, μήκος κύματος, συχνότητα, πλάτος, στάσιμα κύματα',
    keywords: ['κυμα', 'συχνοτ', 'πλατος', 'μηκος κυματ', 'χορδ'],
  },
  {
    id: 'phet-bending-light',
    slug: 'bending-light',
    titleEl: 'Διάθλαση του Φωτός',
    fitsEl: 'Ανάκλαση, διάθλαση, δείκτης διάθλασης, ολική ανάκλαση',
    keywords: ['διαθλασ', 'ανακλασ', 'φως', 'snell'],
  },
  {
    id: 'phet-gravity-and-orbits',
    slug: 'gravity-and-orbits',
    titleEl: 'Βαρύτητα και Τροχιές',
    fitsEl: 'Βαρύτητα, τροχιές πλανητών & δορυφόρων',
    keywords: ['βαρυτ', 'τροχι', 'πλανητ', 'δορυφορ', 'ηλιακ'],
  },
  {
    id: 'phet-projectile-motion',
    slug: 'projectile-motion',
    titleEl: 'Κίνηση Βλήματος',
    fitsEl: 'Οριζόντια & πλάγια βολή, βεληνεκές',
    keywords: ['βολη', 'βλημα', 'βεληνεκ', 'projectile'],
  },
  {
    id: 'phet-balancing-act',
    slug: 'balancing-act',
    titleEl: 'Ισορροπία Ζυγού',
    fitsEl: 'Ροπή, ισορροπία μοχλού, ζυγός',
    keywords: ['ροπη', 'μοχλ', 'ζυγ', 'ισορροπ'],
  },
  {
    id: 'phet-build-an-atom',
    slug: 'build-an-atom',
    titleEl: 'Φτιάξε ένα Άτομο',
    fitsEl: 'Δομή ατόμου, πρωτόνια, νετρόνια, ηλεκτρόνια, ιόντα',
    keywords: ['ατομ', 'πρωτον', 'νετρον', 'ηλεκτρον', 'ιον'],
  },
  {
    id: 'phet-ph-scale-basics',
    slug: 'ph-scale-basics',
    titleEl: 'Κλίμακα pH: Βασικά',
    fitsEl: 'Οξέα, βάσεις, κλίμακα pH, αραίωση',
    keywords: ['ph', 'οξ', 'βασ', 'ουδετερ'],
  },
  {
    id: 'phet-concentration',
    slug: 'concentration',
    titleEl: 'Συγκέντρωση',
    fitsEl: 'Διαλύματα, συγκέντρωση, κορεσμός, διαλυτότητα',
    keywords: ['διαλυμ', 'συγκεντρωσ', 'κορεσμ', 'διαλυτ'],
  },
  {
    id: 'phet-balancing-chemical-equations',
    slug: 'balancing-chemical-equations',
    titleEl: 'Ισοστάθμιση Χημικών Εξισώσεων',
    fitsEl: 'Χημικές αντιδράσεις, ισοστάθμιση, συντελεστές, αρχή διατήρησης μάζας',
    keywords: ['αντιδρασ', 'ισοσταθμισ', 'χημικη εξισωσ', 'συντελεστ'],
  },
  {
    id: 'phet-molecule-shapes',
    slug: 'molecule-shapes',
    titleEl: 'Σχήματα Μορίων',
    fitsEl: 'Γεωμετρία μορίων, δεσμοί, VSEPR',
    keywords: ['μορι', 'δεσμ', 'γεωμετρια μορ'],
  },
];

function normalizeGreek(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ς/g, 'σ');
}

/** Pick up to `limit` candidate sims whose keywords match the topic / page title / page text start. */
export function findCandidatePhetSims(topicText: string, limit = 8): PhetSimEntry[] {
  const hay = normalizeGreek(topicText);
  const words = new Set(hay.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  const scored = PHET_SIM_CATALOG.map((sim) => {
    let score = 0;
    for (const kw of sim.keywords) {
      const k = normalizeGreek(kw);
      if (!k) continue;
      if (k.length <= 3) {
        // Very short stems (e.g. «ph», «ιον», «ωμ») must match a whole word, never a substring
        if (words.has(k)) score += 1;
      } else if (hay.includes(k)) {
        score += k.length >= 6 ? 2 : 1;
      }
    }
    return { sim, score };
  })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.sim);
}

export function buildPhetSimUrl(sim: PhetSimEntry, locale: 'el' | 'en'): string {
  const lang = locale === 'el' ? 'el' : 'en';
  return `https://phet.colorado.edu/sims/html/${sim.slug}/latest/${sim.slug}_${lang}.html`;
}
