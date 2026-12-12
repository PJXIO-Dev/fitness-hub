import React from 'react';
import Sparkline from './Sparkline.jsx';

/** Compact stat tile: coloured icon chip, label, big value, optional sub line and sparkline. */
export default function Tile({ icon: Icon, tone = 'accent', label, value, unit, sub, spark, sparkColor, empty = false }) {
  const hasSpark = (spark || []).length > 1;
  return (
    <div className={`tile${empty ? ' is-empty' : ''}${hasSpark ? ' has-spark' : ''}`}>
      <div className="tile-top">
        {Icon && (
          <span className={`chip-icon sm tone-${tone}`}>
            <Icon size={16} strokeWidth={2.3} aria-hidden="true" />
          </span>
        )}
        <span className="tile-label">{label}</span>
      </div>
      <div className="tile-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <div className="tile-sub">{sub}</div>
      {spark && <Sparkline data={spark} color={sparkColor} />}
    </div>
  );
}
