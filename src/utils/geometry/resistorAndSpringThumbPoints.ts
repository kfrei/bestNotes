import type { BezierPoint } from '../../types/note';

/**
 * Pure lightweight geometry helper (~1 KB) for rendering resistor & spring polylines
 * inside Library SVG mini-thumbnails without loading the full `geometryAndAlgorithms` / Editor engine.
 */
export function computeResistorOrSpringPoints(
  shapeType: 'resistor' | 'spring',
  corners: BezierPoint[]
): BezierPoint[] {
  if (corners.length < 4) return corners;
  const [q0, q1, q2, q3] = corners;
  const bilerp = (u: number, v: number): BezierPoint => ({
    x: (1 - u) * (1 - v) * q0.x + u * (1 - v) * q1.x + u * v * q2.x + (1 - u) * v * q3.x,
    y: (1 - u) * (1 - v) * q0.y + u * (1 - v) * q1.y + u * v * q2.y + (1 - u) * v * q3.y,
    pressure: 0.7,
  });

  if (shapeType === 'resistor') {
    const uStart = 0.12;
    const uEnd = 0.88;
    const uSpan = uEnd - uStart;
    const numPeaks = 10;
    const out: BezierPoint[] = [bilerp(0, 0.5), bilerp(uStart, 0.5)];
    for (let k = 0; k < numPeaks; k++) {
      const u = uStart + ((k + 0.5) / numPeaks) * uSpan;
      const v = k % 2 === 0 ? 0.04 : 0.96;
      out.push(bilerp(u, v));
    }
    out.push(bilerp(uEnd, 0.5));
    out.push(bilerp(1, 0.5));
    return out;
  }

  const uStart = 0.08;
  const uEnd = 0.92;
  const numCoils = 9;
  const ru = 0.038;
  const rv = 0.46;
  const theta0 = -Math.PI / 2;
  const theta1 = 2 * Math.PI * numCoils + Math.PI / 2;
  const dTheta = theta1 - theta0;
  const steps = 216;

  const out: BezierPoint[] = [bilerp(0, 0.5)];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const theta = theta0 + s * dTheta;
    const uBase = uStart + ru + s * (uEnd - ru - (uStart + ru));
    const u = uBase + ru * Math.sin(theta);
    const v = 0.5 - rv * Math.cos(theta);
    out.push(bilerp(u, v));
  }
  out.push(bilerp(1, 0.5));
  return out;
}
