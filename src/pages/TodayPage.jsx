import React from 'react';
import { Droplets, Flame, Footprints, HeartPulse, Moon, Scale, Sparkles, Waves } from 'lucide-react';
import { Card, Delta, SectionTitle, Stat } from '../components/Card.jsx';
import Ring from '../components/Ring.jsx';
import { avg, fmtLongDay, greeting, hasObj, isNum, nf, pct } from '../lib/fitness.js';

function MacroRing({ label, value, goal, color }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <Ring value={value} goal={goal} size={76} stroke={8} color={color} label={`${label} ${value} of ${goal} grams`}>
        <span className="font-display text-sm font-extrabold tabular-nums">{Math.round(pct(value, goal))}%</span>
      </Ring>
      <div className="text-center">
        <div className="text-xs font-semibold">{label}</div>
        <div className="text-[11px] tabular-nums text-muted dark:text-[#8d9a94]">
          {nf(value)} / {nf(goal)} g
        </div>
      </div>
    </div>
  );
}

export default function TodayPage({ data }) {
  const { profile, today, targets, macrosToday, trends, coach } = data;
  const hasToday = hasObj(today);
  const hasMacros = hasObj(macrosToday) && hasObj(targets);

  const sleepAvg = avg(trends?.sleep);
  const hrAvg = avg(trends?.restingHr);
  const hrvAvg = avg(trends?.hrv);
  const toTarget =
    hasToday && isNum(today.weightKg) && isNum(profile?.targetWeightKg)
      ? today.weightKg - profile.targetWeightKg
      : null;
  const showSteps = hasToday && isNum(today.steps) && isNum(today.stepsGoal);
  const showKcal = hasMacros && isNum(macrosToday.kcal) && isNum(targets.kcal);

  return (
    <div className="space-y-4">
      <div className="px-1">
        {hasToday && today.date && (
          <p className="text-sm font-medium text-muted dark:text-[#8d9a94]">{fmtLongDay(today.date)}</p>
        )}
        <h1 className="mt-1 font-display text-[28px] font-extrabold leading-tight tracking-tight">
          {greeting(data.lastUpdated)}
          {profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}
        </h1>
        {profile?.goal && <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">Goal: {profile.goal}</p>}
      </div>

      {(showSteps || showKcal) && (
        <Card>
          <SectionTitle icon={Flame} aside="vs. daily targets">
            Activity &amp; Fuel
          </SectionTitle>
          <div className="grid grid-cols-2 gap-4">
            {showSteps && (
              <div className="flex flex-col items-center gap-3">
                <Ring
                  value={today.steps}
                  goal={today.stepsGoal}
                  size={132}
                  stroke={13}
                  color="#16a34a"
                  label={`Steps ${today.steps} of ${today.stepsGoal}`}
                >
                  <Footprints className="mb-0.5 h-4 w-4 text-move" strokeWidth={2.4} />
                  <span className="font-display text-xl font-extrabold tabular-nums leading-none">
                    {nf(today.steps)}
                  </span>
                  <span className="mt-0.5 text-[11px] text-muted dark:text-[#8d9a94]">steps</span>
                </Ring>
                <div className="text-center text-xs text-muted dark:text-[#8d9a94]">
                  <span className="font-semibold text-ink dark:text-white">
                    {Math.round(pct(today.steps, today.stepsGoal))}%
                  </span>{' '}
                  of {nf(today.stepsGoal)}
                </div>
              </div>
            )}
            {showKcal && (
              <div className="flex flex-col items-center gap-3">
                <Ring
                  value={macrosToday.kcal}
                  goal={targets.kcal}
                  size={132}
                  stroke={13}
                  color="#f97316"
                  label={`Calories ${macrosToday.kcal} of ${targets.kcal}`}
                >
                  <Flame className="mb-0.5 h-4 w-4 text-fuel" strokeWidth={2.4} />
                  <span className="font-display text-xl font-extrabold tabular-nums leading-none">
                    {nf(macrosToday.kcal)}
                  </span>
                  <span className="mt-0.5 text-[11px] text-muted dark:text-[#8d9a94]">kcal</span>
                </Ring>
                <div className="text-center text-xs text-muted dark:text-[#8d9a94]">
                  <span className="font-semibold text-ink dark:text-white">
                    {nf(Math.max(targets.kcal - macrosToday.kcal, 0))}
                  </span>{' '}
                  left of {nf(targets.kcal)}
                </div>
              </div>
            )}
          </div>

          {hasMacros && (
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              {isNum(targets.proteinG) && (
                <MacroRing label="Protein" value={macrosToday.proteinG} goal={targets.proteinG} color="#3b82f6" />
              )}
              {isNum(targets.carbsG) && (
                <MacroRing label="Carbs" value={macrosToday.carbsG} goal={targets.carbsG} color="#eab308" />
              )}
              {isNum(targets.fatG) && (
                <MacroRing label="Fat" value={macrosToday.fatG} goal={targets.fatG} color="#ec4899" />
              )}
            </div>
          )}
          {hasToday && isNum(today.activeKcal) && (
            <div className="mt-5 flex items-center justify-between rounded-2xl bg-black/[0.03] px-4 py-3 text-sm dark:bg-white/[0.05]">
              <span className="flex items-center gap-2 text-muted dark:text-[#8d9a94]">
                <Waves className="h-4 w-4 text-move" strokeWidth={2.4} /> Active energy burned
              </span>
              <span className="font-display font-bold tabular-nums">{nf(today.activeKcal)} kcal</span>
            </div>
          )}
        </Card>
      )}

      {hasToday && (isNum(today.sleepHours) || isNum(today.restingHr) || isNum(today.hrv)) && (
        <div className="grid grid-cols-2 gap-4">
          {isNum(today.sleepHours) && (
            <Card className="col-span-2">
              <SectionTitle icon={Moon} aside="last night">
                Sleep
              </SectionTitle>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-4xl font-extrabold tabular-nums tracking-tight">
                      {Math.floor(today.sleepHours)}
                    </span>
                    <span className="text-sm text-muted dark:text-[#8d9a94]">h</span>
                    <span className="ms-1 font-display text-4xl font-extrabold tabular-nums tracking-tight">
                      {String(Math.round((today.sleepHours % 1) * 60)).padStart(2, '0')}
                    </span>
                    <span className="text-sm text-muted dark:text-[#8d9a94]">m</span>
                  </div>
                  {sleepAvg != null && (
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted dark:text-[#8d9a94]">
                      <Delta value={today.sleepHours - sleepAvg} unit=" h" digits={1} /> vs 7-day avg
                    </div>
                  )}
                </div>
                {isNum(today.sleepScore) && (
                  <Ring value={today.sleepScore} goal={100} size={72} stroke={8} color="#8b5cf6" label={`Sleep score ${today.sleepScore}`}>
                    <span className="font-display text-lg font-extrabold tabular-nums leading-none">
                      {today.sleepScore}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-muted dark:text-[#8d9a94]">score</span>
                  </Ring>
                )}
              </div>
            </Card>
          )}
          {isNum(today.restingHr) && (
            <Card>
              <Stat
                icon={HeartPulse}
                tone="#ef4444"
                label="Resting HR"
                value={today.restingHr}
                unit="bpm"
                sub={hrAvg != null && <Delta value={today.restingHr - hrAvg} unit=" bpm" goodWhen="down" digits={1} />}
              />
            </Card>
          )}
          {isNum(today.hrv) && (
            <Card>
              <Stat
                icon={Droplets}
                tone="#14b8a6"
                label="HRV"
                value={today.hrv}
                unit="ms"
                sub={hrvAvg != null && <Delta value={today.hrv - hrvAvg} unit=" ms" digits={1} />}
              />
            </Card>
          )}
        </div>
      )}

      {hasToday && (isNum(today.weightKg) || isNum(today.bodyFatPct)) && (
        <Card>
          <SectionTitle icon={Scale}>Body</SectionTitle>
          <div className="grid grid-cols-2 gap-4">
            {isNum(today.weightKg) && (
              <Stat
                label="Weight"
                value={nf(today.weightKg, 1)}
                unit="kg"
                sub={
                  toTarget != null && (
                    <span>
                      {nf(Math.abs(toTarget), 1)} kg {toTarget > 0 ? 'to go' : 'past'} · target {nf(profile.targetWeightKg, 1)}
                    </span>
                  )
                }
              />
            )}
            {isNum(today.bodyFatPct) && <Stat label="Body fat" value={nf(today.bodyFatPct, 1)} unit="%" />}
          </div>
        </Card>
      )}

      {coach?.todayNote && (
        <Card className="!bg-gradient-to-br from-white/95 to-mint/60 dark:from-[#171d1b]/95 dark:to-[#1a2c22]/90">
          <SectionTitle icon={Sparkles}>Coach note</SectionTitle>
          <p className="text-[14.5px] leading-relaxed">{coach.todayNote}</p>
        </Card>
      )}
    </div>
  );
}
