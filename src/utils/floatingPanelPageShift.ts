/**
 * Computes an automatic horizontal resting offset (`basePanX`) for the paper viewport
 * when a floating tool panel (Simulation, Shape Library, or Layers) is docked near the
 * left or right edge and horizontal grey margin is available (`scaledW < wsWidth`).
 *
 * - Returns `0` whenever the page already fills/exceeds the viewport width, or when no
 *   floating panel is open.
 * - Never pushes the page outside the viewport (preserves at least 14px margin).
 * - Introduces ZERO horizontal scroll range (`maxPanX` stays 0 when fit-to-width).
 */
export function computeFloatingPanelPageShiftX(wsWidth: number, scaledW: number): number {
  if (typeof document === 'undefined') return 0;
  if (scaledW >= wsWidth - 28 || wsWidth < 680) return 0;

  const panels = document.querySelectorAll<HTMLElement>(
    '[data-popover-panel="simulation"], [data-popover-panel="library"], [data-popover-panel="layers"]'
  );
  if (panels.length === 0) return 0;

  let leftOccupied = 0;
  let rightOccupied = 0;

  for (let i = 0; i < panels.length; i++) {
    const el = panels[i];
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) continue;
    const centerX = rect.left + rect.width * 0.5;
    if (centerX < wsWidth * 0.46) {
      leftOccupied = Math.max(leftOccupied, Math.max(0, rect.right));
    } else if (centerX > wsWidth * 0.54) {
      rightOccupied = Math.max(rightOccupied, Math.max(0, wsWidth - rect.left));
    }
  }

  if (leftOccupied === 0 && rightOccupied === 0) return 0;

  const halfGrey = (wsWidth - scaledW) * 0.5;
  const maxShift = Math.max(0, halfGrey - 14);
  if (maxShift < 4) return 0;

  let rawShift = 0;
  if (leftOccupied > 0 && rightOccupied === 0) {
    // Center in the remaining free area to the right of the left panel, and push at least enough to clear it
    const centerInFree = (leftOccupied - 2) * 0.5;
    const clearPanel = leftOccupied + 14 - halfGrey;
    rawShift = Math.min(maxShift, Math.max(0, Math.max(centerInFree, clearPanel)));
  } else if (rightOccupied > 0 && leftOccupied === 0) {
    // Center in the remaining free area to the left of the right panel, and push at least enough to clear it
    const centerInFree = (rightOccupied - 2) * 0.5;
    const clearPanel = rightOccupied + 14 - halfGrey;
    rawShift = -Math.min(maxShift, Math.max(0, Math.max(centerInFree, clearPanel)));
  } else {
    // Panels on both sides: balance between the two occupied strips
    rawShift = Math.max(-maxShift, Math.min(maxShift, (leftOccupied - rightOccupied) * 0.5));
  }

  return Math.round(rawShift);
}
