import type React from "react";
import { AtomNode, AtomSimConfig, BezierPoint, CircuitSimConfig, ForceSimConfig, ForceSimMode, NotePage, SpringSimConfig, StrokeObject, getPageLogicalHeight, getPageLogicalWidth } from "../../types/note";
import { computeInclinedPlaneBlockPoints } from "../../utils/geometryAndAlgorithms";
import { getNaturalOuterOrbitRadiusPx, inferReactionFromCanvasAtoms } from "../../utils/periodicTableData";
import { analyzeCircuitForSimulation, areStrokesWithinCircuitTol, autoAlignAndConnectCircuit, getValidCircuitSims, isCircuitEligibleStroke, isCircuitSimConnectedStroke, recognizeHandDrawnCircuitSymbols } from "..";

export interface createAttachBobToRodForPendulumCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachBobToRodForPendulum(fnCtx: createAttachBobToRodForPendulumCtx) {
  const {
    getNextDefaultForceSimName,
    getStrokeBounds,
    getValidForceSims,
    pendulumPhysRef,
    setActiveNodeStrokeId,
    setForceSimSubTab,
    setSelectedStrokeIds,
    showToast,
    updateActivePage
  } = fnCtx;

  const attachBobToRodForPendulum = (
    rodStrokeId: string,
    bobStrokeId: string,
    explicitSupportId?: string
  ) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setForceSimSubTab('pendulum');
    updateActivePage((page) => {
      const rodSt = page.strokes.find((s) => s.id === rodStrokeId);
      const bobSt = page.strokes.find((s) => s.id === bobStrokeId);
      if (!rodSt || !bobSt || rodSt.points.length < 2) return page;

      const p0 = rodSt.points[0];
      const p1 = rodSt.points[rodSt.points.length - 1];
      const fixedEnd: 'start' | 'end' =
        rodSt.rodSupport?.fixedEnd || (p0.y <= p1.y ? 'start' : 'end');
      let pivotPt = fixedEnd === 'start' ? { x: p0.x, y: p0.y } : { x: p1.x, y: p1.y };
      const freePt = fixedEnd === 'start' ? { x: p1.x, y: p1.y } : { x: p0.x, y: p0.y };

      // Check if there is a horizontal ceiling line near pivotPt
      let supportId = explicitSupportId || rodSt.rodSupport?.supportStrokeId;
      if (!supportId) {
        for (const other of page.strokes) {
          if (
            other.id !== rodSt.id &&
            other.id !== bobSt.id &&
            other.shapeType === 'line' &&
            other.points.length >= 2
          ) {
            const spA = other.points[0];
            const spB = other.points[other.points.length - 1];
            const abx = spB.x - spA.x;
            const aby = spB.y - spA.y;
            const lenSq = abx * abx + aby * aby;
            if (lenSq < 35 * 35 || Math.abs(abx) < Math.abs(aby) * 1.3) continue;
            const t = Math.max(
              0.02,
              Math.min(0.98, ((pivotPt.x - spA.x) * abx + (pivotPt.y - spA.y) * aby) / lenSq)
            );
            const projX = spA.x + t * abx;
            const projY = spA.y + t * aby;
            if (Math.hypot(pivotPt.x - projX, pivotPt.y - projY) <= 45) {
              pivotPt = { x: projX, y: projY };
              supportId = other.id;
              break;
            }
          }
        }
      }

      const rodLen = Math.max(69, Math.min(460, Math.round(Math.hypot(freePt.x - pivotPt.x, freePt.y - pivotPt.y))));
      let initAng = Math.atan2(freePt.x - pivotPt.x, Math.max(10, freePt.y - pivotPt.y));
      if (Math.abs(initAng) < 0.06) {
        initAng = 0; // Snap near-vertical string to exact equilibrium (Θ.Ι., θ = 0°)
      }
      const bx = pivotPt.x + rodLen * Math.sin(initAng);
      const by = pivotPt.y + rodLen * Math.cos(initAng);

      const bb = getStrokeBounds(bobSt);
      const oldCx = (bb.minX + bb.maxX) / 2;
      const oldCy = (bb.minY + bb.maxY) / 2;
      const bdx = bx - oldCx;
      const bdy = by - oldCy;

      const curValid = getValidForceSims(page);
      const existingSim = curValid.find(
        (sm) =>
          sm.mode === 'pendulum' &&
          (sm.primaryStrokeId === rodSt.id || sm.secondaryStrokeId === bobSt.id)
      );
      const targetSimId =
        existingSim?.id || `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const targetSimName = existingSim?.name || getNextDefaultForceSimName(page, 'pendulum');

      pendulumPhysRef.current[targetSimId] = {
        ang: initAng,
        av: 0,
        lastTime: performance.now(),
        trajectory: [],
      };

      const newSim: ForceSimConfig = {
        id: targetSimId,
        name: targetSimName,
        mode: 'pendulum',
        originX: pivotPt.x,
        originY: pivotPt.y,
        primaryStrokeId: rodSt.id,
        secondaryStrokeId: bobSt.id,
        supportStrokeId: supportId,
        rodLengthPx: rodLen,
        pendulumAngleRad: initAng,
        pendulumAngVel: 0,
        isPaused: Math.abs(initAng) < 0.05, // At equilibrium θ=0° wait for user to pull bob; if angled, swing!
        showTrajectory: false,
        showForces: false,
        showResultant: false,
        showNumericValues: false,
        anMode: 'none',
        step: 0,
        showCalc: false,
      };

      const pendulumGroupId =
        rodSt.groupId ||
        bobSt.groupId ||
        (supportId ? page.strokes.find((s) => s.id === supportId)?.groupId : undefined) ||
        `grp-pendulum-${Date.now()}`;

      const nextStrokes = page.strokes.map((st) => {
        if (st.id === rodSt.id) {
          return {
            ...st,
            groupId: pendulumGroupId,
            isShape: true,
            shapeType: 'line' as const,
            rodSupport: supportId ? { supportStrokeId: supportId, fixedEnd: 'start' as const } : st.rodSupport,
            points: [
              { x: pivotPt.x, y: pivotPt.y, pressure: 0.7 },
              {
                x: bx,
                y: by,
                cx: (pivotPt.x + bx) / 2,
                cy: (pivotPt.y + by) / 2,
                pressure: 0.7,
              },
            ],
          };
        }
        if (st.id === bobSt.id) {
          return {
            ...st,
            groupId: pendulumGroupId,
            points: st.points.map((pt) => ({
              ...pt,
              x: pt.x + bdx,
              y: pt.y + bdy,
              ...(pt.cx !== undefined ? { cx: pt.cx + bdx } : {}),
              ...(pt.cy !== undefined ? { cy: pt.cy + bdy } : {}),
            })),
          };
        }
        if (supportId && st.id === supportId) {
          return {
            ...st,
            groupId: pendulumGroupId,
          };
        }
        return st;
      });

      const filteredSims = curValid.filter((sm) => sm.id !== existingSim?.id);
      return {
        ...page,
        strokes: nextStrokes,
        forceSims: [...filteredSims, newSim],
        activeForceSimId: targetSimId,
      };
    }, true);
    showToast(
      '🕰️ Το εκκρεμές συνδέθηκε! Σύρετε το σφαιρίδιο από τη θέση ισορροπίας (Θ.Ι.) για εκτροπή & ταλάντωση!'
    );
  };

  return attachBobToRodForPendulum;
}

export interface createAttachBlockToInclineForSimCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachBlockToInclineForSim(fnCtx: createAttachBlockToInclineForSimCtx) {
  const {
    activeLayerId,
    getNextDefaultForceSimName,
    getStrokeBounds,
    getValidForceSims,
    setActiveNodeStrokeId,
    setForceSimSubTab,
    setSelectedStrokeIds,
    showToast,
    suppressNextUndoRecordRef,
    updateActivePage
  } = fnCtx;

  const attachBlockToInclineForSim = (
    inclineStrokeId: string,
    blockStrokeId?: string | null,
    openInclineOverride?: {
      pStart: { x: number; y: number };
      pBaseCorner: { x: number; y: number };
      pPeak: { x: number; y: number };
      isOpenAngle: boolean;
      extraStrokeIdsToRemove?: string[];
    }
  ) => {
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setForceSimSubTab('incline');
    suppressNextUndoRecordRef.current = false;
    let createdBlockAutomatically = false;
    updateActivePage((page) => {
      const incSt = page.strokes.find((s) => s.id === inclineStrokeId);
      const blkSt = blockStrokeId
        ? page.strokes.find((s) => s.id === blockStrokeId)
        : undefined;
      if (!incSt) return page;
      if (!openInclineOverride && incSt.points.length < 3) return page;

      let pStart = openInclineOverride ? openInclineOverride.pStart : incSt.points[0];
      let pBaseCorner = openInclineOverride ? openInclineOverride.pBaseCorner : incSt.points[1];
      let pPeak = openInclineOverride ? openInclineOverride.pPeak : incSt.points[2];
      const isOpenAngle = openInclineOverride
        ? openInclineOverride.isOpenAngle
        : incSt.points[2]?.twist === 888;

      if (!openInclineOverride && incSt.shapeType !== 'incline-wedge') {
        // Normalize any triangle / inclined-plane vertices into (pStart = bottom-left/right, pBaseCorner, pPeak = highest vertex)
        const verts = incSt.points.slice(0, 3);
        const sortedByY = [...verts].sort((a, b) => a.y - b.y);
        pPeak = sortedByY[0];
        const baseTwo = [sortedByY[1], sortedByY[2]];
        if (
          Math.abs(baseTwo[0].x - pPeak.x) > Math.abs(baseTwo[1].x - pPeak.x)
        ) {
          pStart = baseTwo[0];
          pBaseCorner = baseTwo[1];
        } else {
          pStart = baseTwo[1];
          pBaseCorner = baseTwo[0];
        }
      }

      const lenPx = Math.max(140, Math.hypot(pPeak.x - pStart.x, pPeak.y - pStart.y));
      const angDeg = Math.max(
        5,
        Math.min(
          80,
          Math.round((Math.atan2(Math.abs(pStart.y - pPeak.y), Math.abs(pPeak.x - pStart.x)) * 180) / Math.PI)
        )
      );
      const groupId = incSt.groupId || `grp-incline-${Date.now()}`;

      // If user already drew a block on the slope, preserve its approximate position along the slope
      let tCenter = 0.52;
      if (blkSt && blkSt.points.length >= 2) {
        const bb = getStrokeBounds(blkSt);
        const bcx = (bb.minX + bb.maxX) / 2;
        const bcy = (bb.minY + bb.maxY) / 2;
        const sdx = pPeak.x - pStart.x;
        const sdy = pPeak.y - pStart.y;
        const sLenSq = sdx * sdx + sdy * sdy;
        if (sLenSq > 100) {
          const projT = ((bcx - pStart.x) * sdx + (bcy - pStart.y) * sdy) / sLenSq;
          tCenter = Math.max(0.24, Math.min(0.76, projT));
        }
      }

      const blockPts = computeInclinedPlaneBlockPoints(pStart, pBaseCorner, pPeak, tCenter);
      const wedgePts: BezierPoint[] = [
        { x: pStart.x, y: pStart.y, pressure: 0.7 },
        {
          x: pBaseCorner.x,
          y: pBaseCorner.y,
          cx: (pStart.x + pBaseCorner.x) / 2,
          cy: (pStart.y + pBaseCorner.y) / 2,
          pressure: 0.7,
        },
        {
          x: pPeak.x,
          y: pPeak.y,
          cx: (pBaseCorner.x + pPeak.x) / 2,
          cy: (pBaseCorner.y + pPeak.y) / 2,
          pressure: 0.7,
          ...(isOpenAngle ? { twist: 888 } : {}),
        },
        {
          x: pStart.x,
          y: pStart.y,
          cx: (pPeak.x + pStart.x) / 2,
          cy: (pPeak.y + pStart.y) / 2,
          pressure: 0.7,
        },
      ];

      const removeIdSet = new Set(openInclineOverride?.extraStrokeIdsToRemove || []);
      removeIdSet.delete(incSt.id);
      if (blkSt) removeIdSet.delete(blkSt.id);

      const finalBlockId =
        blkSt?.id || `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-inc-block`;
      if (!blkSt) {
        createdBlockAutomatically = true;
      }

      const curValid = getValidForceSims(page);
      const existingSim = curValid.find(
        (sm) =>
          sm.mode === 'incline' &&
          (sm.primaryStrokeId === incSt.id ||
            (blkSt && sm.secondaryStrokeId === blkSt.id))
      );
      const targetSimId =
        existingSim?.id || `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const targetSimName = existingSim?.name || getNextDefaultForceSimName(page, 'incline');

      const newSim: ForceSimConfig = {
        id: targetSimId,
        name: targetSimName,
        mode: 'incline',
        originX: pStart.x,
        originY: pStart.y,
        primaryStrokeId: incSt.id,
        secondaryStrokeId: finalBlockId,
        inclineAngleDeg: angDeg,
        inclineLenPx: lenPx,
        showForces: true,
        showNumericValues: false,
        anMode: 'none',
        step: 0,
        showCalc: false,
      };

      const nextStrokes: StrokeObject[] = page.strokes
        .filter((st) => !removeIdSet.has(st.id))
        .map((st) => {
          if (st.id === incSt.id) {
            return {
              ...st,
              isShape: true,
              shapeType: 'incline-wedge' as const,
              groupId,
              points: wedgePts,
              ...(isOpenAngle ? { fillStyle: 'none' as const } : {}),
            };
          }
          if (blkSt && st.id === blkSt.id) {
            return {
              ...st,
              isShape: true,
              shapeType: 'incline-block' as const,
              groupId,
              points: blockPts,
            };
          }
          return st;
        });

      if (!blkSt) {
        nextStrokes.push({
          id: finalBlockId,
          tool: 'pen',
          color: '#1d4ed8',
          fillColor: 'rgba(59, 130, 246, 0.22)',
          fillStyle: 'solid',
          width: 2.0,
          opacity: 1,
          points: blockPts,
          layerId: incSt.layerId || activeLayerId,
          groupId,
          isShape: true,
          shapeType: 'incline-block',
        });
      }

      const filteredSims = curValid.filter((sm) => sm.id !== existingSim?.id);
      return {
        ...page,
        strokes: nextStrokes,
        forceSims: [...filteredSims, newSim],
        activeForceSimId: targetSimId,
      };
    }, true);
    showToast(
      createdBlockAutomatically
        ? '⛰️ Δημιουργήθηκε προσομοίωση κεκλιμένου επιπέδου με σώμα — Πατήστε «Ανάλυση B» για τις συνιστώσες!'
        : '⛰️ Το σώμα τοποθετήθηκε στο κεκλιμένο επίπεδο — Πατήστε «Ανάλυση B» για τις συνιστώσες!'
    );
  };

  return attachBlockToInclineForSim;
}

