import React from 'react';

// Photoshop / Illustrator-style Bezier Curve Nodes Icon:
// A smooth curved arch with 3 square anchor boxes (at the left endpoint, top apex, and right endpoint)
export const BezierNodesIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {/* Left & Right Curved Arc Segments connecting the 3 square anchor nodes */}
    <path d="M 4.1 15.2 Q 5.8 6.4 9.8 5.9" />
    <path d="M 14.2 5.9 Q 18.2 6.4 19.9 15.2" />
    {/* Subtle tangent control bar at the top apex */}
    <line x1="6.2" y1="5.9" x2="9.8" y2="5.9" strokeWidth="1.4" strokeOpacity="0.65" />
    <line x1="14.2" y1="5.9" x2="17.8" y2="5.9" strokeWidth="1.4" strokeOpacity="0.65" />
    <circle cx="5.4" cy="5.9" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="18.6" cy="5.9" r="1.1" fill="currentColor" stroke="none" />
    {/* 3 Square Anchor Boxes: Left End, Top Peak, Right End */}
    <rect x="1.5" y="15.2" width="4.4" height="4.4" rx="0.7" />
    <rect x="9.8" y="3.7" width="4.4" height="4.4" rx="0.7" />
    <rect x="18.1" y="15.2" width="4.4" height="4.4" rx="0.7" />
  </svg>
);

// CAD / Illustrator-style Horizontal Mirror Icon (Left <-> Right across vertical symmetry axis)
export const MirrorHorizontalIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="2.5" x2="12" y2="21.5" strokeDasharray="2.5 2.5" />
    <path d="M 3 18.5 L 9.2 5.5 L 9.2 18.5 Z" fill="currentColor" fillOpacity="0.2" />
    <path d="M 21 18.5 L 14.8 5.5 L 14.8 18.5 Z" />
  </svg>
);

// CAD / Illustrator-style Vertical Mirror Icon (Up <-> Down across horizontal symmetry axis)
export const MirrorVerticalIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="2.5" y1="12" x2="21.5" y2="12" strokeDasharray="2.5 2.5" />
    <path d="M 5.5 3 L 18.5 9.2 L 5.5 9.2 Z" fill="currentColor" fillOpacity="0.2" />
    <path d="M 5.5 21 L 18.5 14.8 L 5.5 14.8 Z" />
  </svg>
);

// Illustrator / Photoshop Align & Distribute Toolbar Icon (Center alignment guide with two horizontal object bars)
export const AlignObjectsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="2.5" x2="12" y2="21.5" />
    <rect x="4" y="6" width="16" height="4.2" rx="1" fill="currentColor" fillOpacity="0.2" />
    <rect x="7" y="13.8" width="10" height="4.2" rx="1" />
  </svg>
);

export const RectSelectIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect
      x="3.5"
      y="4.5"
      width="16"
      height="14"
      rx="2"
      strokeDasharray="3.2 2.8"
    />
    <circle cx="3.5" cy="4.5" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="19.5" cy="18.5" r="2.1" fill="currentColor" stroke="none" />
  </svg>
);
