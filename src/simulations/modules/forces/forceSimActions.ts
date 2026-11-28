import type React from "react";
import type { NotePage, StrokeObject } from "../../../types/note";
import { A4_GRID_STEP_PX, ForceSimConfig } from "../../../types/note";

export interface ForceSimActionContext {
  activePage: NotePage;
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  setSelectedStrokeIds: React.Dispatch<React.SetStateAction<string[]>>;
  buildForceArrowStroke: (...args: any[]) => StrokeObject;
  [key: string]: any;
}

export function executeForceSimAction(sim: ForceSimConfig | null, action: string, ctxParams: ForceSimActionContext): void {
  const handleForceSimAction = (nextSim: ForceSimConfig | null, nextAction: string) =>
    executeForceSimAction(nextSim, nextAction, ctxParams);
  const {
    activePage,
    attachVectorsForSynthesis,
    buildForceArrowStroke,
    forceSimAnimRef,
    getNextDefaultForceSimName,
    getNextPageZOrder,
    getValidForceSims,
    pendulumPhysRef,
    setActiveNodeStrokeId,
    setForceSimAnim,
    setForceSimSubTab,
    setPendulumStopwatchRunning,
    setSelectedStrokeIds,
    showPendulumStopwatch,
    togglePendulumStopwatch,
    triggerForceSimStep,
    updateActivePage
  } = ctxParams;

    const U = A4_GRID_STEP_PX;
    if (action.startsWith('quick-pair-synthesis:')) {
      const parts = action.slice('quick-pair-synthesis:'.length).split(':');
      if (parts.length === 2 && parts[0] && parts[1]) {
        attachVectorsForSynthesis(parts[0], parts[1]);
      }
      return;
    }
    if (action.startsWith('quick-create-analysis:')) {
      const targetId = action.slice('quick-create-analysis:'.length);
      const st = activePage.strokes.find((s) => s.id === targetId);
      if (!st || st.points.length < 2) return;
      const existingSim = getValidForceSims(activePage).find(
        (sm) => sm.mode === 'analysis' && sm.primaryStrokeId === st.id
      );
      if (existingSim) {
        updateActivePage(
          (page) => ({
            ...page,
            activeForceSimId: existingSim.id,
            forceSims: (page.forceSims || []).map((s) =>
              s.id === existingSim.id ? { ...s, anMode: 'F', step: 1 } : s
            ),
          }),
          false
        );
        triggerForceSimStep(existingSim.id, 1, undefined, 620);
        return;
      }
      const newSimId = `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const ox = Math.round(st.points[0].x / U) * U;
      const oy = Math.round(st.points[0].y / U) * U;
      const pEnd = st.points[st.points.length - 1];
      const cx = Math.round(((pEnd.x - st.points[0].x) / U) * 10) / 10 || 4;
      const cy = Math.round(((st.points[0].y - pEnd.y) / U) * 10) / 10;
      const newSim: ForceSimConfig = {
        id: newSimId,
        name: getNextDefaultForceSimName(activePage, 'analysis'),
        mode: 'analysis',
        originX: ox,
        originY: oy,
        primaryStrokeId: st.id,
        fxUnits: cx,
        fyUnits: cy,
        snapToGrid: true,
        anMode: 'none',
        step: 0,
        showCalc: false,
      };
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setForceSimSubTab('analysis');
      updateActivePage((page) => ({
        ...page,
        strokes: page.strokes.map((s) =>
          s.id === st.id
            ? buildForceArrowStroke(
                s.id,
                ox,
                oy,
                ox + cx * U,
                oy - cy * U,
                s.color || '#1976d2',
                s.layerId,
                s.groupId,
                s.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
              )
            : s
        ),
        forceSims: [...getValidForceSims(page), newSim],
        activeForceSimId: newSimId,
      }));
      return;
    }
    if (action.startsWith('quick-create-synthesis:')) {
      const targetId = action.slice('quick-create-synthesis:'.length);
      const st = activePage.strokes.find((s) => s.id === targetId);
      if (!st || st.points.length < 2) return;
      // Check if there is another unattached vector nearby on the page
      const otherVec = activePage.strokes.find(
        (o) =>
          o.id !== st.id &&
          (o.shapeType === 'spring-pointer' || o.shapeType === 'arrow') &&
          !o.attachedToSpringId &&
          o.points.length >= 2 &&
          Math.hypot(o.points[0].x - st.points[0].x, o.points[0].y - st.points[0].y) <= 180
      );
      if (otherVec) {
        attachVectorsForSynthesis(st.id, otherVec.id);
        return;
      }
      // Otherwise create a second vector F2 at the same origin and pair them for synthesis!
      const ox = Math.round(st.points[0].x / U) * U;
      const oy = Math.round(st.points[0].y / U) * U;
      const pEnd = st.points[st.points.length - 1];
      const f1x = Math.round(((pEnd.x - st.points[0].x) / U) * 2) / 2 || 4;
      const f1y = Math.round(((st.points[0].y - pEnd.y) / U) * 2) / 2;
      const f2x = Math.abs(f1x) >= Math.abs(f1y) ? 0 : 4;
      const f2y = Math.abs(f1x) >= Math.abs(f1y) ? 3 : 0;
      const col1 = st.color || '#dc2626';
      const col2 =
        col1.toLowerCase() === '#2563eb' || col1.toLowerCase() === '#2980b9'
          ? '#dc2626'
          : '#2563eb';
      const f2Id = `st-f2-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const f2Stroke = buildForceArrowStroke(
        f2Id,
        ox,
        oy,
        ox + f2x * U,
        oy - f2y * U,
        col2,
        st.layerId,
        undefined,
        'spring-pointer'
      );
      const newSimId = `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newSim: ForceSimConfig = {
        id: newSimId,
        name: getNextDefaultForceSimName(activePage, 'synthesis'),
        mode: 'synthesis',
        originX: ox,
        originY: oy,
        primaryStrokeId: st.id,
        secondaryStrokeId: f2Id,
        f1xUnits: f1x,
        f1yUnits: f1y,
        f2xUnits: f2x,
        f2yUnits: f2y,
        synthesisStepMode: false,
        step: 0,
        showCalc: false,
      };
      setSelectedStrokeIds([]);
      setActiveNodeStrokeId(null);
      setForceSimSubTab('synthesis');
      updateActivePage((page) => ({
        ...page,
        strokes: [
          ...page.strokes.map((s) =>
            s.id === st.id
              ? buildForceArrowStroke(
                  s.id,
                  ox,
                  oy,
                  ox + f1x * U,
                  oy - f1y * U,
                  col1,
                  s.layerId,
                  s.groupId,
                  s.shapeType === 'arrow' ? 'arrow' : 'spring-pointer'
                )
              : s
          ),
          { ...f2Stroke, zOrder: getNextPageZOrder(page) },
        ],
        forceSims: [
          ...getValidForceSims(page).filter((sm) => sm.primaryStrokeId !== st.id),
          newSim,
        ],
        activeForceSimId: newSimId,
      }));
      return;
    }
    if (!sim) return;
    if (action === 'delete-sim') {
      updateActivePage((page) => {
        const rem = (page.forceSims || []).filter((s) => s.id !== sim.id);
        return {
          ...page,
          forceSims: rem,
          activeForceSimId: page.activeForceSimId === sim.id ? rem[0]?.id : page.activeForceSimId,
        };
      });
      return;
    }
    if (action === 'convert-to-synthesis') {
      if (sim.primaryStrokeId) {
        handleForceSimAction(null, `quick-create-synthesis:${sim.primaryStrokeId}`);
      }
      return;
    }
    if (action === 'start-analysis') {
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, anMode: 'F', step: 1 } : s
          ),
        }),
        false
      );
      triggerForceSimStep(sim.id, 1);
    } else if (action === 'next-step') {
      const maxStep = sim.mode === 'synthesis' ? 3 : 6;
      const curStep = sim.step || 0;
      if (curStep < maxStep) {
        triggerForceSimStep(sim.id, curStep + 1);
      }
    } else if (action === 'prev-step') {
      const curStep = sim.step || 0;
      if (curStep > 0) {
        forceSimAnimRef.current = null;
        setForceSimAnim(null);
        updateActivePage(
          (page) => ({
            ...page,
            forceSims: (page.forceSims || []).map((s) =>
              s.id === sim.id ? { ...s, step: curStep - 1 } : s
            ),
          }),
          false
        );
      }
    } else if (action === 'reset') {
      forceSimAnimRef.current = null;
      setForceSimAnim(null);
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  step: 0,
                  anMode: 'none',
                  showCalc: false,
                  showResultant: false,
                }
              : s
          ),
        }),
        false
      );
    } else if (action === 'toggle-calc') {
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, showCalc: !s.showCalc, calcBoxPos: undefined } : s
          ),
        }),
        false
      );
    } else if (action === 'toggle-snap-grid') {
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? { ...s, snapToGrid: s.snapToGrid === false ? true : false }
              : s
          ),
        }),
        false
      );
    } else if (action === 'mode-direct') {
      forceSimAnimRef.current = null;
      setForceSimAnim(null);
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, synthesisStepMode: false, step: 0 } : s
          ),
        }),
        false
      );
    } else if (action === 'mode-step') {
      forceSimAnimRef.current = null;
      setForceSimAnim(null);
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, synthesisStepMode: true, step: 0 } : s
          ),
        }),
        false
      );
    } else if (action === 'start-synthesis') {
      // Compute collinearity from f1, f2
      const s1 = activePage.strokes.find((st) => st.id === sim.primaryStrokeId);
      const s2 = activePage.strokes.find((st) => st.id === sim.secondaryStrokeId);
      const ox = s1 && s1.points.length >= 2 ? s1.points[0].x : sim.originX;
      const oy = s1 && s1.points.length >= 2 ? s1.points[0].y : sim.originY;
      const f1x =
        s1 && s1.points.length >= 2
          ? (s1.points[s1.points.length - 1].x - ox) / U
          : (sim.f1xUnits ?? 8);
      const f1y =
        s1 && s1.points.length >= 2
          ? (oy - s1.points[s1.points.length - 1].y) / U
          : (sim.f1yUnits ?? 0);
      const f2x =
        s2 && s2.points.length >= 2
          ? (s2.points[s2.points.length - 1].x - ox) / U
          : (sim.f2xUnits ?? 0);
      const f2y =
        s2 && s2.points.length >= 2
          ? (oy - s2.points[s2.points.length - 1].y) / U
          : (sim.f2yUnits ?? 6);
      const isCollinear = Math.abs(f1x * f2y - f1y * f2x) < 0.05;
      if (isCollinear) {
        triggerForceSimStep(sim.id, 3, undefined, 650);
      } else if (sim.synthesisStepMode) {
        triggerForceSimStep(sim.id, 1, undefined, 580);
      } else {
        triggerForceSimStep(sim.id, 1, 3, 520);
      }
    } else if (action === 'toggle-forces') {
      const nextForces = !sim.showForces;
      if (!nextForces) {
        forceSimAnimRef.current = null;
        setForceSimAnim(null);
      }
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  showForces: nextForces,
                  ...(nextForces
                    ? {}
                    : { anMode: 'none', step: 0, showResultant: false }),
                }
              : s
          ),
        }),
        false
      );
    } else if (action === 'start-incline-an') {
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, showForces: true, anMode: 'B', step: 1 } : s
          ),
        }),
        false
      );
      triggerForceSimStep(sim.id, 1, undefined, 600);
    } else if (action === 'toggle-pause' || action === 'pause' || action === 'resume') {
      const nextPaused = action === 'pause' ? true : action === 'resume' ? false : !sim.isPaused;
      const pState = pendulumPhysRef.current[sim.id];
      if (pState) {
        pState.trajectory = [];
        pState.visitedSteps?.clear();
        pState.lastTime = performance.now();
      }
      if (!nextPaused) {
        forceSimAnimRef.current = null;
        setForceSimAnim(null);
      }
      if (showPendulumStopwatch && sim.mode === 'pendulum') {
        setPendulumStopwatchRunning(!nextPaused);
      }
      // Also sync static rod & bob strokes on pause!
      const curAng = pState ? pState.ang : (sim.pendulumAngleRad ?? Math.PI / 4);
      const px = sim.originX;
      const py = sim.originY;
      const rodL = sim.rodLengthPx || 230;
      const bx = px + rodL * Math.sin(curAng);
      const by = py + rodL * Math.cos(curAng);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((st) => {
            if (st.id === sim.primaryStrokeId) {
              return {
                ...st,
                points: [
                  { x: px, y: py, pressure: 0.7 },
                  { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                ],
              };
            }
            if (st.id === sim.secondaryStrokeId && st.points.length >= 4) {
              let minX = Infinity,
                maxX = -Infinity,
                minY = Infinity,
                maxY = -Infinity;
              for (const pt of st.points) {
                if (pt.x < minX) minX = pt.x;
                if (pt.x > maxX) maxX = pt.x;
                if (pt.y < minY) minY = pt.y;
                if (pt.y > maxY) maxY = pt.y;
              }
              const oldCx = (minX + maxX) / 2;
              const oldCy = (minY + maxY) / 2;
              const dx = bx - oldCx;
              const dy = by - oldCy;
              return {
                ...st,
                points: st.points.map((pt) => ({
                  ...pt,
                  x: pt.x + dx,
                  y: pt.y + dy,
                  ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                  ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                })),
              };
            }
            return st;
          }),
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  isPaused: nextPaused,
                  pendulumAngleRad: curAng,
                  pendulumInitialAngleRad: s.pendulumInitialAngleRad ?? curAng,
                  ...(nextPaused ? {} : { anMode: 'none', step: 0 }),
                }
              : s
          ),
        }),
        false
      );
    } else if (action === 'reset-pendulum-initial') {
      const initAng =
        sim.pendulumInitialAngleRad ??
        sim.pendulumMaxAngleRad ??
        sim.pendulumAngleRad ??
        Math.PI / 6;
      const pState = pendulumPhysRef.current[sim.id];
      if (pState) {
        pState.ang = initAng;
        pState.av = 0;
        pState.lastTime = performance.now();
        pState.trajectory = [];
        pState.visitedSteps?.clear();
      }
      const px = sim.originX;
      const py = sim.originY;
      const rodL = sim.rodLengthPx || 230;
      const bx = px + rodL * Math.sin(initAng);
      const by = py + rodL * Math.cos(initAng);
      updateActivePage(
        (page) => ({
          ...page,
          strokes: page.strokes.map((st) => {
            if (st.id === sim.primaryStrokeId) {
              return {
                ...st,
                points: [
                  { x: px, y: py, pressure: 0.7 },
                  { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                ],
              };
            }
            if (st.id === sim.secondaryStrokeId && st.points.length >= 4) {
              let minX = Infinity,
                maxX = -Infinity,
                minY = Infinity,
                maxY = -Infinity;
              for (const pt of st.points) {
                if (pt.x < minX) minX = pt.x;
                if (pt.x > maxX) maxX = pt.x;
                if (pt.y < minY) minY = pt.y;
                if (pt.y > maxY) maxY = pt.y;
              }
              const oldCx = (minX + maxX) / 2;
              const oldCy = (minY + maxY) / 2;
              const dx = bx - oldCx;
              const dy = by - oldCy;
              return {
                ...st,
                points: st.points.map((pt) => ({
                  ...pt,
                  x: pt.x + dx,
                  y: pt.y + dy,
                  ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                  ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                })),
              };
            }
            return st;
          }),
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  isPaused: true,
                  pendulumAngleRad: initAng,
                  pendulumInitialAngleRad: initAng,
                }
              : s
          ),
        }),
        false
      );
    } else if (action === 'toggle-trajectory') {
      const pState = pendulumPhysRef.current[sim.id];
      if (pState) {
        pState.trajectory = [];
        pState.visitedSteps?.clear();
      }
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, showTrajectory: !s.showTrajectory } : s
          ),
        }),
        false
      );
    } else if (action === 'toggle-resultant') {
      const nextShow = !sim.showResultant;
      forceSimAnimRef.current = null;
      setForceSimAnim(null);
      if (nextShow) {
        // Pause and trigger 3-step automatic animation with pencil:
        // Step 1: 1st dashed parallel line
        // Step 2: 2nd dashed parallel line
        // Step 3: Green resultant vector ΣF
        const pState = pendulumPhysRef.current[sim.id];
        const curAng = pState ? pState.ang : (sim.pendulumAngleRad ?? Math.PI / 4);
        updateActivePage(
          (page) => ({
            ...page,
            forceSims: (page.forceSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    showForces: true,
                    showResultant: true,
                    isPaused: true,
                    pendulumAngleRad: curAng,
                    anMode: 'none',
                    step: 1,
                  }
                : s
            ),
          }),
          false
        );
        triggerForceSimStep(sim.id, 1, 3, 580);
      } else {
        updateActivePage(
          (page) => ({
            ...page,
            forceSims: (page.forceSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    showResultant: false,
                    step: 0,
                  }
                : s
            ),
          }),
          false
        );
      }
    } else if (action === 'toggle-numeric-values') {
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id ? { ...s, showNumericValues: !s.showNumericValues } : s
          ),
        }),
        false
      );
    } else if (action === 'start-an-T') {
      const pState = pendulumPhysRef.current[sim.id];
      if (pState && Math.abs(pState.ang) < 0.08) {
        pState.ang = Math.PI / 6;
        pState.av = 0;
      }
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  isPaused: true,
                  showForces: true,
                  showResultant: false,
                  anMode: 'T',
                  step: 1,
                }
              : s
          ),
        }),
        false
      );
      triggerForceSimStep(sim.id, 1, undefined, 620);
    } else if (action === 'start-an-B') {
      const pState = pendulumPhysRef.current[sim.id];
      if (pState && Math.abs(pState.ang) < 0.08) {
        pState.ang = Math.PI / 6;
        pState.av = 0;
      }
      updateActivePage(
        (page) => ({
          ...page,
          forceSims: (page.forceSims || []).map((s) =>
            s.id === sim.id
              ? {
                  ...s,
                  isPaused: true,
                  showForces: true,
                  showResultant: false,
                  anMode: 'B',
                  step: 1,
                }
              : s
          ),
        }),
        false
      );
      triggerForceSimStep(sim.id, 1, undefined, 620);
    } else if (action === 'toggle-stopwatch') {
      togglePendulumStopwatch();
    } else if (action.startsWith('set-rod-length:')) {
      const newL = Number(action.slice('set-rod-length:'.length));
      if (!isNaN(newL) && newL >= 69 && newL <= 460 && sim) {
        const curAng = sim.pendulumAngleRad || 0;
        const px = sim.originX;
        const py = sim.originY;
        const bx = px + newL * Math.sin(curAng);
        const by = py + newL * Math.cos(curAng);
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((st) => {
              if (st.id === sim.primaryStrokeId) {
                return {
                  ...st,
                  points: [
                    { x: px, y: py, pressure: 0.7 },
                    { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                  ],
                };
              }
              if (st.id === sim.secondaryStrokeId && st.points.length >= 4) {
                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                for (const pt of st.points) {
                  if (pt.x < minX) minX = pt.x;
                  if (pt.x > maxX) maxX = pt.x;
                  if (pt.y < minY) minY = pt.y;
                  if (pt.y > maxY) maxY = pt.y;
                }
                const oldCx = (minX + maxX) / 2;
                const oldCy = (minY + maxY) / 2;
                const dx = bx - oldCx;
                const dy = by - oldCy;
                return {
                  ...st,
                  points: st.points.map((pt) => ({
                    ...pt,
                    x: pt.x + dx,
                    y: pt.y + dy,
                    ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                    ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                  })),
                };
              }
              return st;
            }),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === sim.id ? { ...s, rodLengthPx: newL } : s
            ),
          }),
          false
        );
      }
    } else if (action.startsWith('set-pendulum-angle:')) {
      const newAng = Number(action.slice('set-pendulum-angle:'.length));
      if (!isNaN(newAng) && sim) {
        const pState = pendulumPhysRef.current[sim.id];
        if (pState) {
          pState.ang = newAng;
          pState.av = 0;
          pState.maxAngleRad = Math.abs(newAng);
          pState.lastTime = performance.now();
        }
        const px = sim.originX;
        const py = sim.originY;
        const rodL = sim.rodLengthPx || 230;
        const bx = px + rodL * Math.sin(newAng);
        const by = py + rodL * Math.cos(newAng);
        updateActivePage(
          (page) => ({
            ...page,
            strokes: page.strokes.map((st) => {
              if (st.id === sim.primaryStrokeId) {
                return {
                  ...st,
                  points: [
                    { x: px, y: py, pressure: 0.7 },
                    { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
                  ],
                };
              }
              if (st.id === sim.secondaryStrokeId && st.points.length >= 4) {
                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                for (const pt of st.points) {
                  if (pt.x < minX) minX = pt.x;
                  if (pt.x > maxX) maxX = pt.x;
                  if (pt.y < minY) minY = pt.y;
                  if (pt.y > maxY) maxY = pt.y;
                }
                const oldCx = (minX + maxX) / 2;
                const oldCy = (minY + maxY) / 2;
                const dx = bx - oldCx;
                const dy = by - oldCy;
                return {
                  ...st,
                  points: st.points.map((pt) => ({
                    ...pt,
                    x: pt.x + dx,
                    y: pt.y + dy,
                    ...(pt.cx !== undefined ? { cx: pt.cx + dx } : {}),
                    ...(pt.cy !== undefined ? { cy: pt.cy + dy } : {}),
                  })),
                };
              }
              return st;
            }),
            forceSims: (page.forceSims || []).map((s) =>
              s.id === sim.id
                ? {
                    ...s,
                    isPaused: false,
                    pendulumAngleRad: newAng,
                    pendulumMaxAngleRad: Math.abs(newAng),
                    angleDeg: Math.round((Math.abs(newAng) * 180) / Math.PI),
                  }
                : s
            ),
          }),
          false
        );
      }
    }
}
