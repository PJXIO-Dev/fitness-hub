import React from 'react';
import { Activity, Dumbbell, Salad, NotebookPen, TrendingUp } from 'lucide-react';

const tabs = [
  { id: 'today', label: 'Today', Icon: Activity },
  { id: 'training', label: 'Training', Icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition', Icon: Salad },
  { id: 'trends', label: 'Trends', Icon: TrendingUp },
  { id: 'coach', label: 'Coach', Icon: NotebookPen },
];

export default function BottomDock({ activeTab, onChangeTab }) {
  return <nav className="tab-nav" aria-label="Fitness dashboard">
    {tabs.map(({ id, label, Icon }) => (
      <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined} onClick={() => onChangeTab(id)}>
        <Icon size={18} aria-hidden="true"/><span>{label}</span>
      </button>
    ))}
  </nav>;
}
