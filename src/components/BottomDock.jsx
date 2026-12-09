import React from 'react';
import { Activity, Dumbbell, Salad, Sparkles, TrendingUp } from 'lucide-react';

export const TABS = [
  { id: 'today', label: 'Today', Icon: Activity },
  { id: 'training', label: 'Training', Icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition', Icon: Salad },
  { id: 'trends', label: 'Trends', Icon: TrendingUp },
  { id: 'coach', label: 'Coach', Icon: Sparkles },
];

export default function BottomDock({ activeTab, onChangeTab }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="Fitness Hub Navigation"
        className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-2 shadow-dock backdrop-blur-xl dark:border dark:border-white/[0.08] dark:bg-[#171d1b]/90 dark:shadow-card-dark"
      >
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              title={label}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-12 items-center justify-center gap-1.5 rounded-full transition-all ${
                isActive
                  ? 'mint-active-glow px-4 text-ink dark:text-white'
                  : 'w-11 text-muted hover:bg-black/[0.04] hover:text-ink dark:text-[#8d9a94] dark:hover:bg-white/[0.07] dark:hover:text-white'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.75} />
              {isActive && <span className="text-[12.5px] font-semibold">{label}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
