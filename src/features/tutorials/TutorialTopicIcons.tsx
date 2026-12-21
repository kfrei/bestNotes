import React from 'react';
import { Layers } from 'lucide-react';

export type TutorialTopicIconId = 'layers' | 'battery' | 'spring' | 'oscillation' | 'worksheet';

export interface TutorialTopicIconProps {
  icon: TutorialTopicIconId;
  className?: string;
}

/**
 * Monochrome icon series for Tutorial Videos ("ΒΙΝΤΕΟ ΟΔΗΓΙΩΝ") —
 * extensible registry for Simulations (battery, spring, ...) and Tools (layers, ...).
 */
export const TutorialTopicIcon: React.FC<TutorialTopicIconProps> = ({
  icon,
  className = 'w-3 h-3 shrink-0',
}) => {
  switch (icon) {
    case 'layers':
      return <Layers className={className} strokeWidth={2.1} />;

    case 'battery':
      // Crisp monochrome horizontal battery icon (+ terminal on right)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="2.5" y="7" width="16" height="10" rx="2.2" />
          <path d="M21.5 10v4" strokeWidth="2.4" />
          <path d="M6.5 12h3" />
          <path d="M13 10.5v3" />
          <path d="M11.5 12h3" />
        </svg>
      );

    case 'spring':
      // Crisp monochrome vertical helical spring icon (Hooke's Law)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 2.5v2.2" />
          <path d="M12 4.7 C17.5 4.7, 17.5 8.1, 12 8.1 C6.5 8.1, 6.5 11.5, 12 11.5 C17.5 11.5, 17.5 14.9, 12 14.9 C6.5 14.9, 6.5 18.3, 12 18.3" />
          <path d="M12 18.3v3.2" />
        </svg>
      );

    case 'oscillation':
      // Crisp monochrome harmonic wave + thermometer/lab icon (Physics Simulations)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2.5 12h2.2l2.3-6.5 4 13 4-13 2.3 6.5h4.2" />
        </svg>
      );

    case 'worksheet':
      // Crisp monochrome interactive scenario/worksheet document icon
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="4" y="3" width="16" height="18" rx="2.5" />
          <path d="M8 8h8" />
          <path d="M8 12.5l1.6 1.5L12.5 11" />
          <path d="M14.5 12.5h1.5" />
          <path d="M8 17h8" />
        </svg>
      );
  }
};
