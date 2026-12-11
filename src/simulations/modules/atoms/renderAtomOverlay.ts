import type { AtomSimConfig, Notebook } from "../../../types/note";
import {
  analyzeCompoundOxidationNumbers,
  get3DMoleculeModel,
  getNaturalNucleusRadiusPx,
  getNaturalOuterOrbitRadiusPx,
  getPeriodicElementByZ,
  inferReactionFromCanvasAtoms,
  validateAndCorrectChemicalEquation,
} from "../../../utils/periodicTableData";
import { tc, tCanvasDict } from "../../../i18n/canvasLocale";

export interface AtomOverlayRenderParams {
  ctx: CanvasRenderingContext2D;
  now: number;
  pageWidth: number;
  pageHeight: number;
  hasAtomOverlay: boolean;
  pageAtomSims: AtomSimConfig[];
  activeNotebook: Notebook;
  atomOverlayHitRef: any;
  atomReactionAnimRef: any;
  activeChemCorrectionRef: any;
  draggingAtomHandleRef: any;
  mol3DAutoYawRef: any;
  recent3DMoleculesRef: any;
  selectedReactionSimIdRef: any;
  editingReactionSimIdRef?: any;
  setAtomReactionAnim: any;
  isPageYRangeVisible: (topY: number, bottomY: number) => boolean;
  showSimulationPanel?: boolean;
  isLivePdfMode?: boolean;
}

