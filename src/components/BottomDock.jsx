import React from 'react';
import { motion } from 'framer-motion';
import { LayoutGrid, Dumbbell, Salad, BedDouble, Sparkles, TrendingUp } from 'lucide-react';

const tabs = [
  { id: 'today', label: 'Today', Icon: LayoutGrid },
  { id: 'training', label: 'Training', Icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition', Icon: Salad },
  { id: 'sleep', label: 'Sleep', Icon: BedDouble },
  { id: 'trends', label: 'Trends', Icon: TrendingUp },
  { id: 'coach', label: 'Coach', Icon: Sparkles },
];

export default function BottomDock({ activeTab, onChangeTab }) {
  return (
    <nav className="tab-nav" aria-label="Fitness dashboard">
      {tabs.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onChangeTab(id)}
          >
            {active && (
              <motion.span
                layoutId="tab-pill"
                className="tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
