import React from 'react';

/** Illustrated placeholder for a card with no data. */
export default function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={30} strokeWidth={1.7} aria-hidden="true" />}
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  );
}
