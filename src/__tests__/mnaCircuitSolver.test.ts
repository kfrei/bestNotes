import { describe, expect, it } from 'vitest';
import {
  analyzeCircuitForSimulation,
  classifyCircuitStrokeKind,
  getCircuitComponentsWithTerminals,
  toggleSwitchStrokeGroup,
} from '../simulations/modules/circuits/circuitEngine';
import { createPhysicsStencilStrokes } from '../utils/geometry/physicsStencilsAndShapeRecognition';
import type { StrokeObject } from '../types/note';

function makeComp(
  id: string,
  shapeType: NonNullable<StrokeObject['shapeType']>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extra?: Partial<StrokeObject>
): StrokeObject {
  return {
    id,
    tool: 'pen',
    color: '#1b2a4a',
    width: 2.5,
    opacity: 1,
    layerId: 'layer-1',
    isShape: true,
    shapeType,
    points: [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ],
    ...extra,
  };
}

function makeWire(id: string, x1: number, y1: number, x2: number, y2: number): StrokeObject {
  return {
    id,
    tool: 'pen',
    color: '#1b2a4a',
    width: 2.5,
    opacity: 1,
    layerId: 'layer-1',
    isShape: true,
    shapeType: 'line',
    points: [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ],
  };
}

describe('Kirchhoff MNA Circuit Solver & Component Classifier', () => {
  it('classifies all supported circuit stencil shapeTypes and ignores freehand ink', () => {
    expect(classifyCircuitStrokeKind(makeComp('b', 'battery', 0, 0, 80, 40))).toBe('battery');
    expect(classifyCircuitStrokeKind(makeComp('l', 'bulb', 0, 0, 60, 60))).toBe('bulb');
    expect(classifyCircuitStrokeKind(makeComp('r', 'resistor', 0, 0, 80, 30))).toBe('resistor');
    expect(classifyCircuitStrokeKind(makeComp('s', 'switch', 0, 0, 70, 30))).toBe('switch');
    expect(classifyCircuitStrokeKind(makeComp('a', 'ammeter', 0, 0, 50, 50))).toBe('ammeter');
    expect(classifyCircuitStrokeKind(makeComp('v', 'voltmeter', 0, 0, 50, 50))).toBe('voltmeter');
    expect(classifyCircuitStrokeKind(makeWire('w', 0, 0, 100, 0))).toBeNull();
  });

  it('keeps circuit inactive when the return wire is missing (open circuit)', () => {
    const bat = makeComp('bat-1', 'battery', 200, 80, 300, 120);
    const bulb = makeComp('bulb-1', 'bulb', 200, 260, 300, 320);
    const comps = getCircuitComponentsWithTerminals([bat, bulb]);
    const bTerm = comps.find((c) => c.kind === 'battery')!;
    const lTerm = comps.find((c) => c.kind === 'bulb')!;

    const strokes: StrokeObject[] = [
      bat,
      bulb,
      makeWire('w1', bTerm.leftTerm.x, bTerm.leftTerm.y, 100, bTerm.leftTerm.y),
      makeWire('w2', 100, bTerm.leftTerm.y, 100, lTerm.leftTerm.y),
      makeWire('w3', 100, lTerm.leftTerm.y, lTerm.leftTerm.x, lTerm.leftTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.hasSource).toBe(true);
    expect(sim.isCircuitClosed).toBe(false);
    expect(sim.components.find((c) => c.comp.kind === 'bulb')?.active).toBe(false);
  });

  it('solves a closed battery + bulb loop with active current and toggles OFF when master switch opens', () => {
    const bat = makeComp('bat-1', 'battery', 200, 80, 300, 120);
    const bulb = makeComp('bulb-1', 'bulb', 200, 260, 300, 320);
    const comps = getCircuitComponentsWithTerminals([bat, bulb]);
    const bTerm = comps.find((c) => c.kind === 'battery')!;
    const lTerm = comps.find((c) => c.kind === 'bulb')!;

    const strokes: StrokeObject[] = [
      bat,
      bulb,
      makeWire('wL1', bTerm.leftTerm.x, bTerm.leftTerm.y, 100, bTerm.leftTerm.y),
      makeWire('wL2', 100, bTerm.leftTerm.y, 100, lTerm.leftTerm.y),
      makeWire('wL3', 100, lTerm.leftTerm.y, lTerm.leftTerm.x, lTerm.leftTerm.y),
      makeWire('wR1', bTerm.rightTerm.x, bTerm.rightTerm.y, 400, bTerm.rightTerm.y),
      makeWire('wR2', 400, bTerm.rightTerm.y, 400, lTerm.rightTerm.y),
      makeWire('wR3', 400, lTerm.rightTerm.y, lTerm.rightTerm.x, lTerm.rightTerm.y),
    ];

    const closedSim = analyzeCircuitForSimulation(strokes, true);
    expect(closedSim.isCircuitClosed).toBe(true);
    const bulbState = closedSim.components.find((c) => c.comp.kind === 'bulb')!;
    expect(bulbState.active).toBe(true);
    expect(bulbState.powerFactor).toBeGreaterThanOrEqual(0.5);
    expect(closedSim.wireSegments.some((w) => w.active && w.currentSpeed > 0)).toBe(true);

    // Master switch false stops active wire electron flow & bulb illumination
    const openSim = analyzeCircuitForSimulation(strokes, false);
    expect(openSim.wireSegments.every((w) => !w.active)).toBe(true);
    expect(openSim.components.find((c) => c.comp.kind === 'bulb')?.active).toBe(false);
  });

  it('divides voltage equally across 2 identical series bulbs', () => {
    const bat = makeComp('bat-s', 'battery', 200, 80, 320, 120);
    const bulb1 = makeComp('bulb-s1', 'bulb', 140, 260, 220, 320);
    const bulb2 = makeComp('bulb-s2', 'bulb', 300, 260, 380, 320);
    const comps = getCircuitComponentsWithTerminals([bat, bulb1, bulb2]);
    const bT = comps.find((c) => c.kind === 'battery')!;
    const l1 = comps.find((c) => c.strokeIds.includes('bulb-s1'))!;
    const l2 = comps.find((c) => c.strokeIds.includes('bulb-s2'))!;

    const strokes: StrokeObject[] = [
      bat,
      bulb1,
      bulb2,
      makeWire('w1', bT.leftTerm.x, bT.leftTerm.y, 80, bT.leftTerm.y),
      makeWire('w2', 80, bT.leftTerm.y, 80, l1.leftTerm.y),
      makeWire('w3', 80, l1.leftTerm.y, l1.leftTerm.x, l1.leftTerm.y),
      makeWire('wMid', l1.rightTerm.x, l1.rightTerm.y, l2.leftTerm.x, l2.leftTerm.y),
      makeWire('w4', l2.rightTerm.x, l2.rightTerm.y, 440, l2.rightTerm.y),
      makeWire('w5', 440, l2.rightTerm.y, 440, bT.rightTerm.y),
      makeWire('w6', 440, bT.rightTerm.y, bT.rightTerm.x, bT.rightTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.isCircuitClosed).toBe(true);
    const bulbs = sim.components.filter((c) => c.comp.kind === 'bulb');
    expect(bulbs).toHaveLength(2);
    expect(bulbs[0].active).toBe(true);
    expect(bulbs[1].active).toBe(true);
    expect(Math.abs(bulbs[0].powerFactor - bulbs[1].powerFactor)).toBeLessThan(0.05);
  });

  it('powers both branches simultaneously in a 2-bulb parallel circuit', () => {
    const bat = makeComp('bat-p', 'battery', 200, 60, 320, 100);
    const bulb1 = makeComp('bulb-p1', 'bulb', 210, 200, 310, 260);
    const bulb2 = makeComp('bulb-p2', 'bulb', 210, 340, 310, 400);
    const comps = getCircuitComponentsWithTerminals([bat, bulb1, bulb2]);
    const bT = comps.find((c) => c.kind === 'battery')!;
    const l1 = comps.find((c) => c.strokeIds.includes('bulb-p1'))!;
    const l2 = comps.find((c) => c.strokeIds.includes('bulb-p2'))!;

    const strokes: StrokeObject[] = [
      bat,
      bulb1,
      bulb2,
      makeWire('wBusL1', bT.leftTerm.x, bT.leftTerm.y, 100, bT.leftTerm.y),
      makeWire('wBusL2', 100, bT.leftTerm.y, 100, l2.leftTerm.y),
      makeWire('wBr1L', 100, l1.leftTerm.y, l1.leftTerm.x, l1.leftTerm.y),
      makeWire('wBr2L', 100, l2.leftTerm.y, l2.leftTerm.x, l2.leftTerm.y),
      makeWire('wBusR1', bT.rightTerm.x, bT.rightTerm.y, 420, bT.rightTerm.y),
      makeWire('wBusR2', 420, bT.rightTerm.y, 420, l2.rightTerm.y),
      makeWire('wBr1R', l1.rightTerm.x, l1.rightTerm.y, 420, l1.rightTerm.y),
      makeWire('wBr2R', l2.rightTerm.x, l2.rightTerm.y, 420, l2.rightTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.isCircuitClosed).toBe(true);
    const bulbs = sim.components.filter((c) => c.comp.kind === 'bulb');
    expect(bulbs).toHaveLength(2);
    expect(bulbs[0].active).toBe(true);
    expect(bulbs[1].active).toBe(true);
  });

  it('boosts bulb powerFactor when 2 batteries are connected in series', () => {
    const bat1 = makeComp('bat-b1', 'battery', 140, 80, 230, 120);
    const bat2 = makeComp('bat-b2', 'battery', 270, 80, 360, 120);
    const bulb = makeComp('bulb-b', 'bulb', 210, 220, 290, 280);
    const comps = getCircuitComponentsWithTerminals([bat1, bat2, bulb]);
    const b1 = comps.find((c) => c.strokeIds.includes('bat-b1'))!;
    const b2 = comps.find((c) => c.strokeIds.includes('bat-b2'))!;
    const lT = comps.find((c) => c.kind === 'bulb')!;

    const twoBatStrokes: StrokeObject[] = [
      bat1,
      bat2,
      bulb,
      makeWire('wMidBat', b1.rightTerm.x, b1.rightTerm.y, b2.leftTerm.x, b2.leftTerm.y),
      makeWire('wL1', b1.leftTerm.x, b1.leftTerm.y, 90, b1.leftTerm.y),
      makeWire('wL2', 90, b1.leftTerm.y, 90, lT.leftTerm.y),
      makeWire('wL3', 90, lT.leftTerm.y, lT.leftTerm.x, lT.leftTerm.y),
      makeWire('wR1', b2.rightTerm.x, b2.rightTerm.y, 410, b2.rightTerm.y),
      makeWire('wR2', 410, b2.rightTerm.y, 410, lT.rightTerm.y),
      makeWire('wR3', 410, lT.rightTerm.y, lT.rightTerm.x, lT.rightTerm.y),
    ];

    const sim2 = analyzeCircuitForSimulation(twoBatStrokes, true);
    expect(sim2.sourceCount).toBe(2);
    expect(sim2.isCircuitClosed).toBe(true);
    const bulb2Bat = sim2.components.find((c) => c.comp.kind === 'bulb')!;
    expect(bulb2Bat.active).toBe(true);
    expect(sim2.wireSegments.some((w) => w.active && w.currentSpeed >= 0.75)).toBe(true);
  });

  it('models an ideal Voltmeter with infinite internal resistance (blocks current when wired in series)', () => {
    const bat = makeComp('bat-vm', 'battery', 200, 80, 300, 120);
    const vm = makeComp('vm-1', 'voltmeter', 220, 250, 280, 310);
    const comps = getCircuitComponentsWithTerminals([bat, vm]);
    const bT = comps.find((c) => c.kind === 'battery')!;
    const vT = comps.find((c) => c.kind === 'voltmeter')!;

    const strokes: StrokeObject[] = [
      bat,
      vm,
      makeWire('wL1', bT.leftTerm.x, bT.leftTerm.y, 100, bT.leftTerm.y),
      makeWire('wL2', 100, bT.leftTerm.y, 100, vT.leftTerm.y),
      makeWire('wL3', 100, vT.leftTerm.y, vT.leftTerm.x, vT.leftTerm.y),
      makeWire('wR1', bT.rightTerm.x, bT.rightTerm.y, 400, bT.rightTerm.y),
      makeWire('wR2', 400, bT.rightTerm.y, 400, vT.rightTerm.y),
      makeWire('wR3', 400, vT.rightTerm.y, vT.rightTerm.x, vT.rightTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.isCircuitClosed).toBe(false);
  });

  it('models an ideal Ammeter with near-zero resistance (conducts current in series with a bulb)', () => {
    const bat = makeComp('bat-am', 'battery', 200, 80, 320, 120);
    const am = makeComp('am-1', 'ammeter', 140, 260, 200, 320);
    const bulb = makeComp('bulb-am', 'bulb', 290, 260, 370, 320);
    const comps = getCircuitComponentsWithTerminals([bat, am, bulb]);
    const bT = comps.find((c) => c.kind === 'battery')!;
    const aT = comps.find((c) => c.kind === 'ammeter')!;
    const lT = comps.find((c) => c.kind === 'bulb')!;

    const strokes: StrokeObject[] = [
      bat,
      am,
      bulb,
      makeWire('w1', bT.leftTerm.x, bT.leftTerm.y, 80, bT.leftTerm.y),
      makeWire('w2', 80, bT.leftTerm.y, 80, aT.leftTerm.y),
      makeWire('w3', 80, aT.leftTerm.y, aT.leftTerm.x, aT.leftTerm.y),
      makeWire('wMid', aT.rightTerm.x, aT.rightTerm.y, lT.leftTerm.x, lT.leftTerm.y),
      makeWire('w4', lT.rightTerm.x, lT.rightTerm.y, 430, lT.rightTerm.y),
      makeWire('w5', 430, lT.rightTerm.y, 430, bT.rightTerm.y),
      makeWire('w6', 430, bT.rightTerm.y, bT.rightTerm.x, bT.rightTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.isCircuitClosed).toBe(true);
    expect(sim.components.find((c) => c.comp.kind === 'bulb')?.active).toBe(true);
    expect(sim.components.find((c) => c.comp.kind === 'ammeter')?.active).toBe(true);
  });

  it('measures potential difference on a parallel Voltmeter without shorting the active bulb', () => {
    const bat = makeComp('bat-pvm', 'battery', 200, 60, 320, 100);
    const bulb = makeComp('bulb-pvm', 'bulb', 210, 200, 310, 260);
    const vm = makeComp('vm-pvm', 'voltmeter', 225, 330, 295, 390);
    const comps = getCircuitComponentsWithTerminals([bat, bulb, vm]);
    const bT = comps.find((c) => c.kind === 'battery')!;
    const lT = comps.find((c) => c.kind === 'bulb')!;
    const vT = comps.find((c) => c.kind === 'voltmeter')!;

    const strokes: StrokeObject[] = [
      bat,
      bulb,
      vm,
      makeWire('wL1', bT.leftTerm.x, bT.leftTerm.y, 100, bT.leftTerm.y),
      makeWire('wL2', 100, bT.leftTerm.y, 100, vT.leftTerm.y),
      makeWire('wLb', 100, lT.leftTerm.y, lT.leftTerm.x, lT.leftTerm.y),
      makeWire('wLv', 100, vT.leftTerm.y, vT.leftTerm.x, vT.leftTerm.y),
      makeWire('wR1', bT.rightTerm.x, bT.rightTerm.y, 420, bT.rightTerm.y),
      makeWire('wR2', 420, bT.rightTerm.y, 420, vT.rightTerm.y),
      makeWire('wRb', lT.rightTerm.x, lT.rightTerm.y, 420, lT.rightTerm.y),
      makeWire('wRv', vT.rightTerm.x, vT.rightTerm.y, 420, vT.rightTerm.y),
    ];

    const sim = analyzeCircuitForSimulation(strokes, true);
    expect(sim.isCircuitClosed).toBe(true);
    expect(sim.components.find((c) => c.comp.kind === 'bulb')?.active).toBe(true);
    expect(sim.components.find((c) => c.comp.kind === 'voltmeter')?.active).toBe(true);
  });

  it('toggles a real stencil switch stroke group between open and closed states cleanly', () => {
    const initialOpenSwitch = createPhysicsStencilStrokes(
      'switch',
      200,
      180,
      90,
      44,
      '#1b2a4a',
      'layer-1',
      '#2563eb',
      false
    );
    const compsOpen = getCircuitComponentsWithTerminals(initialOpenSwitch);
    expect(compsOpen).toHaveLength(1);
    expect(compsOpen[0].switchClosed).toBe(false);

    const closedRes = toggleSwitchStrokeGroup(initialOpenSwitch, compsOpen[0].key);
    expect(closedRes.newClosedState).toBe(true);
    const compsClosed = getCircuitComponentsWithTerminals(closedRes.strokes);
    expect(compsClosed[0].switchClosed).toBe(true);

    const reopenedRes = toggleSwitchStrokeGroup(closedRes.strokes, compsClosed[0].key);
    expect(reopenedRes.newClosedState).toBe(false);
    expect(getCircuitComponentsWithTerminals(reopenedRes.strokes)[0].switchClosed).toBe(false);
  });
});