export function renderAtomSimOverlay(params: AtomOverlayRenderParams): void {
  const {
    ctx,
    now,
    pageWidth,
    pageHeight,
    hasAtomOverlay,
    pageAtomSims,
    activeNotebook,
    atomOverlayHitRef,
    atomReactionAnimRef,
    activeChemCorrectionRef,
    draggingAtomHandleRef,
    mol3DAutoYawRef,
    recent3DMoleculesRef,
    selectedReactionSimIdRef,
    editingReactionSimIdRef,
    setAtomReactionAnim,
    isPageYRangeVisible,
    showSimulationPanel = false,
    isLivePdfMode = false,
  } = params;

  // ======================================================================
  // ΠΡΟΣΟΜΟΙΩΣΗ ΔΟΜΗΣ ΑΤΟΜΟΥ & ΧΗΜΙΚΩΝ ΔΕΣΜΩΝ (Bohr Orbits, 2-2 e⁻, 2s Reaction)
  // ======================================================================
  if (hasAtomOverlay && pageAtomSims.length > 0) {
    const nucleiHit: {
      simId: string;
      atomId: string;
      x: number;
      y: number;
      r: number;
      outerR: number;
    }[] = [];
    const electronsHit: {
      simId: string;
      atomId: string;
      electronIdx: number;
      x: number;
      y: number;
      r: number;
    }[] = [];
    const resizeHandlesHit: {
      simId: string;
      atomId: string;
      cx: number;
      cy: number;
      hx: number;
      hy: number;
      r: number;
    }[] = [];
    const mol3DBoxesHit: {
      simId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      origX: number;
      origY: number;
      cx3d: number;
      cy3d: number;
      molR: number;
      origYaw: number;
      origPitch: number;
    }[] = [];
    const atomButtonsHit: {
      simId: string;
      action: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }[] = [];
    const reactionCardsHit: {
      simId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cx: number;
      topY: number;
      scale: number;
    }[] = [];

    const curReactAnim = atomReactionAnimRef.current;
    if (curReactAnim && now - curReactAnim.startTime >= curReactAnim.durationMs) {
      atomReactionAnimRef.current = null;
      setAtomReactionAnim(null);
    }

    const drawAtomPillButton = (
      simId: string,
      label: string,
      action: string,
      bx: number,
      by: number,
      bw: number,
      bh: number,
      bgColor: string,
      textColor: string,
      borderColor?: string
    ) => {
      ctx.save();
      ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const tw = ctx.measureText(label).width;
      const actualW = Math.max(bw, tw + 18);
      ctx.fillStyle = bgColor;
      ctx.strokeStyle = borderColor || bgColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, actualW, bh, bh / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + actualW / 2, by + bh / 2 + 0.5);
      ctx.restore();
      atomButtonsHit.push({
        simId,
        action,
        x1: bx,
        y1: by,
        x2: bx + actualW,
        y2: by + bh,
      });
      return actualW;
    };

    for (const aSim of pageAtomSims) {
      const isAnimThisSim =
        atomReactionAnimRef.current !== null &&
        atomReactionAnimRef.current.simId === aSim.id;
      const rawP = isAnimThisSim
        ? Math.max(
            0,
            Math.min(
              1,
              (now - atomReactionAnimRef.current!.startTime) /
                atomReactionAnimRef.current!.durationMs
            )
          )
        : 1;
      const easeP =
        rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

      // Υπολογισμός bounding box όλων των ατόμων της προσομοίωσης για το Reaction Bar από πάνω
      let minSimX = Infinity,
        maxSimX = -Infinity,
        minSimY = Infinity,
        maxSimY = -Infinity;
      for (const at of aSim.atoms) {
        const rOut = at.outerRadiusPx || getNaturalOuterOrbitRadiusPx(at.z);
        if (at.x - rOut < minSimX) minSimX = at.x - rOut;
        if (at.x + rOut > maxSimX) maxSimX = at.x + rOut;
        if (at.y - rOut < minSimY) minSimY = at.y - rOut;
        if (at.y + rOut > maxSimY) maxSimY = at.y + rOut;
      }
      const rScale = Math.max(0.55, Math.min(3.0, aSim.reactionScale || 1));
      const simCenterX =
        aSim.reactionBarX !== undefined
          ? aSim.reactionBarX
          : Number.isFinite(minSimX)
          ? (minSimX + maxSimX) / 2
          : 360;
      const topBarY =
        aSim.reactionBarY !== undefined
          ? aSim.reactionBarY
          : Number.isFinite(minSimY)
          ? Math.max(22, minSimY - 54)
          : 120;
      const estAtomMinY = Math.min(
        topBarY - 65,
        Number.isFinite(minSimY) ? minSimY - 40 : topBarY - 65,
        aSim.mol3DBoxY !== undefined ? aSim.mol3DBoxY - 20 : Infinity
      );
      const estAtomMaxY = Math.max(
        topBarY + 290,
        Number.isFinite(maxSimY) ? maxSimY + 280 : topBarY + 290,
        aSim.mol3DBoxY !== undefined ? aSim.mol3DBoxY + 248 : -Infinity
      );
      if (!isPageYRangeVisible(estAtomMinY, estAtomMaxY)) {
        continue;
      }

      // 1. Reaction Header Bar (Κλικ σε κάθε Αντιδρών/Προϊόν + Επιλογή με Λάσο για Resize & Drag)
      if (aSim.showReactionEquation && editingReactionSimIdRef?.current !== aSim.id) {
        const inferred = inferReactionFromCanvasAtoms(aSim.atoms.map((a) => a.z));
        const rawForCheck =
          aSim.userRawReactionText || aSim.reactionEquationText || inferred.equationDisplay;
        const chemVal = validateAndCorrectChemicalEquation(
          rawForCheck,
          aSim.reactionEquationText
        );

        const arrowSegIdx = chemVal.segments.findIndex((s) => s.text.includes('→'));
        const lhsSegs =
          arrowSegIdx >= 0 ? chemVal.segments.slice(0, arrowSegIdx) : chemVal.segments;
        const rhsSegs =
          arrowSegIdx >= 0 ? chemVal.segments.slice(arrowSegIdx + 1) : [];

        // Ομαδοποίηση segments ανά όρο (χωρισμός στα '+') ώστε κάθε αντιδρών και προϊόν να είναι ξεχωριστό clickable στοιχείο
        const splitSegsIntoTerms = (segs: typeof chemVal.segments) => {
          const groups: (typeof chemVal.segments)[] = [];
          let current: typeof chemVal.segments = [];
          for (const sg of segs) {
            if (sg.text.trim() === '+') {
              if (current.length > 0) groups.push(current);
              current = [];
            } else {
              current.push(sg);
            }
          }
          if (current.length > 0) groups.push(current);
          return groups;
        };

        const lhsTermGroups = splitSegsIntoTerms(lhsSegs);
        const rhsTermGroups = splitSegsIntoTerms(rhsSegs);

        ctx.save();
        ctx.font = 'bold 15.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        const measureTermGroupsWidth = (groups: (typeof chemVal.segments)[]) => {
          let w = 0;
          groups.forEach((grp, gIdx) => {
            if (gIdx > 0) {
              w += ctx.measureText(' + ').width + 4;
            }
            for (const sg of grp) {
              if (sg.wrongText) w += ctx.measureText(sg.wrongText).width + 3;
              w += ctx.measureText(sg.text).width + (sg.isCorrection ? 1 : 0);
            }
            w += 6; // καθαρό διάστημα γύρω από κάθε ένωση/στοιχείο (χωρίς πλαίσιο κουμπιού)
          });
          return w;
        };
        const lhsW = measureTermGroupsWidth(lhsTermGroups);
        const rhsW = measureTermGroupsWidth(rhsTermGroups);
        const arrowPlainW = 46;
        const eqTotalW = lhsW + arrowPlainW + rhsW + 18;
        const cardW = Math.max(116, eqTotalW + 8);
        const cardH = 34;
        ctx.restore();

        const scaledCardW = cardW * rScale;
        const scaledCardH = cardH * rScale;
        const scaledCardX = Math.max(8, simCenterX - scaledCardW / 2);
        const scaledCardY = topBarY;

        reactionCardsHit.push({
          simId: aSim.id,
          x1: scaledCardX,
          y1: scaledCardY,
          x2: scaledCardX + scaledCardW,
          y2: scaledCardY + scaledCardH,
          cx: scaledCardX + scaledCardW / 2,
          topY: scaledCardY,
          scale: rScale,
        });

        // Το μήνυμα διόρθωσης ή το Modal Ελέγχου Αριθμών Οξείδωσης (Α.Ο.) όταν ο χρήστης πατάει πάνω σε ένωση/μοντέλο!
        const activeCorrForSim =
          activeChemCorrectionRef.current?.targetId === aSim.id
            ? activeChemCorrectionRef.current
            : null;
        const defaultOxTerm =
          (chemVal.correctedEquation.split('→')[1] || chemVal.correctedEquation)
            .split('+')[0]
            ?.trim() || '';
        const targetOxTerm = aSim.activeReactionTerm || defaultOxTerm;
        const oxModal =
          Boolean(aSim.showOxidationNumbers) && targetOxTerm
            ? analyzeCompoundOxidationNumbers(
                targetOxTerm,
                aSim.userRawReactionText
              )
            : null;

        if (oxModal) {
          const aoChipsText = oxModal.items
            .map((it) => `${it.label}: ${it.aoText}${it.detail ? ` (${it.detail})` : ''}`)
            .join('   •   ');
          const line1Text = `${tc('Αριθμοί Οξείδωσης', 'Oxidation States')} (${oxModal.suggestedPretty}):  ${aoChipsText}   ⇒   ${oxModal.sumEquationText} ✓`;
          const compNameLoc = tCanvasDict(oxModal.compoundNameEl);
          const line2Text = oxModal.hadInitialError
            ? tc(
                `⚠️ Αρχική ένωση: ${oxModal.initialWrongPretty || oxModal.inputPretty} (Λάθος Α.Ο.)   ➔   ✅ Προτεινόμενη Ένωση: ${oxModal.suggestedPretty} (${oxModal.compoundNameEl})`,
                `⚠️ Initial: ${oxModal.initialWrongPretty || oxModal.inputPretty} (Invalid O.S.)   ➔   ✅ Suggested: ${oxModal.suggestedPretty} (${compNameLoc})`
              )
            : '';
          const alts = oxModal.alternativeCompounds || [];
          const hasAlts = alts.length > 1;

          ctx.save();
          ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          const w1 = ctx.measureText(line1Text).width;
          const w2 = line2Text ? ctx.measureText(line2Text).width : 0;
          const aoPrefixShort = tc('Α.Ο.', 'O.S.');
          const altRowW = hasAlts
            ? 130 + alts.reduce((acc, a) => acc + ctx.measureText(`${aoPrefixShort} +${a.posAO} ⇒ ${a.formulaPretty}`).width + 26, 0)
            : 0;
          const modalW = Math.max(scaledCardW, Math.max(w1, w2, altRowW) + 28);
          const numLines = 1 + (line2Text ? 1 : 0) + (hasAlts ? 1 : 0);
          const modalH = numLines === 3 ? 62 : numLines === 2 ? 42 : 22;
          const mx = Math.max(12, Math.min(pageWidth - modalW - 12, scaledCardX + scaledCardW / 2 - modalW / 2));
          const my = Math.max(4, scaledCardY - modalH - 6);

          ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 2;
          ctx.fillStyle = oxModal.hadInitialError
            ? 'rgba(255, 251, 235, 0.98)'
            : 'rgba(248, 250, 252, 0.98)';
          ctx.strokeStyle = oxModal.hadInitialError ? '#f59e0b' : '#94a3b8';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(mx, my, modalW, modalH, 8);
          ctx.fill();
          ctx.stroke();

          ctx.shadowColor = 'transparent';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#1e293b';
          ctx.fillText(line1Text, mx + modalW / 2, my + 11.5);

          if (line2Text) {
            ctx.fillStyle = '#b45309';
            ctx.fillText(line2Text, mx + modalW / 2, my + 29);
          }

          if (hasAlts) {
            const altCenterY = my + (line2Text ? 49 : 30);
            const prefixStr = tc('Επιλογή Α.Ο.: ', 'Select O.S.: ');
            ctx.font = 'bold 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            const prefixW = ctx.measureText(prefixStr).width;
            const pillWidths = alts.map(
              (a) => ctx.measureText(`+${a.posAO} ⇒ ${a.formulaPretty}`).width + 16
            );
            const totalAltsW =
              prefixW + pillWidths.reduce((s, w) => s + w, 0) + (alts.length - 1) * 6;
            let curAltX = mx + modalW / 2 - totalAltsW / 2;

            ctx.textAlign = 'left';
            ctx.fillStyle = '#475569';
            ctx.fillText(prefixStr, curAltX, altCenterY);
            curAltX += prefixW;

            alts.forEach((alt, idx) => {
              const pw = pillWidths[idx];
              const ph = 17;
              const py = altCenterY - ph / 2;
              ctx.fillStyle = alt.isCurrent ? '#2563eb' : '#ffffff';
              ctx.strokeStyle = alt.isCurrent ? '#1d4ed8' : '#94a3b8';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.roundRect(curAltX, py, pw, ph, 5);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = alt.isCurrent ? '#ffffff' : '#1e293b';
              ctx.textAlign = 'center';
              ctx.fillText(`+${alt.posAO} ⇒ ${alt.formulaPretty}`, curAltX + pw / 2, altCenterY + 0.5);

              atomButtonsHit.push({
                simId: aSim.id,
                action: `switch-reaction-compound:${alt.formulaAscii}`,
                x1: curAltX,
                y1: py,
                x2: curAltX + pw,
                y2: py + ph,
              });

              curAltX += pw + 6;
            });
          }
          ctx.restore();
        } else if (chemVal.hasCorrections && activeCorrForSim) {
          const rawReason =
            activeCorrForSim.reason ||
            chemVal.explanationNotes[0] ||
            tc(
              'Συμπληρώθηκαν οι σωστοί δείκτες & συντελεστές',
              'Balanced subscripts & coefficients'
            );
          const corrBannerText = `${tc('Διόρθωση', 'Correction')}: ${tCanvasDict(rawReason)}`;
          ctx.save();
          ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          const bw = Math.max(scaledCardW, ctx.measureText(corrBannerText).width + 24);
          const bx = Math.max(12, scaledCardX + scaledCardW / 2 - bw / 2);
          const by = Math.max(4, scaledCardY - 24);
          ctx.fillStyle = 'rgba(254, 242, 242, 0.97)';
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, 20, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(corrBannerText, bx + bw / 2, by + 10.5);
          ctx.restore();
        }

        // Σχεδίαση αντίδρασης απευθείας πάνω στο χαρτί (χωρίς λευκό φόντο/περίγραμμα, σαν καθαρό κείμενο)
        const eqBaseColor = aSim.reactionTextColor || '#0f172a';
        const eqCharColors =
          Array.isArray(aSim.reactionCharColors) && aSim.reactionCharColors.length > 0
            ? aSim.reactionCharColors
            : null;
        let charColorIdx = 0;
        const nextCharColor = () =>
          eqCharColors ? eqCharColors[charColorIdx++] || eqBaseColor : eqBaseColor;
        ctx.save();
        ctx.translate(scaledCardX, scaledCardY);
        ctx.scale(rScale, rScale);

        const drawInteractiveTermGroups = (
          groups: (typeof chemVal.segments)[],
          startX: number,
          centerY: number
        ) => {
          let xCursor = startX;
          ctx.save();
          ctx.font = 'bold 15.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';

          groups.forEach((grp, gIdx) => {
            if (gIdx > 0) {
              ctx.fillStyle = nextCharColor();
              const plusStr = ' + ';
              ctx.fillText(plusStr, xCursor, centerY);
              xCursor += ctx.measureText(plusStr).width + 2;
            }

            // Μέτρηση πλάτους του συγκεκριμένου αντιδρώντος/προϊόντος
            let termInnerW = 0;
            const termPlainText = grp
              .map((s) => s.text)
              .join('')
              .trim();
            for (const sg of grp) {
              if (sg.wrongText) termInnerW += ctx.measureText(sg.wrongText).width + 3;
              termInnerW += ctx.measureText(sg.text).width + (sg.isCorrection ? 1 : 0);
            }

            const hitX = xCursor;
            const hitW = Math.max(20, termInnerW + 6);
            const hitY = 0;
            const hitH = cardH;
            const isTermActive =
              aSim.activeReactionTerm === termPlainText &&
              (aSim.showAtomsBelowReaction !== false || !!aSim.show3DMolecule);

            if (isTermActive) {
              ctx.save();
              ctx.fillStyle = 'rgba(37, 99, 235, 0.10)';
              ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.roundRect(hitX - 2, 5, hitW + 4, cardH - 10, 7);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            if (termPlainText) {
              atomButtonsHit.push({
                simId: aSim.id,
                action: `click-reaction-term:${termPlainText}`,
                x1: scaledCardX + (hitX + 2) * rScale,
                y1: scaledCardY + 10 * rScale,
                x2: scaledCardX + (hitX + 4 + termInnerW) * rScale,
                y2: scaledCardY + (cardH - 10) * rScale,
              });
            }

            // Χωρίς μικρά πλαίσια γύρω από τους κόκκινους συντελεστές — κλικ πάνω τους εμφανίζει το «Διόρθωση: ...»
            let innerX = hitX + 3;
            for (const sg of grp) {
              if (sg.wrongText && !/^[\s·•⋅*.,]+$/.test(sg.wrongText)) {
                const ww = ctx.measureText(sg.wrongText).width;
                ctx.fillStyle = '#94a3b8';
                ctx.fillText(sg.wrongText, innerX, centerY);
                ctx.strokeStyle = '#dc2626';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(innerX - 1, centerY);
                ctx.lineTo(innerX + ww + 1, centerY);
                ctx.stroke();
                if (sg.isCorrection) {
                  atomButtonsHit.push({
                    simId: aSim.id,
                    action: `click-chem-correction:${
                      sg.reason ||
                      chemVal.explanationNotes[0] ||
                      tc(
                        'Συμπληρώθηκαν οι σωστοί δείκτες & συντελεστές',
                        'Balanced subscripts & coefficients'
                      )
                    }`,
                    x1: scaledCardX + (innerX - 1) * rScale,
                    y1: scaledCardY + 10 * rScale,
                    x2: scaledCardX + (innerX + ww + 1) * rScale,
                    y2: scaledCardY + (cardH - 10) * rScale,
                  });
                }
                innerX += ww + 3;
              }
              if (!sg.text) continue;
              const tw = ctx.measureText(sg.text).width;
              if (sg.isCorrection) {
                if (eqCharColors) {
                  for (const ch of Array.from(sg.text)) {
                    if (!/\s/.test(ch)) charColorIdx++;
                  }
                }
                ctx.fillStyle = '#dc2626';
                ctx.fillText(sg.text, innerX, centerY);
                atomButtonsHit.push({
                  simId: aSim.id,
                  action: `click-chem-correction:${
                    sg.reason ||
                    chemVal.explanationNotes[0] ||
                    tc(
                      'Συμπληρώθηκαν οι σωστοί δείκτες & συντελεστές',
                      'Balanced subscripts & coefficients'
                    )
                  }`,
                  x1: scaledCardX + (innerX - 1) * rScale,
                  y1: scaledCardY + 10 * rScale,
                  x2: scaledCardX + (innerX + tw + 1) * rScale,
                  y2: scaledCardY + (cardH - 10) * rScale,
                });
                innerX += tw + 1;
              } else if (eqCharColors && !isTermActive) {
                for (const ch of Array.from(sg.text)) {
                  const chW = ctx.measureText(ch).width;
                  if (!/\s/.test(ch)) {
                    ctx.fillStyle = nextCharColor();
                    ctx.fillText(ch, innerX, centerY);
                  }
                  innerX += chW;
                }
              } else {
                if (eqCharColors) {
                  for (const ch of Array.from(sg.text)) {
                    if (!/\s/.test(ch)) charColorIdx++;
                  }
                }
                ctx.fillStyle = isTermActive ? '#2563eb' : eqBaseColor;
                ctx.fillText(sg.text, innerX, centerY);
                innerX += tw;
              }
            }

            xCursor = hitX + hitW + 2;
          });

          ctx.restore();
          return xCursor;
        };

        let curX = drawInteractiveTermGroups(lhsTermGroups, 10, cardH / 2) + 4;

        // Καθαρό, μακρύτερο διανυσματικό βέλος χημικής αντίδρασης (⟶)
        const arrowColor = nextCharColor();
        ctx.save();
        ctx.strokeStyle = arrowColor;
        ctx.fillStyle = arrowColor;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const arrowPad = 8;
        const arrowShaftLen = 28;
        const ax0 = curX + arrowPad;
        const ax1 = ax0 + arrowShaftLen;
        const ay = cardH / 2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(ax0, ay);
        ctx.lineTo(ax1 - 2, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax1 + 1, ay);
        ctx.lineTo(ax1 - 5.5, ay - 3.8);
        ctx.lineTo(ax1 - 4.2, ay);
        ctx.lineTo(ax1 - 5.5, ay + 3.8);
        ctx.closePath();
        ctx.fill();
        curX += arrowPad * 2 + arrowShaftLen + 2;
        ctx.restore();

        if (rhsTermGroups.length > 0) {
          curX = drawInteractiveTermGroups(rhsTermGroups, curX, cardH / 2) + 4;
        }

        // Πάνω δεξιά γωνία, αμέσως μετά το τέλος της αντίδρασης: μικρό & διακριτικό γκρι κουμπάκι [ 2D ] <-> [ 3D ] ΜΟΝΟ όταν είναι ανοιχτό το παράθυρο Sim (ή Live PDF)
        if (showSimulationPanel || isLivePdfMode) {
          const modeBtnW = 22;
          const modeBtnH = 14;
          const modeBtnX = cardW + 4;
          const modeBtnY = -5;
          const is3DMode = aSim.reactionViewMode === '3d';
          ctx.save();
          ctx.font = '600 8.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.roundRect(modeBtnX, modeBtnY, modeBtnW, modeBtnH, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(is3DMode ? '3D' : '2D', modeBtnX + modeBtnW / 2, modeBtnY + modeBtnH / 2 + 0.5);
          ctx.restore();
          atomButtonsHit.push({
            simId: aSim.id,
            action: 'toggle-reaction-view-mode',
            x1: scaledCardX + modeBtnX * rScale,
            y1: scaledCardY + modeBtnY * rScale,
            x2: scaledCardX + (modeBtnX + modeBtnW) * rScale,
            y2: scaledCardY + (modeBtnY + modeBtnH) * rScale,
          });
        }

        ctx.restore();

        // Όταν η αντίδραση είναι επιλεγμένη: ακριβώς το ίδιο διακεκομμένο πλαίσιο & 4 γκρι κυκλάκια όπως σε κείμενο/σχήματα!
        if (selectedReactionSimIdRef.current === aSim.id) {
          ctx.save();
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.92)';
          ctx.lineWidth = 1.45;
          ctx.setLineDash([7, 4.5]);
          ctx.strokeRect(scaledCardX, scaledCardY, scaledCardW, scaledCardH);
          ctx.setLineDash([]);

          const corners = [
            { x: scaledCardX, y: scaledCardY },
            { x: scaledCardX + scaledCardW, y: scaledCardY },
            { x: scaledCardX, y: scaledCardY + scaledCardH },
            { x: scaledCardX + scaledCardW, y: scaledCardY + scaledCardH },
          ];
          const cornerDotR = scaledCardW < 60 || scaledCardH < 60 ? 4.2 : 5.0;
          for (const cPt of corners) {
            ctx.fillStyle = '#64748b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.45;
            ctx.beginPath();
            ctx.arc(cPt.x, cPt.y, cornerDotR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Μικρό διακριτικό ✕ κάτω δεξιά (ώστε να μην ακουμπάει το πάνω-δεξιά κουμπάκι 2D/3D)
          const rxCloseX = scaledCardX + scaledCardW + 14;
          const rxCloseY = scaledCardY + scaledCardH - 4;
          ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(rxCloseX, rxCloseY, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', rxCloseX, rxCloseY + 0.5);
          atomButtonsHit.push({
            simId: aSim.id,
            action: 'delete-atom-sim',
            x1: rxCloseX - 10,
            y1: rxCloseY - 10,
            x2: rxCloseX + 10,
            y2: rxCloseY + 10,
          });
          ctx.restore();
        }
      } else if (
        aSim.atoms.length >= 2 &&
        aSim.showAtomsBelowReaction !== false &&
        !aSim.show3DMolecule
      ) {
        // Όταν υπάρχουν >=2 ορατά 2D άτομα δίπλα-δίπλα στον καμβά, εμφάνισε διακριτικό κουμπί για εμφάνιση της Αντίδρασης!
        drawAtomPillButton(
          aSim.id,
          tc('🧪 Αντίδραση (➔)', '🧪 Reaction (➔)'),
          'toggle-reaction-eq',
          Math.max(16, simCenterX - 75),
          topBarY + 6,
          150,
          25,
          '#eff6ff',
          '#1d4ed8',
          '#93c5fd'
        );
      }

      if (aSim.showAtomsBelowReaction !== false) {

      // Υπολογισμός πόσων εξωτερικών ηλεκτρονίων κάθε ατόμου συμμετέχουν σε ομοιοπολικούς δεσμούς
      const covalentSharedByAtom = new Map<string, number>();
      for (const b of aSim.bonds || []) {
        if (b.kind === 'covalent') {
          covalentSharedByAtom.set(
            b.fromAtomId,
            (covalentSharedByAtom.get(b.fromAtomId) || 0) + b.count
          );
          covalentSharedByAtom.set(
            b.toAtomId,
            (covalentSharedByAtom.get(b.toAtomId) || 0) + b.count
          );
        }
      }

      // Συνάρτηση παραγωγής πλήρους παλέτας αποχρώσεων (πυρήνας, τροχιές, ηλεκτρόνια) από οποιοδήποτε hex χρώμα (π.χ. από τα χρώματα του μολυβιού πάνω δεξιά!)
      const buildPaletteFromHex = (hexStr: string) => {
        const clean = hexStr.replace('#', '').trim();
        const fullHex =
          clean.length === 3
            ? clean
                .split('')
                .map((ch) => ch + ch)
                .join('')
            : clean.padEnd(6, '0').slice(0, 6);
        const r = parseInt(fullHex.slice(0, 2), 16) || 139;
        const g = parseInt(fullHex.slice(2, 4), 16) || 92;
        const b = parseInt(fullHex.slice(4, 6), 16) || 246;
        const mix = (
          c1: [number, number, number],
          c2: [number, number, number],
          t: number
        ) => [
          Math.round(c1[0] + (c2[0] - c1[0]) * t),
          Math.round(c1[1] + (c2[1] - c1[1]) * t),
          Math.round(c1[2] + (c2[2] - c1[2]) * t),
        ];
        const dark = mix([r, g, b], [15, 23, 42], 0.26);
        const midDark = mix([r, g, b], [15, 23, 42], 0.14);
        const light = mix([r, g, b], [255, 255, 255], 0.36);
        return {
          nucleusFill: `rgba(${r}, ${g}, ${b}, 0.76)`,
          nucleusStroke: `rgb(${dark[0]}, ${dark[1]}, ${dark[2]})`,
          outerOrbit: `rgb(${r}, ${g}, ${b})`,
          innerOrbit: `rgba(${r}, ${g}, ${b}, 0.64)`,
          outerElectron: `rgb(${midDark[0]}, ${midDark[1]}, ${midDark[2]})`,
          innerElectron: `rgb(${light[0]}, ${light[1]}, ${light[2]})`,
        };
      };

      // Χρωματικές παλέτες ανά διαφορετικό χημικό στοιχείο (1ο στοιχείο: Αποχρώσεις Μπλε, 2ο: Αποχρώσεις Κόκκινου, 3ο: Αποχρώσεις Πράσινου, κ.ο.κ.)
      const ATOM_COLOR_PALETTES = [
        buildPaletteFromHex('#2563eb'), // Αποχρώσεις Μπλε
        buildPaletteFromHex('#ef4444'), // Αποχρώσεις Κόκκινου
        buildPaletteFromHex('#10b981'), // Αποχρώσεις Πράσινου
        buildPaletteFromHex('#f59e0b'), // Αποχρώσεις Πορτοκαλί/Κεχριμπαρί
        buildPaletteFromHex('#8b5cf6'), // Αποχρώσεις Μωβ
      ];

      const uniqueZsDesc = Array.from(new Set(aSim.atoms.map((a) => a.z))).sort(
        (a, b) => b - a
      );
      const atomPaletteMap = new Map<string, ReturnType<typeof buildPaletteFromHex>>();
      aSim.atoms.forEach((at) => {
        if (at.customColor && at.color) {
          // Ο χρήστης επέλεξε τον πυρήνα και του άλλαξε χρώμα από τα χρώματα του μολυβιού πάνω δεξιά!
          atomPaletteMap.set(at.id, buildPaletteFromHex(at.color));
        } else if (aSim.atoms.length === 1 && at.color) {
          atomPaletteMap.set(at.id, buildPaletteFromHex(at.color));
        } else {
          // Ίδια χημικά στοιχεία (ίδιο Z) στην ένωση (π.χ. O₂, H₂, H₂O) έχουν ΠΑΝΤΑ το ίδιο χρώμα!
          const palIdx = Math.max(0, uniqueZsDesc.indexOf(at.z)) % ATOM_COLOR_PALETTES.length;
          atomPaletteMap.set(at.id, ATOM_COLOR_PALETTES[palIdx]);
        }
      });

      // 2. Σχεδίαση κάθε Ατόμου (Πυρήνας ανάλογος του Z, Τροχιές ανάλογες του μεγέθους ατόμου, Ζευγαράκια 2-2 e⁻, Σύμβολο Στοιχείου)
      const hasCompoundBonds = (aSim.bonds || []).length > 0 && aSim.atoms.length >= 2;
      const centralAtomId = aSim.atoms[0]?.id;
      const rightmostAtomId = aSim.atoms.reduce(
        (bestId, cur) => {
          const bestAt = aSim.atoms.find((a) => a.id === bestId);
          return !bestAt || cur.x > bestAt.x ? cur.id : bestId;
        },
        aSim.atoms[0]?.id || ''
      );
      const hasAnySelectedAtom = Boolean(
        aSim.selectedAtomId && aSim.atoms.some((a) => a.id === aSim.selectedAtomId)
      );
      const atomOuterRadiusMap = new Map<string, number>();
      aSim.atoms.forEach((atom, atomIdx) => {
        const el = getPeriodicElementByZ(atom.z);
        const numShells = el.shells.length;
        const natOuterR = getNaturalOuterOrbitRadiusPx(atom.z);
        const maxOrbitR = atom.outerRadiusPx || natOuterR;
        const scaleFactor = maxOrbitR / natOuterR;
        atomOuterRadiusMap.set(atom.id, maxOrbitR);
        const baseMinR =
          numShells === 1
            ? natOuterR
            : numShells === 2
            ? Math.max(30, Math.round(natOuterR * 0.48))
            : 28;
        const minOrbitR =
          numShells === 1
            ? maxOrbitR
            : Math.max(18, Math.round(baseMinR * scaleFactor));
        const pal = atomPaletteMap.get(atom.id) || ATOM_COLOR_PALETTES[0];

        // Έλεγχος αν οι εσωτερικές τροχιές πρέπει να είναι αχνές διακεκομμένες χωρίς ηλεκτρόνια:
        // Αυτόματα όταν >3 τροχιές, ή όταν επιλεγεί 'valence-only', ή όταν έχουμε αντίδραση με >3 τροχιές
        const faintInner =
          aSim.shellDisplayMode === 'valence-only' ||
          (aSim.shellDisplayMode === 'auto' && numShells > 3);

        // Σχεδίαση τροχιών και ηλεκτρονίων ανά στιβάδα
        for (let s = 0; s < numShells; s++) {
          const isOuter = s === numShells - 1;
          const r_s =
            numShells === 1
              ? maxOrbitR
              : minOrbitR + ((maxOrbitR - minOrbitR) * s) / (numShells - 1);

          if (!isOuter && faintInner) {
            // Εσωτερική τροχιά: αχνή διακεκομμένη χωρίς ηλεκτρόνια
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
            ctx.lineWidth = 1.25;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(atom.x, atom.y, r_s, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            continue;
          }

          // Πλήθος ηλεκτρονίων στην τροχιά s
          let eCount = el.shells[s] || 0;
          if (isOuter) {
            const covUsed = covalentSharedByAtom.get(atom.id) || 0;
            const extra = atom.extraElectrons || 0;
            if (isAnimThisSim) {
              // Κατά τη διάρκεια του 2s animation:
              // Τα ηλεκτρόνια που μεταφέρονται/μοιράζονται σχεδιάζονται πάνω στην τροχιά κίνησης του δεσμού
              const lostIonic = extra < 0 ? Math.abs(extra) : 0;
              eCount = Math.max(0, eCount - lostIonic - covUsed);
            } else {
              eCount = Math.max(0, eCount + extra - covUsed);
            }
          }

          // Κύκλος τροχιάς με τις αποχρώσεις του συγκεκριμένου στοιχείου
          ctx.save();
          ctx.strokeStyle =
            isOuter && eCount === 0
              ? 'rgba(148, 163, 184, 0.35)'
              : isOuter
              ? pal.outerOrbit
              : pal.innerOrbit;
          ctx.lineWidth = isOuter ? 1.85 : 1.35;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(atom.x, atom.y, r_s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          if (eCount <= 0) continue;

          // Διάταξη ηλεκτρονίων κατά Lewis / Hund:
          // - Στιβάδα K (s === 0, 1s τροχιακό): 1e⁻ = 1 μονήρες (H), 2e⁻ = 1 ζεύγος (He & εσωτερική K).
          // - Εσωτερικές συμπληρωμένες στιβάδες (!isOuter): ζεύγη ανά 2.
          // - Εξωτερική στιβάδα σθένους (isOuter, s > 0, 4 τροχιακά σθένους s, px, py, pz):
          //   * 1..4 e⁻ (π.χ. Na=1, Mg/Ca=2, B/Al=3, C/Si=4) -> ΟΛΑ ΜΟΝΗΡΗ (0 ζεύγη, 1..4 μονήρη)!
          //   * 5 e⁻ (π.χ. N, P) -> 1 ζεύγος + 3 μονήρη!
          //   * 6 e⁻ (π.χ. O, S) -> 2 ζεύγη + 2 μονήρη!
          //   * 7 e⁻ (π.χ. F, Cl, Br, I) -> 3 ζεύγη + 1 μονήρες!
          //   * 8 e⁻ (Ευγενή αέρια Ne, Ar & ιόντα οκτάδας) -> 4 ζεύγη!
          //   Όταν σχηματίζονται ομοιοπολικοί δεσμοί (covUsed), καταναλώνονται πρώτα τα μονήρη ηλεκτρόνια,
          //   ώστε τα μη δεσμικά ζεύγη (lone pairs, π.χ. 2 στο O του H₂O/CO₂, 1 στο N της NH₃) να παραμένουν ζεύγη!
          const rotRate = aSim.isRotating !== false ? 0.00036 : 0;
          const baseRot =
            now * rotRate * (s % 2 === 0 ? 1 : -0.75) + atomIdx * 0.55 + s * 0.36;
          const initShellE = Math.max(
            0,
            (el.shells[s] || 0) + (isOuter ? atom.extraElectrons || 0 : 0)
          );
          const naturalPairs =
            s === 0 || !isOuter
              ? Math.floor(initShellE / 2)
              : initShellE <= 4
              ? 0
              : Math.min(Math.floor(initShellE / 2), initShellE - 4);
          const numPairs = Math.min(Math.floor(eCount / 2), naturalPairs);
          const numUnpaired = Math.max(0, eCount - numPairs * 2);
          const totalSlots = Math.max(1, numPairs + numUnpaired);
          const pairHalfAng =
            eCount >= 18
              ? Math.min(0.105, 4.8 / r_s)
              : Math.min(0.15, 6.0 / r_s);

          const eAngles: number[] = [];
          for (let g = 0; g < totalSlots; g++) {
            const slotAng =
              baseRot - Math.PI / 2 + (g * Math.PI * 2) / totalSlots;
            if (g < numPairs) {
              eAngles.push(slotAng - pairHalfAng);
              eAngles.push(slotAng + pairHalfAng);
            } else {
              eAngles.push(slotAng);
            }
          }

          // Γωνίες ομοιοπολικών δεσμών αυτού του ατόμου ώστε τα άλλα ηλεκτρόνια της εξωτερικής στιβάδας
          // να μην περνούν ποτέ μέσα από τη σιέλ έλλειψη των κοινών ζευγών!
          const atomCovBondAngles: number[] = [];
          if (isOuter) {
            for (const cb of aSim.bonds || []) {
              if (cb.kind !== 'covalent') continue;
              const otherId =
                cb.fromAtomId === atom.id
                  ? cb.toAtomId
                  : cb.toAtomId === atom.id
                  ? cb.fromAtomId
                  : null;
              if (!otherId) continue;
              const otherAt = aSim.atoms.find((a) => a.id === otherId);
              if (otherAt) {
                atomCovBondAngles.push(Math.atan2(otherAt.y - atom.y, otherAt.x - atom.x));
              }
            }
          }

          eAngles.forEach((ang, eIdx) => {
            const isBeingDragged =
              draggingAtomHandleRef.current?.kind === 'valence-electron' &&
              draggingAtomHandleRef.current.simId === aSim.id &&
              draggingAtomHandleRef.current.atomId === atom.id &&
              draggingAtomHandleRef.current.electronIdx === eIdx &&
              isOuter;

            let rEff = r_s;
            if (isOuter && atomCovBondAngles.length > 0 && !isBeingDragged) {
              let maxBondOverlap = 0;
              for (const bAng of atomCovBondAngles) {
                const cosDiff = Math.cos(ang - bAng);
                if (cosDiff > 0) {
                  maxBondOverlap = Math.max(maxBondOverlap, Math.pow(cosDiff, 8));
                }
              }
              if (maxBondOverlap > 0.001) {
                rEff = Math.max(minOrbitR + 6, r_s - 5.2 * maxBondOverlap);
              }
            }

            const ex = isBeingDragged
              ? draggingAtomHandleRef.current!.curX
              : atom.x + rEff * Math.cos(ang);
            const ey = isBeingDragged
              ? draggingAtomHandleRef.current!.curY
              : atom.y + rEff * Math.sin(ang);
            const er = isOuter ? 4.4 : eCount >= 18 ? 3.05 : 3.5;

            if (isBeingDragged) {
              // Ελαστική διακεκομμένη γραμμή από την εξωτερική στιβάδα στο ηλεκτρόνιο που σέρνει ο χρήστης
              ctx.save();
              ctx.strokeStyle = pal.outerElectron;
              ctx.lineWidth = 1.4;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(atom.x + r_s * Math.cos(ang), atom.y + r_s * Math.sin(ang));
              ctx.lineTo(ex, ey);
              ctx.stroke();
              ctx.restore();
            }

            ctx.save();
            ctx.fillStyle = isOuter ? pal.outerElectron : pal.innerElectron;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(ex, ey, er, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            if (isOuter) {
              electronsHit.push({
                simId: aSim.id,
                atomId: atom.id,
                electronIdx: eIdx,
                x: ex,
                y: ey,
                r: 12,
              });
            }
          });
        }

        // Σχεδίαση Πυρήνα (Nucleus) με ακτίνα ανάλογη του ατομικού αριθμού Z (π.χ. Οξυγόνο >2x μεγαλύτερο από Υδρογόνο!)
        const nucR = Math.max(
          7,
          Math.min(28, getNaturalNucleusRadiusPx(atom.z) * Math.pow(scaleFactor, 0.75))
        );
        const isSelectedAtom = aSim.selectedAtomId === atom.id;

        ctx.save();
        if (isSelectedAtom) {
          // Απαλή γκρι άλως γύρω από τον επιλεγμένο πυρήνα
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(atom.x, atom.y, nucR + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = pal.nucleusFill;
        ctx.strokeStyle = pal.nucleusStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(atom.x, atom.y, nucR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        nucleiHit.push({
          simId: aSim.id,
          atomId: atom.id,
          x: atom.x,
          y: atom.y,
          r: nucR + 6,
          outerR: maxOrbitR,
        });

        // 3. Ισοτοπικός Συμβολισμός κάτω από τον Πυρήνα:
        // Αν έχουμε 1 μόνο άτομο: δείξε και το ελληνικό όνομα δίπλα στο σύμβολο (π.χ. ¹²₆C , Άνθρακας).
        // Αν έχουμε ένωση (>=2 άτομα): δείξε ΜΟΝΟ το σύμβολο (π.χ. ¹₁H , ¹⁶₈O).
        const extraE = isAnimThisSim && easeP < 0.85 ? 0 : atom.extraElectrons || 0;
        let chargeStr = '';
        if (extraE < 0) {
          const lost = Math.abs(extraE);
          chargeStr = lost === 1 ? '+' : `${lost}+`;
        } else if (extraE > 0) {
          chargeStr = extraE === 1 ? '−' : `${extraE}−`;
        }

        const aStr = String(el.a);
        const zStr = String(el.z);
        const symOnlyText = el.symbol;
        const isSingleAtomView = aSim.atoms.length === 1;
        const nameSuffix = isSingleAtomView ? ` , ${tCanvasDict(el.nameEl)}` : '';

        ctx.save();
        ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        const azWidth = Math.max(
          ctx.measureText(aStr).width,
          ctx.measureText(zStr).width
        );
        ctx.font = 'bold 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        const symOnlyW = ctx.measureText(symOnlyText).width;
        let chargeW = 0;
        if (chargeStr) {
          ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          chargeW = ctx.measureText(chargeStr).width + 1;
        }
        const symW = symOnlyW + chargeW;
        let nameW = 0;
        if (isSingleAtomView) {
          ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          nameW = ctx.measureText(nameSuffix).width;
        }
        const badgeW = azWidth + symW + nameW + 11;
        const badgeH = 22;

        // Τοποθέτηση ταμπελακίου ΚΑΤΩ από τον πυρήνα
        let hasBondDown = false;
        for (const b of aSim.bonds || []) {
          const otherId =
            b.fromAtomId === atom.id
              ? b.toAtomId
              : b.toAtomId === atom.id
              ? b.fromAtomId
              : null;
          if (!otherId) continue;
          const otherAt = aSim.atoms.find((a) => a.id === otherId);
          if (!otherAt) continue;
          const bdx = otherAt.x - atom.x;
          const bdy = otherAt.y - atom.y;
          if (bdy > 25 && Math.abs(bdx) < 35) hasBondDown = true;
        }

        const labelStartX = hasBondDown
          ? atom.x + 12
          : atom.x - badgeW / 2 + 3;
        const labelCenterY = atom.y + nucR + 13;

        ctx.fillStyle = isSelectedAtom
          ? 'rgba(248, 250, 252, 0.96)'
          : 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = isSelectedAtom ? '#94a3b8' : 'rgba(203, 213, 225, 0.88)';
        ctx.lineWidth = isSelectedAtom ? 1.6 : 1;
        ctx.beginPath();
        ctx.roundRect(
          labelStartX - 3,
          labelCenterY - badgeH / 2,
          badgeW,
          badgeH,
          6
        );
        ctx.fill();
        ctx.stroke();

        // Μαζικός αριθμός A (πάνω αριστερά) & Ατομικός αριθμός Z (κάτω αριστερά)
        ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(aStr, labelStartX + azWidth + 1, labelCenterY - 4.8);
        ctx.fillText(zStr, labelStartX + azWidth + 1, labelCenterY + 5.2);

        // Σύμβολο Στοιχείου
        ctx.font = 'bold 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = pal.nucleusStroke;
        ctx.textAlign = 'left';
        ctx.fillText(symOnlyText, labelStartX + azWidth + 3.5, labelCenterY + 0.5);

        // Εκθέτης φορτίου ιόντος (π.χ. 2+, 2−, +, −) πάνω δεξιά από το σύμβολο
        if (chargeStr) {
          ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillText(
            chargeStr,
            labelStartX + azWidth + 3.5 + symOnlyW + 0.5,
            labelCenterY - 4.8
          );
        }

        // Ελληνικό όνομα στοιχείου ΜΟΝΟ όταν έχουμε 1 μεμονωμένο άτομο (όχι σε ένωση)
        if (isSingleAtomView) {
          ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillStyle = '#334155';
          ctx.fillText(nameSuffix, labelStartX + azWidth + 3.5 + symW, labelCenterY + 0.5);
        }

        // Αν εμφανίζονται όλες οι στιβάδες (!faintInner) ή σε μεμονωμένο άτομο, δείξε διακριτικά την κατανομή e⁻ ανά στιβάδα (π.χ. K:2 · L:8 · M:18 · N:18 · O:8 · P:2)
        if (!faintInner || isSingleAtomView) {
          const shellNames = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];
          const activeShellCounts = el.shells.map((cnt, idx) =>
            idx === el.shells.length - 1 ? Math.max(0, cnt + extraE) : cnt
          );
          const shellsText = activeShellCounts
            .map((cnt, idx) => `${shellNames[idx] || ''}:${cnt}`)
            .join(' · ');
          ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          const stW = ctx.measureText(shellsText).width + 12;
          const stX = atom.x - stW / 2;
          const stY = atom.y + maxOrbitR + 8;
          ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(stX, stY, stW, 17, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(shellsText, atom.x, stY + 9);
        }
        ctx.restore();

        // Κουμπάκι ομοιόμορφης/αναλογικής αυξομείωσης μεγέθους (⤡): διάφανο κυκλάκι με απαλό γκρι περίγραμμα και βελάκια που αναβοσβήνουν απαλά!
        const showResizeHandleOnThisAtom = hasCompoundBonds
          ? hasAnySelectedAtom && atom.id === centralAtomId
          : isSelectedAtom;
        if (showResizeHandleOnThisAtom) {
          const handleAng = Math.PI / 4;
          const handleDist = maxOrbitR + 18;
          const hx = atom.x + handleDist * Math.cos(handleAng);
          const hy = atom.y + handleDist * Math.sin(handleAng);
          const pulseAlpha = 0.28 + 0.64 * (0.5 + 0.5 * Math.sin(now * 0.0055));

          ctx.save();
          // Διάφανο κυκλάκι — μόνο το περίγραμμα και το μεγάλο διπλό βελάκι αναβοσβήνουν απαλά
          ctx.strokeStyle = `rgba(71, 85, 105, ${pulseAlpha})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hx, hy, 11.5, 0, Math.PI * 2);
          ctx.stroke();

          // Μεγάλο, ευδιάκριτο διαγώνιο διπλό βελάκι (↖↘) μέσα στο κυκλάκι
          const d = 5.4;
          const ah = 4.4;
          ctx.strokeStyle = `rgba(51, 65, 85, ${Math.min(1, pulseAlpha + 0.08)})`;
          ctx.lineWidth = 2.0;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          // Διαγώνιος άξονας
          ctx.moveTo(hx - d, hy - d);
          ctx.lineTo(hx + d, hy + d);
          // Πάνω-αριστερά αιχμή (↖)
          ctx.moveTo(hx - d + ah, hy - d);
          ctx.lineTo(hx - d, hy - d);
          ctx.lineTo(hx - d, hy - d + ah);
          // Κάτω-δεξιά αιχμή (↘)
          ctx.moveTo(hx + d - ah, hy + d);
          ctx.lineTo(hx + d, hy + d);
          ctx.lineTo(hx + d, hy + d - ah);
          ctx.stroke();
          ctx.restore();

          resizeHandlesHit.push({
            simId: aSim.id,
            atomId: atom.id,
            cx: atom.x,
            cy: atom.y,
            hx,
            hy,
            r: 18,
          });
        }

        // Μικρό διακριτικό κουμπί ✕ (πάνω-δεξιά στην εξωτερική τροχιά) όταν το 2D άτομο/μόριο είναι επιλεγμένο ή ανοιχτό κάτω από αντίδραση
        const showCloseHandleOnThisAtom = hasCompoundBonds
          ? (hasAnySelectedAtom || Boolean(aSim.showReactionEquation)) &&
            atom.id === rightmostAtomId
          : isSelectedAtom || Boolean(aSim.showReactionEquation);
        if (showCloseHandleOnThisAtom) {
          const closeAng = -Math.PI / 4;
          const closeDist = maxOrbitR + 16;
          const cxBtn = atom.x + closeDist * Math.cos(closeAng);
          const cyBtn = atom.y + closeDist * Math.sin(closeAng);
          ctx.save();
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.8)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cxBtn, cyBtn, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', cxBtn, cyBtn + 0.5);
          ctx.restore();

          atomButtonsHit.push({
            simId: aSim.id,
            action: 'close-2d-atoms',
            x1: cxBtn - 12,
            y1: cyBtn - 12,
            x2: cxBtn + 12,
            y2: cyBtn + 12,
          });
        }
      });

      // 4. Σχεδίαση Δεσμών (Ετεροπολικός / Ομοιοπολικός) & 2s Animation μετακίνησης ηλεκτρονίων
      const allBonds = aSim.bonds || [];
      for (const bond of allBonds) {
        const fromAt = aSim.atoms.find((a) => a.id === bond.fromAtomId);
        const toAt = aSim.atoms.find((a) => a.id === bond.toAtomId);
        if (!fromAt || !toAt) continue;

        const rFrom = atomOuterRadiusMap.get(fromAt.id) || getNaturalOuterOrbitRadiusPx(fromAt.z);
        const rTo = atomOuterRadiusMap.get(toAt.id) || getNaturalOuterOrbitRadiusPx(toAt.z);
        const dx = toAt.x - fromAt.x;
        const dy = toAt.y - fromAt.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const ux = dx / dist;
        const uy = dy / dist;
        const nx = -uy;
        const ny = ux;

        if (bond.kind === 'ionic') {
          // Ετεροπολικός Δεσμός: Μεταφορά bond.count ηλεκτρονίων από το μέταλλο (fromAt) στο αμέταλλο (toAt)
          for (let k = 0; k < bond.count; k++) {
            const offsetPerp = (k - (bond.count - 1) / 2) * 16;
            const startX = fromAt.x + ux * rFrom + nx * offsetPerp;
            const startY = fromAt.y + uy * rFrom + ny * offsetPerp;
            const endX = toAt.x - ux * rTo + nx * offsetPerp;
            const endY = toAt.y - uy * rTo + ny * offsetPerp;
            const ctrlX = (startX + endX) / 2 + nx * (offsetPerp - 34);
            const ctrlY = (startY + endY) / 2 + ny * (offsetPerp - 34);

            // Περιοχή κλικ πάνω στη ζώνη μεταφοράς του δεσμού για εμφάνιση/απόκρυψη λεζάντας
            const curveMidX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
            const curveMidY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;
            atomButtonsHit.push({
              simId: aSim.id,
              action: 'toggle-bond-label',
              x1: curveMidX - 18,
              y1: curveMidY - 18,
              x2: curveMidX + 18,
              y2: curveMidY + 18,
            });

            // Καμπύλη τροχιάς μεταφοράς ηλεκτρονίου
            ctx.save();
            ctx.strokeStyle = 'rgba(22, 163, 74, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
            ctx.stroke();
            ctx.restore();

            if (isAnimThisSim) {
              // Σχεδίαση του ηλεκτρονίου που πετάει κατά τη διάρκεια των 2 δευτερολέπτων (0 <= easeP <= 1)
              const omt = 1 - easeP;
              const curEx =
                omt * omt * startX + 2 * omt * easeP * ctrlX + easeP * easeP * endX;
              const curEy =
                omt * omt * startY + 2 * omt * easeP * ctrlY + easeP * easeP * endY;

              ctx.save();
              ctx.fillStyle = '#16a34a';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(curEx, curEy, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.font = 'bold 10px sans-serif';
              ctx.fillStyle = '#15803d';
              ctx.textAlign = 'center';
              ctx.fillText('e⁻', curEx, curEy - 10);
              ctx.restore();
            }
          }

          if (allBonds.length === 1 && aSim.showBondLabel) {
            const midX = (fromAt.x + toAt.x) / 2;
            const midY = Math.max(fromAt.y + rFrom, toAt.y + rTo) + 22;
            ctx.save();
            ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.fillStyle = '#15803d';
            ctx.textAlign = 'center';
            ctx.fillText(
              tc(
                `Ετεροπολικός Δεσμός (Μεταφορά ${bond.count} e⁻)`,
                `Ionic Bond (Transfer of ${bond.count} e⁻)`
              ),
              midX,
              midY
            );
            ctx.restore();
          }
        } else {
          // Ομοιοπολικός Δεσμός: Κοινά ζεύγη ηλεκτρονίων (2-2) λίγο πιο έξω (ανάμεσα στις εξωτερικές στιβάδες)
          // και σιέλ γεμιστή έλλειψη που πατάει ελάχιστα (~1.5px) στην εξωτερική στιβάδα ώστε να μην περνούν άλλα ηλεκτρόνια από μέσα τους!
          const midOverlapX =
            (fromAt.x + ux * rFrom + (toAt.x - ux * rTo)) / 2;
          const midOverlapY =
            (fromAt.y + uy * rFrom + (toAt.y - uy * rTo)) / 2;
          const natFrom = getNaturalOuterOrbitRadiusPx(fromAt.z);
          const natTo = getNaturalOuterOrbitRadiusPx(toAt.z);
          const avgBondScale = Math.max(
            0.55,
            Math.min(2.2, (rFrom / natFrom + rTo / natTo) / 2)
          );
          const halfShellGap = Math.max(
            8 * avgBondScale,
            (dist - (rFrom + rTo)) / 2
          );

          // Φωτεινή σιέλ έλλειψη κοινών ζευγών ηλεκτρονίων:
          // - Κατά μήκος του άξονα του δεσμού (capRadialRx): πατάει ελάχιστα (~1.5px) πάνω στην εξωτερική στιβάδα κάθε ατόμου!
          // - Κάθετα στον άξονα του δεσμού (capPerpRy): αγκαλιάζει σφιχτά τα 1, 2 ή 3 κοινά ζεύγη!
          ctx.save();
          ctx.translate(midOverlapX, midOverlapY);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.fillStyle = `rgba(56, 189, 248, ${0.18 * easeP})`;
          ctx.strokeStyle = `rgba(2, 132, 199, ${0.65 * easeP})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 3]);
          const capRadialRx = Math.min(
            15 * avgBondScale,
            halfShellGap + 1.5 * avgBondScale
          );
          const capPerpRy = (9.5 + (bond.count - 1) * 6.2) * avgBondScale;
          ctx.beginPath();
          ctx.ellipse(0, 0, capRadialRx, capPerpRy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Περιοχή κλικ πολύ κοντά / πάνω στη ζώνη του δεσμού με τα 2 κοινά e⁻:
          // 1ο κλικ εμφανίζει τη λεζάντα του δεσμού, 2ο κλικ την κρύβει!
          atomButtonsHit.push({
            simId: aSim.id,
            action: 'toggle-bond-label',
            x1: midOverlapX - 18,
            y1: midOverlapY - 18,
            x2: midOverlapX + 18,
            y2: midOverlapY + 18,
          });

          const palFrom = atomPaletteMap.get(fromAt.id) || ATOM_COLOR_PALETTES[0];
          const palTo = atomPaletteMap.get(toAt.id) || ATOM_COLOR_PALETTES[1];

          // Σχεδίαση των bond.count κοινών ζευγών ηλεκτρονίων (2 ηλεκτρόνια ανά ζεύγος, ένα στο χρώμα κάθε ατόμου!)
          const gentleWobble =
            aSim.isRotating !== false
              ? Math.sin(now * 0.0022) * 1.0 * avgBondScale
              : 0;
          const pairSpacingPerp = 12.4 * avgBondScale;
          const radialPairSep = 3.8 * avgBondScale;
          for (let pIdx = 0; pIdx < bond.count; pIdx++) {
            const pairOffsetPerp =
              (pIdx - (bond.count - 1) / 2) * pairSpacingPerp;
            const pairCenterX = midOverlapX + nx * pairOffsetPerp;
            const pairCenterY = midOverlapY + ny * pairOffsetPerp;

            // Τελικές θέσεις των 2 ηλεκτρονίων του κοινού ζεύγους (έξω από τις εξωτερικές στιβάδες, στο κέντρο της σιέλ έλλειψης)
            const target1X = pairCenterX - ux * radialPairSep + nx * gentleWobble;
            const target1Y = pairCenterY - uy * radialPairSep + ny * gentleWobble;
            const target2X = pairCenterX + ux * radialPairSep - nx * gentleWobble;
            const target2Y = pairCenterY + uy * radialPairSep - ny * gentleWobble;

            // Αρχικές θέσεις πάνω στις εξωτερικές τροχιές των 2 ατόμων (για το 2s animation)
            const init1X = fromAt.x + ux * rFrom + nx * pairOffsetPerp;
            const init1Y = fromAt.y + uy * rFrom + ny * pairOffsetPerp;
            const init2X = toAt.x - ux * rTo + nx * pairOffsetPerp;
            const init2Y = toAt.y - uy * rTo + ny * pairOffsetPerp;

            const e1x = init1X + (target1X - init1X) * easeP;
            const e1y = init1Y + (target1Y - init1Y) * easeP;
            const e2x = init2X + (target2X - init2X) * easeP;
            const e2y = init2Y + (target2Y - init2Y) * easeP;

            ctx.save();
            ctx.fillStyle = palFrom.outerElectron;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(e1x, e1y, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = palTo.outerElectron;
            ctx.beginPath();
            ctx.arc(e2x, e2y, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          if (allBonds.length === 1 && aSim.showBondLabel) {
            const bondLabel =
              bond.count === 1
                ? tc('Απλός Ομοιοπολικός Δεσμός', 'Single Covalent Bond')
                : bond.count === 2
                ? tc('Διπλός Ομοιοπολικός Δεσμός', 'Double Covalent Bond')
                : tc('Τριπλός Ομοιοπολικός Δεσμός', 'Triple Covalent Bond');
            ctx.save();
            ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.fillStyle = '#0369a1';
            ctx.textAlign = 'center';
            ctx.fillText(
              bondLabel,
              midOverlapX,
              Math.max(fromAt.y + rFrom, toAt.y + rTo) + 20
            );
            ctx.restore();
          }
        }
      }

      // Συγκεντρωτική λεζάντα δεσμών κάτω από το μόριο (εμφανίζεται ΜΟΝΟ με κλικ στην περιοχή του δεσμού!)
      if (allBonds.length > 1 && Number.isFinite(maxSimY) && aSim.showBondLabel) {
        const firstKind = allBonds[0].kind;
        const firstCount = allBonds[0].count;
        const totalSharedPairs = allBonds.reduce((acc, b) => acc + b.count, 0);
        const summaryLabel =
          firstKind === 'ionic'
            ? tc(`${allBonds.length} Ετεροπολικοί Δεσμοί`, `${allBonds.length} Ionic Bonds`)
            : firstCount === 2
            ? tc(
                `${allBonds.length} Διπλοί Ομοιοπολικοί Δεσμοί (${totalSharedPairs} κοινά ζεύγη e⁻)`,
                `${allBonds.length} Double Covalent Bonds (${totalSharedPairs} shared e⁻ pairs)`
              )
            : tc(
                `${allBonds.length} Απλοί Ομοιοπολικοί Δεσμοί (${totalSharedPairs} κοινά ζεύγη e⁻)`,
                `${allBonds.length} Single Covalent Bonds (${totalSharedPairs} shared e⁻ pairs)`
              );
        const atomsCenterX = Number.isFinite(minSimX) ? (minSimX + maxSimX) / 2 : simCenterX;
        ctx.save();
        ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#0369a1';
        ctx.textAlign = 'center';
        ctx.fillText(summaryLabel, atomsCenterX, Math.min(pageHeight - 10, maxSimY + 22));
        ctx.restore();
      }

      // 5. Αν ο χρήστης σέρνει αυτή τη στιγμή ένα εξωτερικό ηλεκτρόνιο, φώτισε το άτομο-στόχο αν πλησιάσει!
      if (
        draggingAtomHandleRef.current?.kind === 'valence-electron' &&
        draggingAtomHandleRef.current.simId === aSim.id
      ) {
        const dragState = draggingAtomHandleRef.current;
        for (const cand of aSim.atoms) {
          if (cand.id === dragState.atomId) continue;
          const candR = atomOuterRadiusMap.get(cand.id) || 85;
          if (Math.hypot(dragState.curX - cand.x, dragState.curY - cand.y) <= candR + 36) {
            ctx.save();
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(cand.x, cand.y, candR + 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.fillStyle = '#15803d';
            ctx.textAlign = 'center';
            ctx.fillText(
              tc('⚡ Άφησε εδώ για Χημικό Δεσμό', '⚡ Drop here for Chemical Bond'),
              cand.x,
              cand.y - candR - 14
            );
            ctx.restore();
          }
        }
      }
      } // end if (aSim.showAtomsBelowReaction !== false)

      // 6. 3D ΜΟΡΙΑΚΗ ΔΟΜΗ (VSEPR) & ΧΡΩΜΑΤΙΚΟ ΝΕΦΟΣ ΚΑΤΑΝΟΜΗΣ ΦΟΡΤΙΟΥ (δ⁺ / δ⁻)
      if (aSim.show3DMolecule) {
        const inferred = inferReactionFromCanvasAtoms(aSim.atoms.map((a) => a.z));
        const mol3D = get3DMoleculeModel(
          aSim.activeReactionTerm || aSim.reactionEquationText || inferred.equationDisplay,
          aSim.atoms.map((a) => a.z),
          aSim.selected3DMolId
        );
        const showCloud = aSim.showChargeCloud !== false;

        const curNbId = activeNotebook?.id || '';
        if (recent3DMoleculesRef.current.notebookId !== curNbId) {
          recent3DMoleculesRef.current = { notebookId: curNbId, items: [] };
        }
        if (
          mol3D.id &&
          !recent3DMoleculesRef.current.items.some((it: any) => it.id === mol3D.id)
        ) {
          recent3DMoleculesRef.current.items = [
            { id: mol3D.id, formula: mol3D.formula },
            ...recent3DMoleculesRef.current.items,
          ].slice(0, 5);
        }

        const boxW = 440;
        const boxH = 224;
        const defaultBoxX = Math.max(
          14,
          Math.min(pageWidth - boxW - 14, Math.round(simCenterX - boxW / 2))
        );
        const scaledReactionBottom = topBarY + 38 * rScale;
        const rawBelowY =
          aSim.showReactionEquation === false && aSim.showAtomsBelowReaction === false
            ? Math.max(36, (aSim.atoms[0]?.y ?? 220) - boxH / 2)
            : aSim.showAtomsBelowReaction === false
            ? scaledReactionBottom + 12
            : Math.max(scaledReactionBottom + 22, (Number.isFinite(maxSimY) ? maxSimY : 320) + 38);
        const defaultBoxY =
          rawBelowY + boxH <= pageHeight - 14
            ? rawBelowY
            : Math.max(14, Math.round(topBarY - 48 - boxH));
        const boxX = Math.max(
          12,
          Math.min(pageWidth - boxW - 12, aSim.mol3DBoxX ?? defaultBoxX)
        );
        const boxY = Math.max(
          12,
          Math.min(pageHeight - boxH - 12, aSim.mol3DBoxY ?? defaultBoxY)
        );
        const cx3d = boxX + boxW * 0.45;
        const cy3d = boxY + 118;

        mol3DBoxesHit.push({
          simId: aSim.id,
          x1: boxX,
          y1: boxY,
          x2: boxX + boxW,
          y2: boxY + boxH,
          origX: boxX,
          origY: boxY,
          cx3d,
          cy3d,
          molR: 92,
          origYaw: aSim.rot3DYaw ?? 0.42,
          origPitch: aSim.rot3DPitch ?? 0.24,
        });

          // Πλαίσιο 3D Μορίου (Draggable) — Απαλό μπεζ-πράσινο οργανικό/τυχαίο dégradé χωρίς ακριβό GPU shadowBlur
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
        ctx.beginPath();
        ctx.roundRect(boxX + 1, boxY + 4, boxW, boxH, 16);
        ctx.fill();

        // ντετερμινιστικό ψευδο-τυχαίο seed ανά κάρτα/μόριο ώστε το dégradé να είναι οργανικό χωρίς τρεμόπαιγμα
        const seedStr = `${aSim.id}_${mol3D.id}`;
        let seedHash = 2166136261;
        for (let si = 0; si < seedStr.length; si++) {
          seedHash ^= seedStr.charCodeAt(si);
          seedHash = Math.imul(seedHash, 16777619);
        }
        const sRand = (n: number) => {
          const x = Math.sin((seedHash >>> 0) * 0.0001 + n * 12.9898) * 43758.5453;
          return x - Math.floor(x);
        };

        const gx0 = boxX + boxW * (0.05 + sRand(1) * 0.22);
        const gy0 = boxY + boxH * (0.04 + sRand(2) * 0.20);
        const gx1 = boxX + boxW * (0.78 + sRand(3) * 0.18);
        const gy1 = boxY + boxH * (0.76 + sRand(4) * 0.20);
        const bgGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
        bgGrad.addColorStop(0, 'rgba(250, 246, 235, 0.73)'); // Απαλό ζεστό μπεζ με διαφάνεια ώστε να αχνοφαίνονται οι γραμμές του τετραδίου
        bgGrad.addColorStop(0.48, 'rgba(231, 243, 233, 0.71)'); // Απαλό φασκόμηλο / πράσινο-μπεζ
        bgGrad.addColorStop(1, 'rgba(244, 240, 225, 0.73)'); // Απαλή άμμος-ελιά

        ctx.fillStyle = bgGrad;
        ctx.strokeStyle = 'rgba(148, 179, 156, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        ctx.fill();

        // Οργανικές απαλές κηλίδες dégradé (μπεζ & απαλό πράσινο) μέσα στο πλαίσιο
        ctx.save();
        ctx.clip();
        const blobs = [
          {
            cx: boxX + boxW * (0.18 + sRand(5) * 0.64),
            cy: boxY + boxH * (0.18 + sRand(6) * 0.64),
            r: Math.max(boxW, boxH) * (0.45 + sRand(7) * 0.22),
            c0: 'rgba(198, 228, 207, 0.26)',
            c1: 'rgba(198, 228, 207, 0)',
          },
          {
            cx: boxX + boxW * (0.15 + sRand(8) * 0.70),
            cy: boxY + boxH * (0.15 + sRand(9) * 0.70),
            r: Math.max(boxW, boxH) * (0.42 + sRand(10) * 0.24),
            c0: 'rgba(247, 235, 208, 0.28)',
            c1: 'rgba(247, 235, 208, 0)',
          },
          {
            cx: boxX + boxW * (0.22 + sRand(11) * 0.56),
            cy: boxY + boxH * (0.22 + sRand(12) * 0.56),
            r: Math.max(boxW, boxH) * (0.38 + sRand(13) * 0.20),
            c0: 'rgba(209, 234, 222, 0.22)',
            c1: 'rgba(209, 234, 222, 0)',
          },
        ];
        for (const b of blobs) {
          const rg = ctx.createRadialGradient(b.cx, b.cy, 4, b.cx, b.cy, b.r);
          rg.addColorStop(0, b.c0);
          rg.addColorStop(1, b.c1);
          ctx.fillStyle = rg;
          ctx.fillRect(boxX, boxY, boxW, boxH);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        ctx.stroke();
        ctx.restore();

        // Header μπάρα 3D Μορίου: Μόνο το Όνομα και ο Τύπος (π.χ. Νερό (H₂O), Μεθάνιο (CH₄)) σε σκούρο γκρι
        ctx.save();
        ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🧊 ${tCanvasDict(mol3D.nameEl)}`, boxX + 14, boxY + 18);
        ctx.restore();

        // Toggle Χρωματικού Νέφους Φορτίου δ⁺/δ⁻ (αριστερά) + Κουμπί Κλεισίματος (✕) (πάνω δεξιά)
        drawAtomPillButton(
          aSim.id,
          showCloud ? tc('☁️ Νέφος ON', '☁️ Cloud ON') : tc('☁️ Νέφος OFF', '☁️ Cloud OFF'),
          'toggle-charge-cloud',
          boxX + boxW - 158,
          boxY + 8,
          66,
          20,
          showCloud ? 'rgba(225, 29, 72, 0.14)' : 'rgba(255, 255, 255, 0.66)',
          showCloud ? '#9f1239' : '#475569',
          showCloud ? 'rgba(225, 29, 72, 0.36)' : 'rgba(148, 163, 184, 0.45)'
        );

        drawAtomPillButton(
          aSim.id,
          '✕',
          'close-3d-molecule',
          boxX + boxW - 36,
          boxY + 8,
          22,
          20,
          'rgba(255, 255, 255, 0.68)',
          '#475569',
          'rgba(148, 163, 184, 0.45)'
        );

        // Αριστερά με διακριτικό γκρι: Τα έως 5 πιο πρόσφατα 3D μόρια που εμφανίστηκαν μετά το πιο πρόσφατο άνοιγμα του τετραδίου!
        recent3DMoleculesRef.current.items.slice(0, 5).forEach((recItem: any, rIdx: number) => {
          const isCurMol = recItem.id === mol3D.id;
          const recX = boxX + 10;
          const recY = boxY + 42 + rIdx * 25;
          drawAtomPillButton(
            aSim.id,
            recItem.formula,
            `select-3d-mol:${recItem.id}`,
            recX,
            recY,
            40,
            19,
            isCurMol ? 'rgba(22, 101, 52, 0.13)' : 'rgba(255, 255, 255, 0.52)',
            isCurMol ? '#1e293b' : '#64748b',
            isCurMol ? 'rgba(22, 101, 52, 0.34)' : 'rgba(148, 163, 184, 0.34)'
          );
        });

        // Κέντρο 3D προβολής: συνεχής αργή δεξιόστροφη 360° περιστροφή όταν δεν το περιστρέφει ο χρήστης με το ποντίκι
        const scale3D = 64;
        const prevAutoYaw = mol3DAutoYawRef.current[aSim.id] ?? {
          offset: 0,
          lastNow: now,
        };
        const dtYaw = Math.max(0, Math.min(100, now - prevAutoYaw.lastNow));
        const isUserRotating3D =
          draggingAtomHandleRef.current?.kind === 'mol-3d-rotate' &&
          draggingAtomHandleRef.current.simId === aSim.id;
        const nextAutoYawOffset =
          aSim.isRotating !== false && !isUserRotating3D
            ? (prevAutoYaw.offset + dtYaw * 0.00045) % (Math.PI * 2)
            : prevAutoYaw.offset;
        mol3DAutoYawRef.current[aSim.id] = {
          offset: nextAutoYawOffset,
          lastNow: now,
        };
        const yaw = (aSim.rot3DYaw ?? 0.42) + nextAutoYawOffset;
        const pitch =
          (aSim.rot3DPitch ?? 0.24) +
          (aSim.isRotating !== false ? Math.cos(now * 0.00045) * 0.08 : 0);
        const cosY = Math.cos(yaw),
          sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch),
          sinP = Math.sin(pitch);

        const rotate3DPoint = (x: number, y: number, z3d: number) => {
          const x1 = x * cosY + z3d * sinY;
          const z1 = -x * sinY + z3d * cosY;
          const y2 = y * cosP - z1 * sinP;
          const z2 = y * sinP + z1 * cosP;
          return { x: x1, y: y2, z: z2 };
        };

        const project3D = (x: number, y: number, z3d: number) => {
          // Περιστροφή γύρω από Y (yaw) και μετά X (pitch) με έντονη 3D προοπτική (persp)
          const r = rotate3DPoint(x, y, z3d);
          const persp = 1 / Math.max(0.45, 1 - r.z * 0.22);
          return {
            px: cx3d + r.x * scale3D * persp,
            py: cy3d + r.y * scale3D * persp,
            depth: r.z,
            persp,
            rx: r.x,
            ry: r.y,
            rz: r.z,
          };
        };

        // Βοηθητική συνάρτηση φωτισμού/σκίασης χρώματος HEX για 3D PBR σφαίρες
        const shadeHexColor = (hex: string, factor: number): string => {
          const clean = hex.replace('#', '');
          const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
          if (Number.isNaN(num)) return hex;
          let r = (num >> 16) & 255;
          let g = (num >> 8) & 255;
          let b = num & 255;
          if (factor >= 0) {
            r = Math.round(r + (255 - r) * factor);
            g = Math.round(g + (255 - g) * factor);
            b = Math.round(b + (255 - b) * factor);
          } else {
            const f = 1 + factor;
            r = Math.round(r * f);
            g = Math.round(g * f);
            b = Math.round(b * f);
          }
          return `rgb(${Math.max(0, Math.min(255, r))}, ${Math.max(0, Math.min(255, g))}, ${Math.max(0, Math.min(255, b))})`;
        };

        const projAtoms = mol3D.atoms.map((at, idx) => {
          const p = project3D(at.x, at.y, at.z3d);
          return {
            ...at,
            idx,
            px: p.px,
            py: p.py,
            depth: p.depth,
            persp: p.persp,
            rPx: 23 * at.radiusFactor * p.persp,
            r3D: (23 / scale3D) * at.radiusFactor,
          };
        });

        // 6α. ΧΡΩΜΑΤΙΚΟ ΝΕΦΟΣ ΗΛΕΚΤΡΟΣΤΑΤΙΚΟΥ ΔΥΝΑΜΙΚΟΥ / ΚΑΤΑΝΟΜΗΣ ΦΟΡΤΙΟΥ (δ⁻ Κόκκινο/Πορτοκαλί, δ⁺ Μπλε/Κυανό)
        // Σχεδιασμένο ως οργανικό, διάχυτο, απαλό νέφος (χωρίς ευθύγραμμους σωλήνες ή σκληρά περιγράμματα!)
        if (showCloud) {
          const pulse = 1 + Math.sin(now * 0.0024) * 0.04;

          // 1) Απαλή σκιά βάθους πίσω από το συνολικό μοριακό νέφος για αίσθηση 3D όγκου
          for (const pa of projAtoms) {
            const shR = pa.rPx * 2.55 * pulse;
            const shX = pa.px + 4;
            const shY = pa.py + 6;
            const shGrad = ctx.createRadialGradient(shX, shY, pa.rPx * 0.25, shX, shY, shR);
            shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.085)');
            shGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.035)');
            shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.save();
            ctx.fillStyle = shGrad;
            ctx.beginPath();
            ctx.arc(shX, shY, shR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 2) Διάχυτα ενδιάμεσα σύννεφα (feathered puffs) κατά μήκος των δεσμών με τυχαία εγκάρσια διασπορά (όχι σωλήνες!)
          mol3D.bonds.forEach((b, bIdx) => {
            const a1 = projAtoms[b.fromIdx];
            const a2 = projAtoms[b.toIdx];
            if (!a1 || !a2) return;
            const dx = a2.px - a1.px;
            const dy = a2.py - a1.py;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;
            const steps = [0.22, 0.38, 0.52, 0.66, 0.80];

            steps.forEach((t, sIdx) => {
              const seedN = 30 + bIdx * 11 + sIdx * 5;
              const jitterAlong = (sRand(seedN) - 0.5) * 0.07;
              const tc = Math.max(0.12, Math.min(0.88, t + jitterAlong));
              const perpSign = sIdx % 2 === 0 ? 1 : -1;
              const perpMag = (0.14 + sRand(seedN + 1) * 0.24) * Math.min(a1.rPx, a2.rPx);
              const drift = Math.sin(now * 0.002 + seedN) * 1.8;
              const cxPuff = a1.px + dx * tc + nx * (perpSign * perpMag + drift);
              const cyPuff = a1.py + dy * tc + ny * (perpSign * perpMag - drift);
              const rPuff =
                ((a1.rPx * (1 - tc) + a2.rPx * tc) * (1.55 + sRand(seedN + 2) * 0.45)) *
                pulse;

              const interpCharge = a1.partialCharge * (1 - tc) + a2.partialCharge * tc;
              const pGrad = ctx.createRadialGradient(
                cxPuff,
                cyPuff,
                rPuff * 0.06,
                cxPuff,
                cyPuff,
                rPuff
              );
              if (interpCharge < -0.04) {
                pGrad.addColorStop(0, 'rgba(239, 68, 68, 0.16)');
                pGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.085)');
                pGrad.addColorStop(0.78, 'rgba(244, 63, 94, 0.028)');
                pGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
              } else if (interpCharge > 0.04) {
                pGrad.addColorStop(0, 'rgba(14, 165, 233, 0.15)');
                pGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.08)');
                pGrad.addColorStop(0.78, 'rgba(99, 102, 241, 0.025)');
                pGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
              } else {
                pGrad.addColorStop(0, 'rgba(168, 85, 247, 0.11)');
                pGrad.addColorStop(0.5, 'rgba(129, 140, 248, 0.05)');
                pGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
              }

              ctx.save();
              ctx.fillStyle = pGrad;
              ctx.beginPath();
              ctx.arc(cxPuff, cyPuff, rPuff, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
          });

          // 3) Οργανικά, ασύμμετρα «τούφες/σύννεφα» (multi-wisp dégradé nebula) γύρω από κάθε άτομο
          projAtoms.forEach((pa, aIdx) => {
            const isNeg = pa.partialCharge < 0;
            const baseAlpha = Math.min(
              isNeg ? 0.28 : 0.25,
              0.14 + Math.abs(pa.partialCharge) * 0.16
            );
            const wispCount = 7;

            for (let w = 0; w < wispCount; w++) {
              const seedW = 100 + aIdx * 19 + w * 7;
              const ang =
                (w * Math.PI * 2) / wispCount +
                (sRand(seedW) - 0.5) * 0.65 +
                Math.sin(now * 0.0014 + seedW) * 0.08;
              const dist =
                w === 0
                  ? 0
                  : pa.rPx * (0.34 + sRand(seedW + 1) * 0.58);
              const wx = pa.px + Math.cos(ang) * dist;
              const wy = pa.py + Math.sin(ang) * dist;
              const wR =
                pa.rPx *
                (w === 0 ? 2.45 : 1.45 + sRand(seedW + 2) * 0.85) *
                pulse;
              const wAlpha = w === 0 ? baseAlpha * 1.15 : baseAlpha * (0.58 + sRand(seedW + 3) * 0.38);

              const rg = ctx.createRadialGradient(
                wx - wR * 0.12,
                wy - wR * 0.12,
                wR * 0.05,
                wx,
                wy,
                wR
              );
              if (isNeg) {
                rg.addColorStop(0, `rgba(239, 68, 68, ${wAlpha.toFixed(3)})`);
                rg.addColorStop(0.38, `rgba(249, 115, 22, ${(wAlpha * 0.56).toFixed(3)})`);
                rg.addColorStop(0.72, `rgba(244, 63, 94, ${(wAlpha * 0.20).toFixed(3)})`);
                rg.addColorStop(1, 'rgba(239, 68, 68, 0)');
              } else {
                rg.addColorStop(0, `rgba(14, 165, 233, ${wAlpha.toFixed(3)})`);
                rg.addColorStop(0.38, `rgba(56, 189, 248, ${(wAlpha * 0.54).toFixed(3)})`);
                rg.addColorStop(0.72, `rgba(99, 102, 241, ${(wAlpha * 0.18).toFixed(3)})`);
                rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
              }

              ctx.save();
              ctx.fillStyle = rg;
              ctx.beginPath();
              ctx.arc(wx, wy, wR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          });
        }

        // 6β. Μονήρη ζεύγη ηλεκτρονίων (3D Lone Pair Lobes, π.χ. στο H₂O και στο NH₃)
        for (const lp of mol3D.lonePairs) {
          const pLp = project3D(lp.x, lp.y, lp.z3d);
          const lpR = 11.5 * pLp.persp;
          ctx.save();
          const lpGrad = ctx.createRadialGradient(
            pLp.px - lpR * 0.25,
            pLp.py - lpR * 0.25,
            lpR * 0.1,
            pLp.px,
            pLp.py,
            lpR
          );
          lpGrad.addColorStop(0, 'rgba(251, 207, 232, 0.55)');
          lpGrad.addColorStop(0.6, 'rgba(244, 114, 182, 0.28)');
          lpGrad.addColorStop(1, 'rgba(244, 114, 182, 0.04)');
          ctx.fillStyle = lpGrad;
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pLp.px, pLp.py, lpR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 2 3D σφαιρίδια ηλεκτρονίων μονήρους ζεύγους
          for (const exOff of [-3.6, 3.6]) {
            const ex = pLp.px + exOff * pLp.persp;
            const ey = pLp.py;
            const er = 2.6 * pLp.persp;
            const eGrad = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.3, 0.2, ex, ey, er);
            eGrad.addColorStop(0, '#ffffff');
            eGrad.addColorStop(0.45, '#f472b6');
            eGrad.addColorStop(1, '#9d174d');
            ctx.fillStyle = eGrad;
            ctx.beginPath();
            ctx.arc(ex, ey, er, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 6γ. Πραγματική 3D Depth-Sorted Σχεδίαση Κυλινδρικών Δεσμών (σε 3D τμήματα από επιφάνεια σε επιφάνεια) & 3D Σφαιριδίων Ατόμων
        type BondCylinderSeg3D = {
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          radiusPx: number;
          isIonic?: boolean;
          colA: string;
          colB: string;
          tMid: number;
        };
        type RenderItem3D =
          | { kind: 'bond-seg'; depth: number; seg: BondCylinderSeg3D }
          | { kind: 'atom'; depth: number; atom: (typeof projAtoms)[0] };

        const items3D: RenderItem3D[] = [];

        for (const b of mol3D.bonds) {
          const a1 = projAtoms[b.fromIdx];
          const a2 = projAtoms[b.toIdx];
          if (!a1 || !a2) continue;

          const dx3 = a2.x - a1.x;
          const dy3 = a2.y - a1.y;
          const dz3 = a2.z3d - a1.z3d;
          const dist3 = Math.max(0.001, Math.hypot(dx3, dy3, dz3));
          const ux = dx3 / dist3;
          const uy = dy3 / dist3;
          const uz = dz3 / dist3;

          // Το βάθος του δεσμού ορίζεται ακριβώς πίσω από το πιο απομακρυσμένο εκ των 2 συνδεδεμένων ατόμων:
          // min(a1.depth, a2.depth) - 0.001. Έτσι:
          // 1) Κανένας δεσμός δεν ζωγραφίζεται ΠΟΤΕ πάνω από τις σφαίρες των 2 άκρων του (ούτε καλύπτει τα σύμβολα C, O, N, H).
          // 2) Οι μπροστινοί δεσμοί & σφαίρες καλύπτουν ρεαλιστικά τους πίσω δεσμούς & τις πίσω σφαίρες!
          const baseBondDepth = Math.min(a1.depth, a2.depth) - 0.001;
          const startInset = Math.min(dist3 * 0.25, a1.r3D * 0.45);
          const endInset = Math.min(dist3 * 0.25, a2.r3D * 0.45);
          const sx1 = a1.x + ux * startInset;
          const sy1 = a1.y + uy * startInset;
          const sz1 = a1.z3d + uz * startInset;
          const sx2 = a2.x - ux * endInset;
          const sy2 = a2.y - uy * endInset;
          const sz2 = a2.z3d - uz * endInset;

          // Υπολογισμός 3D κάθετου διανύσματος για διπλούς/τριπλούς δεσμούς ώστε να περιστρέφονται ρεαλιστικά στον 3D χώρο
          let px3 = -uy;
          let py3 = ux;
          let pz3 = 0;
          let pLen = Math.hypot(px3, py3, pz3);
          if (pLen < 0.01) {
            px3 = 0;
            py3 = -uz;
            pz3 = uy;
            pLen = Math.max(0.001, Math.hypot(px3, py3, pz3));
          }
          px3 /= pLen;
          py3 /= pLen;
          pz3 /= pLen;
          // Δεύτερο 3D κάθετο διάνυσμα (cross product u x p) για 3D όγκο στους πολλαπλούς δεσμούς
          const qx3 = uy * pz3 - uz * py3;
          const qy3 = uz * px3 - ux * pz3;
          const qz3 = ux * py3 - uy * px3;

          const offsets3D: { ox: number; oy: number; oz: number; radBase: number }[] =
            b.order === 2
              ? [
                  { ox: (px3 * 0.85 + qx3 * 0.52) * 0.088, oy: (py3 * 0.85 + qy3 * 0.52) * 0.088, oz: (pz3 * 0.85 + qz3 * 0.52) * 0.088, radBase: 3.1 },
                  { ox: -(px3 * 0.85 + qx3 * 0.52) * 0.088, oy: -(py3 * 0.85 + qy3 * 0.52) * 0.088, oz: -(pz3 * 0.85 + qz3 * 0.52) * 0.088, radBase: 3.1 },
                ]
              : b.order === 3
              ? [
                  { ox: 0, oy: 0, oz: 0, radBase: 2.5 },
                  { ox: (px3 * 0.82 + qx3 * 0.55) * 0.105, oy: (py3 * 0.82 + qy3 * 0.55) * 0.105, oz: (pz3 * 0.82 + qz3 * 0.55) * 0.105, radBase: 2.3 },
                  { ox: -(px3 * 0.82 + qx3 * 0.55) * 0.105, oy: -(py3 * 0.82 + qy3 * 0.55) * 0.105, oz: -(pz3 * 0.82 + qz3 * 0.55) * 0.105, radBase: 2.3 },
                ]
              : [{ ox: 0, oy: 0, oz: 0, radBase: 4.4 }];

          const numSegs = b.isIonic ? 1 : 2;
          for (const off of offsets3D) {
            const pMidOff = project3D(
              (sx1 + sx2) * 0.5 + off.ox,
              (sy1 + sy2) * 0.5 + off.oy,
              (sz1 + sz2) * 0.5 + off.oz
            );
            const pMidCenter = project3D((sx1 + sx2) * 0.5, (sy1 + sy2) * 0.5, (sz1 + sz2) * 0.5);
            const cylDepthBias = (pMidOff.depth - pMidCenter.depth) * 0.01;

            for (let sIdx = 0; sIdx < numSegs; sIdx++) {
              const t0 = sIdx / numSegs;
              const t1 = (sIdx + 1) / numSegs;
              const t0Pad = sIdx === 0 ? t0 : t0 - 0.03;
              const t1Pad = sIdx === numSegs - 1 ? t1 : t1 + 0.03;

              const pStart = project3D(
                sx1 + (sx2 - sx1) * t0Pad + off.ox,
                sy1 + (sy2 - sy1) * t0Pad + off.oy,
                sz1 + (sz2 - sz1) * t0Pad + off.oz
              );
              const pEnd = project3D(
                sx1 + (sx2 - sx1) * t1Pad + off.ox,
                sy1 + (sy2 - sy1) * t1Pad + off.oy,
                sz1 + (sz2 - sz1) * t1Pad + off.oz
              );
              const midPersp = (pStart.persp + pEnd.persp) * 0.5;

              items3D.push({
                kind: 'bond-seg',
                depth: baseBondDepth + cylDepthBias,
                seg: {
                  x1: pStart.px,
                  y1: pStart.py,
                  x2: pEnd.px,
                  y2: pEnd.py,
                  radiusPx: off.radBase * midPersp,
                  isIonic: b.isIonic,
                  colA: a1.color,
                  colB: a2.color,
                  tMid: (t0 + t1) * 0.5,
                },
              });
            }
          }
        }

        for (const pa of projAtoms) {
          items3D.push({ kind: 'atom', depth: pa.depth, atom: pa });
        }
        items3D.sort((i1, i2) => i1.depth - i2.depth);

        for (const item of items3D) {
          if (item.kind === 'bond-seg') {
            const seg = item.seg;
            const dx = seg.x2 - seg.x1;
            const dy = seg.y2 - seg.y1;
            const len = Math.hypot(dx, dy);
            if (len < 0.4) continue;

            ctx.save();
            if (seg.isIonic) {
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 3;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            } else {
              // Πραγματικός 3D φωτισμένος κύλινδρος (με κάθετο μεταλλικό/γυαλιστερό gradient + διχρωμία ατόμων όπως στα 3D μοριακά μοντέλα)
              const nx = -dy / len;
              const ny = dx / len;
              const r = seg.radiusPx;
              const midX = (seg.x1 + seg.x2) * 0.5;
              const midY = (seg.y1 + seg.y2) * 0.5;
              const baseTint = seg.tMid < 0.5 ? seg.colA : seg.colB;

              const cylGrad = ctx.createLinearGradient(
                midX - nx * r,
                midY - ny * r,
                midX + nx * r,
                midY + ny * r
              );
              cylGrad.addColorStop(0, '#0f172a');
              cylGrad.addColorStop(0.2, shadeHexColor(baseTint, -0.25));
              cylGrad.addColorStop(0.42, '#f8fafc'); // 3D Specular ridge κατά μήκος του κυλίνδρου
              cylGrad.addColorStop(0.72, shadeHexColor(baseTint, 0.15));
              cylGrad.addColorStop(1, '#020617');

              ctx.strokeStyle = cylGrad;
              ctx.lineWidth = r * 2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }
            ctx.restore();
          } else {
            const pa = item.atom;
            ctx.save();

            // 1. 3D Drop Shadow / Ambient Occlusion πίσω και κάτω από τη σφαίρα (zero-blur concentric AO)
            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
            ctx.beginPath();
            ctx.arc(pa.px + pa.rPx * 0.14, pa.py + pa.rPx * 0.22, pa.rPx * 1.04, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
            ctx.beginPath();
            ctx.arc(pa.px + pa.rPx * 0.10, pa.py + pa.rPx * 0.16, pa.rPx * 0.94, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // 2. Κύριο 3D Phong/PBR Radial Gradient Σφαίρας (χωρίς επίπεδο 2D περίγραμμα!)
            const lightX = pa.px - pa.rPx * 0.36;
            const lightY = pa.py - pa.rPx * 0.38;
            const sphereGrad = ctx.createRadialGradient(
              lightX,
              lightY,
              pa.rPx * 0.05,
              pa.px + pa.rPx * 0.08,
              pa.py + pa.rPx * 0.08,
              pa.rPx * 1.02
            );
            sphereGrad.addColorStop(0, '#ffffff');
            sphereGrad.addColorStop(0.16, shadeHexColor(pa.color, 0.48));
            sphereGrad.addColorStop(0.46, pa.color);
            sphereGrad.addColorStop(0.78, shadeHexColor(pa.color, -0.45));
            sphereGrad.addColorStop(0.93, '#020617');
            // Απαλό 3D Fresnel Rim Light στο πίσω χείλος της σφαίρας για 3D διαχωρισμό από το φόντο
            sphereGrad.addColorStop(
              1,
              pa.partialCharge < 0
                ? 'rgba(251, 113, 133, 0.55)'
                : 'rgba(125, 211, 252, 0.55)'
            );

            ctx.beginPath();
            ctx.arc(pa.px, pa.py, pa.rPx, 0, Math.PI * 2);
            ctx.fillStyle = sphereGrad;
            ctx.fill();

            // 3. Περιστρεφόμενοι 3D Μεσημβρινοί / Ισημερινός πάνω στην επιφάνεια της σφαίρας
            // ώστε η 3D σφαιρικότητα και η ιδιοπεριστροφή να φαίνονται ξεκάθαρα σε κάθε γωνία!
            ctx.save();
            ctx.beginPath();
            ctx.arc(pa.px, pa.py, pa.rPx * 0.985, 0, Math.PI * 2);
            ctx.clip();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
            ctx.lineWidth = 1.25;
            // 3D Ισημερινός (κέκλιμένος σύμφωνα με το pitch)
            const eqRy = Math.max(1.5, Math.abs(Math.sin(pitch)) * pa.rPx * 0.92);
            ctx.beginPath();
            ctx.ellipse(
              pa.px,
              pa.py,
              pa.rPx * 0.96,
              eqRy,
              0,
              sinP >= 0 ? 0 : Math.PI,
              sinP >= 0 ? Math.PI : Math.PI * 2
            );
            ctx.stroke();

            // 3D Μεσημβρινός (περιστρεφόμενος σύμφωνα με το yaw)
            const merRx = Math.max(1.5, Math.abs(Math.sin(yaw)) * pa.rPx * 0.92);
            ctx.beginPath();
            ctx.ellipse(
              pa.px,
              pa.py,
              merRx,
              pa.rPx * 0.96,
              0,
              cosY >= 0 ? -Math.PI / 2 : Math.PI / 2,
              cosY >= 0 ? Math.PI / 2 : (Math.PI * 3) / 2
            );
            ctx.stroke();

            // 4. Γυαλιστερή 3D Specular Αντανάκλαση (Billiard-ball gloss highlight)
            ctx.save();
            ctx.translate(pa.px - pa.rPx * 0.34, pa.py - pa.rPx * 0.34);
            ctx.rotate(-Math.PI / 4);
            const specGrad = ctx.createRadialGradient(0, 0, 0.2, 0, 0, pa.rPx * 0.32);
            specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
            specGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
            specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = specGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, pa.rPx * 0.30, pa.rPx * 0.17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();

            // 5. Σύμβολο Στοιχείου πάνω στην 3D σφαίρα με crisp σκιά βάθους (zero shadowBlur)
            ctx.save();
            ctx.font = `bold ${Math.round(Math.max(11, pa.rPx * 0.60))}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
            ctx.fillText(pa.symbol, pa.px, pa.py + 1.2);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(pa.symbol, pa.px, pa.py - 0.5);
            ctx.restore();

            // 6. Ένδειξη μερικού φορτίου (δ⁻ / δ⁺) κάτω από τη σφαίρα
            if (showCloud && pa.chargeLabel) {
              ctx.font = 'bold 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
              ctx.fillStyle = pa.partialCharge < 0 ? '#b91c1c' : '#0369a1';
              ctx.textAlign = 'center';
              ctx.fillText(pa.chargeLabel, pa.px, pa.py + pa.rPx + 11);
            }
            ctx.restore();
          }
        }

        // 6δ. Υπόμνημα (Legend) Κατανομής Φορτίου (Μόνο δ⁻ και δ⁺, χωρίς γωνίες, χ, ή μ)
        const legX = boxX + boxW - 146;
        const legY = boxY + 62;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 253, 247, 0.72)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(legX, legY, 134, 68, 10);
        ctx.fill();
        ctx.stroke();

        ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'left';
        ctx.fillText(tc('Κατανομή Φορτίου:', 'Charge Distribution:'), legX + 8, legY + 16);

        // Κόκκινο δ⁻
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(legX + 14, legY + 34, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#991b1b';
        ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(tc('δ⁻ Πυκνό νέφος e⁻', 'δ⁻ Dense e⁻ cloud'), legX + 24, legY + 34);

        // Μπλε δ⁺
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(legX + 14, legY + 52, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#075985';
        ctx.fillText(tc('δ⁺ Έλλειμμα e⁻', 'δ⁺ e⁻ deficit'), legX + 24, legY + 52);
        ctx.restore();

        // Κάτω μπάρα: ΜΟΝΟ αν είναι Ισχυρά Πολικό Μόριο / Μη Πολικό Μόριο / Πολικό Μόριο (χωρίς μ, γωνίες ή VSEPR)
        ctx.save();
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.fillText(tCanvasDict(mol3D.polarityLabel), boxX + boxW / 2, boxY + boxH - 14);
        ctx.restore();
      }
    }

    atomOverlayHitRef.current = {
      simId: pageAtomSims[pageAtomSims.length - 1]?.id || '',
      nuclei: nucleiHit,
      electrons: electronsHit,
      resizeHandles: resizeHandlesHit,
      mol3DBoxes: mol3DBoxesHit,
      reactionCards: reactionCardsHit,
      buttons: atomButtonsHit,
    };
  } else {
    atomOverlayHitRef.current = null;
  }
}
