import React from 'react';

/** Brand mark: a solid dumbbell that stays legible at 20 px. */
export function LogoMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="8" y="10.6" width="8" height="2.8" rx="1.4" />
      <rect x="5.4" y="7" width="2.6" height="10" rx="1.3" />
      <rect x="16" y="7" width="2.6" height="10" rx="1.3" />
      <rect x="1.6" y="9" width="2.2" height="6" rx="1.1" />
      <rect x="20.2" y="9" width="2.2" height="6" rx="1.1" />
    </svg>
  );
}
