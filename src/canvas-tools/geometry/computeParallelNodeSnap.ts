export interface ParallelSnapGuide {
    anchor: { x: number; y: number };
    snapped: { x: number; y: number };
    refEdge?: [{ x: number; y: number }, { x: number; y: number }];
    kind?: 'parallel' | 'symmetry';
    symmetryAxis?: [{ x: number; y: number }, { x: number; y: number }];
    badgeLabel?: string;
    angleArcs?: {
      vertex: { x: number; y: number };
      arm1: { x: number; y: number };
      arm2: { x: number; y: number };
    }[];
  }

import React from "react";

export interface createParallelNodeSnapperCtx {

  [key: string]: any;
}

export function createParallelNodeSnapper(ctx: createParallelNodeSnapperCtx) {
  const {
    
  } = ctx;

  const computeParallelNodeSnap = (
    rawPt: { x: number; y: number },
    vertices: { x: number; y: number }[],
    draggedIdx: number,
    isClosedLoop: boolean
  ): { snappedPt: { x: number; y: number }; guides: ParallelSnapGuide[] } => {
    const M = vertices.length;
    if (M < 2 || draggedIdx < 0 || draggedIdx >= M) {
      return { snappedPt: rawPt, guides: [] };
    }

    // --- A. SYMMETRICAL TRAPEZOID SNAP (4-vertex closed polygon: equal base angles & equal legs) ---
    if (isClosedLoop && M === 4) {
      const n1 = (draggedIdx - 1 + 4) % 4;
      const opp = (draggedIdx + 2) % 4;
      const n2 = (draggedIdx + 1) % 4;
      const configs: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number }
      ][] = [
        [vertices[n1], vertices[opp], vertices[n2]],
        [vertices[n2], vertices[opp], vertices[n1]],
      ];

      let bestSymCorner: {
        dist: number;
        snappedPt: { x: number; y: number };
        guides: ParallelSnapGuide[];
      } | null = null;

      for (const [baseStart, baseEnd, otherCorner] of configs) {
        const bDx = baseEnd.x - baseStart.x;
        const bDy = baseEnd.y - baseStart.y;
        const bLen = Math.hypot(bDx, bDy);
        const legDx = otherCorner.x - baseEnd.x;
        const legDy = otherCorner.y - baseEnd.y;
        const legLen = Math.hypot(legDx, legDy);
        if (bLen < 18 || legLen < 18) continue;

        const uBaseX = bDx / bLen;
        const uBaseY = bDy / bLen;
        const nBaseX = -uBaseY;
        const nBaseY = uBaseX;

        const pPar = legDx * uBaseX + legDy * uBaseY;
        const pPerp = legDx * nBaseX + legDy * nBaseY;
        if (Math.abs(pPerp) < 14 || bLen + 2 * pPar <= 12) continue;

        const symPt = {
          x: baseStart.x - pPar * uBaseX + pPerp * nBaseX,
          y: baseStart.y - pPar * uBaseY + pPerp * nBaseY,
        };
        const distToSym = Math.hypot(rawPt.x - symPt.x, rawPt.y - symPt.y);
        if (distToSym <= 22 && (!bestSymCorner || distToSym < bestSymCorner.dist)) {
          const baseMid = {
            x: (baseStart.x + baseEnd.x) / 2,
            y: (baseStart.y + baseEnd.y) / 2,
          };
          const topMid = {
            x: (symPt.x + otherCorner.x) / 2,
            y: (symPt.y + otherCorner.y) / 2,
          };
          bestSymCorner = {
            dist: distToSym,
            snappedPt: symPt,
            guides: [
              {
                anchor: otherCorner,
                snapped: symPt,
                refEdge: [baseStart, baseEnd],
                kind: 'parallel',
              },
              {
                anchor: baseStart,
                snapped: symPt,
                refEdge: [baseEnd, otherCorner],
                kind: 'symmetry',
                symmetryAxis: [baseMid, topMid],
                angleArcs: [
                  { vertex: baseStart, arm1: baseEnd, arm2: symPt },
                  { vertex: baseEnd, arm1: baseStart, arm2: otherCorner },
                  { vertex: symPt, arm1: baseStart, arm2: otherCorner },
                  { vertex: otherCorner, arm1: baseEnd, arm2: symPt },
                ],
              },
            ],
          };
        }
      }

      if (bestSymCorner) {
        return { snappedPt: bestSymCorner.snappedPt, guides: bestSymCorner.guides };
      }
    }

    // --- B. SYMMETRICAL TRIANGLE SNAP (3-vertex closed polygon: isosceles / equilateral equal angles) ---
    if (isClosedLoop && M === 3) {
      const A = vertices[(draggedIdx + 1) % 3];
      const B = vertices[(draggedIdx + 2) % 3];

      // 1. Apex dragged onto the perpendicular bisector of base A-B (|DA| = |DB|, equal base angles at A and B)
      const bDx = B.x - A.x;
      const bDy = B.y - A.y;
      const bLen = Math.hypot(bDx, bDy);
      if (bLen >= 18) {
        const midAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        const uABx = bDx / bLen;
        const uABy = bDy / bLen;
        const nABx = -uABy;
        const nABy = uABx;
        const relX = rawPt.x - midAB.x;
        const relY = rawPt.y - midAB.y;
        const dFromBisector = Math.abs(relX * uABx + relY * uABy);
        let hAlongBisector = relX * nABx + relY * nABy;
        if (Math.abs(hAlongBisector) >= 16 && dFromBisector <= 16) {
          const equilH = (Math.sqrt(3) / 2) * bLen;
          if (Math.abs(Math.abs(hAlongBisector) - equilH) <= 14) {
            hAlongBisector = Math.sign(hAlongBisector) * equilH;
          }
          const snappedPt = {
            x: midAB.x + hAlongBisector * nABx,
            y: midAB.y + hAlongBisector * nABy,
          };
          return {
            snappedPt,
            guides: [
              {
                anchor: A,
                snapped: snappedPt,
                refEdge: [B, snappedPt],
                kind: 'symmetry',
                symmetryAxis: [midAB, snappedPt],
                angleArcs: [
                  { vertex: A, arm1: B, arm2: snappedPt },
                  { vertex: B, arm1: A, arm2: snappedPt },
                ],
              },
            ],
          };
        }
      }

      // 2. Base corner dragged to mirror the other leg across the vertical or horizontal symmetry axis through the apex
      const pairs: [{ x: number; y: number }, { x: number; y: number }][] = [
        [A, B],
        [B, A],
      ];
      for (const [apex, otherBase] of pairs) {
        const vx = otherBase.x - apex.x;
        const vy = otherBase.y - apex.y;
        const vLen = Math.hypot(vx, vy);
        if (vLen < 18 || Math.abs(vx) < 14 || Math.abs(vy) < 14) continue;

        // Vertical symmetry axis through apex
        const symV = { x: apex.x - vx, y: otherBase.y };
        if (Math.hypot(rawPt.x - symV.x, rawPt.y - symV.y) <= 22) {
          const baseMid = { x: apex.x, y: otherBase.y };
          return {
            snappedPt: symV,
            guides: [
              { anchor: otherBase, snapped: symV, kind: 'parallel' },
              {
                anchor: apex,
                snapped: symV,
                refEdge: [apex, otherBase],
                kind: 'symmetry',
                symmetryAxis: [apex, baseMid],
                angleArcs: [
                  { vertex: symV, arm1: apex, arm2: otherBase },
                  { vertex: otherBase, arm1: apex, arm2: symV },
                ],
              },
            ],
          };
        }

        // Horizontal symmetry axis through apex
        const symH = { x: otherBase.x, y: apex.y - vy };
        if (Math.hypot(rawPt.x - symH.x, rawPt.y - symH.y) <= 22) {
          const baseMid = { x: otherBase.x, y: apex.y };
          return {
            snappedPt: symH,
            guides: [
              { anchor: otherBase, snapped: symH, kind: 'parallel' },
              {
                anchor: apex,
                snapped: symH,
                refEdge: [apex, otherBase],
                kind: 'symmetry',
                symmetryAxis: [apex, baseMid],
                angleArcs: [
                  { vertex: symH, arm1: apex, arm2: otherBase },
                  { vertex: otherBase, arm1: apex, arm2: symH },
                ],
              },
            ],
          };
        }
      }
    }

    const neighborIndices: number[] = [];
    if (isClosedLoop && M >= 3) {
      const prevIdx = (draggedIdx - 1 + M) % M;
      const nextIdx = (draggedIdx + 1) % M;
      neighborIndices.push(prevIdx);
      if (nextIdx !== prevIdx) neighborIndices.push(nextIdx);
    } else {
      if (draggedIdx > 0) neighborIndices.push(draggedIdx - 1);
      if (draggedIdx < M - 1) neighborIndices.push(draggedIdx + 1);
    }

    if (neighborIndices.length === 0) {
      return { snappedPt: rawPt, guides: [] };
    }

    // Collect all non-incident edges of the shape (edges that do not touch the dragged vertex)
    const nonIncidentEdges: {
      p1: { x: number; y: number };
      p2: { x: number; y: number };
      ux: number;
      uy: number;
      nx: number;
      ny: number;
    }[] = [];
    const edgeCount = isClosedLoop ? M : M - 1;
    for (let j = 0; j < edgeCount; j++) {
      const i1 = j;
      const i2 = (j + 1) % M;
      if (i1 === draggedIdx || i2 === draggedIdx) continue;
      const p1 = vertices[i1];
      const p2 = vertices[i2];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 12) continue;
      const ux = dx / len;
      const uy = dy / len;
      nonIncidentEdges.push({ p1, p2, ux, uy, nx: -uy, ny: ux });
    }

    type SnapCandidate = {
      anchor: { x: number; y: number };
      ux: number;
      uy: number;
      dPerp: number;
      score: number;
      refEdge?: [{ x: number; y: number }, { x: number; y: number }];
      kind?: 'parallel' | 'symmetry';
      angleArcs?: {
        vertex: { x: number; y: number };
        arm1: { x: number; y: number };
        arm2: { x: number; y: number };
      }[];
    };

    const matchedPerNeighbor: SnapCandidate[] = [];

    for (const nIdx of neighborIndices) {
      const anchor = vertices[nIdx];
      const vx = rawPt.x - anchor.x;
      const vy = rawPt.y - anchor.y;
      const segLen = Math.hypot(vx, vy);
      if (segLen < 14) continue;

      let bestForNeighbor: SnapCandidate | null = null;

      // 1. Check parallelism against every non-incident edge of the shape (horizontal, vertical, or diagonal)
      for (const edge of nonIncidentEdges) {
        const dPerp = Math.abs(vx * edge.nx + vy * edge.ny);
        const sinDelta = dPerp / segLen;
        if (dPerp <= 14 && sinDelta <= 0.15) {
          const score = dPerp;
          if (!bestForNeighbor || score < bestForNeighbor.score) {
            bestForNeighbor = {
              anchor,
              ux: edge.ux,
              uy: edge.uy,
              dPerp,
              score,
              refEdge: [edge.p1, edge.p2],
              kind: 'parallel',
            };
          }
        }
      }

      // 2. In a 4-vertex polygon (Trapezoid), also check if the dragged leg from `anchor` has the exact SYMMETRICAL angle
      //    relative to the base `anchor -> opposite` as the opposite leg!
      if (isClosedLoop && M === 4) {
        const oppIdx = (draggedIdx + 2) % 4;
        const otherNeighborIdx = neighborIndices.find((idx) => idx !== nIdx);
        if (otherNeighborIdx !== undefined) {
          const baseStart = anchor;
          const baseEnd = vertices[oppIdx];
          const otherCorner = vertices[otherNeighborIdx];
          const bDx = baseEnd.x - baseStart.x;
          const bDy = baseEnd.y - baseStart.y;
          const bLen = Math.hypot(bDx, bDy);
          const legDx = otherCorner.x - baseEnd.x;
          const legDy = otherCorner.y - baseEnd.y;
          const legLen = Math.hypot(legDx, legDy);
          if (bLen >= 18 && legLen >= 18) {
            const uBaseX = bDx / bLen;
            const uBaseY = bDy / bLen;
            const nBaseX = -uBaseY;
            const nBaseY = uBaseX;
            const pPar = legDx * uBaseX + legDy * uBaseY;
            const pPerp = legDx * nBaseX + legDy * nBaseY;
            if (Math.abs(pPerp) >= 14) {
              const uSymX = (-pPar * uBaseX + pPerp * nBaseX) / legLen;
              const uSymY = (-pPar * uBaseY + pPerp * nBaseY) / legLen;
              const nSymX = -uSymY;
              const nSymY = uSymX;
              const dotAlong = vx * uSymX + vy * uSymY;
              const dPerp = Math.abs(vx * nSymX + vy * nSymY);
              const sinDelta = dPerp / segLen;
              if (dotAlong > 14 && dPerp <= 13 && sinDelta <= 0.14) {
                const score = dPerp + 0.5;
                if (!bestForNeighbor || score < bestForNeighbor.score) {
                  const projPt = {
                    x: anchor.x + dotAlong * uSymX,
                    y: anchor.y + dotAlong * uSymY,
                  };
                  bestForNeighbor = {
                    anchor,
                    ux: uSymX,
                    uy: uSymY,
                    dPerp,
                    score,
                    refEdge: [baseEnd, otherCorner],
                    kind: 'symmetry',
                    angleArcs: [
                      { vertex: baseStart, arm1: baseEnd, arm2: projPt },
                      { vertex: baseEnd, arm1: baseStart, arm2: otherCorner },
                    ],
                  };
                }
              }
            }
          }
        }
      }

      // 3. Also check pure Horizontal (0°) and Vertical (90°) alignment through neighbor if not already covered by a shape edge
      //    For open straight lines / polylines: gentle close-proximity lock (~3.15° / 8px) so it only snaps when very close to H/V!
      const cardinalAxes = [
        { ux: 1, uy: 0, nx: 0, ny: 1 },
        { ux: 0, uy: 1, nx: -1, ny: 0 },
      ];
      const maxPerpSnap = !isClosedLoop ? 8 : 10;
      const maxSinSnap = !isClosedLoop ? 0.055 : 0.11;
      for (const ax of cardinalAxes) {
        const alreadyCovered = nonIncidentEdges.some(
          (e) => Math.abs(e.ux * ax.ny - e.uy * ax.nx) < 0.02
        );
        if (alreadyCovered) continue;
        const dPerp = Math.abs(vx * ax.nx + vy * ax.ny);
        const sinDelta = dPerp / segLen;
        if (dPerp <= maxPerpSnap && sinDelta <= maxSinSnap) {
          const score = dPerp + 2.5;
          if (!bestForNeighbor || score < bestForNeighbor.score) {
            bestForNeighbor = {
              anchor,
              ux: ax.ux,
              uy: ax.uy,
              dPerp,
              score,
              kind: 'parallel',
            };
          }
        }
      }

      if (bestForNeighbor) {
        matchedPerNeighbor.push(bestForNeighbor);
      }
    }

    if (matchedPerNeighbor.length === 0) {
      return { snappedPt: rawPt, guides: [] };
    }

    // If BOTH incident edges snap simultaneously (e.g. forming a parallelogram, rectangle, square, or symmetrical trapezoid), snap to their intersection!
    if (matchedPerNeighbor.length >= 2) {
      const c1 = matchedPerNeighbor[0];
      const c2 = matchedPerNeighbor[1];
      const det = c1.ux * c2.uy - c1.uy * c2.ux;
      if (Math.abs(det) > 0.2) {
        const dx = c2.anchor.x - c1.anchor.x;
        const dy = c2.anchor.y - c1.anchor.y;
        const t1 = (dx * c2.uy - dy * c2.ux) / det;
        const ix = c1.anchor.x + t1 * c1.ux;
        const iy = c1.anchor.y + t1 * c1.uy;
        if (Math.hypot(ix - rawPt.x, iy - rawPt.y) <= 22) {
          const snappedPt = { x: ix, y: iy };
          const s1Len = Math.hypot(snappedPt.x - c1.anchor.x, snappedPt.y - c1.anchor.y);
          const s2Len = Math.hypot(snappedPt.x - c2.anchor.x, snappedPt.y - c2.anchor.y);
          const isRightAngle = Math.abs(c1.ux * c2.ux + c1.uy * c2.uy) <= 0.12;
          const isEqualSides = Math.abs(s1Len - s2Len) <= Math.max(12, Math.min(s1Len, s2Len) * 0.08);
          const oppPt = isClosedLoop && M === 4 ? vertices[(draggedIdx + 2) % 4] : undefined;
          return {
            snappedPt,
            guides: [
              {
                anchor: c1.anchor,
                snapped: snappedPt,
                refEdge: c1.refEdge,
                kind: isEqualSides ? 'symmetry' : c1.kind,
                symmetryAxis: isEqualSides && oppPt ? [oppPt, snappedPt] : undefined,
                badgeLabel: isEqualSides
                  ? isRightAngle
                    ? s1Len < 116
                      ? '1:1'
                      : '□ Τετράγωνο (1:1)'
                    : s1Len < 116
                    ? '1:1'
                    : '◇ Ρόμβος (1:1)'
                  : undefined,
                angleArcs: c1.angleArcs,
              },
              {
                anchor: c2.anchor,
                snapped: snappedPt,
                refEdge: c2.refEdge,
                kind: isEqualSides ? 'symmetry' : c2.kind,
                angleArcs: c2.angleArcs,
              },
            ],
          };
        }
      }
    }

    // Otherwise, project orthogonally onto the strongest snap line
    matchedPerNeighbor.sort((a, b) => a.score - b.score);
    const best = matchedPerNeighbor[0];
    let projT = (rawPt.x - best.anchor.x) * best.ux + (rawPt.y - best.anchor.y) * best.uy;
    let isEqualSideSnap = false;
    if (isClosedLoop && M === 4) {
      const oppPt = vertices[(draggedIdx + 2) % 4];
      const perpSideLen = Math.hypot(oppPt.x - best.anchor.x, oppPt.y - best.anchor.y);
      if (perpSideLen >= 18 && Math.abs(Math.abs(projT) - perpSideLen) <= Math.max(14, perpSideLen * 0.09)) {
        projT = (projT >= 0 ? 1 : -1) * perpSideLen;
        isEqualSideSnap = true;
      }
    }
    const snappedPt = {
      x: best.anchor.x + projT * best.ux,
      y: best.anchor.y + projT * best.uy,
    };
    return {
      snappedPt,
      guides: [
        {
          anchor: best.anchor,
          snapped: snappedPt,
          refEdge: best.refEdge,
          kind: isEqualSideSnap ? 'symmetry' : best.kind,
          symmetryAxis: isEqualSideSnap ? [best.anchor, snappedPt] : undefined,
          badgeLabel: isEqualSideSnap ? (Math.abs(projT) < 116 ? '1:1' : '□ Τετράγωνο (1:1)') : undefined,
          angleArcs: best.angleArcs,
        },
      ],
    };
  };

  return computeParallelNodeSnap;
}
