import type { NotePage, StrokeObject } from "../../../types/note";
import { AtomSimConfig, getPageLogicalHeight, getPageLogicalWidth } from "../../../types/note";
import { buildAtomNodesAndBondsForTerm, formatChemEquationText, getNaturalOuterOrbitRadiusPx, inferReactionFromCanvasAtoms, validateAndCorrectChemicalEquation } from "../../../utils/periodicTableData";

export interface AtomSimActionContext {
  activePage: NotePage;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function executeAtomSimAction(sim: AtomSimConfig | null, action: string, ctxParams: AtomSimActionContext): void {
  const {
    activeChemCorrectionRef,
    activePage,
    atomOverlayHitRef,
    atomReactionAnimRef,
    computeReactionBondsForAtomSim,
    getStrokeBounds,
    lastChemCorrectionClickTimeRef,
    selectedReactionSimIdRef,
    setActiveChemCorrection,
    setAtomReactionAnim,
    setSelectedReactionSimId,
    triggerAtomReactionAnimation,
    updateActivePage
  } = ctxParams;

      if (!sim) return;

      // Έξυπνη εύρεση ελεύθερου χώρου (Κάτω -> Δεξιά -> Αριστερά -> Πάνω) ώστε τα 2D & 3D μοντέλα
      // να μη βγαίνουν ποτέ εκτός σελίδας όταν η αντίδραση βρίσκεται χαμηλά ή κοντά στα άκρα, και να αποφεύγουν υπάρχοντα γραπτά!
      const findSmartModelPlacementForSim = (
        s: AtomSimConfig,
        modelW: number,
        modelH: number
      ): { x1: number; y1: number; cx: number; cy: number } => {
        const pW = getPageLogicalWidth(activePage);
        const pH = getPageLogicalHeight(activePage);
        const marginX = 14;
        const marginY = 14;
        const maxBottomY = pH - 18;

        let minX = Infinity,
          maxX = -Infinity,
          minOrbitTopY = Infinity;
        for (const a of s.atoms) {
          const rOut = a.outerRadiusPx || getNaturalOuterOrbitRadiusPx(a.z);
          if (a.x - rOut < minX) minX = a.x - rOut;
          if (a.x + rOut > maxX) maxX = a.x + rOut;
          if (a.y - rOut < minOrbitTopY) minOrbitTopY = a.y - rOut;
        }
        const rScale = Math.max(0.55, Math.min(3.0, s.reactionScale || 1));
        const hitCard = atomOverlayHitRef.current?.reactionCards?.find(
          (rc: any) => rc.simId === s.id
        );

        const barCX =
          s.reactionBarX !== undefined
            ? Math.round(s.reactionBarX)
            : Number.isFinite(minX)
            ? Math.round((minX + maxX) / 2)
            : Math.round(pW / 2);
        const barTopY =
          s.reactionBarY !== undefined
            ? Math.round(s.reactionBarY)
            : Number.isFinite(minOrbitTopY)
            ? Math.max(22, Math.round(minOrbitTopY - 54))
            : 120;

        const estCardW = Math.max(
          210,
          Math.round(((s.reactionEquationText || '').length * 10 + 76) * rScale)
        );
        const estCardH = Math.round(38 * rScale);
        const cardX1 = hitCard ? hitCard.x1 : Math.max(8, barCX - estCardW / 2);
        const cardX2 = hitCard ? hitCard.x2 : cardX1 + estCardW;
        const cardY1 = hitCard ? hitCard.y1 : barTopY;
        const cardY2 = hitCard ? hitCard.y2 : barTopY + estCardH;
        const cardCX = (cardX1 + cardX2) / 2;
        const cardCY = (cardY1 + cardY2) / 2;

        // Συλλογή εμποδίων στη σελίδα (χειρόγραφα strokes, κείμενα, εικόνες, άλλες αντιδράσεις)
        const obstacles: { x1: number; y1: number; x2: number; y2: number }[] = [];
        for (const st of activePage.strokes || []) {
          const b = getStrokeBounds(st);
          if (Number.isFinite(b.minX) && Number.isFinite(b.minY)) {
            obstacles.push({
              x1: b.minX - 6,
              y1: b.minY - 6,
              x2: b.maxX + 6,
              y2: b.maxY + 6,
            });
          }
        }
        for (const t of activePage.texts || []) {
          const estTxtW = Math.max(90, Math.round((t.text || '').length * (t.fontSize || 18) * 0.55));
          obstacles.push({
            x1: t.x - 6,
            y1: t.y - 6,
            x2: t.x + estTxtW + 6,
            y2: t.y + 42,
          });
        }
        for (const img of activePage.images || []) {
          obstacles.push({
            x1: img.x - 6,
            y1: img.y - 6,
            x2: img.x + img.width + 6,
            y2: img.y + img.height + 6,
          });
        }
        for (const other of activePage.atomSims || []) {
          if (other.id === s.id) continue;
          if (other.showReactionEquation && other.reactionBarX !== undefined && other.reactionBarY !== undefined) {
            obstacles.push({
              x1: other.reactionBarX - 130,
              y1: other.reactionBarY - 12,
              x2: other.reactionBarX + 130,
              y2: other.reactionBarY + 48,
            });
          }
          if (other.showAtomsBelowReaction !== false) {
            for (const oa of other.atoms) {
              const r = oa.outerRadiusPx || getNaturalOuterOrbitRadiusPx(oa.z);
              obstacles.push({
                x1: oa.x - r - 6,
                y1: oa.y - r - 6,
                x2: oa.x + r + 6,
                y2: oa.y + r + 24,
              });
            }
          }
          if (other.show3DMolecule && other.mol3DBoxX !== undefined && other.mol3DBoxY !== undefined) {
            obstacles.push({
              x1: other.mol3DBoxX - 6,
              y1: other.mol3DBoxY - 6,
              x2: other.mol3DBoxX + 446,
              y2: other.mol3DBoxY + 230,
            });
          }
        }

        const clampX = (x: number) =>
          Math.max(marginX, Math.min(Math.max(marginX, pW - modelW - marginX), Math.round(x)));
        const clampY = (y: number) =>
          Math.max(marginY, Math.min(Math.max(marginY, maxBottomY - modelH), Math.round(y)));

        const yBelow = Math.round(cardY2 + 18);
        const xRight = Math.round(cardX2 + 20);
        const xLeft = Math.round(cardX1 - 20 - modelW);
        // Αφήνουμε 48px πάνω από την κάρτα της αντίδρασης ώστε να χωράει άνετα και το Modal Αριθμών Οξείδωσης (Α.Ο.)!
        const yAbove = Math.round(cardY1 - 48 - modelH);

        const candidates: { x1: number; y1: number; pref: number }[] = [
          // 1. Κάτω από την αντίδραση (προεπιλογή όταν υπάρχει χώρος στη σελίδα)
          { x1: clampX(cardCX - modelW / 2), y1: yBelow, pref: 0 },
          { x1: clampX(cardX2 - modelW * 0.25), y1: yBelow, pref: 30 },
          { x1: clampX(cardX1 - modelW * 0.75), y1: yBelow, pref: 35 },
          // 2. Δεξιά από την αντίδραση
          { x1: xRight, y1: clampY(cardCY - modelH / 2), pref: 65 },
          { x1: xRight, y1: clampY(cardY2 - modelH), pref: 70 },
          { x1: xRight, y1: clampY(cardY1 - 16), pref: 80 },
          // 3. Αριστερά από την αντίδραση
          { x1: xLeft, y1: clampY(cardCY - modelH / 2), pref: 75 },
          { x1: xLeft, y1: clampY(cardY2 - modelH), pref: 80 },
          { x1: xLeft, y1: clampY(cardY1 - 16), pref: 90 },
          // 4. Πάνω από την αντίδραση (κέντρο, δεξιά, αριστερά, ή λίγο ψηλότερα αν υπάρχουν γραπτά ακριβώς από πάνω)
          { x1: clampX(cardCX - modelW / 2), y1: Math.max(marginY, yAbove), pref: 105 },
          { x1: clampX(cardX2 - modelW * 0.2), y1: Math.max(marginY, yAbove), pref: 115 },
          { x1: clampX(cardX1 - modelW * 0.8), y1: Math.max(marginY, yAbove), pref: 120 },
          { x1: clampX(pW - modelW - 18), y1: Math.max(marginY, yAbove), pref: 135 },
          { x1: marginX, y1: Math.max(marginY, yAbove), pref: 140 },
          { x1: clampX(cardCX - modelW / 2), y1: Math.max(marginY, yAbove - 130), pref: 165 },
          { x1: clampX(pW - modelW - 18), y1: Math.max(marginY, yAbove - 130), pref: 175 },
          { x1: marginX, y1: Math.max(marginY, yAbove - 130), pref: 180 },
        ];

        const intersectArea = (
          ax1: number,
          ay1: number,
          ax2: number,
          ay2: number,
          bx1: number,
          by1: number,
          bx2: number,
          by2: number
        ) => {
          const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
          const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
          return ix * iy;
        };

        // Ζώνη κάρτας αντίδρασης + Modal Α.Ο. από πάνω της ώστε το μοντέλο να μην καλύπτει ποτέ την ίδια την αντίδραση
        const selfCardBox = {
          x1: cardX1 - 8,
          y1: Math.max(4, cardY1 - 46),
          x2: cardX2 + 8,
          y2: cardY2 + 8,
        };

        let best = {
          x1: clampX(cardCX - modelW / 2),
          y1: clampY(yBelow),
          score: Infinity,
        };

        for (const cand of candidates) {
          const cx1 = cand.x1;
          const cy1 = cand.y1;
          const cx2 = cx1 + modelW;
          const cy2 = cy1 + modelH;

          const overLeft = Math.max(0, marginX - cx1);
          const overRight = Math.max(0, cx2 - (pW - marginX));
          const overTop = Math.max(0, marginY - cy1);
          const overBottom = Math.max(0, cy2 - maxBottomY);
          const outOfBoundsPenalty = (overLeft + overRight + overTop + overBottom) * 50000;

          const selfOverlap =
            intersectArea(
              cx1,
              cy1,
              cx2,
              cy2,
              selfCardBox.x1,
              selfCardBox.y1,
              selfCardBox.x2,
              selfCardBox.y2
            ) * 500;

          let obsOverlap = 0;
          for (const ob of obstacles) {
            obsOverlap += intersectArea(cx1, cy1, cx2, cy2, ob.x1, ob.y1, ob.x2, ob.y2) * 15;
          }

          const distPenalty =
            Math.hypot(cx1 + modelW / 2 - cardCX, cy1 + modelH / 2 - cardCY) * 0.15;
          const totalScore = outOfBoundsPenalty + selfOverlap + obsOverlap + cand.pref + distPenalty;

          if (totalScore < best.score) {
            best = {
              x1: clampX(cx1),
              y1: clampY(cy1),
              score: totalScore,
            };
          }
        }

        return {
          x1: best.x1,
          y1: best.y1,
          cx: Math.round(best.x1 + modelW / 2),
          cy: Math.round(best.y1 + modelH / 2),
        };
      };

      const buildAlignedTermForSim = (s: AtomSimConfig, termText: string) => {
        const rawBuilt = buildAtomNodesAndBondsForTerm(termText, 0, 0);
        let rawMinX = Infinity,
          rawMaxX = -Infinity,
          rawMinY = Infinity,
          rawMaxY = -Infinity;
        for (const a of rawBuilt.atoms) {
          const rOut = a.outerRadiusPx || getNaturalOuterOrbitRadiusPx(a.z);
          if (a.x - rOut < rawMinX) rawMinX = a.x - rOut;
          if (a.x + rOut > rawMaxX) rawMaxX = a.x + rOut;
          if (a.y - rOut < rawMinY) rawMinY = a.y - rOut;
          if (a.y + rOut + 26 > rawMaxY) rawMaxY = a.y + rOut + 26;
        }
        const modelW = Number.isFinite(rawMinX)
          ? Math.max(120, Math.ceil(rawMaxX - rawMinX))
          : 180;
        const modelH = Number.isFinite(rawMinY)
          ? Math.max(120, Math.ceil(rawMaxY - rawMinY))
          : 180;

        const bestPos = findSmartModelPlacementForSim(s, modelW, modelH);
        const shiftX = Number.isFinite(rawMinX) ? Math.round(bestPos.x1 - rawMinX) : bestPos.cx;
        const shiftY = Number.isFinite(rawMinY) ? Math.round(bestPos.y1 - rawMinY) : bestPos.cy;

        return {
          atoms: rawBuilt.atoms.map((a) => ({
            ...a,
            x: a.x + shiftX,
            y: a.y + shiftY,
          })),
          bonds: rawBuilt.bonds,
        };
      };

      // Κλικ πάνω σε κόκκινο συντελεστή/δείκτη (διόρθωση): εμφανίζει/κρύβει το μήνυμα «Διόρθωση: ...»
      if (action.startsWith('click-chem-correction:')) {
        const reason = action.slice('click-chem-correction:'.length).trim();
        lastChemCorrectionClickTimeRef.current = performance.now();
        const cur = activeChemCorrectionRef.current;
        if (cur && cur.targetId === sim.id && cur.reason === reason) {
          activeChemCorrectionRef.current = null;
          setActiveChemCorrection(null);
        } else {
          const next = { targetId: sim.id, reason };
          activeChemCorrectionRef.current = next;
          setActiveChemCorrection(next);
        }
        return;
      }

      if (
        activeChemCorrectionRef.current &&
        performance.now() - lastChemCorrectionClickTimeRef.current > 180
      ) {
        activeChemCorrectionRef.current = null;
        setActiveChemCorrection(null);
      }

      // Κλικ σε εναλλακτικό Αριθμό Οξείδωσης (π.χ. [ +3 ⇒ PCl₃ ] ↔ [ +5 ⇒ PCl₅ ] ή [ +4 ⇒ SO₂ ] ↔ [ +6 ⇒ SO₃ ]) μέσα στο Modal Α.Ο.
      if (action.startsWith('switch-reaction-compound:')) {
        const nextFormulaAscii = action.slice('switch-reaction-compound:'.length).trim();
        if (!nextFormulaAscii) return;
        const targetSyms = Array.from(nextFormulaAscii.matchAll(/[A-Z][a-z]?/g)).map((m) => m[0]);
        const replaceMatchingTerm = (eqStr: string) => {
          const sides = eqStr.split(/→|->|-->/);
          if (sides.length < 2) return formatChemEquationText(nextFormulaAscii);
          const lhs = sides[0].trim();
          const rhsTerms = sides[1]
            .split('+')
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => {
              const tSyms = Array.from(t.matchAll(/[A-Z][a-z]?/g)).map((m) => m[0]);
              if (
                tSyms.length === targetSyms.length &&
                targetSyms.every((sym) => tSyms.includes(sym))
              ) {
                return nextFormulaAscii;
              }
              return t;
            });
          return `${lhs} -> ${rhsTerms.join(' + ')}`;
        };

        const baseEq = sim.userRawReactionText || sim.reactionEquationText || '';
        const updatedRaw = replaceMatchingTerm(baseEq);
        const nextVal = validateAndCorrectChemicalEquation(updatedRaw);
        const nextCorrEq = nextVal.correctedEquation;
        const rhsPart = (nextCorrEq.split('→')[1] || nextCorrEq).trim();
        const rhsTerms = rhsPart.split('+').map((t) => t.trim()).filter(Boolean);
        const matchedActiveTerm =
          rhsTerms.find((t) => {
            const tSyms = Array.from(t.matchAll(/[A-Z][a-z]?/g)).map((m) => m[0]);
            return (
              tSyms.length === targetSyms.length &&
              targetSyms.every((sym) => tSyms.includes(sym))
            );
          }) || formatChemEquationText(nextFormulaAscii);

        const viewMode = sim.reactionViewMode || '2d';
        const built = buildAlignedTermForSim(sim, matchedActiveTerm);
        const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);

        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  userRawReactionText: updatedRaw,
                  reactionEquationText: nextCorrEq,
                  activeReactionTerm: matchedActiveTerm,
                  selected3DMolId: matchedActiveTerm,
                  atoms: built.atoms,
                  bonds: built.bonds,
                  selectedAtomId: built.atoms[0]?.id,
                  showAtomsBelowReaction: viewMode === '2d',
                  show3DMolecule: viewMode === '3d',
                  mol3DBoxX: viewMode === '3d' ? best3DPos.x1 : s.mol3DBoxX,
                  mol3DBoxY: viewMode === '3d' ? best3DPos.y1 : s.mol3DBoxY,
                }
              : s
          ),
        }));
        return;
      }

      // Κλικ πάνω σε συγκεκριμένο Αντιδρών ή Προϊόν στην μπάρα της αντίδρασης:
      // Αν το κουμπί δίπλα είναι σε '2d' -> δείχνει 2D άτομα, τροχιές & δεσμούς από κάτω.
      // Αν το κουμπί δίπλα είναι σε '3d' -> δείχνει το 3D μοντέλο της ένωσης/στοιχείου!
      // 2ο κλικ στο ίδιο -> Εξαφάνιση!
      if (action.startsWith('click-reaction-term:')) {
        const termText = action.slice('click-reaction-term:'.length).trim();
        if (!termText) return;
        const viewMode = sim.reactionViewMode || '2d';
        const isSameAlreadyOpen =
          sim.activeReactionTerm === termText &&
          ((viewMode === '2d' && sim.showAtomsBelowReaction !== false && !sim.show3DMolecule) ||
            (viewMode === '3d' && !!sim.show3DMolecule));

        if (isSameAlreadyOpen) {
          // 2ο κλικ στο ίδιο -> εξαφάνιση!
          atomReactionAnimRef.current = null;
          setAtomReactionAnim(null);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    activeReactionTerm: undefined,
                    showAtomsBelowReaction: false,
                    show3DMolecule: false,
                    showBondLabel: false,
                  }
                : s
            ),
          }));
          return;
        }

        if (viewMode === '3d') {
          atomReactionAnimRef.current = null;
          setAtomReactionAnim(null);
          const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    activeReactionTerm: termText,
                    selected3DMolId: termText,
                    showAtomsBelowReaction: false,
                    show3DMolecule: true,
                    mol3DBoxX: best3DPos.x1,
                    mol3DBoxY: best3DPos.y1,
                    showChargeCloud: s.showChargeCloud ?? true,
                    showBondLabel: false,
                  }
                : s
            ),
          }));
          return;
        }

        const built = buildAlignedTermForSim(sim, termText);
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  atoms: built.atoms,
                  bonds: built.bonds,
                  selectedAtomId: built.atoms[0]?.id,
                  activeReactionTerm: termText,
                  showAtomsBelowReaction: true,
                  show3DMolecule: false,
                  showBondLabel: false,
                }
              : s
          ),
        }));
        if (built.bonds.length > 0) {
          const nextAnim = {
            simId: sim.id,
            startTime: performance.now(),
            durationMs: 2000,
          };
          atomReactionAnimRef.current = nextAnim;
          setAtomReactionAnim(nextAnim);
        }
        return;
      }

      // Εναλλαγή 2D <-> 3D από το κουμπί δίπλα στην εξίσωση αντίδρασης
      if (action === 'toggle-reaction-view-mode') {
        const nextMode: '2d' | '3d' = sim.reactionViewMode === '3d' ? '2d' : '3d';
        const hasOpenView =
          !!sim.activeReactionTerm ||
          sim.showAtomsBelowReaction !== false ||
          !!sim.show3DMolecule;

        if (!hasOpenView) {
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id ? { ...s, reactionViewMode: nextMode } : s
            ),
          }));
          return;
        }

        const inferred = inferReactionFromCanvasAtoms(sim.atoms.map((a) => a.z));
        const eqStr = sim.reactionEquationText || inferred.equationDisplay;
        const rhsPart = (eqStr.split(/→|->|-->/)[1] || eqStr).trim();
        const primaryProductTerm = (rhsPart.split('+')[0] || rhsPart).trim();
        const targetTerm = sim.activeReactionTerm || primaryProductTerm || 'H₂O';

        if (nextMode === '3d') {
          atomReactionAnimRef.current = null;
          setAtomReactionAnim(null);
          const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    reactionViewMode: '3d',
                    activeReactionTerm: targetTerm,
                    selected3DMolId: targetTerm,
                    showAtomsBelowReaction: false,
                    show3DMolecule: true,
                    mol3DBoxX: best3DPos.x1,
                    mol3DBoxY: best3DPos.y1,
                    showChargeCloud: s.showChargeCloud ?? true,
                    showBondLabel: false,
                  }
                : s
            ),
          }));
        } else {
          const built = buildAlignedTermForSim(sim, targetTerm);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    reactionViewMode: '2d',
                    atoms: built.atoms,
                    bonds: built.bonds,
                    selectedAtomId: built.atoms[0]?.id,
                    activeReactionTerm: targetTerm,
                    showAtomsBelowReaction: true,
                    show3DMolecule: false,
                    showBondLabel: false,
                  }
                : s
            ),
          }));
          if (built.bonds.length > 0) {
            const nextAnim = {
              simId: sim.id,
              startTime: performance.now(),
              durationMs: 2000,
            };
            atomReactionAnimRef.current = nextAnim;
            setAtomReactionAnim(nextAnim);
          }
        }
        return;
      }

      // Εμφάνιση / Απόκρυψη της μπάρας «Αριθμοί Οξείδωσης (Α.Ο.)» πάνω από την αντίδραση (από το Simulation Dashboard)
      if (action === 'toggle-oxidation-numbers') {
        const nextShowOx = !sim.showOxidationNumbers;
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) => {
            const inferred = inferReactionFromCanvasAtoms(s.atoms.map((a) => a.z));
            const eqStr = s.reactionEquationText || inferred.equationDisplay;
            const rhsPart = (eqStr.split(/→|->|-->/)[1] || eqStr).trim();
            const primaryProductTerm = (rhsPart.split('+')[0] || rhsPart).trim();
            return {
              ...s,
              showOxidationNumbers: nextShowOx,
              activeReactionTerm:
                nextShowOx && !s.activeReactionTerm
                  ? primaryProductTerm || undefined
                  : s.activeReactionTerm,
            };
          }),
        }));
        return;
      }

      // Κλικ πάνω στην περιοχή του χημικού δεσμού (στα 2 κοινά e⁻): 1ο κλικ εμφανίζει τη λεζάντα του δεσμού, 2ο κλικ την κρύβει!
      if (action === 'toggle-bond-label') {
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id ? { ...s, showBondLabel: !s.showBondLabel } : s
          ),
        }));
        return;
      }

      // Διαδοχικά κλικ πάνω στο βέλος [ ➔ ]: περνάει κυκλικά από το ένα mode στο άλλο!
      // Mode 1: Δομή Προϊόντος (π.χ. CH4: 1 Άνθρακας + 4 μικρά Υδρογόνα) με 2s κίνηση ηλεκτρονίων
      // Mode 2: 3D Μόριο με Χρωματικό Νέφος Φορτίου (δ⁺/δ⁻)
      // Mode 0: Καθαρή αντίδραση (κλείσιμο)
      if (action === 'play-reaction-arrow') {
        const curStep = sim.reactionArrowStep || 0;
        const nextStep = (curStep + 1) % 3;
        const inferred = inferReactionFromCanvasAtoms(sim.atoms.map((a) => a.z));
        const eqStr = sim.reactionEquationText || inferred.equationDisplay;
        const rhsPart = (eqStr.split(/→|->|-->/)[1] || eqStr).trim();
        const primaryProductTerm = (rhsPart.split('+')[0] || rhsPart).trim();
        const targetTerm = primaryProductTerm || sim.activeReactionTerm || 'H₂O';

        if (nextStep === 1) {
          const built = buildAlignedTermForSim(sim, targetTerm);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    atoms: built.atoms,
                    bonds: built.bonds,
                    selectedAtomId: built.atoms[0]?.id,
                    activeReactionTerm: targetTerm,
                    reactionArrowStep: 1,
                    showAtomsBelowReaction: true,
                    show3DMolecule: false,
                  }
                : s
            ),
          }));
          const nextAnim = {
            simId: sim.id,
            startTime: performance.now(),
            durationMs: 2000,
          };
          atomReactionAnimRef.current = nextAnim;
          setAtomReactionAnim(nextAnim);
        } else if (nextStep === 2) {
          const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    reactionArrowStep: 2,
                    showAtomsBelowReaction: false,
                    show3DMolecule: true,
                    mol3DBoxX: best3DPos.x1,
                    mol3DBoxY: best3DPos.y1,
                    showChargeCloud: true,
                  }
                : s
            ),
          }));
        } else {
          atomReactionAnimRef.current = null;
          setAtomReactionAnim(null);
          updateActivePage((page) => ({
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    activeReactionTerm: undefined,
                    reactionArrowStep: 0,
                    showAtomsBelowReaction: false,
                    show3DMolecule: false,
                  }
                : s
            ),
          }));
        }
        return;
      }

      if (action === 'toggle-reaction-eq') {
        const nextShow = !sim.showReactionEquation;
        updateActivePage((page) => {
          const inferred = inferReactionFromCanvasAtoms(sim.atoms.map((a) => a.z));
          let nextAtoms = sim.atoms;
          let nextBonds = sim.bonds || [];
          if (nextShow && nextBonds.length === 0 && sim.atoms.length >= 2) {
            const computed = computeReactionBondsForAtomSim(sim.atoms);
            nextAtoms = computed.nextAtoms;
            nextBonds = computed.nextBonds;
          }
          return {
            ...page,
            atomSims: (page.atomSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    atoms: nextAtoms,
                    bonds: nextBonds,
                    showReactionEquation: nextShow,
                    reactionEquationText: s.reactionEquationText || inferred.equationDisplay,
                  }
                : s
            ),
          };
        });
        if (!sim.showReactionEquation && sim.atoms.length >= 2) {
          triggerAtomReactionAnimation(sim.id, 2000);
        }
        return;
      }
      if (action === 'toggle-atoms-below') {
        const willShow = sim.showAtomsBelowReaction === false;
        const inferred = inferReactionFromCanvasAtoms(sim.atoms.map((a) => a.z));
        const eqStr = sim.reactionEquationText || inferred.equationDisplay;
        const rhsPart = (eqStr.split(/→|->|-->/)[1] || eqStr).trim();
        const primaryProductTerm = (rhsPart.split('+')[0] || rhsPart).trim();
        const targetTerm = sim.activeReactionTerm || primaryProductTerm;
        const built = willShow ? buildAlignedTermForSim(sim, targetTerm) : null;

        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  atoms: built ? built.atoms : s.atoms,
                  bonds: built ? built.bonds : s.bonds,
                  activeReactionTerm: willShow ? targetTerm : undefined,
                  showAtomsBelowReaction: willShow,
                  show3DMolecule: false,
                }
              : s
          ),
        }));
        if (willShow && built && built.bonds.length > 0) {
          const nextAnim = {
            simId: sim.id,
            startTime: performance.now(),
            durationMs: 2000,
          };
          atomReactionAnimRef.current = nextAnim;
          setAtomReactionAnim(nextAnim);
        }
        return;
      }
      if (action === 'reset-bonds') {
        atomReactionAnimRef.current = null;
        setAtomReactionAnim(null);
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  atoms: s.atoms.map((a) => ({ ...a, extraElectrons: 0 })),
                  bonds: [],
                }
              : s
          ),
        }));
        return;
      }
      if (action === 'toggle-rotation') {
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? { ...s, isRotating: s.isRotating === false ? true : false }
              : s
          ),
        }));
        return;
      }
      if (action === 'close-3d-molecule') {
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  show3DMolecule: false,
                  activeReactionTerm:
                    s.showAtomsBelowReaction === false ? undefined : s.activeReactionTerm,
                  showChargeCloud: s.showChargeCloud ?? true,
                }
              : s
          ),
        }));
        return;
      }
      if (action === 'close-2d-atoms') {
        atomReactionAnimRef.current = null;
        setAtomReactionAnim(null);
        updateActivePage((page) => {
          // Αν ανήκει σε αντίδραση, κρύβει το 2D μοντέλο κάτω από την αντίδραση· αν είναι μεμονωμένο άτομο, το κλείνει/αφαιρεί
          if (sim.showReactionEquation) {
            return {
              ...page,
              atomSims: (page.atomSims || []).map((s) =>
                s.id === sim.id
                  ? {
                      ...s,
                      activeReactionTerm: undefined,
                      showAtomsBelowReaction: false,
                      showBondLabel: false,
                    }
                  : s
              ),
            };
          }
          const rem = (page.atomSims || []).filter((s) => s.id !== sim.id);
          return {
            ...page,
            atomSims: rem,
            activeAtomSimId:
              page.activeAtomSimId === sim.id ? rem[0]?.id : page.activeAtomSimId,
          };
        });
        return;
      }
      if (action === 'delete-atom-sim') {
        atomReactionAnimRef.current = null;
        setAtomReactionAnim(null);
        if (selectedReactionSimIdRef.current === sim.id) {
          selectedReactionSimIdRef.current = null;
          setSelectedReactionSimId(null);
        }
        updateActivePage((page) => {
          const rem = (page.atomSims || []).filter((s) => s.id !== sim.id);
          return {
            ...page,
            atomSims: rem,
            activeAtomSimId:
              page.activeAtomSimId === sim.id ? rem[0]?.id : page.activeAtomSimId,
          };
        });
        return;
      }
      if (action === 'toggle-3d-molecule') {
        updateActivePage((page) => {
          const allSims = page.atomSims || [];
          const anyCurrentlyVisible = allSims.some((s) => Boolean(s.show3DMolecule));
          if (anyCurrentlyVisible) {
            return {
              ...page,
              atomSims: allSims.map((s) =>
                s.show3DMolecule ? { ...s, show3DMolecule: false } : s
              ),
            };
          }
          // Αν δεν είναι κανένα 3D μόριο ορατό αυτή τη στιγμή:
          // Επαναφέρουμε όλα τα 3D μοντέλα που είχαν κλείσει με ✕ (standalone 3D.OCR ή όσα είχαν selected3DMolId),
          // ή αν δεν υπάρχουν τέτοια, ενεργοποιούμε το 3D στο ενεργό sim!
          const standaloneOr3DSims = allSims.filter(
            (s) =>
              (s.showReactionEquation === false && s.showAtomsBelowReaction === false) ||
              Boolean(s.selected3DMolId)
          );
          if (standaloneOr3DSims.length > 0) {
            const targetIds = new Set(standaloneOr3DSims.map((s) => s.id));
            return {
              ...page,
              atomSims: allSims.map((s) =>
                targetIds.has(s.id)
                  ? { ...s, show3DMolecule: true, showChargeCloud: s.showChargeCloud ?? true }
                  : s
              ),
            };
          }
          const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);
          return {
            ...page,
            atomSims: allSims.map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    show3DMolecule: true,
                    mol3DBoxX: s.mol3DBoxX ?? best3DPos.x1,
                    mol3DBoxY: s.mol3DBoxY ?? best3DPos.y1,
                    showChargeCloud: s.showChargeCloud ?? true,
                  }
                : s
            ),
          };
        });
        return;
      }
      if (action === 'toggle-charge-cloud') {
        updateActivePage((page) => {
          const allSims = page.atomSims || [];
          const nextCloud = sim.showChargeCloud === false ? true : false;
          return {
            ...page,
            atomSims: allSims.map((s) =>
              s.id === sim.id || s.show3DMolecule
                ? {
                    ...s,
                    show3DMolecule: s.id === sim.id ? true : s.show3DMolecule,
                    showChargeCloud: nextCloud,
                  }
                : s
            ),
          };
        });
        return;
      }
      if (action.startsWith('select-3d-mol:')) {
        const molId = action.split(':')[1] || 'H2O';
        const best3DPos = findSmartModelPlacementForSim(sim, 440, 224);
        updateActivePage((page) => ({
          ...page,
          atomSims: (page.atomSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  show3DMolecule: true,
                  mol3DBoxX: s.mol3DBoxX ?? best3DPos.x1,
                  mol3DBoxY: s.mol3DBoxY ?? best3DPos.y1,
                  showChargeCloud: s.showChargeCloud ?? true,
                  selected3DMolId: molId,
                }
              : s
          ),
        }));
        return;
      }
}
