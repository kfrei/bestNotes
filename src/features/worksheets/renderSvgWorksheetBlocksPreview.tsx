import React from 'react';
import type { NotePage } from '../../types/note';

/**
 * Pure, lightweight SVG miniature preview of `page.aiAnimations` and `page.worksheetBlocks`
 * rendered inside Library Grid cards, Recently Opened Strip, and Page Thumbnails.
 * Zero canvas allocation, crisp at any Retina DPI.
 */
export function renderSvgWorksheetBlocksPreview(page?: NotePage | null): React.ReactNode {
  if (!page) return null;
  const animations = page.aiAnimations || [];
  const blocks = page.worksheetBlocks || [];
  if (animations.length === 0 && blocks.length === 0) return null;

  return (
    <g>
      {/* ExplainBoards AI / Physics Animation Cards */}
      {animations.slice(0, 6).map((anim) => {
        const x = Math.round(anim.x);
        const y = Math.round(anim.y);
        const w = Math.round(anim.width);
        const h = Math.round(anim.height);
        return (
          <g key={`thumb-anim-${anim.id}`}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={14}
              fill="#fdfbf7"
              fillOpacity={0.96}
              stroke="#c8d6e5"
              strokeWidth={2}
            />
            <rect
              x={x + 12}
              y={y + 12}
              width={Math.max(40, w - 24)}
              height={24}
              rx={6}
              fill="#eef3f8"
            />
            <text
              x={x + 22}
              y={y + 28}
              fontSize={13}
              fontWeight="800"
              fill="#1b2a4a"
            >
              {(anim.title || 'Προσομοίωση').slice(0, 26)}
            </text>
            {/* Miniature spring + sine wave */}
            <path
              d={`M ${x + w * 0.24} ${y + 48} l 0 10 l -10 8 l 20 8 l -20 8 l 20 8 l -10 8 l 0 10`}
              fill="none"
              stroke="#234978"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x={x + w * 0.24 - 18}
              y={y + 106}
              width={36}
              height={26}
              rx={5}
              fill="#eef3f8"
              stroke="#1b2a4a"
              strokeWidth={2}
            />
            <path
              d={`M ${x + w * 0.48} ${y + h * 0.56} Q ${x + w * 0.58} ${y + h * 0.34}, ${x + w * 0.68} ${y + h * 0.56} T ${x + w * 0.88} ${y + h * 0.56}`}
              fill="none"
              stroke="#2563eb"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Digital Worksheet Blocks */}
      {blocks.slice(0, 14).map((b) => {
        const scale = typeof b.scale === 'number' && Number.isFinite(b.scale) ? b.scale : 1;
        const x = Math.round(b.x);
        const y = Math.round(b.y);
        const w = Math.round(b.width * scale);
        const h = Math.round(b.height * scale);

        if (b.kind === 'section-header') {
          const pillW = Math.min(w, Math.max(120, (b.title?.length || 8) * 11 + 36));
          return (
            <g key={`thumb-ws-${b.id}`}>
              <rect x={x} y={y + 8} width={pillW} height={30} rx={8} fill="#1b2a4a" />
              <text
                x={x + 14}
                y={y + 28}
                fontSize={14}
                fontWeight="800"
                fill="#ffffff"
              >
                {(b.title || 'Ενότητα').slice(0, 28)}
              </text>
              <line
                x1={x + pillW + 12}
                y1={y + 23}
                x2={x + w}
                y2={y + 23}
                stroke="#dfd8cb"
                strokeWidth={2}
              />
            </g>
          );
        }

        const titleText = (b.title || '').slice(0, 32);

        return (
          <g key={`thumb-ws-${b.id}`}>
            {/* Card shell */}
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={14}
              fill="#fdfbf7"
              fillOpacity={0.96}
              stroke="#dfd8cb"
              strokeWidth={2}
            />
            {/* Top header bar */}
            <rect
              x={x + 12}
              y={y + 10}
              width={Math.max(40, w - 24)}
              height={22}
              rx={5}
              fill="#eef3f8"
            />
            {titleText && (
              <text
                x={x + 20}
                y={y + 25}
                fontSize={12.5}
                fontWeight="800"
                fill="#1b2a4a"
              >
                {titleText}
              </text>
            )}

            {/* Kind-specific miniature visual */}
            {b.kind === 'youtube-video' && (
              <g>
                <rect
                  x={x + 14}
                  y={y + 38}
                  width={Math.max(40, w - 28)}
                  height={Math.max(48, h - 52)}
                  rx={10}
                  fill="#1b2a4a"
                  fillOpacity={0.86}
                />
                <circle
                  cx={x + w / 2}
                  cy={y + 38 + Math.max(48, h - 52) / 2}
                  r={20}
                  fill="#ffffff"
                  fillOpacity={0.92}
                />
                <polygon
                  points={`${x + w / 2 - 6},${y + 38 + Math.max(48, h - 52) / 2 - 9} ${x + w / 2 + 10},${y + 38 + Math.max(48, h - 52) / 2} ${x + w / 2 - 6},${y + 38 + Math.max(48, h - 52) / 2 + 9}`}
                  fill="#1b2a4a"
                />
              </g>
            )}

            {b.kind === 'data-table' && (
              <g>
                {[0, 1, 2, 3].map((ri) => {
                  const ry = y + 40 + ri * 26;
                  if (ry + 22 > y + h - 8) return null;
                  return (
                    <rect
                      key={ri}
                      x={x + 14}
                      y={ry}
                      width={Math.max(40, w - 28)}
                      height={20}
                      rx={4}
                      fill={ri === 0 ? '#dbe6f2' : '#ffffff'}
                      stroke="#dfd8cb"
                      strokeWidth={1.5}
                    />
                  );
                })}
              </g>
            )}

            {(b.kind === 'graph' || b.kind === 'table-graph') && (
              <g>
                <line
                  x1={x + 32}
                  y1={y + 44}
                  x2={x + 32}
                  y2={y + h - 20}
                  stroke="#1b2a4a"
                  strokeWidth={2.5}
                />
                <line
                  x1={x + 32}
                  y1={y + h - 20}
                  x2={x + w - 20}
                  y2={y + h - 20}
                  stroke="#1b2a4a"
                  strokeWidth={2.5}
                />
                <polyline
                  points={`${x + 48},${y + h - 34} ${x + w * 0.45},${y + h * 0.62} ${x + w * 0.68},${y + h * 0.44} ${x + w - 34},${y + 54}`}
                  fill="none"
                  stroke="#234978"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <circle cx={x + w * 0.45} cy={y + h * 0.62} r={5} fill="#1b2a4a" />
                <circle cx={x + w * 0.68} cy={y + h * 0.44} r={5} fill="#1b2a4a" />
              </g>
            )}

            {b.kind === 'hypothesis-puzzle' && (
              <g>
                {[0, 1, 2, 3].map((pi) => {
                  const pw = Math.max(40, (w - 50) / 4);
                  return (
                    <rect
                      key={pi}
                      x={x + 14 + pi * (pw + 7)}
                      y={y + 44}
                      width={pw}
                      height={28}
                      rx={6}
                      fill={pi % 2 === 0 ? '#1b2a4a' : '#dbe6f2'}
                    />
                  );
                })}
                {[0, 1, 2].map((pi) => {
                  const pw = Math.max(50, (w - 46) / 3);
                  const ry = y + 84;
                  if (ry + 24 > y + h - 8) return null;
                  return (
                    <rect
                      key={pi}
                      x={x + 14 + pi * (pw + 8)}
                      y={ry}
                      width={pw}
                      height={22}
                      rx={6}
                      fill="#f3efe6"
                      stroke="#cfc5b4"
                      strokeWidth={1.5}
                    />
                  );
                })}
              </g>
            )}

            {b.kind === 'variable-control' && (
              <g>
                {[0, 1, 2].map((ri) => {
                  const ry = y + 42 + ri * 34;
                  const lw = Math.max(80, w * 0.56);
                  if (ry + 26 > y + h - 10) return null;
                  return (
                    <g key={ri}>
                      <rect
                        x={x + 14}
                        y={ry}
                        width={lw}
                        height={26}
                        rx={6}
                        fill={ri === 0 ? '#fffbeb' : '#ffffff'}
                        stroke={ri === 0 ? '#f59e0b' : '#dfd8cb'}
                        strokeWidth={1.2}
                      />
                      <line
                        x1={x + 24}
                        y1={ry + 18}
                        x2={x + lw}
                        y2={ry + 18}
                        stroke={ri === 0 ? '#f59e0b' : '#cbd5e1'}
                        strokeWidth={2}
                      />
                      <circle
                        cx={x + 24 + lw * (ri === 0 ? 0.5 : 0.35)}
                        cy={ry + 18}
                        r={4}
                        fill={ri === 0 ? '#d97706' : '#1b2a4a'}
                      />
                    </g>
                  );
                })}
                <rect
                  x={x + w * 0.62}
                  y={y + 42}
                  width={Math.max(40, w * 0.34)}
                  height={Math.min(54, h - 56)}
                  rx={6}
                  fill="#f0fdfa"
                  stroke="#5eead4"
                  strokeWidth={1.2}
                />
              </g>
            )}

            {(b.kind === 'multiple-choice' ||
              b.kind === 'true-false' ||
              b.kind === 'cloze-drag' ||
              b.kind === 'student-upload') && (
              <g>
                <rect
                  x={x + 14}
                  y={y + 42}
                  width={Math.max(40, (w - 36) / 2)}
                  height={26}
                  rx={6}
                  fill="#ffffff"
                  stroke="#d6cfc2"
                  strokeWidth={1.5}
                />
                <rect
                  x={x + 22 + Math.max(40, (w - 36) / 2)}
                  y={y + 42}
                  width={Math.max(40, (w - 36) / 2)}
                  height={26}
                  rx={6}
                  fill="#ffffff"
                  stroke="#d6cfc2"
                  strokeWidth={1.5}
                />
                {y + 106 < y + h && (
                  <>
                    <rect
                      x={x + 14}
                      y={y + 76}
                      width={Math.max(40, (w - 36) / 2)}
                      height={26}
                      rx={6}
                      fill="#ffffff"
                      stroke="#d6cfc2"
                      strokeWidth={1.5}
                    />
                    <rect
                      x={x + 22 + Math.max(40, (w - 36) / 2)}
                      y={y + 76}
                      width={Math.max(40, (w - 36) / 2)}
                      height={26}
                      rx={6}
                      fill="#ffffff"
                      stroke="#d6cfc2"
                      strokeWidth={1.5}
                    />
                  </>
                )}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
