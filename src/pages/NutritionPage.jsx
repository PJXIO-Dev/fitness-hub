import React from 'react';
import { Flame, PieChart, UtensilsCrossed } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import { hasItems, hasObj, isNum, nf, pct } from '../lib/fitness.js';

const MACROS = [
  { key: 'proteinG', label: 'Protein', color: 'var(--protein)', kcalPerG: 4 },
  { key: 'carbsG', label: 'Carbs', color: 'var(--carbs)', kcalPerG: 4 },
  { key: 'fatG', label: 'Fat', color: 'var(--fat)', kcalPerG: 9 },
];

function MealThumb({ meal }) {
  const [failedUrl, setFailedUrl] = React.useState(null);
  if (meal.photoUrl && meal.photoUrl !== failedUrl) {
    return (
      <img
        src={meal.photoUrl}
        alt={meal.name}
        loading="lazy"
        onError={() => setFailedUrl(meal.photoUrl)}
        className="h-14 w-14 shrink-0 rounded-2xl object-cover"
      />
    );
  }
  return null;
}

export default function NutritionPage({ data }) {
  const { meals, macrosToday, targets } = data;
  const hasMacros = hasObj(macrosToday) && hasObj(targets);

  const kcalFromMacros = hasMacros
    ? MACROS.reduce((t, m) => t + (macrosToday[m.key] || 0) * m.kcalPerG, 0)
    : 0;

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <h1>Nutrition</h1>
        {hasItems(meals) && (
          <p className="mt-1 text-sm text-muted">
            {meals.length} meals logged today
          </p>
        )}
      </header>

      {hasMacros && isNum(targets.kcal) && isNum(macrosToday.kcal) && (
        <Card>
          <SectionTitle icon={Flame} aside={`${nf(targets.kcal)} kcal target`}>
            Calories
          </SectionTitle>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-extrabold tabular-nums tracking-tight">
              {nf(macrosToday.kcal)}
            </span>
            <span className="text-sm text-muted">
              kcal · {nf(Math.max(targets.kcal - macrosToday.kcal, 0))} remaining
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.09]">
            <div
              className="h-full rounded-full bg-fuel transition-all duration-700"
              style={{ width: `${Math.min(pct(macrosToday.kcal, targets.kcal), 100)}%` }}
            />
          </div>
        </Card>
      )}

      {hasMacros && (
        <Card>
          <SectionTitle icon={PieChart} aside="share of calories">
            Macro breakdown
          </SectionTitle>
          {kcalFromMacros > 0 && (
            <div className="mb-5 flex h-3.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.09]">
              {MACROS.map((m) => (
                <div
                  key={m.key}
                  title={`${m.label} ${Math.round((((macrosToday[m.key] || 0) * m.kcalPerG) / kcalFromMacros) * 100)}%`}
                  style={{
                    width: `${((macrosToday[m.key] || 0) * m.kcalPerG * 100) / kcalFromMacros}%`,
                    background: m.color,
                  }}
                />
              ))}
            </div>
          )}
          <div className="space-y-4">
            {MACROS.filter((m) => isNum(targets[m.key])).map((m) => (
              <div key={m.key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />
                    {m.label}
                    {kcalFromMacros > 0 && (
                      <span className="text-xs font-medium text-muted">
                        {Math.round((((macrosToday[m.key] || 0) * m.kcalPerG) / kcalFromMacros) * 100)}%
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-muted">
                    <span className="font-semibold text-ink">{nf(macrosToday[m.key])}</span> /{' '}
                    {nf(targets[m.key])} g
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.09]">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(pct(macrosToday[m.key], targets[m.key]), 100)}%`, background: m.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {hasItems(meals) && (
        <div className="wide-card space-y-3">
          <SectionTitle icon={UtensilsCrossed} aside="today">
            Meals
          </SectionTitle>
          {meals.map((m) => (
            <Card key={m.id} className="flex items-center gap-3.5 !p-4">
              <MealThumb meal={m} />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {m.time}
                </div>
                <h3 className="line-clamp-2 font-display text-[14.5px] font-bold leading-snug tracking-tight">
                  {m.name}
                </h3>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs tabular-nums text-muted">
                  <span style={{ color: 'var(--protein)' }}>P {nf(m.proteinG)}g</span>
                  <span style={{ color: 'var(--carbs)' }}>C {nf(m.carbsG)}g</span>
                  <span style={{ color: 'var(--fat)' }}>F {nf(m.fatG)}g</span>
                </div>
              </div>
              <div className="text-end">
                <div className="font-display text-lg font-extrabold tabular-nums">{nf(m.kcal)}</div>
                <div className="text-xs uppercase tracking-wider text-muted">kcal</div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
