import React from 'react';
import type { LineageId } from '../customization/lineages';

interface LineageIconProps {
  lineageId: LineageId;
  className?: string;
}

export const LineageIcon: React.FC<LineageIconProps> = ({
  lineageId,
  className = 'w-5 h-5',
}) => {
  switch (lineageId) {
    case 'volt':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#0C2A4D" stroke="#38BDF8" strokeWidth="1.6" />
          <polygon
            points="13.5,3.5 6.5,13 11.5,13 10.5,20.5 17.5,11 12.5,11"
            fill="#FACC15"
            stroke="#FFFBEB"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'magma':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#27120E" stroke="#F97316" strokeWidth="1.6" />
          <path
            d="M12.3 4.2C14.8 7.2 17 9.7 17 13.4C17 16.5 14.8 19 12 19C9.2 19 7 16.6 7 13.6C7 11.4 8.1 9.6 9.6 8.3C9.5 9.8 10.2 10.9 11.1 11.4C10.9 8.8 11.4 6.3 12.3 4.2Z"
            fill="#F97316"
            stroke="#FFEDD5"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M12.2 11.2C13.6 12.5 14.3 13.7 14.3 15.1C14.3 16.6 13.3 17.7 12 17.7C10.7 17.7 9.7 16.6 9.7 15.1C9.7 13.8 10.5 12.6 12.2 11.2Z"
            fill="#FDE047"
          />
        </svg>
      );
    case 'cryo':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#0B2942" stroke="#BAE6FD" strokeWidth="1.6" />
          <g stroke="#E0F2FE" strokeWidth="1.7" strokeLinecap="round">
            <line x1="12" y1="4.5" x2="12" y2="19.5" />
            <line x1="5.5" y1="8.25" x2="18.5" y2="15.75" />
            <line x1="18.5" y1="8.25" x2="5.5" y2="15.75" />
          </g>
          <polygon points="12,9.2 14.5,12 12,14.8 9.5,12" fill="#7DD3FC" stroke="#FFFFFF" strokeWidth="0.9" />
        </svg>
      );
    case 'aether':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#23123D" stroke="#E879F9" strokeWidth="1.6" />
          <polygon
            points="12,4 14.2,9.8 20,12 14.2,14.2 12,20 9.8,14.2 4,12 9.8,9.8"
            fill="#C084FC"
            stroke="#FDF4FF"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="#67E8F9" />
        </svg>
      );
  }
};
