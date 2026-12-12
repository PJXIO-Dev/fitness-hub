import React from 'react';
import { Apple, Coffee, Flame, PieChart, Salad, UtensilsCrossed } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Ring from '../components/Ring.jsx';
import { hasItems, hasObj, isNum, nf, pct } from '../lib/fitness.js';

const MACROS = [
  { key: 'proteinG', label: 'Protein', color: 'var(--protein)', tone: 'protein', kcalPerG: 4 },
  { key: 'carbsG', label: 'Carbs', color: 'var(--carbs)', tone: 'carbs', kcalPerG: 4 },
  { key: 'fatG', label: 'Fat', color: 'var(--fat)', tone: 'fat', kcalPerG: 9 },
];

function mealIcon(time = '') {
  const h = Number(time.split(':')[0]);
  if (Number.isNaN(h)) return UtensilsCrossed;
  if (h < 11) return Coffee;
  if (h < 15) return Salad;
  if (h < 18) return Apple;
  return UtensilsCrossed;
}

function MealThumb({ meal }) {
  const [failedUrl, setFailedUrl] = React.useState(null);
  if (meal.photoUrl && meal.photoUrl !== failedUrl) {
    return (
      <img
        src={meal.photoUrl}
        alt={meal.name}
        loading="lazy"
        onError={() => setFailedUrl(meal.photoUrl)}
        className="meal-thumb"
      />
    );
  }
  const Icon = mealIcon(meal.time);
  return (
    <span className="chip-icon lg tone-fuel" aria-hidden="true">
      <Icon size={22} strokeWidth={2.1} />
    </span>
  );
}

export default function NutritionPage({ data }) {
  const { meals, macrosToday = {}, targets = {} } = data;
  const hasMacros = hasObj(macrosToday) && hasObj(targets);
  const kcal = isNum(macrosToday.kcal) ? macrosToday.kcal : 0;
  const hasTarget = isNum(targets.kcal);
  const remaining = hasTarget ? targets.kcal - kcal : null;
  const over = remaining !== null && remaining < 0;

  const kcalFromMacros = hasMacros ? MACROS.reduce((t, m) => t + (macrosToday[m.key] || 0) * m.kcalPerG, 0) : 0;
  const share = (m) => (kcalFromMacros > 0 ? Math.round((((macrosToday[m.key] || 0) * m.kcalPerG) / kcalFromMacros) * 100) : 0);

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <div className="heading-title">
          <span className="heading-icon" aria-hidden="true">
            <Salad size={26} strokeWidth={2.2} />
          </span>
          <div>
            <h1>Nutrition</h1>
            <p>Today’s intake and targets</p>
          </div>
        </div>
      </header>

      {hasMacros && hasTarget && (
        <Card className="intake-card">
          <SectionTitle icon={Flame} tone="fuel" aside={`${nf(targets.kcal)} kcal target`}>
            Calories
          </SectionTitle>
          <div className="calorie-hero">
            <Ring
              value={kcal}
              goal={targets.kcal}
              size={152}
              stroke={13}
              color="var(--fuel)"
              label={`${nf(kcal)} of ${nf(targets.kcal)} kcal`}
            >
              <b className="font-display text-2xl font-bold tracking-tight">{nf(Math.abs(remaining))}</b>
              <small>{over ? 'kcal over' : 'kcal left'}</small>
            </Ring>
            <div className="w-full min-w-0">
              <div className="nutrition-total">
                <strong>{nf(kcal)}</strong> kcal
                <p>
                  {over
                    ? `${nf(Math.abs(remaining))} kcal over your ${nf(targets.kcal)} target`
                    : `${nf(remaining)} kcal remaining today`}
                </p>
              </div>
              <div className="macro-rings mt-4">
                {MACROS.filter((m) => isNum(targets[m.key])).map((m) => (
                  <div key={m.key} className={`macro-ring tone-${m.tone}`}>
                    <Ring
                      value={macrosToday[m.key] || 0}
                      goal={targets[m.key]}
                      size={62}
                      stroke={7}
                      color={m.color}
                      label={`${m.label} ${Math.round(pct(macrosToday[m.key] || 0, targets[m.key]))}%`}
                    >
                      <b className="text-xs">{Math.round(pct(macrosToday[m.key] || 0, targets[m.key]))}%</b>
                    </Ring>
                    <b>{m.label}</b>
                    <span>
                      {nf(macrosToday[m.key])} / {nf(targets[m.key])} g
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {hasMacros && (
        <Card>
          <SectionTitle icon={PieChart} tone="protein" aside={kcalFromMacros > 0 ? "share of calories" : "daily targets"}>
            Macro breakdown
          </SectionTitle>
          {kcalFromMacros > 0 && (
            <div className="mb-5 flex h-3.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.09]">
              {MACROS.map((m) => (
                <div
                  key={m.key}
                  title={`${m.label} ${share(m)}%`}
                  style={{ width: `${((macrosToday[m.key] || 0) * m.kcalPerG * 100) / kcalFromMacros}%`, background: m.color }}
                />
              ))}
            </div>
          )}
          <div className="space-y-4">
            {MACROS.filter((m) => isNum(targets[m.key])).map((m) => (
              <div key={m.key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="macro-dot" style={{ background: m.color }} />
                    {m.label}
                    {kcalFromMacros > 0 && <span className="text-xs font-medium text-muted">{share(m)}%</span>}
                  </span>
                  <span className="tabular-nums text-muted">
                    <span className="font-semibold text-ink">{nf(macrosToday[m.key])}</span> / {nf(targets[m.key])} g
                  </span>
                </div>
                <div className="meter mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(pct(macrosToday[m.key] || 0, targets[m.key]), 100)}%`, background: m.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="wide-card space-y-3">
        <SectionTitle icon={UtensilsCrossed} tone="fuel" aside={hasItems(meals) ? 'today' : undefined}>
          Meals
        </SectionTitle>
        {hasItems(meals) ? (
          meals.map((m) => (
            <Card key={m.id} className="meal-card">
              <MealThumb meal={m} />
              <div className="min-w-0">
                <div className="meal-time">{m.time}</div>
                <h3 className="meal-name font-display">{m.name}</h3>
                <div className="meal-macros">
                  <span className="pill tone-protein">P {nf(m.proteinG)}g</span>
                  <span className="pill tone-carbs">C {nf(m.carbsG)}g</span>
                  <span className="pill tone-fat">F {nf(m.fatG)}g</span>
                </div>
              </div>
              <div className="meal-kcal font-display">
                <b>{nf(m.kcal)}</b>
                <span>kcal</span>
              </div>
            </Card>
          ))
        ) : (
          <EmptyState icon={UtensilsCrossed} title="No meals logged yet">
            Your meals will appear here with calories and macros.
          </EmptyState>
        )}
      </div>
    </div>
  );
}
