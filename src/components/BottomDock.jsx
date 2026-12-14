import React from 'react';
import { motion } from 'framer-motion';
import { House, Dumbbell, Salad, BedDouble } from 'lucide-react';

const tabs = [
  { id: 'today', label: 'Today', Icon: House },
  { id: 'training', label: 'Training', Icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition', Icon: Salad },
  { id: 'sleep', label: 'Sleep', Icon: BedDouble },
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
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
