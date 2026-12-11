import { A4_GRID_STEP_PX, type ForceSimConfig, type NotePage } from "../../../types/note";
import { tc } from "../../../i18n/canvasLocale";

export interface ForceOverlayRenderParams {
  ctx: CanvasRenderingContext2D;
  now: number;
  w: number;
  h: number;
  hasForceOverlay: boolean;
  activePage: NotePage;
  activeForceSim: ForceSimConfig | null;
  draggingForceHandleRef: any;
  forceOverlayHitRef: any;
  forceSimAnim: any;
  forceSimAnimRef: any;
  setForceSimAnim: any;
  pendulumPhysRef: any;
  mathGraphHandImgObjRef: any;
  isForceSimAtIntegerValues: any;
  isNearExactInt: (v: number, eps?: number) => boolean;
  triggerForceSimStep: any;
}

export function renderForceSimOverlay(params: ForceOverlayRenderParams): void {
  const {
    ctx,
    now,
    w,
    h,
    hasForceOverlay,
    activePage,
    activeForceSim,
    draggingForceHandleRef,
    forceOverlayHitRef,
    forceSimAnim,
    forceSimAnimRef,
    setForceSimAnim,
    pendulumPhysRef,
    mathGraphHandImgObjRef,
    isForceSimAtIntegerValues,
    isNearExactInt,
    triggerForceSimStep,
  } = params;

  // ======================================================================
  // 7. FORCES SIMULATION OVERLAY (δυν01, δυν02, ...):
  //    - 'analysis'  : Ανάλυση Δύναμης σε Συνιστώσες (F -> Fx, Fy)
  //    - 'synthesis' : Σύνθεση Δυνάμεων (F1 + F2 -> ΣF)
  //    - 'incline'   : Ανάλυση Δυνάμεων σε Κεκλιμένο Επίπεδο (B, N -> Bx, By)
  //    - 'pendulum'  : Δυνάμεις & Ανάλυση σε Απλό Εκκρεμές (B, T, ΣF -> Tx,Ty / Bx,By)
  //    - Selected Free Vectors (•──>): Tip resize/rotate handle + Quick Ανάλυση / Σύνθεση pills!
  // ======================================================================
  if (hasForceOverlay) {
    const fSim = activeForceSim;
    const U = A4_GRID_STEP_PX; // 23px = 1 N grid unit
    const curStep = fSim?.step || 0;
    const curAnim = forceSimAnim || forceSimAnimRef.current;
    let animProgress = 1;
    if (fSim && curAnim && curAnim.simId === fSim.id) {
      const elMs = now - curAnim.startTime;
      animProgress = Math.max(0, Math.min(1, elMs / Math.max(100, curAnim.durationMs)));
      if (elMs >= curAnim.durationMs) {
        if (curAnim.autoChainToStep && curAnim.targetStep < curAnim.autoChainToStep) {
          const nextSt = curAnim.targetStep + 1;
          const nextAnimObj = {
            ...curAnim,
            targetStep: nextSt,
            startTime: now,
          };
          forceSimAnimRef.current = nextAnimObj;
          queueMicrotask(() =>
            triggerForceSimStep(fSim.id, nextSt, curAnim.autoChainToStep, curAnim.durationMs)
          );
        } else {
          forceSimAnimRef.current = null;
          queueMicrotask(() => setForceSimAnim(null));
        }
      }
    }
    const getStepProg = (s: number): number =>
      fSim && curAnim && curAnim.simId === fSim.id && curAnim.targetStep === s
        ? animProgress
        : 1;

    let forceHandTip = null as { x: number; y: number } | null;
    const handlesHit: {
      kind:
        | 'analysis-tip'
        | 'origin'
        | 'f1-tip'
        | 'f2-tip'
        | 'incline-peak'
        | 'pendulum-bob'
        | 'calc-box'
        | 'free-vec-tip'
        | 'free-vec-origin';
      strokeId?: string;
      x: number;
      y: number;
      r: number;
      w?: number;
      h?: number;
    }[] = [];
    const buttonsHit: {
      action: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }[] = [];

    const drawHaloLabel = (
      txt: string,
      lx: number,
      ly: number,
      color: string,
      font = 'bold 14px system-ui, -apple-system, sans-serif',
      align: CanvasTextAlign = 'center'
    ) => {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.lineJoin = 'round';
      ctx.strokeText(txt, lx, ly);
      ctx.fillStyle = color;
      ctx.fillText(txt, lx, ly);
      ctx.restore();
    };

    const drawSimLineOrAxis = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color: string,
      lineWidth: number,
      dash: number[],
      hasArrow: boolean,
      prog: number,
      labelTxt?: string,
      labelColor?: string,
      labelFont = 'italic bold 19px Georgia, "Times New Roman", serif'
    ) => {
      if (prog <= 0.01) return;
      const cx2 = x1 + (x2 - x1) * prog;
      const cy2 = y1 + (y2 - y1) * prog;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (hasArrow && Math.hypot(cx2 - x1, cy2 - y1) >= 8) {
        const headLen = 9.5;
        ctx.beginPath();
        ctx.moveTo(cx2, cy2);
        ctx.lineTo(
          cx2 - headLen * Math.cos(ang - 0.42),
          cy2 - headLen * Math.sin(ang - 0.42)
        );
        ctx.lineTo(
          cx2 - headLen * Math.cos(ang + 0.42),
          cy2 - headLen * Math.sin(ang + 0.42)
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (prog < 0.995) {
        forceHandTip = { x: cx2, y: cy2 };
      } else if (labelTxt) {
        drawHaloLabel(
          labelTxt,
          x2 + 15 * Math.cos(ang),
          y2 + 15 * Math.sin(ang),
          labelColor || color,
          labelFont
        );
      }
    };

    const drawSimVector = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color: string,
      lineWidth: number,
      prog: number,
      labelTxt?: string,
      labelPos?: { x: number; y: number }
    ) => {
      const totalLen = Math.hypot(x2 - x1, y2 - y1);
      if (prog <= 0.01 || totalLen < 2) return;
      const cx2 = x1 + (x2 - x1) * prog;
      const cy2 = y1 + (y2 - y1) * prog;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.min(12.5, Math.max(8, totalLen * prog * 0.35));
      const shaftEndX = cx2 - headLen * 0.65 * Math.cos(ang);
      const shaftEndY = cy2 - headLen * 0.65 * Math.sin(ang);

      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx2, cy2);
      ctx.lineTo(
        cx2 - headLen * Math.cos(ang - 0.44),
        cy2 - headLen * Math.sin(ang - 0.44)
      );
      ctx.lineTo(
        cx2 - headLen * Math.cos(ang + 0.44),
        cy2 - headLen * Math.sin(ang + 0.44)
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (prog < 0.995) {
        forceHandTip = { x: cx2, y: cy2 };
      } else if (labelTxt) {
        const lx = labelPos ? labelPos.x : x2 + 18 * Math.cos(ang);
        const ly = labelPos ? labelPos.y : y2 + 18 * Math.sin(ang);
        drawHaloLabel(labelTxt, lx, ly, color, 'bold 14.5px system-ui, -apple-system, sans-serif');
      }
    };

    const showNums = Boolean(fSim?.showNumericValues);

    const drawPillButton = (
      label: string,
      action: string,
      bx: number,
      by: number,
      _bw: number,
      _bh: number,
      bg: string,
      _fg: string,
      borderColor?: string,
      disabled = false
    ): number => {
      ctx.save();
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      const textW = Math.ceil(ctx.measureText(label).width);
      const actualW = Math.max(22, textW + 14);
      const actualH = 21;
      const isMuted = bg === '#e2e8f0' || bg === '#334155' || bg === '#475569';
      const accentColor =
        bg === '#b2ff59'
          ? '#15803d'
          : bg === '#e2e8f0'
          ? '#64748b'
          : bg;
      ctx.globalAlpha = disabled ? 0.38 : 0.94;
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = isMuted ? 'rgba(248, 250, 252, 0.90)' : 'rgba(255, 255, 255, 0.93)';
      ctx.beginPath();
      ctx.roundRect(bx, by, actualW, actualH, 10.5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle =
        borderColor === '#76ff03'
          ? '#22c55e'
          : borderColor || (isMuted ? 'rgba(148, 163, 184, 0.55)' : accentColor);
      ctx.lineWidth = isMuted ? 1 : 1.15;
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + actualW / 2, by + actualH / 2 + 0.5);
      ctx.restore();
      if (!disabled) {
        buttonsHit.push({ action, x1: bx, y1: by, x2: bx + actualW, y2: by + actualH });
      }
      return actualW;
    };

    const drawCalcCard = (
      defaultX: number,
      defaultY: number,
      title: string,
      lines: { text: string; bold?: boolean; color?: string }[],
      borderColor = '#f59e0b'
    ) => {
      ctx.save();
      ctx.font = 'bold 12.5px system-ui, -apple-system, sans-serif';
      let maxW = ctx.measureText(title).width;
      for (const ln of lines) {
        ctx.font = `${ln.bold ? 'bold' : '500'} 12.5px system-ui, -apple-system, sans-serif`;
        const lw = ctx.measureText(ln.text).width;
        if (lw > maxW) maxW = lw;
      }
      const cardW = Math.ceil(Math.max(172, maxW + 22));
      const lineH = 20;
      const cardH = 34 + lines.length * lineH;
      const cx = fSim?.calcBoxPos?.x ?? defaultX;
      const cy = fSim?.calcBoxPos?.y ?? defaultY;
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 9);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, cx + 12, cy + 16);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy + 27);
      ctx.lineTo(cx + cardW - 10, cy + 27);
      ctx.stroke();

      lines.forEach((ln, idx) => {
        const ly = cy + 39 + idx * lineH;
        ctx.fillStyle = ln.color || '#1e293b';
        ctx.font = `${ln.bold ? 'bold' : '500'} 12.5px system-ui, -apple-system, sans-serif`;
        ctx.fillText(ln.text, cx + 12, ly);
      });
      ctx.restore();

      handlesHit.push({
        kind: 'calc-box',
        x: cx + cardW / 2,
        y: cy + cardH / 2,
        r: Math.max(cardW, cardH) / 2,
        w: cardW,
        h: cardH,
      });
    };

    // ------------------------------------------------------------------
    // MODE 1: 'analysis' (Ανάλυση Δύναμης σε Συνιστώσες F -> Fx, Fy)
    // ------------------------------------------------------------------
    if (fSim && fSim.mode === 'analysis') {
      const pStroke = activePage.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const ox =
        pStroke && pStroke.points.length >= 2 ? pStroke.points[0].x : fSim.originX;
      const oy =
        pStroke && pStroke.points.length >= 2 ? pStroke.points[0].y : fSim.originY;
      const tx =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].x
          : ox + (fSim.fxUnits ?? 8) * U;
      const ty =
        pStroke && pStroke.points.length >= 2
          ? pStroke.points[pStroke.points.length - 1].y
          : oy - (fSim.fyUnits ?? 6) * U;

      const X = tx - ox;
      const Y = oy - ty;
      const cx = X / U;
      const cy = Y / U;
      const F_mag = Math.hypot(cx, cy);
      const rad = Math.atan2(cy, cx);
      const deg = (rad * 180) / Math.PI;
      const isIntSnap = fSim.snapToGrid !== false;
      const fmtVal = (v: number) =>
        isIntSnap && Math.abs(v - Math.round(v)) < 0.05
          ? Math.round(v).toString()
          : v.toFixed(1);

      // Angle arc θ at (ox, oy)
      const arcR = 36;
      if (Math.hypot(X, Y) > 25 && Math.abs(rad) > 0.03) {
        ctx.save();
        ctx.fillStyle = 'rgba(25, 118, 210, 0.10)';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.arc(ox, oy, arcR, 0, -rad, rad > 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        const midRad = -rad / 2;
        drawHaloLabel(
          showNums ? `θ = ${Math.round(deg)}°` : 'θ',
          ox + (arcR + (showNums ? 24 : 13)) * Math.cos(midRad),
          oy + (arcR + (showNums ? 24 : 13)) * Math.sin(midRad),
          '#334155',
          'italic bold 15px Georgia, serif'
        );
      }

      // Step 1..6: Axes Ox, Oy, Dashed Projections px, py, Red Components Fx, Fy
      const signX = cx >= 0 ? 1 : -1;
      const signY = cy >= 0 ? 1 : -1;
      const axLenX = Math.max(Math.abs(X) + 55, 220) * signX;
      const axLenY = Math.max(Math.abs(Y) + 55, 190) * signY;

      if (curStep >= 1) {
        drawSimLineOrAxis(
          ox,
          oy,
          ox + axLenX,
          oy,
          '#1e293b',
          2.0,
          [],
          true,
          getStepProg(1),
          'x',
          '#0f172a'
        );
      }
      if (curStep >= 2) {
        drawSimLineOrAxis(
          ox,
          oy,
          ox,
          oy - axLenY,
          '#1e293b',
          2.0,
          [],
          true,
          getStepProg(2),
          'y',
          '#0f172a'
        );
      }
      if (curStep >= 3) {
        drawSimLineOrAxis(
          tx,
          ty,
          tx,
          oy,
          '#475569',
          1.7,
          [5, 4],
          false,
          getStepProg(3)
        );
      }
      if (curStep >= 4) {
        const fxProg = getStepProg(4);
        drawSimVector(ox, oy, tx, oy, '#d32f2f', 3.4, fxProg);
        if (fxProg >= 0.995) {
          const fxText = showNums
            ? `${tc('Fx = Fσυν(θ)', 'Fx = Fcos(θ)')},   Fx = ${fmtVal(cx)} N`
            : tc('Fx = Fσυν(θ)', 'Fx = Fcos(θ)');
          const fxLabelX =
            signX >= 0 ? Math.max(ox + X / 2, ox + (showNums ? 82 : 44)) : ox + X / 2;
          drawHaloLabel(
            fxText,
            fxLabelX,
            oy + (signY >= 0 ? 16 : -17),
            '#d32f2f',
            'bold 14px system-ui, -apple-system, sans-serif'
          );
        }
      }
      if (curStep >= 5) {
        drawSimLineOrAxis(
          tx,
          ty,
          ox,
          ty,
          '#475569',
          1.7,
          [5, 4],
          false,
          getStepProg(5)
        );
      }
      if (curStep >= 6) {
        const fyProg = getStepProg(6);
        drawSimVector(ox, oy, ox, ty, '#d32f2f', 3.4, fyProg);
        if (fyProg >= 0.995) {
          const fyLabelX = ox + (signX >= 0 ? -10 : 10);
          const fyAlign: CanvasTextAlign = signX >= 0 ? 'right' : 'left';
          const fyMidY = oy - Y / 2;
          if (showNums) {
            drawHaloLabel(
              tc('Fy = Fημ(θ)', 'Fy = Fsin(θ)'),
              fyLabelX,
              fyMidY - 10,
              '#d32f2f',
              'bold 13.5px system-ui, -apple-system, sans-serif',
              fyAlign
            );
            drawHaloLabel(
              `Fy = ${fmtVal(cy)} N`,
              fyLabelX,
              fyMidY + 10,
              '#d32f2f',
              'bold 14px system-ui, -apple-system, sans-serif',
              fyAlign
            );
          } else {
            drawHaloLabel(
              tc('Fy = Fημ(θ)', 'Fy = Fsin(θ)'),
              fyLabelX,
              fyMidY,
              '#d32f2f',
              'bold 14px system-ui, -apple-system, sans-serif',
              fyAlign
            );
          }
        }
      }

      const isIntLocked = isForceSimAtIntegerValues(fSim, activePage);

      // Label F on main vector + Origin dot + Draggable Tip Handle
      drawHaloLabel(
        showNums ? `F = ${isIntLocked ? Math.round(F_mag) : F_mag.toFixed(1)} N` : 'F',
        ox + X / 2 - 14 * Math.sin(rad),
        oy - Y / 2 - 14 * Math.cos(rad),
        '#1976d2',
        'bold 15px system-ui, -apple-system, sans-serif'
      );

      // When dragging the vector tip, display tiny fluorescent green dots ONLY inside the imaginary box
      // formed by the positive x, y axes (so ~4-5 dots: (3,4), (4,3), (6,8), (8,6), etc.)
      const isDraggingAnalysisTip =
        draggingForceHandleRef.current?.simId === fSim.id &&
        (draggingForceHandleRef.current?.kind === 'analysis-tip' ||
          draggingForceHandleRef.current?.kind === 'free-vec-tip');
      if (isDraggingAnalysisTip) {
        const maxBoxX = Math.min(12, Math.max(8, Math.floor((Math.abs(axLenX) - 6) / U)));
        const maxBoxY = Math.min(12, Math.max(8, Math.floor((Math.abs(axLenY) - 6) / U)));
        ctx.save();
        ctx.fillStyle = '#39ff14';
        ctx.shadowColor = 'rgba(57, 255, 20, 0.75)';
        ctx.shadowBlur = 1.5;
        for (let ix = 1; ix <= maxBoxX; ix++) {
          const gx = ox + ix * U;
          if (gx < 10 || gx > w - 10) continue;
          for (let iy = 1; iy <= maxBoxY; iy++) {
            const gy = oy - iy * U;
            if (gy < 10 || gy > h - 10) continue;
            if (isNearExactInt(Math.hypot(ix, iy), 1e-5)) {
              const isCurrentDot = Math.abs(cx - ix) < 0.05 && Math.abs(cy - iy) < 0.05;
              ctx.beginPath();
              ctx.arc(gx, gy, isCurrentDot ? 1.7 : 1.25, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
      } else if (isIntLocked) {
        ctx.save();
        ctx.fillStyle = '#39ff14';
        ctx.shadowColor = 'rgba(57, 255, 20, 0.75)';
        ctx.shadowBlur = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Origin dot
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Put 'analysis-tip' along the entire vector shaft and tip FIRST so clicking anywhere on F drags the tip in any direction!
      handlesHit.push({ kind: 'analysis-tip', x: tx, y: ty, r: 34 });
      for (let frac = 0.88; frac >= 0.18; frac -= 0.14) {
        handlesHit.push({
          kind: 'analysis-tip',
          x: ox + frac * (tx - ox),
          y: oy + frac * (ty - oy),
          r: 24,
        });
      }
      if (curStep >= 4) {
        handlesHit.push({ kind: 'analysis-tip', x: tx, y: oy, r: 22 });
      }
      if (curStep >= 6) {
        handlesHit.push({ kind: 'analysis-tip', x: ox, y: ty, r: 22 });
      }
      handlesHit.push({ kind: 'origin', x: ox, y: oy, r: 13 });

      // Info Pill above/right of y-axis ONLY when showNumericValues is enabled in Simulation Dashboard!
      if (showNums) {
        const infoTxt = `F = ${isIntLocked ? Math.round(F_mag) : F_mag.toFixed(1)} N,  θ = ${Math.round(deg)}°`;
        ctx.save();
        ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        const infoW = ctx.measureText(infoTxt).width + 20;
        const infoX = Math.max(16, ox + 16);
        const infoY = Math.max(16, Math.min(oy, ty, oy - axLenY) - 6);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(infoX, infoY, infoW, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(infoTxt, infoX + 10, infoY + 12.5);
        ctx.restore();
      }

      // Calculations Box (Υπολογισμοί) — Active when showCalc is checked and force is locked at integer values
      if (fSim.showCalc && isIntLocked) {
        const fInt = Math.round(F_mag);
        const fxInt = Math.round(cx);
        const fyInt = Math.round(cy);
        const calcLines: { text: string; bold?: boolean; color?: string }[] = [
          { text: `F = ${fInt} N,  θ ≈ ${deg.toFixed(0)}°`, bold: true },
          {
            text: `Fx = F · ${tc('συν', 'cos')}(${deg.toFixed(0)}°) = ${fInt} · ${(fxInt / fInt).toFixed(2)}`,
          },
          {
            text: `Fx = ${fxInt} N`,
            bold: true,
            color: '#d32f2f',
          },
          {
            text: `Fy = F · ${tc('ημ', 'sin')}(${deg.toFixed(0)}°) = ${fInt} · ${(fyInt / fInt).toFixed(2)}`,
          },
          {
            text: `Fy = ${fyInt} N`,
            bold: true,
            color: '#d32f2f',
          },
          {
            text: `F = √(${Math.abs(fxInt)}² + ${Math.abs(fyInt)}²) = ${fInt} N`,
            bold: true,
            color: '#059669',
          },
        ];
        drawCalcCard(
          Math.min(w - 210, Math.max(ox + Math.max(X, 0) + 46, ox + 178)),
          Math.max(24, oy - 190),
          tc('📐 Υπολογισμοί Συνιστωσών', '📐 Component Calculations'),
          calcLines,
          '#ff9800'
        );
      }
    }

    // ------------------------------------------------------------------
    // MODE 2: 'synthesis' (Σύνθεση Δυνάμεων F1 + F2 = ΣF)
    // ------------------------------------------------------------------
    else if (fSim && fSim.mode === 'synthesis') {
      const s1 = activePage.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const s2 = activePage.strokes.find((st) => st.id === fSim.secondaryStrokeId);
      const ox = s1 && s1.points.length >= 2 ? s1.points[0].x : fSim.originX;
      const oy = s1 && s1.points.length >= 2 ? s1.points[0].y : fSim.originY;
      const p1x =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].x
          : ox + (fSim.f1xUnits ?? 8) * U;
      const p1y =
        s1 && s1.points.length >= 2
          ? s1.points[s1.points.length - 1].y
          : oy - (fSim.f1yUnits ?? 0) * U;
      const p2x =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].x
          : ox + (fSim.f2xUnits ?? 0) * U;
      const p2y =
        s2 && s2.points.length >= 2
          ? s2.points[s2.points.length - 1].y
          : oy - (fSim.f2yUnits ?? 6) * U;

      const f1x = Math.round(((p1x - ox) / U) * 10) / 10;
      const f1y = Math.round(((oy - p1y) / U) * 10) / 10;
      const f2x = Math.round(((p2x - ox) / U) * 10) / 10;
      const f2y = Math.round(((oy - p2y) / U) * 10) / 10;
      const tx = ox + (p1x - ox) + (p2x - ox);
      const ty = oy + (p1y - oy) + (p2y - oy);

      const m1 = Math.hypot(f1x, f1y);
      const m2 = Math.hypot(f2x, f2y);
      const mS = Math.hypot(f1x + f2x, f1y + f2y);
      const dot = f1x * f2x + f1y * f2y;
      const cross = f1x * f2y - f1y * f2x;
      const cosTh = Math.max(-1, Math.min(1, dot / Math.max(1e-6, m1 * m2)));
      const deg = Math.round((Math.acos(cosTh) * 180) / Math.PI);
      const isIntLocked = isForceSimAtIntegerValues(fSim, activePage);

      // Angle arc θ between F1 and F2
      if (m1 > 0.3 && m2 > 0.3 && deg >= 1 && deg <= 180) {
        const a1 = Math.atan2(p1y - oy, p1x - ox);
        const a2 = Math.atan2(p2y - oy, p2x - ox);
        let diff = a2 - a1;
        while (diff <= -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        ctx.save();
        ctx.fillStyle = 'rgba(100, 116, 139, 0.12)';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.arc(ox, oy, 34, a1, a1 + diff, diff < 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        const midA = a1 + diff / 2;
        drawHaloLabel(
          showNums ? `θ = ${deg}°` : 'θ',
          ox + (showNums ? 52 : 45) * Math.cos(midA),
          oy + (showNums ? 52 : 45) * Math.sin(midA),
          '#475569',
          showNums ? 'bold 12px system-ui, sans-serif' : 'italic bold 15px Georgia, serif'
        );
      }

      // Parallelogram dashed lines (steps 1 & 2) + Resultant ΣF (step 3)
      const isCollinear = Math.abs(cross) < 0.05;
      if (!isCollinear && curStep >= 1) {
        drawSimLineOrAxis(
          p1x,
          p1y,
          tx,
          ty,
          '#64748b',
          1.8,
          [6, 4],
          false,
          getStepProg(1)
        );
      }
      if (!isCollinear && curStep >= 2) {
        drawSimLineOrAxis(
          p2x,
          p2y,
          tx,
          ty,
          '#64748b',
          1.8,
          [6, 4],
          false,
          getStepProg(2)
        );
      }
      if (curStep >= 3) {
        if (mS > 0.1) {
          drawSimVector(
            ox,
            oy,
            tx,
            ty,
            '#1e293b',
            4.0,
            getStepProg(3),
            showNums ? `ΣF = ${isIntLocked || Number.isInteger(mS) ? Math.round(mS) : mS.toFixed(2)} N` : 'ΣF'
          );
        } else {
          drawHaloLabel(
            showNums ? 'ΣF = 0 N' : 'ΣF = 0',
            ox,
            oy - 24,
            '#1e293b',
            'bold 14.5px system-ui, sans-serif'
          );
        }
      }

      // Labels F1 & F2 + Tip handles + Origin dot
      drawHaloLabel(
        showNums ? `F₁ (${isIntLocked || Number.isInteger(m1) ? Math.round(m1) : m1.toFixed(1)}N)` : 'F₁',
        p1x + 16 * Math.cos(Math.atan2(p1y - oy, p1x - ox)),
        p1y + 16 * Math.sin(Math.atan2(p1y - oy, p1x - ox)),
        '#d35400',
        'bold 14px system-ui, sans-serif'
      );
      drawHaloLabel(
        showNums ? `F₂ (${isIntLocked || Number.isInteger(m2) ? Math.round(m2) : m2.toFixed(1)}N)` : 'F₂',
        p2x + 16 * Math.cos(Math.atan2(p2y - oy, p2x - ox)),
        p2y + 16 * Math.sin(Math.atan2(p2y - oy, p2x - ox)),
        '#2980b9',
        'bold 14px system-ui, sans-serif'
      );

      const isDraggingSynthTip =
        draggingForceHandleRef.current?.simId === fSim.id &&
        (draggingForceHandleRef.current?.kind === 'f1-tip' ||
          draggingForceHandleRef.current?.kind === 'f2-tip' ||
          draggingForceHandleRef.current?.kind === 'free-vec-tip');
      if (isDraggingSynthTip) {
        const draggingF1 =
          draggingForceHandleRef.current?.kind === 'f1-tip' ||
          (draggingForceHandleRef.current?.kind === 'free-vec-tip' &&
            draggingForceHandleRef.current?.strokeId === fSim.primaryStrokeId);
        const otherX = draggingF1 ? f2x : f1x;
        const otherY = draggingF1 ? f2y : f1y;
        const curX = draggingF1 ? f1x : f2x;
        const curY = draggingF1 ? f1y : f2y;
        const mOther = Math.hypot(otherX, otherY);
        if (mOther >= 0.95 && isNearExactInt(otherX) && isNearExactInt(otherY) && isNearExactInt(mOther)) {
          ctx.save();
          ctx.fillStyle = '#39ff14';
          ctx.shadowColor = 'rgba(57, 255, 20, 0.75)';
          ctx.shadowBlur = 1.5;
          for (let ix = 0; ix <= 10; ix++) {
            const gx = ox + ix * U;
            if (gx < 10 || gx > w - 10) continue;
            for (let iy = 0; iy <= 10; iy++) {
              if (ix === 0 && iy === 0) continue;
              const gy = oy - iy * U;
              if (gy < 10 || gy > h - 10) continue;
              const mSelf = Math.hypot(ix, iy);
              const mSum = Math.hypot(ix + otherX, iy + otherY);
              if (
                mSelf >= 1 &&
                mSum >= 1 &&
                isNearExactInt(mSelf, 1e-5) &&
                isNearExactInt(mSum, 1e-5)
              ) {
                const isCurrentDot =
                  Math.abs(curX - ix) < 0.05 && Math.abs(curY - iy) < 0.05;
                ctx.beginPath();
                ctx.arc(gx, gy, isCurrentDot ? 1.7 : 1.25, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          ctx.restore();
        }
      } else if (isIntLocked) {
        for (const tipPt of [
          { x: p1x, y: p1y },
          { x: p2x, y: p2y },
        ]) {
          ctx.save();
          ctx.fillStyle = '#39ff14';
          ctx.shadowColor = 'rgba(57, 255, 20, 0.75)';
          ctx.shadowBlur = 1.5;
          ctx.beginPath();
          ctx.arc(tipPt.x, tipPt.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      handlesHit.push(
        { kind: 'f1-tip', x: p1x, y: p1y, r: 34 },
        { kind: 'f2-tip', x: p2x, y: p2y, r: 34 }
      );
      for (let frac = 0.88; frac >= 0.18; frac -= 0.14) {
        handlesHit.push(
          {
            kind: 'f1-tip',
            x: ox + frac * (p1x - ox),
            y: oy + frac * (p1y - oy),
            r: 24,
          },
          {
            kind: 'f2-tip',
            x: ox + frac * (p2x - ox),
            y: oy + frac * (p2y - oy),
            r: 24,
          }
        );
      }
      handlesHit.push({ kind: 'origin', x: ox, y: oy, r: 13 });

      // Calculations Box (Υπολογισμοί) — Active when showCalc is checked and forces are locked at integer values
      if (fSim.showCalc && isIntLocked) {
        const m1Int = Math.round(m1);
        const m2Int = Math.round(m2);
        const mSInt = Math.round(mS);
        const cLines: { text: string; bold?: boolean; color?: string }[] = [
          {
            text: `F₁ = ${m1Int} N,  F₂ = ${m2Int} N,  θ = ${deg}°`,
            bold: true,
          },
        ];
        if (isCollinear && dot >= 0) {
          cLines.push(
            { text: tc('Συγγραμμικές Ομόρροπες (θ = 0°):', 'Collinear Same-Dir. (θ = 0°):') },
            { text: 'ΣF = F₁ + F₂' },
            {
              text: `ΣF = ${m1Int} + ${m2Int} = ${mSInt} N`,
              bold: true,
              color: '#16a34a',
            }
          );
        } else if (isCollinear && dot < 0) {
          cLines.push(
            { text: tc('Συγγραμμικές Αντίρροπες (θ = 180°):', 'Collinear Opposite (θ = 180°):') },
            { text: 'ΣF = |F₁ - F₂|' },
            {
              text: `ΣF = |${m1Int} - ${m2Int}| = ${mSInt} N`,
              bold: true,
              color: '#16a34a',
            }
          );
        } else if (Math.abs(dot) < 0.08) {
          const sqSum = m1Int * m1Int + m2Int * m2Int;
          cLines.push(
            { text: tc('Κάθετες Δυνάμεις (θ = 90°):', 'Perpendicular Forces (θ = 90°):') },
            { text: tc('ΣF² = F₁² + F₂²  (Πυθαγόρειο)', 'ΣF² = F₁² + F₂²  (Pythagorean)') },
            { text: `ΣF = √(${m1Int}² + ${m2Int}²) = √${sqSum}` },
            {
              text: `ΣF = ${mSInt} N`,
              bold: true,
              color: '#16a34a',
            }
          );
        } else {
          cLines.push(
            { text: tc(`Γωνία θ = ${deg}°:`, `Angle θ = ${deg}°:`) },
            {
              text: tc(
                'ΣF = √(F₁² + F₂² + 2·F₁·F₂·συνθ)',
                'ΣF = √(F₁² + F₂² + 2·F₁·F₂·cosθ)'
              ),
            },
            {
              text: `ΣF = ${mSInt} N`,
              bold: true,
              color: '#16a34a',
            }
          );
        }
        drawCalcCard(
          Math.min(w - 255, Math.max(ox, p1x, p2x, tx) + 34),
          Math.max(24, Math.min(oy, p1y, p2y, ty) - 20),
          tc('➕ Υπολογισμός Συνισταμένης', '➕ Resultant Calculation'),
          cLines,
          '#8e44ad'
        );
      }
    }

    // ------------------------------------------------------------------
    // MODE 3: 'incline' (Ανάλυση Δυνάμεων σε Κεκλιμένο Επίπεδο)
    // ------------------------------------------------------------------
    else if (fSim && fSim.mode === 'incline') {
      const wedgeSt = activePage.strokes.find((st) => st.id === fSim.primaryStrokeId);
      const blockSt = activePage.strokes.find((st) => st.id === fSim.secondaryStrokeId);
      if (wedgeSt && wedgeSt.points.length >= 3) {
        const pStart = wedgeSt.points[0];
        const pPeak = wedgeSt.points[2];
        const angle = Math.atan2(pStart.y - pPeak.y, pPeak.x - pStart.x);
        const deg = Math.round((angle * 180) / Math.PI);

        // Green Angle Arc θ at pStart (skip when θ = 0° so Canvas arc doesn't draw a full 360° circle!)
        if (angle > 0.01) {
          ctx.save();
          ctx.fillStyle = 'rgba(76, 175, 80, 0.14)';
          ctx.strokeStyle = '#4caf50';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(pStart.x, pStart.y);
          ctx.arc(pStart.x, pStart.y, 48, 0, -angle, true);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          drawHaloLabel(
            showNums ? `θ = ${deg}°` : 'θ',
            pStart.x + (showNums ? 74 : 62) * Math.cos(-angle / 2),
            pStart.y + (showNums ? 74 : 62) * Math.sin(-angle / 2),
            '#2e7d32',
            showNums ? 'bold 13px system-ui, sans-serif' : 'italic bold 15px Georgia, serif'
          );
        } else if (showNums) {
          drawHaloLabel(
            'θ = 0°',
            pStart.x + 32,
            pStart.y - 16,
            '#2e7d32',
            'bold 13px system-ui, sans-serif'
          );
        }

        // Green Peak Drag Handle
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = '#4caf50';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pPeak.x, pPeak.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        handlesHit.push({ kind: 'incline-peak', x: pPeak.x, y: pPeak.y, r: 13 });

        // Compute block center of mass (cx, cy)
        let cx = (pStart.x + pPeak.x) / 2 - 22 * Math.sin(angle);
        let cy = (pStart.y + pPeak.y) / 2 - 22 * Math.cos(angle);
        if (blockSt && blockSt.points.length >= 4) {
          let sx = 0,
            sy = 0;
          for (let k = 0; k < 4; k++) {
            sx += blockSt.points[k].x;
            sy += blockSt.points[k].y;
          }
          cx = sx / 4;
          cy = sy / 4;
        }

        // Center of mass dot
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const B_mag = 110;
        const N_mag = B_mag * Math.cos(angle);
        const aX_draw = -angle + Math.PI;
        const aY_draw = -angle + Math.PI / 2;
        const aY_norm = -angle - Math.PI / 2;
        const bx = B_mag * Math.sin(angle);
        const by = B_mag * Math.cos(angle);
        const axLen = 145;
        const B_N = 10;
        const Bx_N = B_N * Math.sin(angle);
        const By_N = B_N * Math.cos(angle);

        if (fSim.anMode === 'B' && curStep >= 1) {
          drawSimLineOrAxis(
            cx - axLen * Math.cos(aX_draw),
            cy - axLen * Math.sin(aX_draw),
            cx + axLen * Math.cos(aX_draw),
            cy + axLen * Math.sin(aX_draw),
            '#334155',
            1.8,
            [6, 4],
            true,
            getStepProg(1),
            'x',
            '#0f172a'
          );
        }
        if (fSim.anMode === 'B' && curStep >= 2) {
          drawSimLineOrAxis(
            cx - axLen * Math.cos(aY_norm),
            cy - axLen * Math.sin(aY_norm),
            cx + axLen * Math.cos(aY_norm),
            cy + axLen * Math.sin(aY_norm),
            '#334155',
            1.8,
            [6, 4],
            true,
            getStepProg(2),
            'y',
            '#0f172a'
          );
        }
        if (fSim.anMode === 'B' && curStep >= 3) {
          drawSimLineOrAxis(
            cx,
            cy + B_mag,
            cx + bx * Math.cos(aX_draw),
            cy + bx * Math.sin(aX_draw),
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(3)
          );
        }
        if (fSim.anMode === 'B' && curStep >= 4 && bx >= 2) {
          drawSimVector(
            cx,
            cy,
            cx + bx * Math.cos(aX_draw),
            cy + bx * Math.sin(aX_draw),
            '#dc3545',
            3.2,
            getStepProg(4),
            showNums ? `${tc('Bx', 'Wx')} = ${Bx_N.toFixed(1)} N` : tc('Bx', 'Wx')
          );
        }
        if (fSim.anMode === 'B' && curStep >= 5 && by >= 2) {
          drawSimLineOrAxis(
            cx,
            cy + B_mag,
            cx + by * Math.cos(aY_draw),
            cy + by * Math.sin(aY_draw),
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(5)
          );
        }
        if (fSim.anMode === 'B' && curStep >= 6 && by >= 2) {
          drawSimVector(
            cx,
            cy,
            cx + by * Math.cos(aY_draw),
            cy + by * Math.sin(aY_draw),
            '#dc3545',
            3.2,
            getStepProg(6),
            showNums ? `${tc('By', 'Wy')} = ${By_N.toFixed(1)} N` : tc('By', 'Wy')
          );
        }

        if (fSim.showForces) {
          drawSimVector(
            cx,
            cy,
            cx,
            cy + B_mag,
            '#dc3545',
            3.6,
            1,
            showNums ? `${tc('B', 'W')} = ${B_N} N` : tc('B', 'W')
          );
          if (N_mag >= 2) {
            drawSimVector(
              cx,
              cy,
              cx + N_mag * Math.cos(aY_norm),
              cy + N_mag * Math.sin(aY_norm),
              '#0d6efd',
              3.6,
              1,
              showNums ? `N = ${By_N.toFixed(1)} N` : 'N'
            );
          }
        }

        if (fSim.showCalc) {
          const wSym = tc('B', 'W');
          drawCalcCard(
            Math.min(w - 255, pPeak.x + 28),
            Math.max(24, pPeak.y - 10),
            tc(`⛰️ Κεκλιμένο (θ = ${deg}°)`, `⛰️ Inclined Plane (θ = ${deg}°)`),
            [
              {
                text: tc(`Βάρος: B = ${B_N.toFixed(1)} N`, `Weight: W = ${B_N.toFixed(1)} N`),
                bold: true,
              },
              {
                text: `${wSym}x = ${wSym}·${tc('ημ', 'sin')}(${deg}°) = ${Bx_N.toFixed(2)} N`,
                bold: true,
                color: '#dc3545',
              },
              {
                text: `${wSym}y = ${wSym}·${tc('συν', 'cos')}(${deg}°) = ${By_N.toFixed(2)} N`,
                bold: true,
                color: '#dc3545',
              },
              {
                text: tc(
                  `Κάθετη Αντίδραση: N = By = ${By_N.toFixed(2)} N`,
                  `Normal Force: N = Wy = ${By_N.toFixed(2)} N`
                ),
                bold: true,
                color: '#0d6efd',
              },
            ],
            '#16a34a'
          );
        }
      }
    }

    // ------------------------------------------------------------------
    // MODE 4: 'pendulum' (Δυνάμεις & Ανάλυση σε Απλό Εκκρεμές)
    // ------------------------------------------------------------------
    else if (fSim && fSim.mode === 'pendulum') {
      const PX = fSim.originX;
      const PY = fSim.originY;
      const L = fSim.rodLengthPx || 230;
      let pState = pendulumPhysRef.current[fSim.id];
      if (!pState) {
        pState = {
          ang: fSim.pendulumAngleRad ?? Math.PI / 4,
          av: fSim.pendulumAngVel ?? 0,
          lastTime: now,
          trajectory: [],
        };
        pendulumPhysRef.current[fSim.id] = pState;
      }

      const isDraggingBob =
        draggingForceHandleRef.current?.simId === fSim.id &&
        draggingForceHandleRef.current?.kind === 'pendulum-bob';

      if (!fSim.isPaused && !isDraggingBob) {
        const dt = Math.min(0.05, Math.max(0.001, (now - pState.lastTime) / 1000));
        pState.elapsedSec = (pState.elapsedSec || 0) + dt;
        const subSteps = 8;
        const subDt = dt / subSteps;
        const L_m = Math.max(0.2, L / 230); // 10 grid squares (230px) = 1.0 meter!
        const G = 9.81; // Earth gravity m/s^2
        for (let k = 0; k < subSteps; k++) {
          const aa = (-G / L_m) * Math.sin(pState.ang);
          pState.av += aa * subDt;
          pState.ang += pState.av * subDt;
        }
      }
      pState.lastTime = now;

      const ang = pState.ang;
      const bx = PX + L * Math.sin(ang);
      const by = PY + L * Math.cos(ang);

      // Vertical Dashed Equilibrium Line (Θ.Ι.) & Angle Arc θ when displaced
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(PX, PY);
      ctx.lineTo(PX, PY + L + 16);
      ctx.stroke();
      ctx.restore();

      drawHaloLabel(
        isDraggingBob && Math.abs(ang) < 0.02 ? tc('🔒 Θ.Ι.', '🔒 Eq.') : tc('Θ.Ι.', 'Eq.'),
        PX,
        PY + L + 28,
        isDraggingBob && Math.abs(ang) < 0.02 ? '#0066ff' : '#64748b',
        '600 11px system-ui, -apple-system, sans-serif'
      );

      // Visual Retention of Maximum Angle / Amplitude (θmax)
      // Hide when forces are enabled (fSim.showForces) to prevent visual clutter
      const maxA = fSim.pendulumMaxAngleRad || pState.maxAngleRad || 0;
      if (!fSim.showForces && maxA > 0.05) {
        const maxBxL = PX - L * Math.sin(maxA);
        const maxByL = PY + L * Math.cos(maxA);
        const maxBxR = PX + L * Math.sin(maxA);
        const maxByR = PY + L * Math.cos(maxA);

        ctx.save();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);

        // Ghost bobs at extreme amplitude positions
        ctx.beginPath();
        ctx.arc(maxBxL, maxByL, 19, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(maxBxR, maxByR, 19, 0, Math.PI * 2);
        ctx.stroke();

        // Swing amplitude limit lines from pivot
        ctx.beginPath();
        ctx.moveTo(PX, PY);
        ctx.lineTo(maxBxL, maxByL);
        ctx.moveTo(PX, PY);
        ctx.lineTo(maxBxR, maxByR);
        ctx.stroke();

        ctx.restore();
        // Note: θmax label text is omitted from paper and displayed only in the Dashboard
      }

      if (Math.abs(ang) > 0.04) {
        const arcR = Math.min(48, Math.max(30, L * 0.22));
        const startA = Math.PI / 2 - ang;
        const endA = Math.PI / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(14, 165, 233, 0.10)';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(PX, PY);
        ctx.arc(PX, PY, arcR, startA, endA, ang < 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        const midA = Math.PI / 2 - ang / 2;
        // Draw only the Greek symbol 'θ', without dynamic numeric degrees
        drawHaloLabel(
          'θ',
          PX + (arcR + 12) * Math.cos(midA),
          PY + (arcR + 12) * Math.sin(midA),
          '#334155',
          'italic bold 13.5px Georgia, serif'
        );
      }

      // Trajectory dots: crisp discrete arc points that always fall on exact same coordinates
      if (fSim.showTrajectory && !fSim.isPaused && !isDraggingBob) {
        if (!pState.visitedSteps) {
          pState.visitedSteps = new Set<number>();
        }
        const stepArcPx = 14; // Crisp 14px dot spacing
        const stepRad = stepArcPx / L;
        const curStepIdx = Math.round(ang / stepRad);
        pState.visitedSteps.add(curStepIdx);

        ctx.save();
        ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
        for (const stepIdx of pState.visitedSteps) {
          const dotAng = stepIdx * stepRad;
          if (Math.abs(dotAng) <= (maxA > 0.05 ? maxA + 0.03 : Math.PI / 2)) {
            const tx = PX + L * Math.sin(dotAng);
            const ty = PY + L * Math.cos(dotAng);
            ctx.beginPath();
            ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Draw Rod + Bob (Clean ink outline when paused, cyan ONLY when actively dragged!)
      ctx.save();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(PX, PY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Crisp zero-blur drop shadow behind bob
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.arc(bx, by + 3, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = isDraggingBob ? '#38bdf8' : '#0f172a';
      ctx.lineWidth = isDraggingBob ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Always allow grabbing the pendulum bob to displace it from equilibrium!
      handlesHit.push({ kind: 'pendulum-bob', x: bx, y: by, r: 30 });

      const B_N = 10;
      const L_m = Math.max(0.2, L / 230); // 10 grid squares (230px) = 1.0 meter
      const G = 9.81; // Earth gravity m/s^2
      const omega = fSim.isPaused || isDraggingBob ? 0 : (pState.av || 0);
      const centripetalRatio = (omega * omega * L_m) / G;
      const t_ratio = Math.max(0, Math.cos(ang) + centripetalRatio);
      const T_N = t_ratio * B_N;

      // Visual length of Weight B vector (proportional to L, capped around 102px)
      const wm_vis = Math.min(102, Math.max(48, L * 0.52));
      // Tension vector T magnitude scaled proportionally to B, clamped strictly so it never shoots beyond ceiling pivot (PX, PY)
      const tm_vis = Math.min(wm_vis * t_ratio, Math.max(20, L - 20));
      const wa = Math.PI / 2;
      const ta = Math.atan2(PY - by, PX - bx);

      // Step-by-step Analysis of T or B when paused
      const axLen = 150;
      const isLeft = bx < PX;
      const s = Math.sin(ang);
      const c = Math.cos(ang);

      if (fSim.isPaused && fSim.showForces && fSim.anMode === 'T') {
        const vecTipX = bx + tm_vis * Math.cos(ta);
        const vecTipY = by + tm_vis * Math.sin(ta);
        const xax1 = isLeft ? { x: bx - axLen, y: by } : { x: bx + axLen, y: by };
        const xax2 = isLeft ? { x: bx + axLen, y: by } : { x: bx - axLen, y: by };
        const yax1 = { x: bx, y: by + axLen };
        const yax2 = { x: bx, y: by - axLen };

        if (curStep >= 1) {
          drawSimLineOrAxis(
            xax1.x,
            xax1.y,
            xax2.x,
            xax2.y,
            '#7cb342',
            1.8,
            [5, 4],
            true,
            getStepProg(1),
            'x',
            '#558b2f'
          );
        }
        if (curStep >= 2) {
          drawSimLineOrAxis(
            yax1.x,
            yax1.y,
            yax2.x,
            yax2.y,
            '#7cb342',
            1.8,
            [5, 4],
            true,
            getStepProg(2),
            'y',
            '#558b2f'
          );
        }
        if (curStep >= 3) {
          drawSimLineOrAxis(
            vecTipX,
            vecTipY,
            vecTipX,
            by,
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(3)
          );
        }
        if (curStep >= 4) {
          drawSimVector(
            bx,
            by,
            vecTipX,
            by,
            '#0e6efd',
            3.2,
            getStepProg(4),
            showNums ? `Tx = ${(T_N * Math.abs(s)).toFixed(1)} N` : 'Tx'
          );
        }
        if (curStep >= 5) {
          drawSimLineOrAxis(
            vecTipX,
            vecTipY,
            bx,
            vecTipY,
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(5)
          );
        }
        if (curStep >= 6) {
          drawSimVector(
            bx,
            by,
            bx,
            vecTipY,
            '#0e6efd',
            3.2,
            getStepProg(6),
            showNums ? `Ty = ${(T_N * c).toFixed(1)} N` : 'Ty'
          );
        }
      } else if (fSim.isPaused && fSim.showForces && fSim.anMode === 'B') {
        const wTipX = bx;
        const wTipY = by + wm_vis;

        // y-axis positive direction: along the string towards the pivot, reaching about halfway of radius (0.52 * L)
        const yHalfLen = Math.max(tm_vis + 24, L * 0.52);
        const yax2 = { x: bx - yHalfLen * s, y: by - yHalfLen * c };
        // y-axis negative direction: extending past By
        const yNegLen = 135;
        const yax1 = { x: bx + yNegLen * s, y: by + yNegLen * c };

        // x-axis: longer (165px) so the 'x' arrow and label are well clear of 'Bx'
        const axLenX = 165;
        const p1 = { x: bx - axLenX * c, y: by + axLenX * s };
        const p2 = { x: bx + axLenX * c, y: by - axLenX * s };
        const xax1 = isLeft ? (p1.x < p2.x ? p1 : p2) : p1.x > p2.x ? p1 : p2;
        const xax2 = isLeft ? (p1.x < p2.x ? p2 : p1) : p1.x > p2.x ? p2 : p1;

        const wy = wm_vis * Math.cos(ang);
        const vByX = wy * Math.sin(ang);
        const vByY = wy * Math.cos(ang);
        const vBxX = -vByX;
        const vBxY = wm_vis - vByY;
        const pByX = bx + vByX;
        const pByY = by + vByY;
        const pBxX = bx + vBxX;
        const pBxY = by + vBxY;

        if (curStep >= 1) {
          drawSimLineOrAxis(
            xax1.x,
            xax1.y,
            xax2.x,
            xax2.y,
            '#7cb342',
            1.8,
            [5, 4],
            true,
            getStepProg(1),
            'x',
            '#558b2f'
          );
        }
        if (curStep >= 2) {
          drawSimLineOrAxis(
            yax1.x,
            yax1.y,
            yax2.x,
            yax2.y,
            '#7cb342',
            1.8,
            [5, 4],
            true,
            getStepProg(2),
            'y',
            '#558b2f'
          );
        }
        if (curStep >= 3) {
          drawSimLineOrAxis(
            wTipX,
            wTipY,
            pBxX,
            pBxY,
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(3)
          );
        }
        if (curStep >= 4) {
          drawSimVector(
            bx,
            by,
            pBxX,
            pBxY,
            '#dc3545',
            3.2,
            getStepProg(4),
            showNums ? `${tc('Bx', 'Wx')} = ${(B_N * Math.abs(s)).toFixed(1)} N` : tc('Bx', 'Wx')
          );
        }
        if (curStep >= 5) {
          drawSimLineOrAxis(
            wTipX,
            wTipY,
            pByX,
            pByY,
            '#64748b',
            1.7,
            [3, 3],
            false,
            getStepProg(5)
          );
        }
        if (curStep >= 6) {
          drawSimVector(
            bx,
            by,
            pByX,
            pByY,
            '#dc3545',
            3.2,
            getStepProg(6),
            showNums ? `${tc('By', 'Wy')} = ${(B_N * c).toFixed(1)} N` : tc('By', 'Wy')
          );
        }
      }

      if (fSim.showForces) {
        drawSimVector(
          bx,
          by,
          bx,
          by + wm_vis,
          '#dc3545',
          3.6,
          1,
          showNums ? `${tc('B', 'W')} = ${B_N} N` : tc('B', 'W')
        );
        const tTipX = bx + tm_vis * Math.cos(ta);
        const tTipY = by + tm_vis * Math.sin(ta);
        const isNearVertical = Math.abs(ang) < 0.12;
        const sideSign = ang >= 0 ? 1 : -1;
        const tLabelPos = isNearVertical
          ? { x: tTipX + (showNums ? 34 : 15), y: Math.max(PY + 14, tTipY + 2) }
          : {
              x: tTipX + sideSign * (showNums ? 26 : 14) * Math.cos(ang),
              y: Math.max(PY + 14, tTipY - 6),
            };
        drawSimVector(
          bx,
          by,
          tTipX,
          tTipY,
          '#0e6efd',
          3.6,
          1,
          showNums ? `T = ${T_N.toFixed(1)} N` : 'T',
          tLabelPos
        );
      }

      if (fSim.showForces && fSim.showResultant) {
        const wx = wm_vis * Math.cos(wa);
        const wy = wm_vis * Math.sin(wa);
        const tx = tm_vis * Math.cos(ta);
        const ty = tm_vis * Math.sin(ta);
        const sx = wx + tx;
        const sy = wy + ty;
        const isResAnim = Boolean(curAnim && curAnim.simId === fSim.id);
        const rStep = isResAnim ? curStep : 3;

        // Step 1: 1st dashed line (from tip of T parallel to B) drawn with pencil
        if (rStep >= 1 && (fSim.isPaused || isDraggingBob || isResAnim)) {
          drawSimLineOrAxis(
            bx + tx,
            by + ty,
            bx + sx,
            by + sy,
            '#64748b',
            1.6,
            [5, 4],
            false,
            getStepProg(1)
          );
        }

        // Step 2: 2nd dashed line (from tip of B parallel to T) drawn with pencil
        if (rStep >= 2 && (fSim.isPaused || isDraggingBob || isResAnim)) {
          drawSimLineOrAxis(
            bx + wx,
            by + wy,
            bx + sx,
            by + sy,
            '#64748b',
            1.6,
            [5, 4],
            false,
            getStepProg(2)
          );
        }

        // Step 3: Green resultant vector ΣF drawn with pencil
        if (rStep >= 3) {
          drawSimVector(
            bx,
            by,
            bx + sx,
            by + sy,
            '#27a69a',
            3.8,
            getStepProg(3),
            'ΣF'
          );
        }
      }
    }

    // Draw our BestNotes Hand-with-Pencil at the leading tip of any active step animation!
    if (forceHandTip) {
      const handImg = mathGraphHandImgObjRef.current;
      if (handImg && handImg.complete && handImg.naturalWidth > 0) {
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 4;
        ctx.drawImage(
          handImg,
          forceHandTip.x - 3.71,
          forceHandTip.y - 18.17,
          112,
          84.56
        );
        ctx.restore();
      }
    }

    forceOverlayHitRef.current = {
      simId: fSim?.id || '',
      mode: fSim?.mode || 'analysis',
      handles: handlesHit,
      buttons: buttonsHit,
    };
  } else {
    forceOverlayHitRef.current = null;
  }
}
