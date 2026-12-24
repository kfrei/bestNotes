export type SimLibraryCategory = 'all' | 'mechanics' | 'chemistry' | 'electricity' | 'biology';

export interface SimLibraryItem {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<SimLibraryCategory, 'all'>;
  categoryLabel: string;
  badgeText?: string;
  url: string;
  accentColor: string;
  /** Default height/width aspect ratio when embedded directly inside a note page */
  embedAspectRatio: number;
}

export const SIM_CATEGORY_META: Record<
  Exclude<SimLibraryCategory, 'all'>,
  { label: string; color: string }
> = {
  mechanics: { label: 'Μηχανική', color: '#234978' },
  chemistry: { label: 'Χημεία', color: '#0d9488' },
  electricity: { label: 'Ηλεκτρισμός', color: '#d97706' },
  biology: { label: 'Βιολογία', color: '#15803d' },
};

export const SIM_LIBRARY_ITEMS: readonly SimLibraryItem[] = [
  {
    id: 'video-analysis',
    title: 'Video Motion Analysis',
    subtitle: 'Καρέ-καρέ ανάλυση 11 πραγματικών βίντεο (ή δικού σου) με κλίμακα, άξονες & διαγράμματα Θέσης–Ταχύτητας.',
    category: 'mechanics',
    categoryLabel: SIM_CATEGORY_META.mechanics.label,
    badgeText: '11 Βίντεο + Upload',
    url: '/simulations/video-analysis/index.html',
    accentColor: SIM_CATEGORY_META.mechanics.color,
    embedAspectRatio: 0.92,
  },
  {
    id: 'buoyancy',
    title: 'Άνωση και δυνάμεις υγρών',
    subtitle: 'Βύθισε το σώμα στο δοχείο για να συγκρίνεις Βάρος, Άνωση και δυνάμεις υδροστατικής πίεσης.',
    category: 'mechanics',
    categoryLabel: SIM_CATEGORY_META.mechanics.label,
    url: '/simulations/buoyancy/index.html',
    accentColor: SIM_CATEGORY_META.mechanics.color,
    embedAspectRatio: 0.88,
  },
  {
    id: 'states-of-matter',
    title: 'Καταστάσεις Ύλης',
    subtitle: 'Μοριακό μοντέλο Στερεής, Υγρής και Αέριας κατάστασης με ρυθμιζόμενη θερμοκρασία (−30°C έως 130°C).',
    category: 'chemistry',
    categoryLabel: SIM_CATEGORY_META.chemistry.label,
    url: '/simulations/states-of-matter/index.html',
    accentColor: SIM_CATEGORY_META.chemistry.color,
    embedAspectRatio: 0.82,
  },
  {
    id: 'animal-cell',
    title: 'Ζωικό Κύτταρο',
    subtitle: 'Διαδραστική εξερεύνηση των 6 βασικών οργανιδίων του ζωικού κυττάρου με οπτική ανάδειξη & περιγραφή.',
    category: 'biology',
    categoryLabel: SIM_CATEGORY_META.biology.label,
    url: '/simulations/animal-cell/index.html',
    accentColor: SIM_CATEGORY_META.biology.color,
    embedAspectRatio: 0.86,
  },
  {
    id: 'plant-cell',
    title: 'Φυτικό Κύτταρο',
    subtitle: 'Διαδραστική εξερεύνηση των 8 οργανιδίων του φυτικού κυττάρου (χλωροπλάστης, χυμοτόπιο, κυτταρικό τοίχωμα κ.ά.).',
    category: 'biology',
    categoryLabel: SIM_CATEGORY_META.biology.label,
    url: '/simulations/plant-cell/index.html',
    accentColor: SIM_CATEGORY_META.biology.color,
    embedAspectRatio: 0.9,
  },
  {
    id: 'electronmotion',
    title: 'Κίνηση ηλεκτρονίου στο πλέγμα μετάλλου',
    subtitle: 'Μικροσκοπικό μοντέλο θερμικής κίνησης και κρούσεων ελεύθερων ηλεκτρονίων με τα ιόντα του πλέγματος.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    url: '/simulations/electronmotion/index.html',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'conductors_insulators',
    title: 'Αγωγοί & Μονωτές',
    subtitle: 'Διαδραστική σύγκριση αγωγών και μονωτών με οπτικοποίηση ελεύθερων και δεσμευμένων ηλεκτρονίων.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    url: '/simulations/conductors_insulators/index.html',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'metal_conductivity',
    title: 'Αγωγιμότητα Μετάλλων',
    subtitle: 'Επίδραση της θερμοκρασίας και των ταλαντώσεων του πλέγματος στην ηλεκτρική αγωγιμότητα.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    url: '/simulations/metal_conductivity/index.html',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'dccurrent',
    title: 'Ηλεκτρικό ρεύμα',
    subtitle: 'Προσανατολισμένη κίνηση φορτίων σε κύκλωμα συνεχούς ρεύματος, τάση και ένταση.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    url: '/simulations/dccurrent/index.html',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'dccurrenthydraylic',
    title: 'Ηλεκτρικό ρεύμα — Υδραυλικό Ανάλογο',
    subtitle: 'Εποπτική αναλογία ηλεκτρικού κυκλώματος με υδραυλική αντλία, πίεση και ροή νερού.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    url: '/simulations/dccurrenthydraylic/index.html',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.78,
  },
] as const;

export function getSimLibraryItemById(id: string): SimLibraryItem | undefined {
  return SIM_LIBRARY_ITEMS.find((it) => it.id === id);
}