export interface createRegisterOrActivateForceSimFromLassoCtx {
  activePage: NotePage;
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  selectedStrokeIds: string[];
  [key: string]: any;
}

export function createRegisterOrActivateForceSimFromLasso(fnCtx: createRegisterOrActivateForceSimFromLassoCtx) {
  const {
    activePage,
    attachBlockToInclineForSim,
    attachBobToRodForPendulum,
    attachVectorsForSynthesis,
    getStrokeBounds,
    handleForceSimAction,
    selectedStrokeIds,
    setShowSimulationPanel,
    setSimActiveCategory,
    showToast
  } = fnCtx;

  const registerOrActivateForceSimFromLasso = (preferredMode?: ForceSimMode): boolean => {
    const showMissingSelectionHint = (mode?: ForceSimMode) => {
      if (mode === 'pendulum') {
        showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί το ταβάνι, το νήμα και το σφαιρίδιο και πατήστε «+ Νέο Εκκρεμές»!');
      } else if (mode === 'incline') {
        showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί το κεκλιμένο επίπεδο (με ή χωρίς σώμα) και πατήστε «+ Νέο Κεκλιμένο»!');
      } else if (mode === 'synthesis') {
        showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί τα 2 διανύσματα δυνάμεων και πατήστε «+ Νέες Δυνάμεις»!');
      } else if (mode === 'analysis') {
        showToast('🎯 Επιλέξτε με το Λάσο στο χαρτί το διάνυσμα δύναμης και πατήστε «+ Νέα Δύναμη»!');
      } else {
        showToast('🎯 Επιλέξτε πρώτα με το Λάσο τα σχεδιασμένα αντικείμενα/γραμμές στο χαρτί!');
      }
    };

    if (selectedStrokeIds.length === 0) {
      showMissingSelectionHint(preferredMode);
      return false;
    }
    const candidateStrokes = activePage.strokes.filter((s) => selectedStrokeIds.includes(s.id));
    if (candidateStrokes.length === 0) {
      showMissingSelectionHint(preferredMode);
      return false;
    }

    const bobShapes = ['circle', 'ellipse', 'sphere', 'shaded-sphere'];
    const inclineShapes = ['incline-wedge', 'inclined-plane', 'triangle', 'shaded-wedge'];
    const blockShapes = [
      'incline-block',
      'rectangle',
      'parallelogram',
      'cuboid',
      'shaded-cuboid',
      'shaded-cylinder',
      'hooked-weight',
      'trapezoid',
    ];

    // 1. Check for Pendulum (Circle/Sphere Bob + Line String [+ optional Horizontal Ceiling])
    if (!preferredMode || preferredMode === 'pendulum') {
      const bobs = candidateStrokes.filter((s) => {
        if (bobShapes.includes(s.shapeType || '')) return true;
        if (!s.isShape && s.points.length >= 6 && !s.arrowEnd && !s.arrowStart) {
          const b = getStrokeBounds(s);
          const w = b.maxX - b.minX;
          const h = b.maxY - b.minY;
          const closeGap = Math.hypot(
            s.points[s.points.length - 1].x - s.points[0].x,
            s.points[s.points.length - 1].y - s.points[0].y
          );
          return w >= 16 && h >= 16 && Math.max(w, h) / Math.max(1, Math.min(w, h)) <= 1.8 && closeGap <= Math.max(w, h) * 0.65;
        }
        return false;
      });
      const bobIdSet = new Set(bobs.map((b) => b.id));
      const lines = candidateStrokes.filter(
        (s) =>
          !bobIdSet.has(s.id) &&
          (s.shapeType === 'line' || !s.isShape) &&
          !s.arrowEnd &&
          !s.arrowStart &&
          s.points.length >= 2
      );
      for (const bob of bobs) {
        const bb = getStrokeBounds(bob);
        const bcx = (bb.minX + bb.maxX) / 2;
        const bcy = (bb.minY + bb.maxY) / 2;
        const br = Math.max(14, Math.hypot(bb.maxX - bb.minX, bb.maxY - bb.minY) / 2);
        for (const ln of lines) {
          const p0 = ln.points[0];
          const p1 = ln.points[ln.points.length - 1];
          const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (len < 40) continue;
          const d0 = Math.hypot(p0.x - bcx, p0.y - bcy);
          const d1 = Math.hypot(p1.x - bcx, p1.y - bcy);
          const minD = Math.min(d0, d1);
          const topPt = d0 < d1 ? p1 : p0;
          const botPt = d0 < d1 ? p0 : p1;
          if (minD <= br + 80 && botPt.y > topPt.y + 20) {
            const explicitCeiling = lines.find((sup) => {
              if (sup.id === ln.id) return false;
              const spA = sup.points[0];
              const spB = sup.points[sup.points.length - 1];
              const abx = spB.x - spA.x;
              const aby = spB.y - spA.y;
              const lenSq = abx * abx + aby * aby;
              if (lenSq < 35 * 35 || Math.abs(abx) < Math.abs(aby) * 1.3) return false;
              const t = Math.max(
                0.02,
                Math.min(0.98, ((topPt.x - spA.x) * abx + (topPt.y - spA.y) * aby) / lenSq)
              );
              const projX = spA.x + t * abx;
              const projY = spA.y + t * aby;
              return Math.hypot(topPt.x - projX, topPt.y - projY) <= 55;
            });
            attachBobToRodForPendulum(ln.id, bob.id, explicitCeiling?.id);
            setSimActiveCategory('forces');
            setShowSimulationPanel(true);
            return true;
          }
        }
      }
      if (preferredMode === 'pendulum') {
        showMissingSelectionHint('pendulum');
        return false;
      }
    }

    // 2. Check for Inclined Plane (Closed Wedge/Triangle OR Open 2-Line/Polyline Angle ∠, with OR without Block)
    if (!preferredMode || preferredMode === 'incline') {
      const isClosedQuadBlockCandidate = (s: StrokeObject): boolean => {
        if (blockShapes.includes(s.shapeType || '')) return true;
        if (inclineShapes.includes(s.shapeType || '')) return false;
        if (s.points.length < 4 || s.arrowStart || s.arrowEnd) return false;
        const b = getStrokeBounds(s);
        const w = b.maxX - b.minX;
        const h = b.maxY - b.minY;
        if (w < 14 || h < 12) return false;
        const pFirst = s.points[0];
        const pLast = s.points[s.points.length - 1];
        const isClosed =
          Math.hypot(pLast.x - pFirst.x, pLast.y - pFirst.y) <= Math.max(w, h) * 0.35 ||
          s.fillStyle === 'solid';
        if (!isClosed) return false;
        // Distinguish 4+ corner closed polygon/quad from a 3-vertex triangle
        const uniquePts = s.points.filter((pt, idx) => {
          if (idx === s.points.length - 1 && Math.hypot(pt.x - pFirst.x, pt.y - pFirst.y) < 8) {
            return false;
          }
          return true;
        });
        return uniquePts.length >= 4 && (s.shapeType === 'polygon' || !s.isShape);
      };

      const wedges = candidateStrokes.filter(
        (s) => inclineShapes.includes(s.shapeType || '') && s.points.length >= 3
      );
      const blocks = candidateStrokes.filter(isClosedQuadBlockCandidate);
      const blockIdSet = new Set(blocks.map((b) => b.id));

      // 2a. Explicit wedge/triangle (with optional block)
      if (wedges.length > 0 && (blocks.length > 0 || preferredMode === 'incline')) {
        attachBlockToInclineForSim(wedges[0].id, blocks[0]?.id ?? null);
        setSimActiveCategory('forces');
        setShowSimulationPanel(true);
        return true;
      }

      // 2b. Open inclined plane ∠ formed by 2 straight lines (horizontal base + sloped line meeting at a corner)
      const isStraightLineCandidate = (s: StrokeObject): boolean => {
        if (blockIdSet.has(s.id)) return false;
        if (s.arrowStart || s.arrowEnd) return false;
        if (s.points.length < 2) return false;
        if (s.shapeType && s.shapeType !== 'line' && s.shapeType !== 'polygon') return false;
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        const chord = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        if (chord < 40) return false;
        if (!s.isShape && s.points.length > 2) {
          let pathLen = 0;
          for (let i = 1; i < s.points.length; i++) {
            pathLen += Math.hypot(
              s.points[i].x - s.points[i - 1].x,
              s.points[i].y - s.points[i - 1].y
            );
          }
          if (pathLen > 0 && chord / pathLen < 0.85) return false;
        }
        return true;
      };

      const classifyTwoArmsAsIncline = (
        pCorner: { x: number; y: number },
        endA: { x: number; y: number },
        endB: { x: number; y: number }
      ): {
        pStart: { x: number; y: number };
        pBaseCorner: { x: number; y: number };
        pPeak: { x: number; y: number };
      } | null => {
        const lenA = Math.hypot(endA.x - pCorner.x, endA.y - pCorner.y);
        const lenB = Math.hypot(endB.x - pCorner.x, endB.y - pCorner.y);
        if (lenA < 40 || lenB < 40) return null;
        const horizRatioA = Math.abs(endA.y - pCorner.y) / lenA;
        const horizRatioB = Math.abs(endB.y - pCorner.y) / lenB;
        let baseEnd: { x: number; y: number } | null = null;
        let slopeEnd: { x: number; y: number } | null = null;
        if (horizRatioA <= 0.22 && horizRatioB > 0.12) {
          baseEnd = endA;
          slopeEnd = endB;
        } else if (horizRatioB <= 0.22 && horizRatioA > 0.12) {
          baseEnd = endB;
          slopeEnd = endA;
        } else {
          return null;
        }
        // Slope must rise upwards from pCorner and extend to the same horizontal side as baseEnd
        if (slopeEnd.y >= pCorner.y - 16) return null;
        const baseDx = baseEnd.x - pCorner.x;
        const slopeDx = slopeEnd.x - pCorner.x;
        if (baseDx * slopeDx <= 0) return null;
        const angDeg = (Math.atan2(pCorner.y - slopeEnd.y, Math.abs(slopeDx)) * 180) / Math.PI;
        if (angDeg < 8 || angDeg > 82) return null;
        return {
          pStart: { x: pCorner.x, y: pCorner.y },
          pBaseCorner: { x: slopeEnd.x, y: pCorner.y },
          pPeak: { x: slopeEnd.x, y: slopeEnd.y },
        };
      };

      const lineCandidates = candidateStrokes.filter(isStraightLineCandidate);
      for (let i = 0; i < lineCandidates.length; i++) {
        for (let j = i + 1; j < lineCandidates.length; j++) {
          const lnA = lineCandidates[i];
          const lnB = lineCandidates[j];
          const a0 = lnA.points[0];
          const a1 = lnA.points[lnA.points.length - 1];
          const b0 = lnB.points[0];
          const b1 = lnB.points[lnB.points.length - 1];
          const lenA = Math.hypot(a1.x - a0.x, a1.y - a0.y);
          const lenB = Math.hypot(b1.x - b0.x, b1.y - b0.y);
          const cornerTol = Math.max(42, Math.min(lenA, lenB) * 0.22);
          const pairs: Array<[typeof a0, typeof a0, typeof a0, typeof a0]> = [
            [a0, a1, b0, b1],
            [a0, a1, b1, b0],
            [a1, a0, b0, b1],
            [a1, a0, b1, b0],
          ];
          let bestMatch: {
            dist: number;
            geom: {
              pStart: { x: number; y: number };
              pBaseCorner: { x: number; y: number };
              pPeak: { x: number; y: number };
            };
          } | null = null;
          for (const [ca, fa, cb, fb] of pairs) {
            const d = Math.hypot(ca.x - cb.x, ca.y - cb.y);
            if (d > cornerTol) continue;
            const corner = { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 };
            const geom = classifyTwoArmsAsIncline(corner, fa, fb);
            if (geom && (!bestMatch || d < bestMatch.dist)) {
              bestMatch = { dist: d, geom };
            }
          }
          if (bestMatch) {
            attachBlockToInclineForSim(lnA.id, blocks[0]?.id ?? null, {
              ...bestMatch.geom,
              isOpenAngle: true,
              extraStrokeIdsToRemove: [lnB.id],
            });
            setSimActiveCategory('forces');
            setShowSimulationPanel(true);
            return true;
          }
        }
      }

      // 2c. Single open polyline stroke shaped like ∠ (e.g. welded 2 lines or freehand V/angle)
      for (const st of candidateStrokes) {
        if (blockIdSet.has(st.id) || st.arrowStart || st.arrowEnd || st.points.length < 3) {
          continue;
        }
        const pFirst = st.points[0];
        const pLast = st.points[st.points.length - 1];
        const closeGap = Math.hypot(pLast.x - pFirst.x, pLast.y - pFirst.y);
        if (closeGap < 25) continue; // closed loop handled elsewhere
        // Find apex vertex farthest from chord (pFirst -> pLast)
        const cdx = pLast.x - pFirst.x;
        const cdy = pLast.y - pFirst.y;
        const cLen = Math.max(1, Math.hypot(cdx, cdy));
        let maxDist = 0;
        let apexIdx = -1;
        for (let k = 1; k < st.points.length - 1; k++) {
          const pt = st.points[k];
          const perp = Math.abs((pt.x - pFirst.x) * cdy - (pt.y - pFirst.y) * cdx) / cLen;
          if (perp > maxDist) {
            maxDist = perp;
            apexIdx = k;
          }
        }
        if (apexIdx > 0 && maxDist >= 22) {
          const geom = classifyTwoArmsAsIncline(st.points[apexIdx], pFirst, pLast);
          if (geom) {
            attachBlockToInclineForSim(st.id, blocks[0]?.id ?? null, {
              ...geom,
              isOpenAngle: true,
            });
            setSimActiveCategory('forces');
            setShowSimulationPanel(true);
            return true;
          }
        }
      }

      if (preferredMode === 'incline') {
        showMissingSelectionHint('incline');
        return false;
      }
    }

    // 3. Check for 2 Force Vectors -> Synthesis (F1 + F2)
    const vecStrokes = candidateStrokes.filter(
      (s) =>
        ((s.shapeType === 'spring-pointer' && !s.attachedToSpringId) ||
          s.shapeType === 'arrow' ||
          Boolean(s.arrowEnd) ||
          (preferredMode && s.shapeType === 'line')) &&
        s.points.length >= 2
    );
    if ((!preferredMode || preferredMode === 'synthesis') && vecStrokes.length >= 2) {
      const v1 = vecStrokes[vecStrokes.length - 2];
      const v2 = vecStrokes[vecStrokes.length - 1];
      attachVectorsForSynthesis(v1.id, v2.id);
      setSimActiveCategory('forces');
      setShowSimulationPanel(true);
      return true;
    }
    if (preferredMode === 'synthesis') {
      showMissingSelectionHint('synthesis');
      return false;
    }

    // 4. Check for 1 Force Vector -> Analysis (Fx, Fy)
    if ((!preferredMode || preferredMode === 'analysis') && vecStrokes.length >= 1) {
      const v0 = vecStrokes[vecStrokes.length - 1];
      handleForceSimAction(null, `quick-create-analysis:${v0.id}`);
      setSimActiveCategory('forces');
      setShowSimulationPanel(true);
      return true;
    }
    if (preferredMode === 'analysis') {
      showMissingSelectionHint('analysis');
      return false;
    }

    showMissingSelectionHint(preferredMode);
    return false;
  };

  return registerOrActivateForceSimFromLasso;
}

