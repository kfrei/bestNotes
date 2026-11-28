import React from "react";
import { A4_GRID_STEP_PX, BezierPoint, ForceSimConfig, ForceSimMode, StrokeObject } from "../../../types/note";
import { computeInclinedPlaneBlockPoints } from "../../../utils/geometryAndAlgorithms";
import type { NotePage } from "../../../types/note";

export interface createForceSimActivatorCtx {
  activePage: NotePage;
  getValidForceSims: (page: NotePage) => ForceSimConfig[];
  updateActivePage: (updater: (page: NotePage) => NotePage, recordUndo?: boolean) => void;
  [key: string]: any;
}

export function createForceSimActivator(ctx: createForceSimActivatorCtx) {
  const {
    activeLayerId,
    activePage,
    buildForceArrowStroke,
    getNextDefaultForceSimName,
    getValidForceSims,
    pendulumPhysRef,
    setForceSimSubTab,
    updateActivePage
  } = ctx;

  const createOrActivateForceSim = (mode: ForceSimMode, forceCreateNew = false) => {
    setForceSimSubTab(mode);
    const valid = getValidForceSims(activePage);
    if (!forceCreateNew) {
      const existingOfMode = valid.find((s) => s.mode === mode);
      if (existingOfMode) {
        updateActivePage(
          (page) => ({
            ...page,
            activeForceSimId: existingOfMode.id,
          }),
          false
        );
      }
      return;
    }

    const usedStrokeIds = new Set<string>();
    for (const s of valid) {
      if (s.primaryStrokeId) usedStrokeIds.add(s.primaryStrokeId);
      if (s.secondaryStrokeId) usedStrokeIds.add(s.secondaryStrokeId);
      if (s.supportStrokeId) usedStrokeIds.add(s.supportStrokeId);
    }

    const U = A4_GRID_STEP_PX; // 23px per 1 N grid square
    const newSimId = `fsim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSimName = getNextDefaultForceSimName(activePage, mode);
    const ts = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    updateActivePage((page) => {
      const curValid = getValidForceSims(page);
      const extraStrokes: StrokeObject[] = [];
      let updatedStrokes = [...page.strokes];
      let newSim: ForceSimConfig;

      if (mode === 'analysis') {
        // Check if user drew an unlinked arrow or spring-pointer stroke on the page
        const candidateArrow = !forceCreateNew
          ? updatedStrokes.find(
              (st) =>
                (st.shapeType === 'arrow' ||
                  (st.shapeType === 'spring-pointer' && !st.attachedToSpringId)) &&
                !usedStrokeIds.has(st.id) &&
                st.points.length >= 2
            )
          : undefined;
        if (candidateArrow) {
          const p0 = candidateArrow.points[0];
          const p1 = candidateArrow.points[candidateArrow.points.length - 1];
          const fx = Math.round(((p1.x - p0.x) / U) * 10) / 10;
          const fy = Math.round(((p0.y - p1.y) / U) * 10) / 10;
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'analysis',
            originX: p0.x,
            originY: p0.y,
            primaryStrokeId: candidateArrow.id,
            fxUnits: fx || 4,
            fyUnits: fy,
            snapToGrid: true,
            anMode: 'none',
            step: 0,
            showCalc: false,
          };
        } else {
          const offsetCount = curValid.filter((s) => s.mode === 'analysis').length;
          const ox = (8 + offsetCount * 2) * U;
          const oy = (21 + offsetCount * 2) * U;
          const fx = 8;
          const fy = 6;
          const arrowId = `st-${ts}-f-vec`;
          extraStrokes.push(
            buildForceArrowStroke(
              arrowId,
              ox,
              oy,
              ox + fx * U,
              oy - fy * U,
              '#1976d2',
              activeLayerId
            )
          );
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'analysis',
            originX: ox,
            originY: oy,
            primaryStrokeId: arrowId,
            fxUnits: fx,
            fyUnits: fy,
            snapToGrid: true,
            anMode: 'none',
            step: 0,
            showCalc: false,
          };
        }
      } else if (mode === 'synthesis') {
        // Check if user drew 2 unlinked arrows / spring-pointers on the page
        const unlinkedArrows = updatedStrokes.filter(
          (st) =>
            (st.shapeType === 'arrow' ||
              (st.shapeType === 'spring-pointer' && !st.attachedToSpringId)) &&
            !usedStrokeIds.has(st.id) &&
            st.points.length >= 2
        );
        let pair: [StrokeObject, StrokeObject] | null = null;
        if (!forceCreateNew && unlinkedArrows.length >= 2) {
          for (let i = 0; i < unlinkedArrows.length && !pair; i++) {
            for (let j = i + 1; j < unlinkedArrows.length; j++) {
              const a1 = unlinkedArrows[i];
              const a2 = unlinkedArrows[j];
              if (
                Math.hypot(a1.points[0].x - a2.points[0].x, a1.points[0].y - a2.points[0].y) <=
                180
              ) {
                pair = [a1, a2];
                break;
              }
            }
          }
          if (!pair) {
            pair = [unlinkedArrows[unlinkedArrows.length - 2], unlinkedArrows[unlinkedArrows.length - 1]];
          }
        }
        if (pair) {
          const [a1, a2] = pair;
          const ox = Math.round(a1.points[0].x / U) * U;
          const oy = Math.round(a1.points[0].y / U) * U;
          const p1End = a1.points[a1.points.length - 1];
          const p2End = a2.points[a2.points.length - 1];
          const f1x = Math.round((p1End.x - ox) / U) || 6;
          const f1y = Math.round((oy - p1End.y) / U);
          const f2x = Math.round((p2End.x - ox) / U);
          const f2y = Math.round((oy - p2End.y) / U) || 4;
          updatedStrokes = updatedStrokes.map((st) => {
            if (st.id === a1.id) {
              return buildForceArrowStroke(
                st.id,
                ox,
                oy,
                ox + f1x * U,
                oy - f1y * U,
                '#d35400',
                st.layerId,
                st.groupId
              );
            }
            if (st.id === a2.id) {
              return buildForceArrowStroke(
                st.id,
                ox,
                oy,
                ox + f2x * U,
                oy - f2y * U,
                '#2980b9',
                st.layerId,
                st.groupId
              );
            }
            return st;
          });
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'synthesis',
            originX: ox,
            originY: oy,
            primaryStrokeId: a1.id,
            secondaryStrokeId: a2.id,
            f1xUnits: f1x,
            f1yUnits: f1y,
            f2xUnits: f2x,
            f2yUnits: f2y,
            synthesisStepMode: false,
            step: 0,
            showCalc: false,
          };
        } else {
          const offsetCount = curValid.filter((s) => s.mode === 'synthesis').length;
          const ox = (10 + offsetCount * 2) * U;
          const oy = (20 + offsetCount * 2) * U;
          const f1x = 8;
          const f1y = 0;
          const f2x = 0;
          const f2y = 6;
          const f1Id = `st-${ts}-f1-vec`;
          const f2Id = `st-${ts}-f2-vec`;
          extraStrokes.push(
            buildForceArrowStroke(
              f1Id,
              ox,
              oy,
              ox + f1x * U,
              oy - f1y * U,
              '#d35400',
              activeLayerId
            ),
            buildForceArrowStroke(
              f2Id,
              ox,
              oy,
              ox + f2x * U,
              oy - f2y * U,
              '#2980b9',
              activeLayerId
            )
          );
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'synthesis',
            originX: ox,
            originY: oy,
            primaryStrokeId: f1Id,
            secondaryStrokeId: f2Id,
            f1xUnits: f1x,
            f1yUnits: f1y,
            f2xUnits: f2x,
            f2yUnits: f2y,
            synthesisStepMode: false,
            step: 0,
            showCalc: false,
          };
        }
      } else if (mode === 'incline') {
        // Check if user already placed an inclined-plane (incline-wedge + incline-block)
        const existingWedge = !forceCreateNew
          ? updatedStrokes.find(
              (st) =>
                st.shapeType === 'incline-wedge' &&
                !usedStrokeIds.has(st.id) &&
                st.points.length >= 3
            )
          : undefined;
        const existingBlock = existingWedge
          ? updatedStrokes.find(
              (st) =>
                st.shapeType === 'incline-block' &&
                st.groupId === existingWedge.groupId &&
                st.points.length >= 4
            )
          : undefined;

        if (existingWedge && existingBlock) {
          const pStart = existingWedge.points[0];
          const pPeak = existingWedge.points[2];
          const lenPx = Math.max(140, Math.hypot(pPeak.x - pStart.x, pPeak.y - pStart.y));
          const angDeg = Math.max(
            15,
            Math.min(
              60,
              Math.round(
                (Math.atan2(pStart.y - pPeak.y, pPeak.x - pStart.x) * 180) / Math.PI
              )
            )
          );
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'incline',
            originX: pStart.x,
            originY: pStart.y,
            primaryStrokeId: existingWedge.id,
            secondaryStrokeId: existingBlock.id,
            inclineAngleDeg: angDeg,
            inclineLenPx: lenPx,
            showForces: true,
            anMode: 'none',
            step: 0,
            showCalc: false,
          };
        } else {
          const offsetCount = curValid.filter((s) => s.mode === 'incline').length;
          const baseX = (6 + offsetCount * 2) * U;
          const baseY = (21 + offsetCount * 2) * U;
          const lenPx = 380;
          const angDeg = 30;
          const angRad = (angDeg * Math.PI) / 180;
          const topX = baseX + lenPx * Math.cos(angRad);
          const topY = baseY - lenPx * Math.sin(angRad);
          const pSlopeStart = { x: baseX, y: baseY };
          const pBaseCorner = { x: topX, y: baseY };
          const pSlopePeak = { x: topX, y: topY };
          const groupId = `grp-incline-${ts}`;
          const wedgeId = `st-${ts}-inc-wedge`;
          const blockId = `st-${ts}-inc-block`;
          const wedgePts = [
            { x: pSlopeStart.x, y: pSlopeStart.y, pressure: 0.7 },
            {
              x: pBaseCorner.x,
              y: pBaseCorner.y,
              cx: (pSlopeStart.x + pBaseCorner.x) / 2,
              cy: (pSlopeStart.y + pBaseCorner.y) / 2,
              pressure: 0.7,
            },
            {
              x: pSlopePeak.x,
              y: pSlopePeak.y,
              cx: (pBaseCorner.x + pSlopePeak.x) / 2,
              cy: (pBaseCorner.y + pSlopePeak.y) / 2,
              pressure: 0.7,
            },
            {
              x: pSlopeStart.x,
              y: pSlopeStart.y,
              cx: (pSlopePeak.x + pSlopeStart.x) / 2,
              cy: (pSlopePeak.y + pSlopeStart.y) / 2,
              pressure: 0.7,
            },
          ];
          const blockPts = computeInclinedPlaneBlockPoints(
            pSlopeStart,
            pBaseCorner,
            pSlopePeak
          );
          extraStrokes.push(
            {
              id: wedgeId,
              tool: 'pen',
              color: '#111827',
              fillColor: 'rgba(148, 163, 184, 0.22)',
              fillStyle: 'solid',
              width: 2.0,
              opacity: 1,
              points: wedgePts,
              layerId: activeLayerId,
              groupId,
              isShape: true,
              shapeType: 'incline-wedge',
            },
            {
              id: blockId,
              tool: 'pen',
              color: '#1d4ed8',
              fillColor: 'rgba(59, 130, 246, 0.22)',
              fillStyle: 'solid',
              width: 2.0,
              opacity: 1,
              points: blockPts,
              layerId: activeLayerId,
              groupId,
              isShape: true,
              shapeType: 'incline-block',
            }
          );
          newSim = {
            id: newSimId,
            name: newSimName,
            mode: 'incline',
            originX: baseX,
            originY: baseY,
            primaryStrokeId: wedgeId,
            secondaryStrokeId: blockId,
            inclineAngleDeg: angDeg,
            inclineLenPx: lenPx,
            showForces: true,
            anMode: 'none',
            step: 0,
            showCalc: false,
          };
        }
      } else {
        // mode === 'pendulum'
        const offsetCount = curValid.filter((s) => s.mode === 'pendulum').length;
        const px = (17 + offsetCount * 2) * U;
        const py = (6 + offsetCount * 2) * U;
        const rodLen = 230;
        const initAng = Math.PI / 4;
        const bx = px + rodLen * Math.sin(initAng);
        const by = py + rodLen * Math.cos(initAng);
        const bobR = 19;
        const supportId = `st-${ts}-pend-sup`;
        const rodId = `st-${ts}-pend-rod`;
        const bobId = `st-${ts}-pend-bob`;
        const groupId = `grp-pendulum-${ts}`;

        const circlePts: BezierPoint[] = [];
        for (let k = 0; k <= 16; k++) {
          const th = (k / 16) * Math.PI * 2;
          circlePts.push({
            x: bx + bobR * Math.cos(th),
            y: by + bobR * Math.sin(th),
            pressure: 0.7,
          });
        }

        extraStrokes.push(
          {
            id: supportId,
            tool: 'pen',
            color: '#334155',
            width: 2.0,
            opacity: 1,
            isShape: true,
            shapeType: 'line',
            layerId: activeLayerId,
            groupId,
            points: [
              { x: px - 60, y: py, pressure: 0.7 },
              { x: px + 60, y: py, cx: px, cy: py, pressure: 0.7 },
            ],
          },
          {
            id: rodId,
            tool: 'pen',
            color: '#0f172a',
            width: 2.0,
            opacity: 1,
            isShape: true,
            shapeType: 'line',
            layerId: activeLayerId,
            groupId,
            points: [
              { x: px, y: py, pressure: 0.7 },
              { x: bx, y: by, cx: (px + bx) / 2, cy: (py + by) / 2, pressure: 0.7 },
            ],
          },
          {
            id: bobId,
            tool: 'pen',
            color: '#0f172a',
            fillColor: 'rgba(30, 41, 59, 0.86)',
            fillStyle: 'solid',
            width: 2.0,
            opacity: 1,
            isShape: true,
            shapeType: 'circle',
            layerId: activeLayerId,
            groupId,
            points: circlePts,
          }
        );

        pendulumPhysRef.current[newSimId] = {
          ang: initAng,
          av: 0,
          lastTime: performance.now(),
          trajectory: [],
        };

        newSim = {
          id: newSimId,
          name: newSimName,
          mode: 'pendulum',
          originX: px,
          originY: py,
          primaryStrokeId: rodId,
          secondaryStrokeId: bobId,
          supportStrokeId: supportId,
          rodLengthPx: rodLen,
          pendulumAngleRad: initAng,
          pendulumAngVel: 0,
          isPaused: false,
          showTrajectory: false,
          showForces: true,
          showResultant: false,
          anMode: 'none',
          step: 0,
          showCalc: false,
        };
      }

      return {
        ...page,
        strokes: [...updatedStrokes, ...extraStrokes],
        forceSims: [...curValid, newSim],
        activeForceSimId: newSim.id,
      };
    });
  };

  return createOrActivateForceSim;
}
