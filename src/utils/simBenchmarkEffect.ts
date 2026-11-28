import type React from "react";
import { CircuitSimConfig, Notebook, StrokeObject } from "../types/note";
import { HeatSimConfig, getCircuitComponentsWithTerminals } from "../simulations";
import { IS_SIM_BENCH_ENABLED, registerBenchActions } from "./simBenchmarkHud";
import { createPhysicsStencilStrokes } from "./geometryAndAlgorithms";

export interface runSimBenchmarkEffectCtx {
  activeNotebook: Notebook;
  openNotebookIds: string[];
  setNotebooks: React.Dispatch<React.SetStateAction<Notebook[]>>;
  setOpenNotebookIds: React.Dispatch<React.SetStateAction<string[]>>;
  [key: string]: any;
}

export function runSimBenchmarkEffect(ctx: runSimBenchmarkEffectCtx): void | (() => void) {
  const {
    activeDrawingPageIndexRef,
    activeNotebook,
    activeNotebookId,
    handleCreateNewNoteTab,
    heatSimLiveRef,
    openNotebookIds,
    pauseAndReleaseSimulationsRef,
    setActiveNotebookId,
    setActivePageIndex,
    setHeatStopwatchRunning,
    setIsSimulating,
    setNotebooks,
    setOpenNotebookIds,
    setShowHeatStopwatch,
    setSimCircuitSwitchClosed,
    setViewMode,
    wakeSimCanvas
  } = ctx;

    if (!IS_SIM_BENCH_ENABLED) return;

    const buildDenseHandwritingStrokes = (count: number, startY = 80): StrokeObject[] => {
      const out: StrokeObject[] = [];
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / 20);
        const col = i % 20;
        const bx = 60 + col * 38;
        const by = startY + row * 28;
        const pts = [];
        for (let k = 0; k < 12; k++) {
          pts.push({
            x: bx + k * 2.4,
            y: by + Math.sin(k * 0.9 + i) * 6,
            pressure: 0.65,
          });
        }
        out.push({
          id: `bench-hw-${i}`,
          tool: 'pen',
          color: i % 3 === 0 ? '#dc2626' : '#1e293b',
          width: 2.2,
          opacity: 1,
          layerId: 'layer-1',
          points: pts,
        });
      }
      return out;
    };

    const makeWire = (id: string, x1: number, y1: number, x2: number, y2: number): StrokeObject => ({
      id,
      tool: 'pen',
      isShape: true,
      shapeType: 'line',
      color: '#1e293b',
      width: 2.4,
      opacity: 1,
      layerId: 'layer-1',
      points: [
        { x: x1, y: y1, pressure: 0.7 },
        { x: x2, y: y2, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, pressure: 0.7 },
      ],
    });

    const buildHeavyCircuitStrokesAndSim = (): {
      strokes: StrokeObject[];
      sim: CircuitSimConfig;
    } => {
      const bat = createPhysicsStencilStrokes('battery', 340, 560, 110, 46, '#1e293b', 'layer-1');
      const bulb = createPhysicsStencilStrokes('bulb', 360, 320, 70, 86, '#1e293b', 'layer-1');
      const amm = createPhysicsStencilStrokes('ammeter', 548, 445, 56, 56, '#1e293b', 'layer-1');
      const vm1 = createPhysicsStencilStrokes('voltmeter', 367, 225, 56, 56, '#64748b', 'layer-1');
      const vm2 = createPhysicsStencilStrokes('voltmeter', 367, 645, 56, 56, '#64748b', 'layer-1');

      const allComps = [...bat, ...bulb, ...amm, ...vm1, ...vm2];
      const info = getCircuitComponentsWithTerminals(allComps);
      const batC = info.find((c) => c.kind === 'battery')!;
      const bulbC = info.find((c) => c.kind === 'bulb')!;
      const ammC = info.find((c) => c.kind === 'ammeter')!;
      const vms = info.filter((c) => c.kind === 'voltmeter');
      const vmTop = vms[0];
      const vmBot = vms[1];

      const leftX = 230;
      const rightX = ammC.cx;
      const wires: StrokeObject[] = [
        makeWire('bw-l1', leftX, bulbC.leftTerm.y, bulbC.leftTerm.x, bulbC.leftTerm.y),
        makeWire('bw-l2', leftX, batC.leftTerm.y, leftX, bulbC.leftTerm.y),
        makeWire('bw-l3', leftX, batC.leftTerm.y, batC.leftTerm.x, batC.leftTerm.y),
        makeWire('bw-r1', bulbC.rightTerm.x, bulbC.rightTerm.y, rightX, bulbC.rightTerm.y),
        makeWire('bw-r2', rightX, bulbC.rightTerm.y, rightX, ammC.topTerm?.y ?? ammC.minY),
        makeWire('bw-r3', rightX, ammC.bottomTerm?.y ?? ammC.maxY, rightX, batC.rightTerm.y),
        makeWire('bw-r4', batC.rightTerm.x, batC.rightTerm.y, rightX, batC.rightTerm.y),
        // Parallel Voltmeter 1 across Bulb
        makeWire('par-vm-1a', 310, bulbC.leftTerm.y, 310, vmTop.leftTerm.y),
        makeWire('par-vm-1b', 310, vmTop.leftTerm.y, vmTop.leftTerm.x, vmTop.leftTerm.y),
        makeWire('par-vm-1c', vmTop.rightTerm.x, vmTop.rightTerm.y, 480, vmTop.rightTerm.y),
        makeWire('par-vm-1d', 480, vmTop.rightTerm.y, 480, bulbC.rightTerm.y),
        // Parallel Voltmeter 2 across Battery
        makeWire('par-vm-2a', 300, batC.leftTerm.y, 300, vmBot.leftTerm.y),
        makeWire('par-vm-2b', 300, vmBot.leftTerm.y, vmBot.leftTerm.x, vmBot.leftTerm.y),
        makeWire('par-vm-2c', vmBot.rightTerm.x, vmBot.rightTerm.y, 490, vmBot.rightTerm.y),
        makeWire('par-vm-2d', 490, vmBot.rightTerm.y, 490, batC.rightTerm.y),
      ];

      const cStrokes = [...allComps, ...wires];
      const sim: CircuitSimConfig = {
        id: 'bench-circuit-1',
        name: 'κύκλωμα1',
        strokeIds: cStrokes.map((s) => s.id),
        switchClosed: true,
        flowDirection: 'electrons',
        showElectrons: true,
        speedMultiplier: 1.2,
      };
      return {
        strokes: [...buildDenseHandwritingStrokes(240, 60), ...cStrokes],
        sim,
      };
    };

    const buildHeavyBoilingHeatSim = (): HeatSimConfig => {
      const history = [];
      for (let i = 0; i <= 200; i++) {
        const tSec = i * 0.5;
        const t1 = Math.min(100, 20 + i * 0.55);
        const t2 = Math.min(96, 20 + i * 0.45);
        history.push({
          timeSec: tSec,
          temp1: t1,
          temp2: t2,
          tempsByContainerId: { 'bench-beaker-1': t1, 'bench-basin-1': t2 },
          tempEquilibrium: 20,
        });
      }
      return {
        id: 'bench-heat-1',
        name: 'θερμότητα1',
        selectedObjectId: null,
        selectedObjectIds: [],
        isRunning: true,
        elapsedSec: 100,
        ambientTemperature: 20,
        objects: [
          {
            id: 'bench-tripod-1',
            type: 'tripod',
            x: 150,
            y: 890,
            width: 150,
            height: 120,
            tripodState: { wireGauzeTemp: 340 },
          },
          {
            id: 'bench-burner-1',
            type: 'burner',
            x: 195,
            y: 925,
            width: 60,
            height: 85,
            burnerState: { isOn: true, intensity: 'high', flameCycle: 0.2 },
          },
          {
            id: 'bench-basin-1',
            type: 'wide-basin',
            x: 140,
            y: 775,
            width: 170,
            height: 120,
            containerState: {
              liquidType: 'water',
              volumeMl: 500,
              capacityMl: 600,
              temperature: 96,
              initialTemp: 20,
              isBoiling: true,
              boilingIntensity: 0.75,
              nestedVesselId: 'bench-beaker-1',
            },
          },
          {
            id: 'bench-beaker-1',
            type: 'beaker',
            x: 182,
            y: 790,
            width: 86,
            height: 98,
            containerState: {
              liquidType: 'water',
              volumeMl: 220,
              capacityMl: 250,
              temperature: 100,
              initialTemp: 20,
              isBoiling: true,
              boilingIntensity: 1.0,
              parentBasinId: 'bench-basin-1',
            },
          },
          {
            id: 'bench-therm-1',
            type: 'thermometer',
            x: 215,
            y: 685,
            width: 24,
            height: 175,
            thermometerState: {
              temperature: 99.6,
              dippedVesselId: 'bench-beaker-1',
              showBadge: true,
            },
          },
        ],
        graph: {
          visible: true,
          x: 420,
          y: 740,
          width: 340,
          height: 220,
          boundContainerIds: ['bench-beaker-1', 'bench-basin-1'],
        },
        graphs: [
          {
            visible: true,
            x: 420,
            y: 740,
            width: 340,
            height: 220,
            boundContainerIds: ['bench-beaker-1', 'bench-basin-1'],
          },
        ],
        history,
      };
    };

    registerBenchActions({
      spawnHeavyCircuitMeters: () => {
        const { strokes, sim } = buildHeavyCircuitStrokesAndSim();
        const nbId = 'nb-bench-circuit';
        const newNb: Notebook = {
          id: nbId,
          title: 'Bench Κύκλωμα + Όργανα',
          folder: '',
          coverColor: '#2563eb',
          updatedAt: new Date().toISOString(),
          sourceFormat: '.bestnotes',
          pages: [
            {
              id: 'page-bench-circuit-1',
              title: 'Σελίδα 1',
              template: 'grid',
              orientation: 'portrait',
              layers: [{ id: 'layer-1', name: 'Σημειώσεις', visible: true, locked: false, opacity: 1 }],
              strokes,
              texts: [],
              images: [],
              tapes: [],
              circuitSims: [sim],
              activeCircuitSimId: sim.id,
            },
          ],
        };
        setNotebooks((prev) => [newNb, ...prev.filter((n) => n.id !== nbId)]);
        setOpenNotebookIds((prev) => (prev.includes(nbId) ? prev : [...prev, nbId]));
        setActiveNotebookId(nbId);
        setActivePageIndex(0);
        activeDrawingPageIndexRef.current = 0;
        setViewMode('editor');
        setSimCircuitSwitchClosed(true);
        setIsSimulating(true);
      },
      spawnHeavyBoilingHeat: () => {
        const hSim = buildHeavyBoilingHeatSim();
        const nbId = 'nb-bench-heat';
        const newNb: Notebook = {
          id: nbId,
          title: 'Bench Θερμότητα Βρασμός',
          folder: '',
          coverColor: '#dc2626',
          updatedAt: new Date().toISOString(),
          sourceFormat: '.bestnotes',
          pages: [
            {
              id: 'page-bench-heat-1',
              title: 'Σελίδα 1',
              template: 'grid',
              orientation: 'portrait',
              layers: [{ id: 'layer-1', name: 'Σημειώσεις', visible: true, locked: false, opacity: 1 }],
              strokes: buildDenseHandwritingStrokes(200, 60),
              texts: [],
              images: [],
              tapes: [],
              heatSims: [hSim],
              activeHeatSimId: hSim.id,
            },
          ],
        };
        setNotebooks((prev) => [newNb, ...prev.filter((n) => n.id !== nbId)]);
        setOpenNotebookIds((prev) => (prev.includes(nbId) ? prev : [...prev, nbId]));
        setActiveNotebookId(nbId);
        setActivePageIndex(0);
        activeDrawingPageIndexRef.current = 0;
        setViewMode('editor');
        setShowHeatStopwatch(true);
        setHeatStopwatchRunning(true);
        window.setTimeout(() => {
          heatSimLiveRef.current.startHeatingAndSim();
          wakeSimCanvas();
        }, 80);
      },
      spawnComboHeavyPage: () => {
        const { strokes, sim } = buildHeavyCircuitStrokesAndSim();
        const hSim = buildHeavyBoilingHeatSim();
        const nbId = 'nb-bench-combo';
        const newNb: Notebook = {
          id: nbId,
          title: 'Bench Ταυτόχρονα Κύκλωμα + Θερμότητα',
          folder: '',
          coverColor: '#7c3aed',
          updatedAt: new Date().toISOString(),
          sourceFormat: '.bestnotes',
          pages: [
            {
              id: 'page-bench-combo-1',
              title: 'Σελίδα 1',
              template: 'grid',
              orientation: 'portrait',
              layers: [{ id: 'layer-1', name: 'Σημειώσεις', visible: true, locked: false, opacity: 1 }],
              strokes,
              texts: [],
              images: [],
              tapes: [],
              circuitSims: [sim],
              activeCircuitSimId: sim.id,
              heatSims: [hSim],
              activeHeatSimId: hSim.id,
            },
          ],
        };
        setNotebooks((prev) => [newNb, ...prev.filter((n) => n.id !== nbId)]);
        setOpenNotebookIds((prev) => (prev.includes(nbId) ? prev : [...prev, nbId]));
        setActiveNotebookId(nbId);
        setActivePageIndex(0);
        activeDrawingPageIndexRef.current = 0;
        setViewMode('editor');
        setSimCircuitSwitchClosed(true);
        setIsSimulating(true);
        setShowHeatStopwatch(true);
        setHeatStopwatchRunning(true);
        window.setTimeout(() => {
          heatSimLiveRef.current.startHeatingAndSim();
          wakeSimCanvas();
        }, 80);
      },
      pauseAllSims: () => {
        setIsSimulating(false);
        setHeatStopwatchRunning(false);
        heatSimLiveRef.current.pauseHeatingAndSim();
      },
      openFreshEmptyTab: () => {
        handleCreateNewNoteTab();
      },
      closeFirstTab: () => {
        const firstId = openNotebookIds[0];
        if (!firstId) return;
        pauseAndReleaseSimulationsRef.current({ targetNotebookId: firstId, closingTab: true });
        const rem = openNotebookIds.filter((id) => id !== firstId);
        setOpenNotebookIds(rem);
        if (rem.length === 0) {
          setActiveNotebookId('');
          setViewMode('library');
        } else if (activeNotebook.id === firstId || activeNotebookId === firstId) {
          setActiveNotebookId(rem[rem.length - 1]);
          setActivePageIndex(0);
        }
      },
    });
  
}
