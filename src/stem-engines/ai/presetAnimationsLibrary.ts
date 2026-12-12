import {
  buildSandboxedAnimationHtml,
  type GeneratedAiAnimation,
} from './aiAnimationGenerator';

/**
 * Builds an instant (0-token, <5ms) ExplainBoards-style interactive animation for known
 * STEM preset variants (springs, pendulum, boiling/melting beaker, Ohm circuit, orbit, inclined plane).
 * Uses the exact same transparent Warm Studio + Crystal Liquid Glass sandboxed shell so it works
 * identically on the editor page AND in Student Live PDF mode!
 */
export function buildPresetAnimationForVariant(
  variantId: string,
  locale: 'el' | 'en'
): GeneratedAiAnimation | null {
  const isEl = locale === 'el';

  if (variantId === 'vertical-spring') {
    const title = isEl ? 'Κατακόρυφο Ελατήριο' : 'Vertical Spring';
    const subtitle = isEl
      ? 'Απλή αρμονική ταλάντωση μάζας σε κατακόρυφο ελατήριο γύρω από τη θέση ισορροπίας (Θ.Ι.).'
      : 'Simple harmonic oscillation of a mass on a vertical spring around equilibrium.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'k', label: isEl ? 'Σταθερά k' : 'Spring k', min: 10, max: 80, step: 5, value: 35, unit: 'N/m' },
        { id: 'm', label: isEl ? 'Μάζα m' : 'Mass m', min: 1, max: 10, step: 1, value: 3, unit: 'kg' },
      ],
      drawCode: `
        const k = params.k || 35, m = params.m || 3;
        const omega = Math.sqrt(k / m);
        const cx = W * 0.30, topY = 20, yEq = H * 0.48;
        const amp = Math.min(48, H * 0.19);
        const disp = Math.sin(omega * t) * amp;
        const massY = yEq + disp;

        // Ceiling support
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - 44, topY - 7, 88, 7);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
        for (let hx = cx - 40; hx <= cx + 40; hx += 10) {
          ctx.beginPath(); ctx.moveTo(hx, topY - 7); ctx.lineTo(hx + 6, topY - 14); ctx.stroke();
        }

        // Equilibrium dashed line
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(cx - 56, yEq); ctx.lineTo(cx + 58, yEq); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#64748b'; ctx.font = '600 11px sans-serif';
        ctx.fillText('${isEl ? 'Θ.Ι.' : 'Eq.'}', cx + 62, yEq + 4);

        // Helical spring
        const sTop = topY, sBot = massY - 20;
        const coils = 9, lead = 12, usable = Math.max(18, (sBot - sTop) - lead * 2);
        ctx.beginPath(); ctx.moveTo(cx, sTop); ctx.lineTo(cx, sTop + lead);
        for (let i = 1; i <= coils * 2; i++) {
          const py = sTop + lead + (usable * (i - 0.5)) / (coils * 2);
          ctx.lineTo(cx + (i % 2 === 0 ? 11 : -11), py);
        }
        ctx.lineTo(cx, sBot - lead); ctx.lineTo(cx, sBot);
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();

        // Mass block
        ctx.fillStyle = '#dbeafe'; ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(cx - 24, massY - 20, 48, 40, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b2a4a'; ctx.textAlign = 'center'; ctx.font = '600 11.5px sans-serif';
        ctx.fillText(m + ' kg', cx, massY + 4);
        ctx.textAlign = 'left';

        // Live y(t) wave plot on right
        const gx = W * 0.52, gy = yEq, gw = W * 0.42;
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(gx, gy - amp - 18); ctx.lineTo(gx, gy + amp + 18);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i <= 110; i++) {
          const px = gx + (i / 110) * gw;
          const pt = t - ((110 - i) / 42);
          const py = gy + Math.sin(omega * pt) * amp;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.3; ctx.stroke();
        ctx.fillStyle = '#2563eb';
        ctx.beginPath(); ctx.arc(gx + gw, gy + disp, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1b2a4a'; ctx.font = '600 11px sans-serif';
        ctx.fillText('y(t)', gx + 6, gy - amp - 10);
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  if (variantId === 'horizontal-spring') {
    const title = isEl ? 'Οριζόντιο Ελατήριο' : 'Horizontal Spring';
    const subtitle = isEl
      ? 'Οριζόντια ταλάντωση χωρίς τριβή: η δύναμη επαναφοράς F = -kx δείχνει πάντα προς τη Θ.Ι.'
      : 'Frictionless horizontal oscillation: restoring force F = -kx always points toward equilibrium.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'k', label: isEl ? 'Σταθερά k' : 'Spring k', min: 10, max: 80, step: 5, value: 35, unit: 'N/m' },
        { id: 'm', label: isEl ? 'Μάζα m' : 'Mass m', min: 1, max: 10, step: 1, value: 3, unit: 'kg' },
      ],
      drawCode: `
        const k = params.k || 35, m = params.m || 3;
        const omega = Math.sqrt(k / m);
        const wallX = 46, floorY = H * 0.68, xEq = W * 0.52;
        const amp = Math.min(90, W * 0.22);
        const disp = Math.sin(omega * t) * amp;
        const massX = xEq + disp;

        // Wall & frictionless surface
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(wallX, floorY - 82); ctx.lineTo(wallX, floorY); ctx.lineTo(W - 34, floorY); ctx.stroke();

        // Equilibrium dashed line
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(xEq, floorY - 86); ctx.lineTo(xEq, floorY + 14); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#64748b'; ctx.textAlign = 'center'; ctx.font = '600 11px sans-serif';
        ctx.fillText('${isEl ? 'Θ.Ι.' : 'Eq.'}', xEq, floorY + 26);

        // Horizontal spring
        const sY = floorY - 24, sEnd = massX - 26;
        const coils = 10, lead = 12, usable = Math.max(20, (sEnd - wallX) - lead * 2);
        ctx.beginPath(); ctx.moveTo(wallX, sY); ctx.lineTo(wallX + lead, sY);
        for (let i = 1; i <= coils * 2; i++) {
          const px = wallX + lead + (usable * (i - 0.5)) / (coils * 2);
          ctx.lineTo(px, sY + (i % 2 === 0 ? 11 : -11));
        }
        ctx.lineTo(sEnd - lead, sY); ctx.lineTo(sEnd, sY);
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();

        // Mass block
        ctx.fillStyle = '#fed7aa'; ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(massX - 26, floorY - 48, 52, 46, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b2a4a'; ctx.font = '600 11.5px sans-serif';
        ctx.fillText(m + ' kg', massX, floorY - 21);

        // Restoring force arrow F
        if (Math.abs(disp) > 8) {
          const fLen = -disp * 0.62;
          const fy = floorY - 64;
          ctx.strokeStyle = '#dc2626'; ctx.fillStyle = '#dc2626'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(massX, fy); ctx.lineTo(massX + fLen, fy); ctx.stroke();
          const dir = Math.sign(fLen);
          ctx.beginPath();
          ctx.moveTo(massX + fLen, fy);
          ctx.lineTo(massX + fLen - dir * 8, fy - 4.5);
          ctx.lineTo(massX + fLen - dir * 8, fy + 4.5);
          ctx.closePath(); ctx.fill();
          ctx.font = '600 11px sans-serif';
          ctx.fillText('F', massX + fLen * 0.5, fy - 8);
        }
        ctx.textAlign = 'left';
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  if (variantId === 'simple-pendulum') {
    const title = isEl ? 'Απλό Εκκρεμές' : 'Simple Pendulum';
    const subtitle = isEl
      ? 'Η περίοδος Τ εξαρτάται από το μήκος L του νήματος και τη βαρύτητα g, όχι από τη μάζα.'
      : 'Period T depends on string length L and gravity g, independent of bob mass.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'L', label: isEl ? 'Μήκος L' : 'Length L', min: 70, max: 165, step: 5, value: 125, unit: 'cm' },
        { id: 'deg', label: isEl ? 'Γωνία θ₀' : 'Angle θ₀', min: 10, max: 45, step: 5, value: 28, unit: '°' },
      ],
      drawCode: `
        const L = params.L || 125, deg = params.deg || 28;
        const theta0 = (deg * Math.PI) / 180;
        const omega = Math.sqrt(980 / L);
        const theta = theta0 * Math.cos(omega * t);
        const px = W * 0.5, py = 24;
        const r = Math.min(L * 1.05, H - 94);
        const bx = px + Math.sin(theta) * r;
        const by = py + Math.cos(theta) * r;

        // Support bar
        ctx.fillStyle = '#334155'; ctx.fillRect(px - 44, py - 7, 88, 7);

        // Vertical reference & arc path
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + r + 14); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, r, Math.PI / 2 - theta0, Math.PI / 2 + theta0); ctx.stroke();
        ctx.restore();

        // String & Bob
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(bx, by, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  if (variantId === 'boiling' || variantId === 'melting' || variantId === 'thermal-eq') {
    const isMelt = variantId === 'melting';
    const title = isMelt
      ? isEl ? 'Τήξη & Πήξη Πάγου' : 'Melting & Freezing'
      : isEl ? 'Βρασμός Νερού' : 'Water Boiling';
    const subtitle = isMelt
      ? isEl
        ? 'Στους 0°C ο πάγος μετατρέπεται σε υγρό νερό (τήξη) με σταθερή θερμοκρασία.'
        : 'At 0°C ice transitions to liquid water (melting) at constant temperature.'
      : isEl
      ? 'Κατά τον βρασμό (100°C) σχηματίζονται φυσαλίδες σε όλη τη μάζα του νερού και ατμός.'
      : 'During boiling (100°C), vapor bubbles form throughout the liquid and escape as steam.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'heat', label: isEl ? 'Θέρμανση' : 'Heat', min: 1, max: 5, step: 1, value: 4, unit: '' },
      ],
      initCode: `
        state.temp = ${isMelt ? -6 : 28};
        state.bubbles = Array.from({ length: 22 }, () => ({
          x: Math.random(), y: Math.random(), r: 2.5 + Math.random() * 4.5, v: 0.25 + Math.random() * 0.45
        }));
        state.steams = Array.from({ length: 12 }, (_, i) => ({
          x: 0.2 + (i % 6) * 0.12, y: Math.random(), phase: Math.random() * 6.28
        }));
      `,
      drawCode: `
        const heat = params.heat || 3;
        const targetTemp = ${isMelt ? '-8 + heat * 8' : '25 + heat * 19'};
        state.temp += (targetTemp - state.temp) * Math.min(1, dt * 0.85);
        const temp = Math.max(-10, Math.min(100, state.temp));

        const cx = W * 0.44;
        const bw = 136, bh = 132;
        const bx = cx - bw / 2, by = H * 0.24;

        // Tripod stand
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx - 16, by + bh + 4); ctx.lineTo(bx + bw + 16, by + bh + 4);
        ctx.moveTo(bx - 8, by + bh + 4); ctx.lineTo(bx - 22, by + bh + 48);
        ctx.moveTo(bx + bw + 8, by + bh + 4); ctx.lineTo(bx + bw + 22, by + bh + 48);
        ctx.stroke();

        // Bunsen flame (scales with heat)
        if (heat >= 2) {
          const fh = 12 + heat * 5 + Math.sin(t * 14) * 2.5;
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(cx - 11, by + bh + 44);
          ctx.quadraticCurveTo(cx, by + bh + 44 - fh * 1.4, cx + 11, by + bh + 44);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(cx - 5, by + bh + 44);
          ctx.quadraticCurveTo(cx, by + bh + 44 - fh * 0.85, cx + 5, by + bh + 44);
          ctx.closePath(); ctx.fill();
        }

        // Liquid fill inside ExplainBoards glass beaker
        const liqTop = by + 38;
        ctx.fillStyle = 'rgba(147, 197, 253, 0.58)';
        ctx.beginPath();
        ctx.roundRect(bx + 3, liqTop, bw - 6, by + bh - liqTop - 3, [0, 0, 8, 8]);
        ctx.fill();

        // Floating ice cubes if melting mode and temp < 14
        if (${isMelt ? 'true' : 'false'} && temp < 16) {
          const iceScale = Math.max(0.15, Math.min(1, (16 - temp) / 18));
          ctx.fillStyle = 'rgba(224, 242, 254, 0.92)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
          for (let i = 0; i < 3; i++) {
            const ix = bx + 20 + i * 36;
            const iy = liqTop - 4 + Math.sin(t * 2.2 + i) * 2;
            const sz = 24 * iceScale;
            ctx.beginPath(); ctx.roundRect(ix, iy, sz, sz, 4); ctx.fill(); ctx.stroke();
          }
        }

        // Boiling bubbles inside beaker
        if (temp > 55) {
          const intensity = Math.min(1, (temp - 55) / 45);
          ctx.strokeStyle = '#1d4ed8'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
          state.bubbles.forEach((b, idx) => {
            if (idx > state.bubbles.length * intensity) return;
            b.y -= dt * b.v * (0.6 + intensity * 1.4);
            if (b.y < 0) { b.y = 1; b.x = Math.random(); }
            const px = bx + 14 + b.x * (bw - 28);
            const py = liqTop + 8 + b.y * (by + bh - liqTop - 16);
            ctx.beginPath(); ctx.arc(px, py, b.r * (0.6 + intensity * 0.5), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
        }

        // Rising steam wisps when hot
        if (temp > 68) {
          const alpha = Math.min(0.65, (temp - 68) / 45);
          ctx.strokeStyle = 'rgba(100, 116, 139, ' + alpha.toFixed(2) + ')'; ctx.lineWidth = 2;
          state.steams.forEach(s => {
            s.y -= dt * 0.35;
            if (s.y < 0) s.y = 1;
            const sx = bx + s.x * bw + Math.sin(t * 4 + s.phase) * 6;
            const sy = by - 36 + s.y * 44;
            ctx.beginPath(); ctx.moveTo(sx, sy + 10); ctx.quadraticCurveTo(sx + 4, sy + 5, sx, sy); ctx.stroke();
          });
        }

        // Beaker outline & graduation ticks
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx - 5, by); ctx.lineTo(bx, by + 6); ctx.lineTo(bx, by + bh - 8);
        ctx.quadraticCurveTo(bx, by + bh, bx + 8, by + bh);
        ctx.lineTo(bx + bw - 8, by + bh);
        ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw, by + bh - 8);
        ctx.lineTo(bx + bw, by);
        ctx.stroke();
        ctx.lineWidth = 1.2;
        for (let ty = by + 26; ty < by + bh - 14; ty += 20) {
          ctx.beginPath(); ctx.moveTo(bx + 2, ty); ctx.lineTo(bx + 14, ty); ctx.stroke();
        }

        // Glass thermometer on right
        const tx = cx + bw * 0.85, ty0 = by + 4, th = bh;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(tx - 6, ty0, 12, th - 14, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(tx, ty0 + th - 10, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const frac = Math.max(0.05, Math.min(1, (temp + 10) / 110));
        const mh = frac * (th - 24);
        ctx.fillRect(tx - 3, ty0 + th - 16 - mh, 6, mh + 6);
        ctx.fillStyle = '#1b2a4a'; ctx.font = '600 11.5px sans-serif';
        ctx.fillText(Math.round(temp) + '°C', tx + 16, ty0 + th - 12 - mh);
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  if (variantId === 'ohm-simple' || variantId === 'series' || variantId === 'parallel') {
    const title = isEl ? 'Ηλεκτρικό Κύκλωμα (Νόμος Ohm)' : "Electric Circuit (Ohm's Law)";
    const subtitle = isEl
      ? 'Η ένταση ρεύματος Ι = V / R αυξάνεται με την τάση και μειώνεται με την αντίσταση.'
      : 'Electric current I = V / R increases with voltage and decreases with resistance.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'V', label: isEl ? 'Τάση V' : 'Voltage V', min: 2, max: 12, step: 1, value: 6, unit: 'V' },
        { id: 'R', label: isEl ? 'Αντίσταση R' : 'Resist. R', min: 2, max: 20, step: 2, value: 6, unit: 'Ω' },
      ],
      initCode: `state.phase = 0;`,
      drawCode: `
        const V = params.V || 6, R = params.R || 6;
        const I = V / R;
        state.phase = (state.phase + dt * I * 0.22) % 1;
        const x0 = W * 0.16, x1 = W * 0.84, y0 = H * 0.22, y1 = H * 0.72;

        // Wire loop
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.6;
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);

        // Battery on left edge
        const my = (y0 + y1) / 2;
        ctx.clearRect(x0 - 16, my - 12, 32, 24);
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0 - 14, my - 6); ctx.lineTo(x0 + 14, my - 6); ctx.stroke();
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(x0 - 8, my + 6); ctx.lineTo(x0 + 8, my + 6); ctx.stroke();
        ctx.fillStyle = '#dc2626'; ctx.font = '600 11px sans-serif'; ctx.fillText('+', x0 - 24, my - 4);
        ctx.fillStyle = '#1b2a4a'; ctx.fillText(V + 'V', x0 + 18, my + 4);

        // Zigzag resistor on top edge
        const mx = (x0 + x1) / 2;
        ctx.clearRect(mx - 34, y0 - 12, 68, 24);
        ctx.beginPath(); ctx.moveTo(mx - 34, y0);
        for (let i = 0; i < 6; i++) {
          ctx.lineTo(mx - 28 + i * 11, y0 + (i % 2 === 0 ? -9 : 9));
        }
        ctx.lineTo(mx + 34, y0);
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#1b2a4a'; ctx.textAlign = 'center'; ctx.fillText(R + ' Ω', mx, y0 - 14);

        // Glowing bulb on right edge
        const glow = Math.min(1, I / 2.2);
        if (glow > 0.05) {
          const grad = ctx.createRadialGradient(x1, my, 4, x1, my, 18 + glow * 26);
          grad.addColorStop(0, 'rgba(250, 204, 21, ' + (0.75 * glow).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(x1, my, 18 + glow * 26, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = glow > 0.15 ? '#fef08a' : '#f1f5f9';
        ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x1, my, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 - 7, my - 7); ctx.lineTo(x1 + 7, my + 7);
        ctx.moveTo(x1 + 7, my - 7); ctx.lineTo(x1 - 7, my + 7); ctx.stroke();

        // Moving charge dots along perimeter
        const w = x1 - x0, h = y1 - y0, per = 2 * (w + h);
        ctx.fillStyle = '#2563eb';
        for (let i = 0; i < 14; i++) {
          const d = ((i / 14 + state.phase) % 1) * per;
          let px = x0, py = y0;
          if (d < w) { px = x0 + d; py = y0; }
          else if (d < w + h) { px = x1; py = y0 + (d - w); }
          else if (d < 2 * w + h) { px = x1 - (d - w - h); py = y1; }
          else { px = x0; py = y1 - (d - 2 * w - h); }
          ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#2563eb'; ctx.fillText('I = ' + I.toFixed(2) + ' A', mx, y1 - 12);
        ctx.textAlign = 'left';
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  if (variantId === 'circular-orbit' || variantId === 'elliptical-orbit') {
    const isEll = variantId === 'elliptical-orbit';
    const title = isEll
      ? isEl ? 'Ελλειπτική Τροχιά (Κέπλερ)' : 'Elliptical Orbit (Kepler)'
      : isEl ? 'Κυκλική Τροχιά Δορυφόρου' : 'Circular Satellite Orbit';
    const subtitle = isEl
      ? 'Η βαρυτική έλξη λειτουργεί ως κεντρομόλος δύναμη διατηρώντας το σώμα σε τροχιά.'
      : 'Gravitational attraction acts as the centripetal force keeping the body in orbit.';
    const plan = {
      title,
      subtitle,
      controls: [
        { id: 'spd', label: isEl ? 'Ταχύτητα' : 'Speed', min: 1, max: 5, step: 1, value: 3, unit: '×' },
        { id: 'rad', label: isEl ? 'Ακτίνα' : 'Radius', min: 55, max: 115, step: 5, value: 85, unit: '' },
      ],
      drawCode: `
        const spd = params.spd || 3, rad = Math.min(params.rad || 85, H * 0.38);
        const cx = W * 0.5, cy = H * 0.46;
        const rx = rad * ${isEll ? '1.35' : '1.0'}, ry = rad * ${isEll ? '0.82' : '1.0'};
        const ang = -t * (0.7 + spd * 0.45);
        const sx = cx + Math.cos(ang) * rx;
        const sy = cy + Math.sin(ang) * ry;

        // Orbit path
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();

        // Central star/planet
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx - (${isEll ? 'rx * 0.25' : '0'}), cy, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Gravity vector toward center
        const gx = cx - (${isEll ? 'rx * 0.25' : '0'}) - sx, gy = cy - sy;
        const gl = Math.max(1, Math.hypot(gx, gy));
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (gx / gl) * 32, sy + (gy / gl) * 32); ctx.stroke();

        // Satellite
        ctx.fillStyle = '#3b82f6'; ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      `,
    };
    return { title, subtitle, htmlDoc: buildSandboxedAnimationHtml(plan, title, locale), modelUsed: 'preset-native' };
  }

  return null;
}
