import React from 'react';
import { Apple, Flame, PieChart, UtensilsCrossed } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import { hasItems, hasObj, isNum, nf, pct } from '../lib/fitness.js';

const MACROS = [
  { key: 'proteinG', label: 'Protein', color: '#3b82f6', kcalPerG: 4 },
  { key: 'carbsG', label: 'Carbs', color: '#eab308', kcalPerG: 4 },
  { key: 'fatG', label: 'Fat', color: '#ec4899', kcalPerG: 9 },
];

function MealThumb({ meal }) {
  const [broken, setBroken] = React.useState(false);
  if (meal.photoUrl && !broken) {
    return (
      <img
        src={meal.photoUrl}
        alt={meal.name}
        loading="lazy"
        onError={() => setBroken(true)}
        className="h-14 w-14 shrink-0 rounded-2xl object-cover"
      />
    );
  }
  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-fuel dark:bg-orange-400/10">
      <Apple className="h-6 w-6" strokeWidth={2} />
    </div>
  );
}

export default function NutritionPage({ data }) {
  const { meals, macrosToday, targets } = data;
  const hasMacros = hasObj(macrosToday) && hasObj(targets);

  const kcalFromMacros = hasMacros
    ? MACROS.reduce((t, m) => t + (macrosToday[m.key] || 0) * m.kcalPerG, 0)
    : 0;

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Nutrition</h1>
        {hasItems(meals) && (
          <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">
            {meals.length} meals logged today
          </p>
        )}
      </div>

      {hasMacros && isNum(targets.kcal) && (
        <Card>
          <SectionTitle icon={Flame} aside={`${nf(targets.kcal)} kcal target`}>
            Calories
          </SectionTitle>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-extrabold tabular-nums tracking-tight">
              {nf(macrosToday.kcal)}
            </span>
            <span className="text-sm text-muted dark:text-[#8d9a94]">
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
                  title={`${m.label} ${Math.round(((macrosToday[m.key] * m.kcalPerG) / kcalFromMacros) * 100)}%`}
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
                      <span className="text-xs font-medium text-muted dark:text-[#8d9a94]">
                        {Math.round(((macrosToday[m.key] * m.kcalPerG) / kcalFromMacros) * 100)}%
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-muted dark:text-[#8d9a94]">
                    <span className="font-semibold text-ink dark:text-white">{nf(macrosToday[m.key])}</span> /{' '}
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
        <div className="space-y-3">
          <SectionTitle icon={UtensilsCrossed} aside="today">
            Meals
          </SectionTitle>
          {meals.map((m) => (
            <Card key={m.id} className="flex items-center gap-3.5 !p-4">
              <MealThumb meal={m} />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted dark:text-[#8d9a94]">
                  {m.time}
                </div>
                <h3 className="line-clamp-2 font-display text-[14.5px] font-bold leading-snug tracking-tight">
                  {m.name}
                </h3>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs tabular-nums text-muted dark:text-[#8d9a94]">
                  <span style={{ color: '#3b82f6' }}>P {nf(m.proteinG)}g</span>
                  <span style={{ color: '#ca9a04' }}>C {nf(m.carbsG)}g</span>
                  <span style={{ color: '#ec4899' }}>F {nf(m.fatG)}g</span>
                </div>
              </div>
              <div className="text-end">
                <div className="font-display text-lg font-extrabold tabular-nums">{nf(m.kcal)}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted dark:text-[#8d9a94]">kcal</div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
