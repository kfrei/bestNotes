import {
  HeatBurnerState,
  HeatContainerState,
  HeatGraphConfig,
  HeatObject,
  HeatObjectType,
  HeatSimConfig,
  HeatThermometerState,
  LiquidType,
  FlameIntensity,
} from './types';
import {
  findDippedVesselForThermometer,
  findParentVessel,
} from './heatPhysicsEngine';

// Helper: interpolate between two hex colors
export * from './heatRendererHelpers';
import {
  getContainersCurveMeta,
  getLiquidSurfaceProfile,
  getTripodContainerDockPos,
  renderGroupSelectionFrame,
  renderHoveredContainerLiquidBadge,
  renderObjectSelectionFrame,
  updateAndGetSloshAngle,
} from './heatRendererHelpers';
import {
  renderBurner,
  renderLiquidBody,
  renderTripod,
} from './heatBurnerAndTripodRenderer';
import {
  renderBeaker,
  renderContainerActionButtons,
  renderContainerFrontRim,
  renderContainerLetterBadge,
  renderFlask,
  renderWideBasin,
} from './heatContainersRenderer';
import {
  renderBoilingBubbles,
  renderSteam,
  renderThermalConvection,
  renderThermometer,
} from './heatThermometerAndEffectsRenderer';
import { renderThermalGraph } from './heatThermalGraphRenderer';

export interface RenderHeatSimulationOptions {
  isDark?: boolean;
  scale?: number;
  hoveredObjectId?: string | null;
  hoverPoint?: { x: number; y: number } | null;
  layer?: 'all' | 'apparatus' | 'ui';
  isSelectActive?: boolean;
}

/**
 * Draws the Heat Simulation on a 2D canvas.
 */
