import React from 'react';
import type { EmbeddedSimBlock } from '../../types/note';
import { getSimLibraryItemById } from './simLibraryCatalog';

/**
 * Renders crisp SVG thumbnail previews for embedded simulation library blocks
 * inside notebook cover cards (LibraryGridView, LibraryNoteMiniThumb, RecentlyOpenedStrip).
 */
export function renderSvgSimEmbedsPreview(
  simEmbeds: EmbeddedSimBlock[] | undefined,
  pW: number,
  pH: number,
  idPrefix = 'sim-emb'
): React.ReactNode {
  if (!simEmbeds || simEmbeds.length === 0) return null;

  return simEmbeds.slice(0, 4).map((emb, idx) => {
    const meta = getSimLibraryItemById(emb.simId);
    if (!meta || !meta.thumbnailUrl) return null;

    // Fit cleanly with breathing room around the paper & preserve full thumbnail without zooming/cropping
    const isVideoAnalysis = meta.id === 'video-analysis';
    const coverHref = isVideoAnalysis
      ? '/simulations/thumbs/video-analysis-cover.jpg'
      : meta.thumbnailUrl;
    const padX = Math.max(36, Math.round(pW * 0.055));
    const maxW = Math.max(160, pW - padX * 2);
    const w = Math.max(160, Math.min(maxW, Math.round(emb.width || maxW)));
    const barH = Math.max(30, Math.round(w * 0.055));
    const imgH = Math.round(w * (isVideoAnalysis ? 0.495 : 0.625));
    const h = Math.min(Math.round(pH * 0.64), barH + imgH);
    const x = Math.round((pW - w) / 2);
    const y = Math.max(
      Math.round(pH * 0.08),
      Math.min(Math.round(pH * 0.22), Math.round(emb.y ?? Math.round(pH * 0.12)))
    );
    const clipId = `${idPrefix}-${emb.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${idx}`;

    return (
      <g key={emb.id}>
        <defs>
          <clipPath id={clipId}>
            <rect x={x} y={y} width={w} height={h} rx={18} ry={18} />
          </clipPath>
        </defs>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={18}
          ry={18}
          fill="#fdfbf7"
          stroke="#d6cfc2"
          strokeWidth={3}
        />
        <g clipPath={`url(#${clipId})`}>
          <rect
            x={x}
            y={y + barH}
            width={w}
            height={Math.max(40, h - barH)}
            fill="#f5f2ea"
          />
          <image
            href={coverHref}
            x={x}
            y={y + barH}
            width={w}
            height={Math.max(40, h - barH)}
            preserveAspectRatio="xMidYMid meet"
          />
          <rect
            x={x}
            y={y}
            width={w}
            height={barH}
            fill="rgba(253, 251, 247, 0.96)"
          />
          <line
            x1={x}
            y1={y + barH}
            x2={x + w}
            y2={y + barH}
            stroke="#e2dbd0"
            strokeWidth={2}
          />
          <circle
            cx={x + 20}
            cy={y + barH / 2}
            r={6.5}
            fill={meta.accentColor || '#234978'}
          />
          <text
            x={x + 35}
            y={y + barH / 2 + 6}
            fontSize={Math.max(16, Math.min(22, Math.round(barH * 0.52)))}
            fontWeight="600"
            fill="#1b2a4a"
            fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
          >
            {meta.title}
          </text>
        </g>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={18}
          ry={18}
          fill="none"
          stroke="#d6cfc2"
          strokeWidth={3}
        />
      </g>
    );
  });
}
