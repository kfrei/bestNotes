import type { NotePage, SavedGravityPreset } from '../../types/note';
import {
  getValidCircuitSims,
  isExplicitCircuitComponentShape,
} from '../modules/circuits/circuitPageSelectors';
import {
  selectValidAtomSims,
  selectValidForceSims,
  selectValidSpringSims,
} from '../engine/simPageSelectorsAndCrossJump';

export type UnifiedMiniSimCategory =
  | 'gravity'
  | 'circuits'
  | 'springs'
  | 'forces'
  | 'heat'
  | 'atoms';

export interface UnifiedMiniSimEntry {
  id: string;
  category: UnifiedMiniSimCategory;
  label: string;
  gravityPreset?: SavedGravityPreset;
  simId?: string;
}

const BOILERPLATE_SIM_NAME_RE =
  /^(sim|ελ|ελατήριο|κύκλωμα|δυν|δύναμη|δυνάμεις|εκκρεμές|κεκλιμένο|θερμότητα|άτομο|μηχανική|προσομοίωση|πείραμα)\s*#?\d+$/i;

function formatCleanSimLabel(
  rawName: string | undefined,
  categoryTitle: string,
  idx: number,
  totalInCategory: number
): string {
  const trimmed = rawName?.trim() || '';
  if (trimmed && !BOILERPLATE_SIM_NAME_RE.test(trimmed)) {
    return trimmed;
  }
  return totalInCategory > 1 ? `${categoryTitle} #${idx + 1}` : categoryTitle;
}

/**
 * Returns all valid saved Mechanics (Gravity) presets on a page whose strokes or images
 * still exist on the page, preserving 100% backward compatibility with `page.savedGravityPreset`.
 */
export function getPageGravityPresets(page: NotePage | undefined): SavedGravityPreset[] {
  if (!page) return [];
  const raw: SavedGravityPreset[] =
    Array.isArray(page.savedGravityPresets) && page.savedGravityPresets.length > 0
      ? page.savedGravityPresets
      : page.savedGravityPreset
      ? [page.savedGravityPreset]
      : [];
  if (raw.length === 0) return [];
  const strokeIdSet = new Set((page.strokes || []).map((s) => s.id));
  const imageIdSet = new Set((page.images || []).map((im) => im.id));
  return raw.filter(
    (preset) =>
      (preset.strokeIds || []).some((id) => strokeIdSet.has(id)) ||
      (preset.imageIds || []).some((id) => imageIdSet.has(id))
  );
}

/**
 * Collects ALL valid saved simulations of every category on `page` into one unified ordered list
 * for the draggable Universal Mini Simulation Player (works in both Editor and Live PDF,
 * automatically recognizing all legacy notebooks while ignoring deleted/orphaned ghost sims).
 */
export function getUnifiedMiniSimEntries(page: NotePage | undefined): UnifiedMiniSimEntry[] {
  if (!page) return [];
  const entries: UnifiedMiniSimEntry[] = [];
  const strokeById = new Map((page.strokes || []).map((s) => [s.id, s]));

  // 1. Mechanics (GravityLab) presets
  const gPresets = getPageGravityPresets(page);
  gPresets.forEach((preset, idx) => {
    entries.push({
      id: preset.id || `gravity-${idx + 1}`,
      category: 'gravity',
      label: formatCleanSimLabel(preset.name, 'Μηχανική', idx, gPresets.length),
      gravityPreset: preset,
    });
  });

  // 2. Electric Circuits (strictly validate strokes still exist AND contain a real circuit component or >=3 strokes)
  const circuits = getValidCircuitSims(page).filter((cs) => {
    const liveStrokes = (cs.strokeIds || [])
      .map((id) => strokeById.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    return (
      liveStrokes.some((s) => isExplicitCircuitComponentShape(s.shapeType)) ||
      liveStrokes.length >= 3
    );
  });
  circuits.forEach((cs, idx) => {
    entries.push({
      id: `circuit-${cs.id}`,
      category: 'circuits',
      label: formatCleanSimLabel(cs.name, 'Κύκλωμα', idx, circuits.length),
      simId: cs.id,
    });
  });

  // 3. Springs & Hooke's Law (only valid springs still on the page; group Hooke multi-springs into ONE entry)
  const validSprings = selectValidSpringSims(page);
  const hasHookeMultiSpring =
    validSprings.length >= 2 &&
    validSprings.some(
      (sp) =>
        Boolean(sp.showHookeCanvasTable) ||
        Boolean(sp.graphs?.hooke?.visible) ||
        (sp.hookeMeasurements && sp.hookeMeasurements.length > 0)
    );
  if (hasHookeMultiSpring) {
    const primarySpring =
      validSprings.find((sp) => sp.id === page.activeSpringSimId) || validSprings[0];
    entries.push({
      id: `spring-hooke-${primarySpring.id}`,
      category: 'springs',
      label: 'Νόμος Hooke',
      simId: primarySpring.id,
    });
  } else {
    validSprings.forEach((sp, idx) => {
      entries.push({
        id: `spring-${sp.id}`,
        category: 'springs',
        label: formatCleanSimLabel(sp.name, 'Ελατήριο', idx, validSprings.length),
        simId: sp.id,
      });
    });
  }

  // 4. Forces & Pendulum (strictly valid sims still on the page)
  const forces = selectValidForceSims(page);
  forces.forEach((fs, idx) => {
    const baseName = fs.mode === 'pendulum' ? 'Εκκρεμές' : 'Δυνάμεις';
    entries.push({
      id: `force-${fs.id}`,
      category: 'forces',
      label: formatCleanSimLabel(fs.name, baseName, idx, forces.length),
      simId: fs.id,
    });
  });

  // 5. Heat & Thermodynamics (only active heat sims that still have at least 1 object)
  const heats = (page.heatSims || []).filter((hs) =>
    Boolean(hs && Array.isArray(hs.objects) && hs.objects.length > 0)
  );
  heats.forEach((hs, idx) => {
    entries.push({
      id: `heat-${hs.id}`,
      category: 'heat',
      label: formatCleanSimLabel(hs.name, 'Θερμότητα', idx, heats.length),
      simId: hs.id,
    });
  });

  // 6. Atoms & Chemical Reactions (strictly valid atom sims still on the page)
  const atoms = selectValidAtomSims(page);
  atoms.forEach((as, idx) => {
    entries.push({
      id: `atom-${as.id}`,
      category: 'atoms',
      label: formatCleanSimLabel(as.name, 'Άτομο', idx, atoms.length),
      simId: as.id,
    });
  });

  return entries;
}