export interface createRegisterOrActivateAtomSimFromLassoCtx {
  activePage: NotePage;
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createRegisterOrActivateAtomSimFromLasso(fnCtx: createRegisterOrActivateAtomSimFromLassoCtx) {
  const {
    activePage,
    getActiveAtomSim,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setSelectedStrokeIds,
    setShowPeriodicTableModal,
    setShowSimulationPanel,
    setSimActiveCategory,
    showToast,
    updateActivePage
  } = fnCtx;

  const registerOrActivateAtomSimFromLasso = () => {
    const selectedStrokes = activePage.strokes.filter((s) =>
      selectedStrokeIds.includes(s.id)
    );
    if (selectedStrokes.length === 0) {
      showToast(
        '🎯 Επιλέξτε πρώτα με το Λάσο το σχέδιο ατόμου (πυρήνα & τροχιές) στο χαρτί ή επιλέξτε στοιχείο από τον Περιοδικό Πίνακα!'
      );
      return;
    }
    let cx = 360;
    let cy = 340;
    let outerR = 88;
    let strokeColor = '#8b5cf6';
    let initialZ = 2; // Ήλιο (He) ως προεπιλογή

    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const st of selectedStrokes) {
      if (st.color && st.color !== '#000000') strokeColor = st.color;
      for (const p of st.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (Number.isFinite(minX)) {
      cx = Math.round((minX + maxX) / 2);
      cy = Math.round((minY + maxY) / 2);
      outerR = Math.max(
        58,
        Math.min(130, Math.round(Math.max(maxX - minX, maxY - minY) / 2))
      );
    }
    // Εκτίμηση αρχικού στοιχείου από τον αριθμό των κύκλων που ζωγράφισε ο χρήστης (πυρήνας + τροχιές)
    const circleLikeCount = selectedStrokes.filter((st) => st.points.length >= 6).length;
    if (circleLikeCount >= 4) initialZ = 11; // Na (3 τροχιές)
    else if (circleLikeCount === 3) initialZ = 6; // C (2 τροχιές)
    else initialZ = 2; // He (1 τροχιά)

    const selectedSet = new Set(selectedStrokeIds);
    const ts = Date.now();
    const newAtomId = `atom-${ts}-${Math.random().toString(36).slice(2, 6)}`;
    const newAtomNode: AtomNode = {
      id: newAtomId,
      z: initialZ,
      x: cx,
      y: cy,
      outerRadiusPx: outerR,
      extraElectrons: 0,
      color: strokeColor,
    };

    updateActivePage((page) => {
      const curValid = getValidAtomSims(page);
      const activeSim = getActiveAtomSim(page);
      const remainingStrokes =
        selectedSet.size > 0
          ? page.strokes.filter((s) => !selectedSet.has(s.id))
          : page.strokes;

      // Αν υπάρχει ήδη ενεργή προσομοίωση ατόμου κοντά (και ΔΕΝ είναι κλειστή αντίδραση), πρόσθεσε το νέο άτομο δίπλα ώστε να αλληλεπιδράσουν!
      const isNearActiveSim =
        activeSim &&
        !activeSim.showReactionEquation &&
        activeSim.atoms.some((a: any) => Math.hypot(a.x - cx, a.y - cy) < 340);

      if (activeSim && isNearActiveSim) {
        const updatedAtoms = [...activeSim.atoms, newAtomNode];
        const inferred = inferReactionFromCanvasAtoms(updatedAtoms.map((a) => a.z));
        return {
          ...page,
          strokes: remainingStrokes,
          activeAtomSimId: activeSim.id,
          atomSims: curValid.map((s) =>
            s.id === activeSim.id
              ? {
                  ...s,
                  atoms: updatedAtoms,
                  selectedAtomId: newAtomId,
                  showAtomsBelowReaction: true,
                  reactionEquationText: s.userRawReactionText
                    ? s.reactionEquationText
                    : inferred.equationDisplay,
                }
              : s
          ),
        };
      }

      const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
      const newSim: AtomSimConfig = {
        id: newSimId,
        name: getNextDefaultAtomSimName(page),
        atoms: [newAtomNode],
        selectedAtomId: newAtomId,
        bonds: [],
        shellDisplayMode: 'auto',
        isRotating: false,
        showReactionEquation: false,
        showAtomsBelowReaction: true,
      };
      return {
        ...page,
        strokes: remainingStrokes,
        atomSims: [...curValid, newSim],
        activeAtomSimId: newSimId,
      };
    });

    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setShowSimulationPanel(true);
    setSimActiveCategory('atoms');
    setShowPeriodicTableModal(true);
  };

  return registerOrActivateAtomSimFromLasso;
}

export interface createAssignPeriodicElementToAtomSimCtx {
  activePage: NotePage;
  getValidAtomSims: (page: NotePage) => AtomSimConfig[];
  selectedStrokeIds: string[];
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAssignPeriodicElementToAtomSim(fnCtx: createAssignPeriodicElementToAtomSimCtx) {
  const {
    activePage,
    getActiveAtomSim,
    getNextDefaultAtomSimName,
    getValidAtomSims,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setSelectedStrokeIds,
    updateActivePage
  } = fnCtx;

  const assignPeriodicElementToAtomSim = (z: number, addAsNewAtom = false) => {
      const ts = Date.now();
      const natRadius = getNaturalOuterOrbitRadiusPx(z);

      // 1. Αν ο χρήστης έχει επιλέξει με Lasso/Select ένα χειρόγραφο σχήμα ατόμου στον καμβά,
      // ζωντάνεψε ΑΚΡΙΒΩΣ αυτό το επιλεγμένο σχήμα στη θέση του με το στοιχείο z που πάτησε!
      if (selectedStrokeIds.length > 0) {
        const selectedStrokes = activePage.strokes.filter((s) =>
          selectedStrokeIds.includes(s.id)
        );
        if (selectedStrokes.length > 0) {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          let strokeColor = '#8b5cf6';
          for (const st of selectedStrokes) {
            if (st.color && st.color !== '#000000') strokeColor = st.color;
            for (const p of st.points) {
              if (p.x < minX) minX = p.x;
              if (p.x > maxX) maxX = p.x;
              if (p.y < minY) minY = p.y;
              if (p.y > maxY) maxY = p.y;
            }
          }
          const cx = Number.isFinite(minX) ? Math.round((minX + maxX) / 2) : 360;
          const cy = Number.isFinite(minY) ? Math.round((minY + maxY) / 2) : 340;
          const drawnR = Number.isFinite(minX)
            ? Math.max(42, Math.min(125, Math.round(Math.max(maxX - minX, maxY - minY) / 2)))
            : natRadius;

          const selectedSet = new Set(selectedStrokeIds);
          const newAtomId = `atom-${ts}-${Math.random().toString(36).slice(2, 6)}`;
          const newAtomNode: AtomNode = {
            id: newAtomId,
            z,
            x: cx,
            y: cy,
            outerRadiusPx: drawnR,
            extraElectrons: 0,
            color: strokeColor,
          };

          updateActivePage((page) => {
            const curValid = getValidAtomSims(page);
            const activeSim = getActiveAtomSim(page);
            const remainingStrokes = page.strokes.filter((s) => !selectedSet.has(s.id));

            // Αν υπάρχει ήδη ενεργό άτομο κοντά (και δεν είναι μπάρα αντίδρασης), πρόσθεσέ το στην ίδια σκηνή ώστε να κάνουν δεσμό!
            const isNearActiveSim =
              activeSim &&
              !activeSim.showReactionEquation &&
              activeSim.atoms.some((a: any) => Math.hypot(a.x - cx, a.y - cy) < 340);

            if (activeSim && isNearActiveSim) {
              const updatedAtoms = [...activeSim.atoms, newAtomNode];
              const inferred = inferReactionFromCanvasAtoms(updatedAtoms.map((a) => a.z));
              return {
                ...page,
                strokes: remainingStrokes,
                activeAtomSimId: activeSim.id,
                atomSims: curValid.map((s) =>
                  s.id === activeSim.id
                    ? {
                        ...s,
                        atoms: updatedAtoms,
                        selectedAtomId: newAtomId,
                        showAtomsBelowReaction: true,
                        reactionEquationText: inferred.equationDisplay,
                      }
                    : s
                ),
              };
            }

            const newSimId = `asim-${ts}-${Math.random().toString(36).slice(2, 6)}`;
            const newSim: AtomSimConfig = {
              id: newSimId,
              name: getNextDefaultAtomSimName(page),
              atoms: [newAtomNode],
              selectedAtomId: newAtomId,
              bonds: [],
              shellDisplayMode: 'auto',
              isRotating: false,
              showReactionEquation: false,
              showAtomsBelowReaction: true,
            };
            return {
              ...page,
              strokes: remainingStrokes,
              atomSims: [...curValid, newSim],
              activeAtomSimId: newSimId,
            };
          });

          setSelectedStrokeIds([]);
          setActiveNodeStrokeId(null);
          return;
        }
      }
      updateActivePage((page) => {
        const curValid = getValidAtomSims(page);
        const activeSim = getActiveAtomSim(page);

        if (!activeSim) {
          const newAtomId = `atom-${ts}`;
          const newSimId = `asim-${ts}`;
          const newSim: AtomSimConfig = {
            id: newSimId,
            name: getNextDefaultAtomSimName(page),
            atoms: [
              {
                id: newAtomId,
                z,
                x: 340,
                y: 340,
                outerRadiusPx: natRadius,
                extraElectrons: 0,
                color: '#8b5cf6',
              },
            ],
            selectedAtomId: newAtomId,
            bonds: [],
            shellDisplayMode: 'auto',
            isRotating: false,
            showReactionEquation: false,
            showAtomsBelowReaction: true,
          };
          return {
            ...page,
            atomSims: [...curValid, newSim],
            activeAtomSimId: newSimId,
          };
        }

        let nextAtoms: AtomNode[];
        let nextSelectedId = activeSim.selectedAtomId;

        if (addAsNewAtom || activeSim.atoms.length === 0) {
          const lastAtom = activeSim.atoms[activeSim.atoms.length - 1];
          const newAtomId = `atom-${ts}-${Math.random().toString(36).slice(2, 5)}`;
          const spacing = (lastAtom?.outerRadiusPx || 66) + natRadius + 38;
          const newAtom: AtomNode = {
            id: newAtomId,
            z,
            x: lastAtom ? Math.min(720, lastAtom.x + spacing) : 340,
            y: lastAtom ? lastAtom.y : 340,
            outerRadiusPx: natRadius,
            extraElectrons: 0,
            color: activeSim.atoms.length % 2 === 0 ? '#8b5cf6' : '#0284c7',
          };
          nextAtoms = [...activeSim.atoms, newAtom];
          nextSelectedId = newAtomId;
        } else {
          const targetId =
            activeSim.selectedAtomId || activeSim.atoms[activeSim.atoms.length - 1].id;
          nextSelectedId = targetId;
          nextAtoms = activeSim.atoms.map((a: any) =>
            a.id === targetId
              ? { ...a, z, outerRadiusPx: natRadius, extraElectrons: 0 }
              : a
          );
        }

        // Καθαρίζουμε τυχόν προηγούμενους δεσμούς όταν αλλάζει το στοιχείο και ενημερώνουμε την εξίσωση αντίδρασης
        const resetAtoms = nextAtoms.map((a) => ({ ...a, extraElectrons: 0 }));
        const inferred = inferReactionFromCanvasAtoms(resetAtoms.map((a) => a.z));

        return {
          ...page,
          atomSims: curValid.map((s) =>
            s.id === activeSim.id
              ? {
                  ...s,
                  atoms: resetAtoms,
                  selectedAtomId: nextSelectedId,
                  bonds: [],
                  showAtomsBelowReaction: true,
                  reactionEquationText: s.userRawReactionText
                    ? s.reactionEquationText
                    : inferred.equationDisplay,
                }
              : s
          ),
        };
      });
    };

  return assignPeriodicElementToAtomSim;
}

export interface createApplySpringSimParametersToStrokesCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  [key: string]: any;
}

export function createApplySpringSimParametersToStrokes(fnCtx: createApplySpringSimParametersToStrokesCtx) {
  const {
    buildSpringQuadCorners,
    computeEquilibriumLengthPx,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getWeightChainIds,
    orientSpringWidthVec,
    scaleAndMoveMassStrokeToBox,
    syncAttachedPointersOnSpring,
    upsertHookeMeasurementRow
  } = fnCtx;

  const applySpringSimParametersToStrokes = (
    page: NotePage,
    updatedSim: SpringSimConfig
  ): NotePage => {
    const eqSpring = page.strokes.find((s) => s.id === updatedSim.eqSpringStrokeId);
    const massStroke = page.strokes.find((s) => s.id === updatedSim.massStrokeId);
    if (!eqSpring || !massStroke) return page;

    const info = getSpringTerminalsAndWidthVec(eqSpring);
    const fixedPt = updatedSim.fixedEnd === 'start' ? info.startTerm : info.endTerm;
    const freePt = updatedSim.fixedEnd === 'start' ? info.endTerm : info.startTerm;
    const dx = freePt.x - fixedPt.x;
    const dy = freePt.y - fixedPt.y;
    const dLen = Math.max(12, Math.hypot(dx, dy));
    const ux = dx / dLen;
    const uy = dy / dLen;

    const eqLen = computeEquilibriumLengthPx(
      updatedSim.naturalLengthPx,
      ux,
      uy,
      updatedSim.mass,
      updatedSim.stiffness
    );
    const newFreePt = {
      x: fixedPt.x + ux * eqLen,
      y: fixedPt.y + uy * eqLen,
    };
    const newStartTerm = updatedSim.fixedEnd === 'start' ? fixedPt : newFreePt;
    const newEndTerm = updatedSim.fixedEnd === 'start' ? newFreePt : fixedPt;
    const wVec = orientSpringWidthVec(ux, uy, updatedSim.baseSpringWidthPx, info.widthVec);
    const nextSpringCorners = buildSpringQuadCorners(newStartTerm, newEndTerm, wVec);

    const chainIds = getWeightChainIds(page, massStroke.id);
    const isHookedOrChained =
      massStroke.shapeType === 'hooked-weight' || chainIds.length > 1;
    const scaleM = isHookedOrChained ? 1.0 : Math.pow(updatedSim.mass, 0.38);
    const newMassW =
      massStroke.shapeType === 'hooked-weight'
        ? 25
        : Math.max(16, updatedSim.baseMassWidthPx * scaleM);
    const newMassH =
      massStroke.shapeType === 'hooked-weight'
        ? 48
        : Math.max(16, updatedSim.baseMassHeightPx * scaleM);
    const halfSpanAlongAxis = (w: number, h: number) =>
      Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
    // Floor spring has a slight 4px visual breathing gap or direct contact at the top terminal
    const floorGap = uy < -0.45 ? 2 : massStroke.shapeType === 'hooked-weight' ? -2 : 0;
    const mHalfSpan = halfSpanAlongAxis(newMassW, newMassH);
    const newMassCx = newFreePt.x + ux * (mHalfSpan + floorGap);
    const newMassCy = newFreePt.y + uy * (mHalfSpan + floorGap);
    const nextMassStroke = scaleAndMoveMassStrokeToBox(
      massStroke,
      newMassCx,
      newMassCy,
      newMassW,
      newMassH
    );

    const updatedChainMap = new Map<string, StrokeObject>();
    updatedChainMap.set(massStroke.id, nextMassStroke);
    let prevBottomX = newMassCx + ux * mHalfSpan;
    let prevBottomY = newMassCy + uy * mHalfSpan;

    for (let k = 1; k < chainIds.length; k++) {
      const childSt = page.strokes.find((s) => s.id === chainIds[k]);
      if (!childSt) continue;
      const cb = getStrokeBounds(childSt);
      const cw = childSt.shapeType === 'hooked-weight' ? 25 : Math.max(14, cb.maxX - cb.minX);
      const ch = childSt.shapeType === 'hooked-weight' ? 48 : Math.max(14, cb.maxY - cb.minY);
      const cHalfSpan = halfSpanAlongAxis(cw, ch);
      const hookOverlap = childSt.shapeType === 'hooked-weight' && uy > 0.45 ? -4 : 0;
      const childCx = prevBottomX + ux * (cHalfSpan + hookOverlap);
      const childCy = prevBottomY + uy * (cHalfSpan + hookOverlap);
      const movedChild = scaleAndMoveMassStrokeToBox(childSt, childCx, childCy, cw, ch);
      updatedChainMap.set(childSt.id, movedChild);
      prevBottomX = childCx + ux * cHalfSpan;
      prevBottomY = childCy + uy * cHalfSpan;
    }

    const nextStrokes = syncAttachedPointersOnSpring(
      page.strokes.map((s) => {
        if (s.id === eqSpring.id) {
          return {
            ...s,
            points: nextSpringCorners,
          };
        }
        const chainedUpdated = updatedChainMap.get(s.id);
        if (chainedUpdated) {
          return chainedUpdated;
        }
        return s;
      }),
      eqSpring.id,
      newFreePt
    );

    const hasAttachedPointer = nextStrokes.some((s: any) => s.attachedToSpringId === eqSpring.id);
    const simWithRecordedRow: SpringSimConfig = {
      ...updatedSim,
      hookeMeasurements: hasAttachedPointer
        ? upsertHookeMeasurementRow(
            updatedSim.hookeMeasurements,
            updatedSim.naturalLengthPx,
            eqLen,
            chainIds.length,
            updatedSim.mass
          )
        : updatedSim.hookeMeasurements,
    };

    const nextSpringSims = (page.springSims || []).map((sm) =>
      sm.id === simWithRecordedRow.id ? simWithRecordedRow : sm
    );
    return {
      ...page,
      strokes: nextStrokes,
      springSims: nextSpringSims,
      activeSpringSimId: simWithRecordedRow.id,
    };
  };

  return applySpringSimParametersToStrokes;
}

export interface createAttachMassToSpringAndCreateEquilibriumCloneCtx {
  getStrokeBounds: (stroke: StrokeObject) => { minX: number; minY: number; maxX: number; maxY: number };
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createAttachMassToSpringAndCreateEquilibriumClone(fnCtx: createAttachMassToSpringAndCreateEquilibriumCloneCtx) {
  const {
    applySpringSimParametersToStrokes,
    buildSpringQuadCorners,
    computeEquilibriumLengthPx,
    getNextDefaultSpringSimName,
    getReferenceNaturalLengthPxForSpring,
    getSpringTerminalsAndWidthVec,
    getStrokeBounds,
    getValidSpringSims,
    getWeightChainIds,
    orientSpringWidthVec,
    scaleAndMoveMassStrokeToBox,
    setActiveNodeStrokeId,
    setSelectedHookeSpringId,
    setSelectedStrokeIds,
    setSpringSettleAnim,
    showToast,
    springSettleAnimRef,
    syncAttachedPointersOnSpring,
    updateActivePage,
    upsertHookeMeasurementRow
  } = fnCtx;

  const attachMassToSpringAndCreateEquilibriumClone = (
    springId: string,
    massId: string,
    preferredFixedEnd?: 'start' | 'end'
  ) => {
    let didScheduleSettle = false;
    setSelectedStrokeIds([]);
    setActiveNodeStrokeId(null);
    setSelectedHookeSpringId(springId);
    updateActivePage((page) => {
      const sp = page.strokes.find((s) => s.id === springId);
      const mass = page.strokes.find((s) => s.id === massId);
      if (!sp || !mass) return page;

      const info = getSpringTerminalsAndWidthVec(sp);
      const prevSpringLengthPx = info.length;
      const mb = getStrokeBounds(mass);
      const massCx = (mb.minX + mb.maxX) / 2;
      const massCy = (mb.minY + mb.maxY) / 2;
      const massW = Math.max(16, mb.maxX - mb.minX);
      const massH = Math.max(16, mb.maxY - mb.minY);

      // Determine fixedEnd and supportStrokeId
      let fixedEnd: 'start' | 'end' = sp.springSupport?.fixedEnd || 'start';
      let supportStrokeId: string | undefined = sp.springSupport?.supportStrokeId;

      if (!supportStrokeId) {
        const distPtToSeg = (
          pt: { x: number; y: number },
          a: { x: number; y: number },
          b: { x: number; y: number }
        ) => {
          const abx = b.x - a.x;
          const aby = b.y - a.y;
          const lenSq = abx * abx + aby * aby;
          if (lenSq < 1e-6) return Math.hypot(pt.x - a.x, pt.y - a.y);
          const t = Math.max(0, Math.min(1, ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq));
          return Math.hypot(pt.x - (a.x + t * abx), pt.y - (a.y + t * aby));
        };
        // Check if either terminal of sp touches a support line on the page
        let bestSupDist = 42;
        for (const cand of page.strokes) {
          if (cand.id === sp.id || cand.id === mass.id || cand.shapeType === 'spring') continue;
          if (cand.shapeType === 'line' && cand.points.length >= 2) {
            const p0 = cand.points[0];
            const p1 = cand.points[cand.points.length - 1];
            if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 35) continue;
            const dStart = distPtToSeg(info.startTerm, p0, p1);
            const dEnd = distPtToSeg(info.endTerm, p0, p1);
            if (dStart < bestSupDist) {
              bestSupDist = dStart;
              fixedEnd = 'start';
              supportStrokeId = cand.id;
            }
            if (dEnd < bestSupDist) {
              bestSupDist = dEnd;
              fixedEnd = 'end';
              supportStrokeId = cand.id;
            }
          }
        }
        if (!supportStrokeId) {
          if (preferredFixedEnd) {
            fixedEnd = preferredFixedEnd;
          } else {
            // Fallback: whichever terminal is farther from the dragged mass block is the fixed end!
            const dStartToMass = Math.hypot(info.startTerm.x - massCx, info.startTerm.y - massCy);
            const dEndToMass = Math.hypot(info.endTerm.x - massCx, info.endTerm.y - massCy);
            fixedEnd = dStartToMass >= dEndToMass ? 'start' : 'end';
          }
        }
      }

      const fixedPt = fixedEnd === 'start' ? info.startTerm : info.endTerm;
      const freePt = fixedEnd === 'start' ? info.endTerm : info.startTerm;
      const ux = (freePt.x - fixedPt.x) / info.length;
      const uy = (freePt.y - fixedPt.y) / info.length;

      const chainIds = getWeightChainIds(page, mass.id);
      const totalMass = Math.max(1.0, chainIds.length * 1.0);

      // Check if sp is ALREADY an equilibrium spring of an existing SpringSimConfig
      const existingSim = getValidSpringSims(page).find(
        (sm: any) => sm.eqSpringStrokeId === sp.id || sm.naturalSpringStrokeId === sp.id
      );

      if (existingSim) {
        if (!didScheduleSettle) {
          didScheduleSettle = true;
          const targetSimId = existingSim.id;
          const targetName = existingSim.name;
          const nextAnim = {
            simId: targetSimId,
            startTime: performance.now(),
            fromLengthPx: prevSpringLengthPx > 0 ? prevSpringLengthPx : undefined,
          };
          springSettleAnimRef.current = nextAnim;
          queueMicrotask(() => {
            setSpringSettleAnim(nextAnim);
            showToast(
              `🧲 [${targetName}] Το σώμα κρεμάστηκε στο ελατήριο και ισορροπεί στη νέα Θ.Ι.!`
            );
          });
        }
        const existingChain = getWeightChainIds(page, existingSim.massStrokeId);
        if (existingChain.length > 0 && !existingChain.includes(mass.id)) {
          const tailId = existingChain[existingChain.length - 1];
          const pageWithLinkedMass: NotePage = {
            ...page,
            strokes: page.strokes.map((s) =>
              s.id === mass.id ? { ...s, attachedToWeightId: tailId } : s
            ),
          };
          const fullChain = getWeightChainIds(pageWithLinkedMass, existingSim.massStrokeId);
          const updatedSim: SpringSimConfig = {
            ...existingSim,
            eqSpringStrokeId: sp.id,
            naturalSpringStrokeId: undefined,
            showNaturalSpring: false,
            mass: Math.max(1.0, fullChain.length * 1.0),
          };
          return applySpringSimParametersToStrokes(pageWithLinkedMass, updatedSim);
        }
        const updatedSim: SpringSimConfig = {
          ...existingSim,
          eqSpringStrokeId: sp.id,
          naturalSpringStrokeId: undefined,
          showNaturalSpring: false,
          massStrokeId: mass.id,
          baseMassWidthPx: massW,
          baseMassHeightPx: massH,
          mass: totalMass,
        };
        return applySpringSimParametersToStrokes(page, updatedSim);
      }

      // Modify the SAME spring `sp` in-place to its Equilibrium (Θ.Ι.) length (no 2nd cloned spring!)
      const eqFixedPt = fixedPt;
      const refNaturalLen = getReferenceNaturalLengthPxForSpring(
        page,
        sp.id,
        fixedPt,
        freePt,
        info.length
      );
      const eqLen = computeEquilibriumLengthPx(refNaturalLen, ux, uy, totalMass, 1.0);
      const eqFreePt = {
        x: eqFixedPt.x + ux * eqLen,
        y: eqFixedPt.y + uy * eqLen,
      };
      const eqStartTerm = fixedEnd === 'start' ? eqFixedPt : eqFreePt;
      const eqEndTerm = fixedEnd === 'start' ? eqFreePt : eqFixedPt;
      const wVec = orientSpringWidthVec(ux, uy, info.springWidth, info.widthVec);
      const eqCorners = buildSpringQuadCorners(eqStartTerm, eqEndTerm, wVec);

      const halfSpanAlongAxis = (w: number, h: number) =>
        Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2);
      const floorGap = uy < -0.45 ? 2 : mass.shapeType === 'hooked-weight' ? -2 : 0;
      const rootHalfSpan = halfSpanAlongAxis(massW, massH);
      const newMassCx = eqFreePt.x + ux * (rootHalfSpan + floorGap);
      const newMassCy = eqFreePt.y + uy * (rootHalfSpan + floorGap);
      const movedMassStroke = scaleAndMoveMassStrokeToBox(
        mass,
        newMassCx,
        newMassCy,
        massW,
        massH
      );

      const updatedChainMap = new Map<string, StrokeObject>();
      updatedChainMap.set(mass.id, movedMassStroke);
      let prevBottomX = newMassCx + ux * rootHalfSpan;
      let prevBottomY = newMassCy + uy * rootHalfSpan;
      for (let k = 1; k < chainIds.length; k++) {
        const childSt = page.strokes.find((s) => s.id === chainIds[k]);
        if (!childSt) continue;
        const cb = getStrokeBounds(childSt);
        const cw = Math.max(14, cb.maxX - cb.minX);
        const ch = Math.max(14, cb.maxY - cb.minY);
        const childHalfSpan = halfSpanAlongAxis(cw, ch);
        const hookOverlap = childSt.shapeType === 'hooked-weight' ? -4 : 0;
        const childCx = prevBottomX + ux * (childHalfSpan + hookOverlap);
        const childCy = prevBottomY + uy * (childHalfSpan + hookOverlap);
        const movedChild = scaleAndMoveMassStrokeToBox(childSt, childCx, childCy, cw, ch);
        updatedChainMap.set(childSt.id, movedChild);
        prevBottomX = childCx + ux * childHalfSpan;
        prevBottomY = childCy + uy * childHalfSpan;
      }

      const nextStrokes = syncAttachedPointersOnSpring(
        page.strokes.map((s) => {
          if (s.id === sp.id) {
            return {
              ...s,
              points: eqCorners,
              springSupport: supportStrokeId ? { supportStrokeId, fixedEnd } : s.springSupport,
            };
          }
          const chainedUpd = updatedChainMap.get(s.id);
          if (chainedUpd) {
            return chainedUpd;
          }
          return s;
        }),
        sp.id,
        eqFreePt
      );

      const hasPtrOnNewSpring = nextStrokes.some((s: any) => s.attachedToSpringId === sp.id);
      const newSimName = getNextDefaultSpringSimName(page);
      const defaultAmp = Math.round(Math.max(46, Math.min(82, info.length * 0.28)));
      const newSpringSim: SpringSimConfig = {
        id: `spring-sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: newSimName,
        naturalSpringStrokeId: undefined,
        eqSpringStrokeId: sp.id,
        massStrokeId: mass.id,
        supportStrokeId,
        fixedEnd,
        naturalLengthPx: refNaturalLen,
        baseSpringWidthPx: info.springWidth,
        baseMassWidthPx: massW,
        baseMassHeightPx: massH,
        mass: totalMass,
        stiffness: 1.0,
        amplitudePx: defaultAmp,
        initialPhaseMode: 'eq',
        showNaturalSpring: false,
        showPositionScale: false,
        showAmplitudeLines: false,
        showForceVectors: false,
        hookeMeasurements: hasPtrOnNewSpring
          ? upsertHookeMeasurementRow(
              undefined,
              refNaturalLen,
              eqLen,
              chainIds.length,
              totalMass
            )
          : [],
        graphs: {
          xt: { visible: false },
          vt: { visible: false },
          at: { visible: false },
        },
      };

      if (!didScheduleSettle) {
        didScheduleSettle = true;
        const targetSimId = newSpringSim.id;
        const nextAnim = {
          simId: targetSimId,
          startTime: performance.now(),
          fromLengthPx: prevSpringLengthPx > 0 ? prevSpringLengthPx : undefined,
        };
        springSettleAnimRef.current = nextAnim;
        queueMicrotask(() => {
          setSpringSettleAnim(nextAnim);
          showToast(
            `🧲 [${newSimName}] Το σώμα κρεμάστηκε στο ελατήριο και ισορροπεί στη νέα Θ.Ι.!`
          );
        });
      }

      const curValid = getValidSpringSims(page);
      return {
        ...page,
        strokes: nextStrokes,
        springSims: [...curValid, newSpringSim],
        activeSpringSimId: newSpringSim.id,
      };
    }, true);
  };

  return attachMassToSpringAndCreateEquilibriumClone;
}

export interface createComputeRulerPointerReadoutCtx {
  activePage: NotePage;
  [key: string]: any;
}

export function createComputeRulerPointerReadout(fnCtx: createComputeRulerPointerReadoutCtx) {
  const {
    DEFAULT_PAGE_RULER_STATE,
    activePage,
    getEffectiveRulerGeometry,
    rulersByPageId
  } = fnCtx;

  const computeRulerPointerReadout = (
    ptrStroke: StrokeObject,
    dispDx = 0,
    dispDy = 0,
    pW = getPageLogicalWidth(activePage),
    targetPage: NotePage = activePage
  ): {
    clampedXPos: number;
    mmVal: number;
    cmVal: number;
    cmStr: string;
    ptrColor: string;
    badgeX: number;
    badgeY: number;
    isMostlyVertical: boolean;
    isLockedAtZero: boolean;
    tipX: number;
    tipY: number;
    rulerEdgeX: number;
    rulerEdgeY: number;
    dashLen: number;
    dashAngleDeg: number;
    dashDelaySec: number;
    dashDurationSec: number;
    readoutDelaySec: number;
  } | null => {
    const rState =
      rulersByPageId[targetPage.id] || targetPage.ruler || DEFAULT_PAGE_RULER_STATE;
    if (!rState.visible || ptrStroke.points.length < 2) return null;
    if (!ptrStroke.attachedToSpringId) return null;

    const pH = getPageLogicalHeight(targetPage);
    const rGeom = getEffectiveRulerGeometry(rState, pW, pH);
    const rulerW = rGeom.effectiveRulerW;
    const rulerH = rGeom.rulerH;
    const oneMmPx = 920 / 20 / 10; // 4.6px per 1mm (46px per 1cm)
    const cosA = rGeom.cosA;
    const sinA = rGeom.sinA;

    // Require the ruler to be vertical (near ±90°) to show spring pointer readouts
    if (Math.abs(sinA) < 0.96) return null;

    // Require the vertical ruler to stand very close to a spring pointer arrow AND lock at 0
    const closeEdgeThreshold = rulerH / 2 + 36; // within 36px of the ruler's vertical edge
    const maxPerp = 880;
    let isLockedAtZero = false;
    let zeroRefXPos = 0;
    let bestZeroAbs = Infinity;
    const validCandidates: { id: string; xPos: number }[] = [];

    for (const cand of targetPage.strokes) {
      if (!cand.attachedToSpringId || cand.points.length < 2) continue;
      const isSelf = cand.id === ptrStroke.id;
      const cDx = isSelf ? dispDx : 0;
      const cDy = isSelf ? dispDy : 0;
      const cP0 = { x: cand.points[0].x + cDx, y: cand.points[0].y + cDy };
      const cPEnd = {
        x: cand.points[cand.points.length - 1].x + cDx,
        y: cand.points[cand.points.length - 1].y + cDy,
      };
      const sPerp0 = -(cP0.x - rGeom.centerX) * sinA + (cP0.y - rGeom.centerY) * cosA;
      const sPerpEnd = -(cPEnd.x - rGeom.centerX) * sinA + (cPEnd.y - rGeom.centerY) * cosA;
      const segPerpDist =
        sPerp0 * sPerpEnd <= 0 ? 0 : Math.min(Math.abs(sPerp0), Math.abs(sPerpEnd));
      const cTip = Math.abs(sPerpEnd) <= Math.abs(sPerp0) ? cPEnd : cP0;
      const cLocalX = (cTip.x - rGeom.centerX) * cosA + (cTip.y - rGeom.centerY) * sinA;
      const cLocalY = -(cTip.x - rGeom.centerX) * sinA + (cTip.y - rGeom.centerY) * cosA;
      const cXPos = cLocalX + rulerW / 2;
      if (cXPos >= -6 && cXPos <= rulerW + 6 && Math.abs(cLocalY) <= maxPerp) {
        validCandidates.push({ id: cand.id, xPos: cXPos });
        if (segPerpDist <= closeEdgeThreshold && Math.abs(cXPos) <= 2.3) {
          isLockedAtZero = true;
          if (Math.abs(cXPos) < bestZeroAbs) {
            bestZeroAbs = Math.abs(cXPos);
            zeroRefXPos = cXPos;
          }
        }
      }
    }
    if (!isLockedAtZero) return null;

    const p0 = {
      x: ptrStroke.points[0].x + dispDx,
      y: ptrStroke.points[0].y + dispDy,
    };
    const pEnd = {
      x: ptrStroke.points[ptrStroke.points.length - 1].x + dispDx,
      y: ptrStroke.points[ptrStroke.points.length - 1].y + dispDy,
    };
    const sPerp0Self = -(p0.x - rGeom.centerX) * sinA + (p0.y - rGeom.centerY) * cosA;
    const sPerpEndSelf = -(pEnd.x - rGeom.centerX) * sinA + (pEnd.y - rGeom.centerY) * cosA;

    const perp0 = Math.abs(sPerp0Self);
    const perpEnd = Math.abs(sPerpEndSelf);
    const tipPt = perpEnd <= perp0 ? pEnd : p0;

    const dx = tipPt.x - rGeom.centerX;
    const dy = tipPt.y - rGeom.centerY;
    const localX = dx * cosA + dy * sinA;
    const localY = -dx * sinA + dy * cosA;
    const xPos = localX + rulerW / 2;

    if (xPos < -6 || xPos > rulerW + 6 || Math.abs(localY) > maxPerp) {
      return null;
    }

    validCandidates.sort((a, b) => a.xPos - b.xPos);
    const orderIdx = Math.max(
      0,
      validCandidates.findIndex((item) => item.id === ptrStroke.id)
    );

    const clampedXPos = Math.max(0, Math.min(rulerW, xPos));
    const relXPos = Math.max(0, xPos - zeroRefXPos);
    const mmVal = Math.max(0, Math.round(relXPos / oneMmPx));
    const cmVal = Number((mmVal / 10).toFixed(1));
    const cmStr = `${cmVal.toString().replace('.', ',')} cm`;
    const ptrColor = ptrStroke.color || '#dc2626';
    const localAlong = clampedXPos - rulerW / 2;
    const axisPtX = rGeom.centerX + localAlong * cosA;
    const axisPtY = rGeom.centerY + localAlong * sinA;

    const isMostlyVertical = Math.abs(sinA) >= 0.35;
    const rightNormalSign = isMostlyVertical ? (-sinA >= 0 ? 1 : -1) : -1;
    const normX = rightNormalSign * -sinA;
    const normY = rightNormalSign * cosA;
    const badgeX = axisPtX + normX * (rulerH / 2 + 8);
    const badgeY = axisPtY + normY * (rulerH / 2 + 8);

    const toTipDotNorm = (tipPt.x - axisPtX) * normX + (tipPt.y - axisPtY) * normY;
    const edgeSign = toTipDotNorm >= 0 ? 1 : -1;
    const rulerEdgeX = axisPtX + edgeSign * normX * (rulerH / 2);
    const rulerEdgeY = axisPtY + edgeSign * normY * (rulerH / 2);
    const dashDx = rulerEdgeX - tipPt.x;
    const dashDy = rulerEdgeY - tipPt.y;
    const dashLen = Math.abs(localY) > rulerH / 2 + 1 ? Math.hypot(dashDx, dashDy) : 0;
    const dashAngleDeg = (Math.atan2(dashDy, dashDx) * 180) / Math.PI;

    const dashDelaySec = Number((orderIdx * 0.16).toFixed(2));
    const dashDurationSec = dashLen <= 18 ? 0.24 : 0.52;
    const readoutDelaySec = Number((dashDelaySec + dashDurationSec * 0.88).toFixed(2));

    return {
      clampedXPos,
      mmVal,
      cmVal,
      cmStr,
      ptrColor,
      badgeX,
      badgeY,
      isMostlyVertical,
      isLockedAtZero,
      tipX: tipPt.x,
      tipY: tipPt.y,
      rulerEdgeX,
      rulerEdgeY,
      dashLen,
      dashAngleDeg,
      dashDelaySec,
      dashDurationSec,
      readoutDelaySec,
    };
  };

  return computeRulerPointerReadout;
}

export interface createRegisterOrActivateSimFromLassoCtx {
  activePage: NotePage;
  selectedStrokeIds: string[];
  setSelectedImageIds: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createRegisterOrActivateSimFromLasso(fnCtx: createRegisterOrActivateSimFromLassoCtx) {
  const {
    activePage,
    getNextDefaultSimName,
    handleStartCircuitCompletion,
    selectedStrokeIds,
    setActiveNodeStrokeId,
    setIsSimulating,
    setSelectedImageId,
    setSelectedImageIds,
    setSelectedStrokeIds,
    setShowSimulationPanel,
    setSimActiveCategory,
    setSimCircuitSwitchClosed,
    showSimulationPanel,
    showToast,
    simActiveCategory,
    simFlowDirection,
    simShowDarkWireTrack,
    simShowElectrons,
    simSpeedMultiplier,
    updateActivePage
  } = fnCtx;

  const registerOrActivateSimFromLasso = (
    customName?: string,
    allowHandDrawnGuess?: boolean
  ): boolean => {
    if (selectedStrokeIds.length === 0) {
      showToast('🎯 Επιλέξτε πρώτα με το Λάσο το κύκλωμα που θέλετε να προσομοιώσετε!');
      return false;
    }
    const rawSelSet = new Set(selectedStrokeIds);
    const rawSelStrokes = activePage.strokes.filter((s) => rawSelSet.has(s.id));
    const canGuessHandDrawn =
      Boolean(allowHandDrawnGuess) ||
      (showSimulationPanel && simActiveCategory === 'circuits');
    const lassoHandRec = canGuessHandDrawn
      ? recognizeHandDrawnCircuitSymbols(
          rawSelStrokes,
          activePage.texts || [],
          {
            requireCircuitContext: false,
            explicitCircuitIntent: true,
            convertFreehandWires: true,
          }
        )
      : {
          changed: false,
          strokes: rawSelStrokes,
          removedStrokeIds: [] as string[],
          addedCompStrokeIds: [] as string[],
          addedWireStrokeIds: [] as string[],
          removedTextIds: [] as string[],
        };
    const workingPageStrokes: StrokeObject[] = lassoHandRec.changed
      ? (() => {
          const out: StrokeObject[] = [];
          let insertedRec = false;
          for (const s of activePage.strokes) {
            if (rawSelSet.has(s.id)) {
              if (!insertedRec) {
                out.push(...lassoHandRec.strokes);
                insertedRec = true;
              }
              continue;
            }
            out.push(s);
          }
          if (!insertedRec) out.push(...lassoHandRec.strokes);
          return out;
        })()
      : activePage.strokes;
    if (lassoHandRec.changed) {
      for (const id of lassoHandRec.addedCompStrokeIds) rawSelSet.add(id);
      for (const id of lassoHandRec.addedWireStrokeIds || []) rawSelSet.add(id);
    }

    const selGroupIds = new Set(
      workingPageStrokes
        .filter((s) => rawSelSet.has(s.id) && isCircuitEligibleStroke(s) && s.groupId)
        .map((s) => s.groupId!)
    );
    const expandedIdSet = new Set<string>();
    for (const s of workingPageStrokes) {
      if (
        isCircuitEligibleStroke(s) &&
        (rawSelSet.has(s.id) || (s.groupId && selGroupIds.has(s.groupId)))
      ) {
        expandedIdSet.add(s.id);
      }
    }

    // Transitively include all connected circuit wires & components (<= 40px) belonging to this circuit!
    // Use strict `isCircuitSimConnectedStroke` outside raw Lasso selection so nearby handwritten Greek words are never absorbed.
    const eligible = workingPageStrokes.filter(
      (s) => expandedIdSet.has(s.id) || isCircuitSimConnectedStroke(s)
    );
    let addedConnected = true;
    while (addedConnected) {
      addedConnected = false;
      const members = eligible.filter((s) => expandedIdSet.has(s.id));
      for (const cand of eligible) {
        if (expandedIdSet.has(cand.id)) continue;
        if (members.some((m) => areStrokesWithinCircuitTol(cand, m, 40))) {
          expandedIdSet.add(cand.id);
          addedConnected = true;
          if (cand.groupId) {
            for (const g of workingPageStrokes) {
              if (g.groupId === cand.groupId && isCircuitSimConnectedStroke(g)) {
                expandedIdSet.add(g.id);
              }
            }
          }
        }
      }
    }

    const expandedStrokes = workingPageStrokes.filter((s) => expandedIdSet.has(s.id));

    const hasSource = expandedStrokes.some(
      (s) => s.shapeType === 'battery' || s.shapeType === 'voltage-source'
    );
    if (!hasSource) {
      showToast('⚠️ Για προσομοίωση απαιτείται τουλάχιστον μία Μπαταρία ή Πηγή Τάσης στην επιλογή!');
      return false;
    }

    const alignedSubset = autoAlignAndConnectCircuit(expandedStrokes);
    const simCheck = analyzeCircuitForSimulation(alignedSubset, true);
    const hasLiveVoltmeterReading = simCheck.components.some(
      (cs) => cs.comp.kind === 'voltmeter' && cs.active
    );
    const replaceOnPageSet = new Set<string>([
      ...expandedIdSet,
      ...(lassoHandRec.changed ? lassoHandRec.removedStrokeIds : []),
    ]);
    const removeTextSet = new Set<string>(
      lassoHandRec.changed ? lassoHandRec.removedTextIds : []
    );

    if (!simCheck.isCircuitClosed && !hasLiveVoltmeterReading) {
      // Open or unwired components (e.g., hand-drawn Battery + Bulb without closed wires):
      // Persist the converted crisp stencils & launch interactive Circuit Completion automatically!
      const nextStrokesSnapshot: StrokeObject[] = [];
      let insertedOpen = false;
      for (const s of activePage.strokes) {
        if (replaceOnPageSet.has(s.id)) {
          if (!insertedOpen) {
            nextStrokesSnapshot.push(...alignedSubset);
            insertedOpen = true;
          }
          continue;
        }
        nextStrokesSnapshot.push(s);
      }
      if (!insertedOpen) {
        nextStrokesSnapshot.push(...alignedSubset);
      }

      setShowSimulationPanel(true);
      setSimActiveCategory('circuits');
      handleStartCircuitCompletion(
        nextStrokesSnapshot,
        alignedSubset.map((s) => s.id),
        replaceOnPageSet,
        removeTextSet
      );
      return true;
    }

    const alignedIds = alignedSubset.map((s) => s.id);
    const validSims = getValidCircuitSims(activePage);
    const matchingExisting = validSims.find((sim) => {
      const overlap = sim.strokeIds.filter((id) => expandedIdSet.has(id)).length;
      return overlap >= Math.max(1, Math.min(sim.strokeIds.length, expandedIdSet.size) * 0.5);
    });

    const targetSimId =
      matchingExisting?.id || `sim-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const targetSimName =
      customName?.trim() || matchingExisting?.name || getNextDefaultSimName(activePage);

    updateActivePage((page) => {
      const nextStrokes: StrokeObject[] = [];
      let inserted = false;
      for (const s of page.strokes) {
        if (replaceOnPageSet.has(s.id)) {
          if (!inserted) {
            nextStrokes.push(...alignedSubset);
            inserted = true;
          }
          continue;
        }
        nextStrokes.push(s);
      }
      if (!inserted) {
        nextStrokes.push(...alignedSubset);
      }

      const rawBackup =
        matchingExisting?.rawStrokesBackup ||
        rawSelStrokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) }));
      const currentValid = getValidCircuitSims(page);
      const nextSims: CircuitSimConfig[] = matchingExisting
        ? currentValid.map((sim) =>
            sim.id === matchingExisting.id
              ? {
                  ...sim,
                  name: targetSimName,
                  strokeIds: alignedIds,
                  switchClosed: typeof sim.switchClosed === 'boolean' ? sim.switchClosed : false,
                  flowDirection: sim.flowDirection || (simFlowDirection as 'electrons' | 'conventional') || 'electrons',
                  showElectrons: typeof sim.showElectrons === 'boolean' ? sim.showElectrons : (simShowElectrons ?? true),
                  speedMultiplier: typeof sim.speedMultiplier === 'number' ? sim.speedMultiplier : (simSpeedMultiplier || 1.0),
                  showDarkWireTrack: typeof sim.showDarkWireTrack === 'boolean' ? sim.showDarkWireTrack : (simShowDarkWireTrack || false),
                  componentMode: sim.componentMode || 'pictorial',
                  rawStrokesBackup: rawBackup,
                }
              : sim
          )
        : [
            ...currentValid,
            {
              id: targetSimId,
              name: targetSimName,
              strokeIds: alignedIds,
              switchClosed: false,
              flowDirection: (simFlowDirection as 'electrons' | 'conventional') || 'electrons',
              showElectrons: simShowElectrons ?? true,
              speedMultiplier: simSpeedMultiplier || 1.0,
              showDarkWireTrack: simShowDarkWireTrack || false,
              componentMode: 'pictorial',
              rawStrokesBackup: rawBackup,
            },
          ];

      return {
        ...page,
        strokes: nextStrokes,
        texts:
          removeTextSet.size > 0
            ? (page.texts || []).filter((t) => !removeTextSet.has(t.id))
            : page.texts,
        circuitSims: nextSims,
        activeCircuitSimId: targetSimId,
      };
    });

    // Clear Lasso selection immediately so the dashed Lasso box does NOT stay and distract!
    setSelectedStrokeIds([]);
    setSelectedImageId(null);
    setSelectedImageIds([]);
    setActiveNodeStrokeId(null);
    setSimCircuitSwitchClosed(!simCheck.isCircuitClosed && hasLiveVoltmeterReading);
    setIsSimulating(true);
    setShowSimulationPanel(true);
    showToast(`⚡ Ενεργή προσομοίωση: "${targetSimName}"`);
    return true;
  };

  return registerOrActivateSimFromLasso;
}
