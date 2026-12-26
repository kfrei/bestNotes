import React from 'react';
import type { SimulationObjectItem } from '../types';

export interface SimulationObjectRibbonProps {
  objects: readonly SimulationObjectItem[];
  selectedObjectId?: string | null;
  onSelectObject: (obj: SimulationObjectItem) => void;
  columns?: 2 | 3 | 4 | 5;
  buttonHeightClass?: string;
  showLabels?: boolean;
  className?: string;
}

/**
 * High-clarity 2.5D SVG laboratory apparatus icons
 */
function getSimulationObjectIcon(id: string): React.ReactNode {
  switch (id) {
    case 'burner':
      return (
        <svg className="w-10 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Top nozzle head with stepped collar and open mouth */}
          <ellipse cx="18" cy="8.5" rx="3.5" ry="1.3" strokeWidth="1.6" />
          <line x1="14.5" y1="8.5" x2="14.5" y2="12" strokeWidth="1.6" />
          <line x1="21.5" y1="8.5" x2="21.5" y2="12" strokeWidth="1.6" />
          <ellipse cx="18" cy="12" rx="2.5" ry="0.9" strokeWidth="1.3" />
          {/* Chimney barrel */}
          <line x1="15.8" y1="12" x2="15.8" y2="18.5" strokeWidth="1.7" />
          <line x1="20.2" y1="12" x2="20.2" y2="18.5" strokeWidth="1.7" />
          {/* Air collar sleeve with oval aperture and knob */}
          <ellipse cx="18" cy="18.5" rx="3.2" ry="1.1" strokeWidth="1.4" />
          <line x1="14.8" y1="18.5" x2="14.8" y2="23" strokeWidth="1.4" />
          <line x1="21.2" y1="18.5" x2="21.2" y2="23" strokeWidth="1.4" />
          <ellipse cx="18" cy="23" rx="3.2" ry="1.1" strokeWidth="1.4" />
          <ellipse cx="18" cy="20.8" rx="0.9" ry="1.3" strokeWidth="1.2" />
          <line x1="21.2" y1="20.5" x2="23" y2="20.5" strokeWidth="1.3" />
          {/* Flared conical bell skirt down to 2.5D weighted base */}
          <path d="M 15 23.5 C 13.5 26 10 27.5 6.5 28 L 6.5 30 C 6.5 32 11.5 33.2 18 33.2 C 24.5 33.2 29.5 32 29.5 30 L 29.5 28 C 26 27.5 22.5 26 21 23.5" strokeWidth="1.8" />
          <path d="M 6.5 28 C 6.5 30 11.5 31.2 18 31.2 C 24.5 31.2 29.5 30 29.5 28" strokeWidth="1.4" />
        </svg>
      );
    case 'tripod':
      return (
        <svg className="w-10 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Recessed faint back leg starting on upper collar outline */}
          <line x1="15" y1="5.4" x2="12.5" y2="25" stroke="#94a3b8" strokeWidth="1.6" strokeOpacity="0.65" />
          {/* Top collar ring */}
          <ellipse cx="18" cy="8.5" rx="11" ry="3.2" strokeWidth="2.0" />
          {/* Wire gauze mesh */}
          <ellipse cx="18" cy="8.5" rx="8.8" ry="2.5" strokeWidth="0.9" strokeDasharray="1.5 1.5" />
          {/* Ceramic center disc matching exact perspective ellipse */}
          <ellipse cx="18" cy="8.5" rx="4.2" ry="1.2" strokeWidth="1.1" fill="#f8fafc" />
          {/* Front Left and Right legs starting exactly on the lower collar rim */}
          <line x1="9" y1="10.4" x2="4.5" y2="31" strokeWidth="2.2" />
          <line x1="27" y1="10.4" x2="31.5" y2="31" strokeWidth="2.2" />
        </svg>
      );
    case 'beaker':
      return (
        <svg className="w-10 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Spout on left & horizontal rim with rolled bead */}
          <path d="M 6 10.5 L 9.5 9 L 26.5 9" strokeWidth="2.0" />
          <line x1="9.5" y1="12" x2="26.5" y2="12" strokeWidth="1.2" strokeOpacity="0.4" />
          {/* Walls and rounded bottom base */}
          <path d="M 26.5 9 L 26.5 27 C 26.5 29.5 24.5 31 22 31 L 14 31 C 11.5 31 9.5 29.5 9.5 27 L 9.5 14 L 6 10.5" strokeWidth="1.9" />
        </svg>
      );
    case 'wide-basin':
      return (
        <svg className="w-11 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Spout on left & horizontal rim with rolled bead */}
          <path d="M 4 15.5 L 7.5 14 L 30 14" strokeWidth="1.9" />
          <line x1="7.5" y1="16.5" x2="30" y2="16.5" strokeWidth="1.2" strokeOpacity="0.4" />
          {/* Straight walls and rounded bottom base */}
          <path d="M 30 14 L 30 24 C 30 26.5 28 28 25.5 28 L 11.5 28 C 9 28 7.5 26.5 7.5 24 L 7.5 18 L 4 15.5" strokeWidth="1.9" />
        </svg>
      );
    case 'flask':
      return (
        <svg className="w-10 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Rolled mouth collar on top of neck */}
          <rect x="13" y="6" width="10" height="4" rx="2" strokeWidth="1.8" />
          {/* Neck & conical body with rounded bottom base */}
          <path d="M 15 10 L 15 15 L 8.5 27 C 8 28.5 9.5 31 12 31 L 24 31 C 26.5 31 28 28.5 27.5 27 L 21 15 L 21 10" strokeWidth="1.9" />
        </svg>
      );
    case 'thermometer':
      return (
        <svg className="w-10 h-10" viewBox="0 0 36 36" fill="none" stroke="#0f172a" strokeLinecap="round" strokeLinejoin="round">
          {/* Capillary stem */}
          <rect x="15.5" y="4" width="5" height="19" rx="2.5" strokeWidth="1.7" />
          {/* Empty bottom bulb */}
          <circle cx="18" cy="27.5" r="4.5" strokeWidth="1.8" />
          {/* Central bore capillary line */}
          <line x1="18" y1="8" x2="18" y2="24" strokeWidth="1.2" strokeOpacity="0.5" />
          {/* Graduations */}
          <line x1="21.5" y1="8" x2="25" y2="8" strokeWidth="1.2" />
          <line x1="21.5" y1="12" x2="26" y2="12" strokeWidth="1.4" />
          <line x1="21.5" y1="16" x2="25" y2="16" strokeWidth="1.2" />
          <line x1="21.5" y1="20" x2="26" y2="20" strokeWidth="1.4" />
        </svg>
      );
    case 'battery':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 11 5.5 L 25 5.5 L 25 16.5 L 11 16.5 L 11 13.5 L 8 13.5 L 8 8.5 L 11 8.5 Z" />
          <line x1="2.2" y1="6.8" x2="5.4" y2="6.8" strokeWidth="1.7" />
          <line x1="3.8" y1="5.2" x2="3.8" y2="8.4" strokeWidth="1.7" />
          <line x1="28.2" y1="6.8" x2="31.4" y2="6.8" strokeWidth="1.7" />
        </svg>
      );
    case 'voltage-source':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <line x1="2" y1="11.5" x2="14.5" y2="11.5" />
          <line x1="14.5" y1="2.5" x2="14.5" y2="19.5" strokeWidth="2.0" />
          <line x1="19.5" y1="6.5" x2="19.5" y2="15.5" strokeWidth="2.6" />
          <line x1="19.5" y1="11.5" x2="32" y2="11.5" />
          <line x1="8.2" y1="5.5" x2="11.4" y2="5.5" strokeWidth="1.6" />
          <line x1="9.8" y1="3.9" x2="9.8" y2="7.1" strokeWidth="1.6" />
          <line x1="22.6" y1="5.5" x2="25.8" y2="5.5" strokeWidth="1.6" />
        </svg>
      );
    case 'bulb':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 13.5 13.5 C 12.2 11.5, 10.5 9.8, 10.5 7.4 A 6.5 6.0 0 1 1 23.5 7.4 C 23.5 9.8, 21.8 11.5, 20.5 13.5" />
          <path d="M 13.5 13.5 L 14 19.2 C 15.2 20.8, 18.8 20.8, 20 19.2 L 20.5 13.5" />
          <polyline points="14.6,7.6 15.6,5.8 17.0,8.2 18.4,5.8 19.4,7.6" strokeWidth="1.35" />
          <line x1="14.6" y1="8.2" x2="13.8" y2="16.2" strokeWidth="1.2" strokeDasharray="1.6 1.5" />
          <line x1="19.4" y1="8.2" x2="18.6" y2="19.2" strokeWidth="1.2" strokeDasharray="1.6 1.5" />
          <line x1="13.7" y1="15.0" x2="20.3" y2="14.3" strokeWidth="1.35" />
          <line x1="13.9" y1="17.2" x2="20.1" y2="16.5" strokeWidth="1.35" />
          <circle cx="13.5" cy="16.2" r="1.4" fill="#0f172a" />
          <path d="M 14.0 18.6 L 20.0 18.2 L 19.8 19.5 C 18.6 20.8, 15.4 20.8, 14.2 19.5 Z" fill="#0f172a" />
          <line x1="4" y1="16.2" x2="12.5" y2="16.2" strokeWidth="1.75" />
          <line x1="19.5" y1="19.6" x2="30" y2="19.6" strokeWidth="1.75" />
        </svg>
      );
    case 'resistor':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="2,11 6.5,11 8.5,4.5 12.2,17.5 15.9,4.5 19.6,17.5 23.3,4.5 26.5,17.5 28.5,11 32,11" />
        </svg>
      );
    case 'ammeter':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12.2" cy="13.5" r="6.5" stroke="#0f172a" strokeWidth="1.65" />
          <line x1="7.6" y1="18.1" x2="20.4" y2="5.3" stroke="#0f172a" strokeWidth="1.55" />
          <polygon points="22.2,3.5 18.5,4.6 21.1,7.2" fill="#0f172a" stroke="#0f172a" strokeWidth="0.7" />
          <path d="M 24.4 6.6 L 26.1 1.5 L 27.8 6.6 M 24.9 5.0 L 27.3 5.0" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      );
    case 'voltmeter':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12.2" cy="13.5" r="6.5" stroke="#0f172a" strokeWidth="1.65" />
          <line x1="7.6" y1="18.1" x2="20.4" y2="5.3" stroke="#0f172a" strokeWidth="1.55" />
          <polygon points="22.2,3.5 18.5,4.6 21.1,7.2" fill="#0f172a" stroke="#0f172a" strokeWidth="0.7" />
          <path d="M 24.4 1.6 L 26.1 6.6 L 27.8 1.6" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      );
    case 'fan':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="2" y1="11" x2="9" y2="11" stroke="#0f172a" strokeWidth="1.9" />
          <line x1="25" y1="11" x2="32" y2="11" stroke="#0f172a" strokeWidth="1.9" />
          <circle cx="17" cy="11" r="8" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.7" />
          <polygon points="17,11 14.5,4.2 19.5,4.2" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
          <polygon points="17,11 23.2,13.5 20.6,17.2" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
          <polygon points="17,11 13.4,17.2 10.8,13.5" fill="#0284c7" stroke="#0f172a" strokeWidth="1.1" />
          <circle cx="17" cy="11" r="2.2" fill="#0369a1" stroke="#0f172a" strokeWidth="1.2" />
        </svg>
      );
    case 'line':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="5.5" cy="11" r="2.2" fill="#0f172a" stroke="none" />
          <line x1="7.5" y1="11" x2="26.5" y2="11" />
          <circle cx="28.5" cy="11" r="2.2" fill="#0f172a" stroke="none" />
        </svg>
      );
    case 'spring':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 2 11 L 6 11 C 6.5 3.5, 11.5 3.5, 11 11 C 10.5 18.5, 8.5 18.5, 9 11 C 9.5 3.5, 16.5 3.5, 16 11 C 15.5 18.5, 13.5 18.5, 14 11 C 14.5 3.5, 21.5 3.5, 21 11 C 20.5 18.5, 18.5 18.5, 19 11 C 19.5 3.5, 26.5 3.5, 26 11 L 32 11" />
        </svg>
      );
    case 'pulley':
      return (
        <svg className="w-7 h-6" viewBox="0 0 28 22" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="14" cy="11" r="8" />
          <circle cx="14" cy="11" r="2.1" fill="#0f172a" stroke="none" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="4.5" width="22" height="13" rx="1.5" fill="rgba(148,163,184,0.22)" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg className="w-7 h-6" viewBox="0 0 28 22" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="14" cy="11" r="6.8" fill="rgba(148,163,184,0.34)" />
          <path d="M 10.6 8.3 A 4.2 4.2 0 0 1 13.8 6.8" stroke="#ffffff" strokeWidth="1.4" strokeOpacity="0.9" />
        </svg>
      );
    case 'hooked-weight':
      return (
        <svg className="w-8 h-6" viewBox="0 0 32 22" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 16 5.5 L 16 4 C 16 1.5, 19.5 1.5, 19.5 3.5" />
          <rect x="11" y="5.5" width="10" height="11" rx="1" fill="rgba(148,163,184,0.4)" />
          <path d="M 16 16.5 L 16 18 C 16 20.5, 12.5 20.5, 12.5 18.5" />
        </svg>
      );
    case 'inclined-plane':
      return (
        <svg className="w-8 h-6" viewBox="0 0 34 22" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="3,19.5 30,19.5 30,6.5" fill="rgba(148,163,184,0.28)" stroke="#0f172a" strokeWidth="1.8" />
          <polygon points="12.5,14.9 20.6,11.0 18.4,6.4 10.3,10.3" fill="rgba(59,130,246,0.25)" stroke="#2563eb" strokeWidth="1.75" />
        </svg>
      );
    case 'pendulum':
      return (
        <svg className="w-7 h-6" viewBox="0 0 28 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Small ceiling support line */}
          <line x1="6" y1="3.5" x2="22" y2="3.5" stroke="#334155" strokeWidth="2.1" />
          {/* Pivot dot */}
          <circle cx="14" cy="3.5" r="1.3" fill="#0f172a" />
          {/* String */}
          <line x1="14" y1="3.5" x2="20.5" y2="16.8" stroke="#0f172a" strokeWidth="1.75" />
          {/* Bob connected at end */}
          <circle cx="21.5" cy="18.8" r="3.4" fill="rgba(30,41,59,0.85)" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * Reusable horizontal swipeable ribbon for simulation objects (e.g. Beaker, Burner, Thermometer, Flask, Basin, Tripod).
 * Displays large, clean, high-clarity 2.5D visual icons with swipe affordance.
 */
export const SimulationObjectRibbon: React.FC<SimulationObjectRibbonProps> = ({
  objects,
  selectedObjectId,
  onSelectObject,
  columns = 3,
  buttonHeightClass = 'h-12',
  showLabels = false,
  className = '',
}) => {
  if (!objects || objects.length === 0) return null;

  const gridColsClass =
    columns === 5
      ? 'grid-cols-5 gap-1'
      : columns === 4
        ? 'grid-cols-4 gap-1.5'
        : columns === 2
          ? 'grid-cols-2 gap-1.5'
          : 'grid-cols-3 gap-2';

  return (
    <div className={`select-none ${className}`}>
      <div className={`grid ${gridColsClass} py-1 px-0.5 select-none`}>
        {objects.map((obj) => {
          const isSelected = selectedObjectId === obj.id;
          const icon = getSimulationObjectIcon(obj.id);
          return (
            <button
              key={obj.id}
              type="button"
              onClick={() => onSelectObject(obj)}
              className={`w-full ${buttonHeightClass} flex items-center justify-center gap-1.5 px-2 rounded-lg border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#234978]/15 border-[#234978] ring-2 ring-[#234978]/30 shadow-xs scale-[1.03]'
                  : 'bg-[#fdfbf7] hover:bg-[#efebe3] border-[#dfd8cb] hover:border-[#234978]/40 hover:scale-[1.02] shadow-2xs'
              }`}
              title={obj.nameEl}
            >
              {icon || <span className="text-xs font-bold text-[#2c3e50]">{obj.nameEl}</span>}
              {showLabels && icon && (
                <span className="text-[11px] font-semibold text-[#1b2a4a] truncate">
                  {obj.nameEl}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
