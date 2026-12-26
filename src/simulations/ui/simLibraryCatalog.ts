export type SimLibraryCategory = 'all' | 'mechanics' | 'chemistry' | 'electricity' | 'biology';

export interface SimLibraryItem {
  id: string;
  title: string;
  titleEn: string;
  subtitle: string;
  subtitleEn: string;
  category: Exclude<SimLibraryCategory, 'all'>;
  categoryLabel: string;
  categoryLabelEn: string;
  badgeText?: string;
  url: string;
  thumbnailUrl: string;
  accentColor: string;
  /** Default height/width aspect ratio when embedded directly inside a note page */
  embedAspectRatio: number;
}

export const SIM_CATEGORY_META: Record<
  Exclude<SimLibraryCategory, 'all'>,
  { label: string; labelEn: string; color: string }
> = {
  mechanics: { label: 'Μηχανική', labelEn: 'Mechanics', color: '#234978' },
  chemistry: { label: 'Χημεία', labelEn: 'Chemistry', color: '#0d9488' },
  electricity: { label: 'Ηλεκτρισμός', labelEn: 'Electricity', color: '#d97706' },
  biology: { label: 'Βιολογία', labelEn: 'Biology', color: '#15803d' },
};

export const SIM_LIBRARY_ITEMS: readonly SimLibraryItem[] = [
  {
    id: 'video-analysis',
    title: 'Video Motion Analysis',
    titleEn: 'Video Motion Analysis',
    subtitle: 'Καρέ-καρέ ανάλυση πραγματικών βίντεο (ή δικού σου) με κλίμακα, άξονες & διαγράμματα Θέσης–Ταχύτητας.',
    subtitleEn: 'Frame-by-frame analysis of real motion videos (or your own) with scale, axes & Position–Velocity graphs.',
    category: 'mechanics',
    categoryLabel: SIM_CATEGORY_META.mechanics.label,
    categoryLabelEn: SIM_CATEGORY_META.mechanics.labelEn,
    url: '/simulations/video-analysis/index.html',
    thumbnailUrl: '/simulations/thumbs/video-analysis.jpg?v=3',
    accentColor: SIM_CATEGORY_META.mechanics.color,
    embedAspectRatio: 0.92,
  },
  {
    id: 'buoyancy',
    title: 'Άνωση και δυνάμεις υγρών',
    titleEn: 'Buoyancy & Fluid Forces',
    subtitle: 'Βύθισε το σώμα στο δοχείο για να συγκρίνεις Βάρος, Άνωση και δυνάμεις υδροστατικής πίεσης.',
    subtitleEn: 'Immerse the block in the beaker to compare Weight, Buoyancy, and hydrostatic pressure forces.',
    category: 'mechanics',
    categoryLabel: SIM_CATEGORY_META.mechanics.label,
    categoryLabelEn: SIM_CATEGORY_META.mechanics.labelEn,
    url: '/simulations/buoyancy/index.html',
    thumbnailUrl: '/simulations/thumbs/buoyancy.jpg',
    accentColor: SIM_CATEGORY_META.mechanics.color,
    embedAspectRatio: 0.88,
  },
  {
    id: 'states-of-matter',
    title: 'Καταστάσεις Ύλης',
    titleEn: 'States of Matter',
    subtitle: 'Μοριακό μοντέλο Στερεής, Υγρής και Αέριας κατάστασης με ρυθμιζόμενη θερμοκρασία (−30°C έως 130°C).',
    subtitleEn: 'Molecular model of Solid, Liquid, and Gas states with adjustable temperature (−30°C to 130°C).',
    category: 'chemistry',
    categoryLabel: SIM_CATEGORY_META.chemistry.label,
    categoryLabelEn: SIM_CATEGORY_META.chemistry.labelEn,
    url: '/simulations/states-of-matter/index.html',
    thumbnailUrl: '/simulations/thumbs/states-of-matter.jpg',
    accentColor: SIM_CATEGORY_META.chemistry.color,
    embedAspectRatio: 0.82,
  },
  {
    id: 'animal-cell',
    title: 'Ζωικό Κύτταρο',
    titleEn: 'Animal Cell',
    subtitle: 'Διαδραστική εξερεύνηση των 6 βασικών οργανιδίων του ζωικού κυττάρου με οπτική ανάδειξη & περιγραφή.',
    subtitleEn: 'Interactive exploration of the 6 key animal cell organelles with visual highlighting & descriptions.',
    category: 'biology',
    categoryLabel: SIM_CATEGORY_META.biology.label,
    categoryLabelEn: SIM_CATEGORY_META.biology.labelEn,
    url: '/simulations/animal-cell/index.html',
    thumbnailUrl: '/simulations/thumbs/animal-cell.jpg',
    accentColor: SIM_CATEGORY_META.biology.color,
    embedAspectRatio: 0.86,
  },
  {
    id: 'plant-cell',
    title: 'Φυτικό Κύτταρο',
    titleEn: 'Plant Cell',
    subtitle: 'Διαδραστική εξερεύνηση των 8 οργανιδίων του φυτικού κυττάρου (χλωροπλάστης, χυμοτόπιο, κυτταρικό τοίχωμα κ.ά.).',
    subtitleEn: 'Interactive exploration of the 8 plant cell organelles (chloroplast, vacuole, cell wall & more).',
    category: 'biology',
    categoryLabel: SIM_CATEGORY_META.biology.label,
    categoryLabelEn: SIM_CATEGORY_META.biology.labelEn,
    url: '/simulations/plant-cell/index.html',
    thumbnailUrl: '/simulations/thumbs/plant-cell.jpg',
    accentColor: SIM_CATEGORY_META.biology.color,
    embedAspectRatio: 0.9,
  },
  {
    id: 'electronmotion',
    title: 'Κίνηση ηλεκτρονίου στο πλέγμα μετάλλου',
    titleEn: 'Electron Motion in a Metal Lattice',
    subtitle: 'Μικροσκοπικό μοντέλο θερμικής κίνησης και κρούσεων ελεύθερων ηλεκτρονίων με τα ιόντα του πλέγματος.',
    subtitleEn: 'Microscopic model of thermal motion and collisions of free electrons with metal lattice ions.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    categoryLabelEn: SIM_CATEGORY_META.electricity.labelEn,
    url: '/simulations/electronmotion/index.html',
    thumbnailUrl: '/simulations/thumbs/electronmotion.jpg',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'conductors_insulators',
    title: 'Αγωγοί & Μονωτές',
    titleEn: 'Conductors & Insulators',
    subtitle: 'Διαδραστική σύγκριση αγωγών και μονωτών με οπτικοποίηση ελεύθερων και δεσμευμένων ηλεκτρονίων.',
    subtitleEn: 'Interactive comparison of conductors and insulators visualizing free vs. bound electrons.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    categoryLabelEn: SIM_CATEGORY_META.electricity.labelEn,
    url: '/simulations/conductors_insulators/index.html',
    thumbnailUrl: '/simulations/thumbs/conductors_insulators.jpg',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'metal_conductivity',
    title: 'Αγωγιμότητα Μετάλλων',
    titleEn: 'Metal Conductivity',
    subtitle: 'Επίδραση της θερμοκρασίας και των ταλαντώσεων του πλέγματος στην ηλεκτρική αγωγιμότητα.',
    subtitleEn: 'Effect of temperature and lattice vibrations on electrical conductivity in metals.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    categoryLabelEn: SIM_CATEGORY_META.electricity.labelEn,
    url: '/simulations/metal_conductivity/index.html',
    thumbnailUrl: '/simulations/thumbs/metal_conductivity.jpg',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'dccurrent',
    title: 'Ηλεκτρικό ρεύμα',
    titleEn: 'Electric Current (DC)',
    subtitle: 'Προσανατολισμένη κίνηση φορτίων σε κύκλωμα συνεχούς ρεύματος, τάση και ένταση.',
    subtitleEn: 'Directed charge flow in a direct-current circuit showing voltage and current intensity.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    categoryLabelEn: SIM_CATEGORY_META.electricity.labelEn,
    url: '/simulations/dccurrent/index.html',
    thumbnailUrl: '/simulations/thumbs/dccurrent.jpg',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.68,
  },
  {
    id: 'dccurrenthydraylic',
    title: 'Ηλεκτρικό ρεύμα — Υδραυλικό Ανάλογο',
    titleEn: 'Electric Current — Hydraulic Analogy',
    subtitle: 'Εποπτική αναλογία ηλεκτρικού κυκλώματος με υδραυλική αντλία, πίεση και ροή νερού.',
    subtitleEn: 'Visual analogy of an electric circuit with a hydraulic pump, water pressure, and flow.',
    category: 'electricity',
    categoryLabel: SIM_CATEGORY_META.electricity.label,
    categoryLabelEn: SIM_CATEGORY_META.electricity.labelEn,
    url: '/simulations/dccurrenthydraylic/index.html',
    thumbnailUrl: '/simulations/thumbs/dccurrenthydraylic.jpg',
    accentColor: SIM_CATEGORY_META.electricity.color,
    embedAspectRatio: 0.78,
  },
] as const;

export function getSimLibraryItemById(id: string): SimLibraryItem | undefined {
  return SIM_LIBRARY_ITEMS.find((it) => it.id === id);
}

export function getSimDisplayTitle(item: SimLibraryItem, locale: string): string {
  return locale === 'en' ? item.titleEn : item.title;
}

export function getSimDisplaySubtitle(item: SimLibraryItem, locale: string): string {
  return locale === 'en' ? item.subtitleEn : item.subtitle;
}

export function getSimDisplayCategoryLabel(item: SimLibraryItem, locale: string): string {
  return locale === 'en' ? item.categoryLabelEn : item.categoryLabel;
}

export function buildSimUrl(
  baseUrl: string,
  locale: string,
  opts?: { embedded?: boolean }
): string {
  const params: string[] = [];
  if (opts?.embedded) params.push('embedded=1');
  if (locale === 'en') params.push('lang=en');
  if (params.length === 0) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}${params.join('&')}`;
}
