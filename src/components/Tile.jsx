import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import Sparkline from './Sparkline.jsx';

/** Compact stat tile: coloured icon chip, label, big value, optional sparkline. */
export default function Tile({ onClick, icon: Icon, tone = 'accent', label, value, unit, spark, sparkColor, empty = false }) {
  const hasSpark = (spark || []).length > 1;
  return (
    <div className={`tile${empty ? ' is-empty' : ''}${hasSpark ? ' has-spark' : ''}`}>
      <div className="tile-top">
        {Icon && (
          <span className={`chip-icon sm tone-${tone}`}>
            <Icon size={16} strokeWidth={2.3} aria-hidden="true" />
          </span>
        )}
        {onClick ? (
          <button type="button" className="tile-label tile-link" onClick={onClick}>
            {label} <ArrowUpRight size={14} />
          </button>
        ) : <span className="tile-label">{label}</span>}
      </div>
      <div className="tile-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {spark && <Sparkline data={spark} color={sparkColor} />}
    </div>
  );
}