export function renderHeatSimulation(
  ctx: CanvasRenderingContext2D,
  sim: HeatSimConfig,
  options?: RenderHeatSimulationOptions
): void {
  const isDark = Boolean(options?.isDark);
  const layer = options?.layer || 'all';
  const isSelectActive = options?.isSelectActive !== false;

  ctx.save();

  const selectedIds = isSelectActive
    ? sim.selectedObjectIds && sim.selectedObjectIds.length > 0
      ? sim.selectedObjectIds
      : sim.selectedObjectId
      ? [sim.selectedObjectId]
      : []
    : [];

  const isMultiSelect = selectedIds.length > 1;
  const metaMap = getContainersCurveMeta(sim, isDark);

  // Helper to render an apparatus object
  const renderSingleObject = (obj: HeatObject, tripodPart?: 'back' | 'front') => {
    ctx.save();
    ctx.translate(obj.x, obj.y);

    const isSelected = selectedIds.includes(obj.id);

    // Subtle individual highlight outline when part of a multi-selection
    if (isMultiSelect && isSelected && (layer === 'all' || layer === 'ui') && tripodPart !== 'back') {
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(37, 99, 235, 0.40)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-4, -4, obj.width + 8, obj.height + 8);
      ctx.restore();
    }

    switch (obj.type) {
      case 'tripod': {
        const hasContainerOnTop = sim.objects.some((c) => {
          if (c.type !== 'beaker' && c.type !== 'flask' && c.type !== 'wide-basin') return false;
          const { dockX, dockY } = getTripodContainerDockPos(obj, c);
          return Math.abs(c.x - dockX) <= 14 && Math.abs(c.y - dockY) <= 6;
        });
        renderTripod(
          ctx,
          obj.width,
          obj.height,
          obj.tripodState?.wireGauzeTemp || 20,
          isDark,
          isSelected,
          layer,
          obj.strokeColor,
          tripodPart || 'all',
          hasContainerOnTop
        );
        break;
      }
      case 'burner': {
        // Compute ceiling Y if a container or tripod gauze is above this burner so the flame never enters inside the vessel
        let ceilingWorldY: number | undefined;
        const bCx = obj.x + obj.width / 2;
        for (const o of sim.objects) {
          if (o.type === 'beaker' || o.type === 'flask' || o.type === 'wide-basin') {
            const dx = Math.abs(o.x + o.width / 2 - bCx);
            const cBot = o.y + o.height - 2;
            if (dx <= 45 && cBot < obj.y + obj.height && cBot > obj.y - 80) {
              if (ceilingWorldY === undefined || cBot < ceilingWorldY) {
                ceilingWorldY = cBot;
              }
            }
          } else if (o.type === 'tripod') {
            const dx = Math.abs(o.x + o.width / 2 - bCx);
            if (dx <= 45 && o.y < obj.y + obj.height) {
              const collarW = o.width * 0.72;
              const collarH = Math.round(collarW * 0.15);
              const gauzeUndersideY = o.y + 4 + collarH;
              // If a container sits on this tripod, clamp flame at the underside of the gauze/container
              const hasVesselOnTripod = sim.objects.some((c) => {
                if (c.type !== 'beaker' && c.type !== 'flask' && c.type !== 'wide-basin') return false;
                const { dockX, dockY } = getTripodContainerDockPos(o, c);
                return Math.abs(c.x - dockX) <= 14 && Math.abs(c.y - dockY) <= 6;
              });
              if (hasVesselOnTripod) {
                if (ceilingWorldY === undefined || gauzeUndersideY < ceilingWorldY) {
                  ceilingWorldY = gauzeUndersideY;
                }
              }
            }
          }
        }
        const ceilingLocalY = ceilingWorldY !== undefined ? ceilingWorldY - obj.y : undefined;
        renderBurner(
          ctx,
          obj.width,
          obj.height,
          obj.burnerState,
          isDark,
          isSelected,
          layer,
          obj.strokeColor,
          obj.x,
          obj.y,
          options?.hoverPoint,
          ceilingLocalY
        );
        break;
      }
      case 'beaker': {
        const parentBasin = findParentVessel(obj, sim.objects);
        const isGraphActive = (sim.graphs || [sim.graph]).some(
          (g) => g.visible && g.boundContainerIds?.includes(obj.id)
        );
        const curveMeta = metaMap.get(obj.id);
        renderBeaker(
          ctx,
          obj.width,
          obj.height,
          obj.containerState,
          isDark,
          isSelected,
          layer,
          curveMeta?.outlineColor || obj.strokeColor,
          obj.id,
          obj.x,
          obj.y,
          parentBasin,
          isGraphActive,
          curveMeta?.letter,
          curveMeta?.color,
          sim.objects
        );
        break;
      }
      case 'wide-basin': {
        const isGraphActive = (sim.graphs || [sim.graph]).some(
          (g) => g.visible && g.boundContainerIds?.includes(obj.id)
        );
        const curveMeta = metaMap.get(obj.id);
        renderWideBasin(
          ctx,
          obj.width,
          obj.height,
          obj.containerState,
          isDark,
          isSelected,
          layer,
          curveMeta?.outlineColor || obj.strokeColor,
          obj.id,
          obj.x,
          obj.y,
          isGraphActive,
          curveMeta?.letter,
          curveMeta?.color
        );
        break;
      }
      case 'flask': {
        const parentBasin = findParentVessel(obj, sim.objects);
        const isGraphActive = (sim.graphs || [sim.graph]).some(
          (g) => g.visible && g.boundContainerIds?.includes(obj.id)
        );
        const curveMeta = metaMap.get(obj.id);
        renderFlask(
          ctx,
          obj.width,
          obj.height,
          obj.containerState,
          isDark,
          isSelected,
          layer,
          curveMeta?.outlineColor || obj.strokeColor,
          obj.id,
          obj.x,
          obj.y,
          parentBasin,
          isGraphActive,
          curveMeta?.letter,
          curveMeta?.color,
          sim.objects
        );
        break;
      }
      case 'thermometer': {
        const dipped = findDippedVesselForThermometer(obj, sim.objects, false);
        const outerDipped = dipped ? findParentVessel(dipped, sim.objects) : undefined;
        const outerMostDipped = outerDipped ? findParentVessel(outerDipped, sim.objects) : undefined;
        const dippedMeta = dipped ? metaMap.get(dipped.id) : undefined;
        renderThermometer(
          ctx,
          obj.width,
          obj.height,
          obj.thermometerState,
          isDark,
          isSelected,
          layer,
          obj.strokeColor || dippedMeta?.outlineColor,
          dipped,
          obj.x,
          obj.y,
          outerDipped,
          outerMostDipped
        );
        break;
      }
    }

    // Render Unified BestNotes Selection Frame if single object selected (only on front pass for tripod)
    if (!isMultiSelect && isSelected && (layer === 'all' || layer === 'ui') && tripodPart !== 'back') {
      renderObjectSelectionFrame(
        ctx,
        obj.width,
        obj.height,
        obj.type,
        obj.containerState?.volumeMl,
        obj.burnerState?.isOn,
        isDark
      );
    }

    ctx.restore();
  };

  // ---------------------------------------------------------------------------
  // 2.5D Layer Sandwich Rendering Pipeline:
  // 1. Tripod Back Half (Back Leg, Back Half of Gauze Mesh & Disc, Back Collar Arc)
  // 2. Burner (Apparatus body + Animated Flame) -> Flame is rendered IN FRONT of the back half of the mesh!
  // 3. Tripod Front Half (Front Half of Gauze Mesh & Disc, Front Collar Arc, Front Legs) -> Front half is IN FRONT of the flame!
  // 4. Wide Basin (Water bath)
  // 5. Beakers & Flasks (Glassware sitting on top of tripod/bath)
  // 6. Thermometers (Laboratory thermometers in immersion)
  // ---------------------------------------------------------------------------

  // 1. Tripod Back Half
  for (const obj of sim.objects) {
    if (obj.type === 'tripod') renderSingleObject(obj, 'back');
  }

  // 2. Burner (Body & Flame)
  for (const obj of sim.objects) {
    if (obj.type === 'burner') renderSingleObject(obj);
  }

  // 3. Tripod Front Half
  for (const obj of sim.objects) {
    if (obj.type === 'tripod') renderSingleObject(obj, 'front');
  }

  // 4. Wide Basin (Water bath)
  for (const obj of sim.objects) {
    if (obj.type === 'wide-basin') renderSingleObject(obj);
  }

  // 5. Beakers & Flasks (Sorted by width descending so larger outer vessels render before nested inner vessels)
  const glassware = sim.objects.filter((obj) => obj.type === 'beaker' || obj.type === 'flask');
  glassware.sort((a, b) => b.width - a.width);
  for (const obj of glassware) {
    renderSingleObject(obj);
  }

  // 6. Thermometers
  for (const obj of sim.objects) {
    if (obj.type === 'thermometer') renderSingleObject(obj);
  }

  // 7. Glassware Front Rim (renders cleanly in front of dipped thermometers AND nested inner containers!)
  if (layer === 'all' || layer === 'apparatus') {
    const containers = sim.objects.filter(
      (obj) => obj.type === 'beaker' || obj.type === 'flask' || obj.type === 'wide-basin'
    );
    const thermometers = sim.objects.filter((obj) => obj.type === 'thermometer');
    for (const c of containers) {
      const cRimY = c.y + 12;
      const crossingThermometers = thermometers.filter((t) => {
        const dippedVessel = findDippedVesselForThermometer(t, sim.objects, false);
        if (dippedVessel && dippedVessel.id !== c.id) return false;
        const tx = t.x + t.width / 2;
        const cLeft = c.x + 8;
        const cRight = c.x + c.width - 8;
        const isHorizInside = tx >= cLeft && tx <= cRight;
        const isVertCrossing = t.y < cRimY && t.y + t.height > cRimY;
        return isHorizInside && isVertCrossing;
      });

      const hasCrossingNestedVessel = containers.some((inner) => {
        if (inner.id === c.id) return false;
        const parent = findParentVessel(inner, sim.objects);
        if (!parent || parent.id !== c.id) return false;
        return inner.y < cRimY && inner.y + inner.height > cRimY;
      });

      if (crossingThermometers.length > 0 || hasCrossingNestedVessel) {
        renderContainerFrontRim(
          ctx,
          c,
          isDark,
          crossingThermometers,
          hasCrossingNestedVessel,
          metaMap.get(c.id)?.outlineColor
        );
      }
    }
  }

  // Render Unified Group Selection Frame when multiple objects are selected together
  if (isMultiSelect && (layer === 'all' || layer === 'ui')) {
    const selectedObjects = sim.objects.filter((o) => selectedIds.includes(o.id));
    renderGroupSelectionFrame(ctx, selectedObjects, isDark);
  }

  // Render Dynamic T-t Graph if enabled (only in 'ui' or 'all' layer)
  if (layer === 'all' || layer === 'ui') {
    const graphsToRender =
      sim.graphs && sim.graphs.length > 0
        ? sim.graphs.filter((g) => g.visible)
        : sim.graph.visible
        ? [sim.graph]
        : [];
    for (const g of graphsToRender) {
      renderThermalGraph(ctx, sim, isDark, g, options?.hoverPoint, metaMap);
    }

    if (options?.hoverPoint) {
      renderHoveredContainerLiquidBadge(ctx, sim, isDark, options.hoverPoint, selectedIds, metaMap);
    }
  }

  ctx.restore();
}

/**
 * Returns the world coordinates of a container's top-left pouring spout ("μύτη του δοχείου")
 * for hover hit-testing and left-side badge anchoring.
 */
