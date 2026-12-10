import React from 'react';
import { ArrowUpRight, CalendarDays, Flame, Footprints, HeartPulse, Moon, NotebookPen, Scale, Utensils, Waves } from 'lucide-react';
import { Card, Delta, SectionTitle, Stat } from '../components/Card.jsx';
import Ring from '../components/Ring.jsx';
import { avg, fmtDay, fmtLongDay, greeting, isNum, nf, pct } from '../lib/fitness.js';

function DailySteps({ today, trend }) {
  const days = (trend ?? []).filter((day) => isNum(day.value) && day.date <= today.date).slice(-7);
  const max = Math.max(1, ...days.map((d) => d.value));
  const hasGoal = isNum(today.stepsGoal) && today.stepsGoal > 0;
  return <section className="steps-panel">
    <h2><Footprints size={19}/>Daily steps</h2>
    <div className="steps-total">
      <div><strong>{nf(today.steps)}</strong><p>{hasGoal ? `of ${nf(today.stepsGoal)} steps` : 'steps recorded'}</p></div>
      {hasGoal && <Ring value={today.steps} goal={today.stepsGoal} size={87} color="var(--gold)" label={`${nf(pct(today.steps, today.stepsGoal))}% of step goal`}>
        <b>{nf(pct(today.steps, today.stepsGoal))}%</b>
      </Ring>}
    </div>
    {!!days.length && <figure className="steps-history">
      <figcaption>Recent steps <span>{fmtDay(days[0].date)} – {fmtDay(days.at(-1).date)}</span></figcaption>
      <div className="step-columns">{days.map((day) => <div key={day.date} role="img" aria-label={`${fmtDay(day.date)}: ${nf(day.value)} steps`} title={`${fmtDay(day.date)} · ${nf(day.value)} steps`}>
        <span className="bar-well"><i style={{ height: `${100*day.value/max}%` }} className={day.date === today.date ? 'current-bar' : ''}/></span>
        <small>{fmtDay(day.date, { weekday: 'short' })}</small>
      </div>)}</div>
    </figure>}
    {isNum(today.activeKcal) && <div className="active-energy"><Flame size={16}/>Active energy <b>{nf(today.activeKcal)} kcal</b></div>}
  </section>;
}

function SectionLink({ children, onClick }) {
  return <button className="section-link" type="button" onClick={onClick}>{children}<ArrowUpRight size={16}/></button>;
}

export default function TodayPage({ data, onNavigate }) {
  const { profile, today = {}, targets = {}, macrosToday = {}, trends, coach } = data;
  const hasCalories = isNum(macrosToday?.kcal);
  const macros = [['proteinG','Protein','var(--protein)'],['carbsG','Carbs','var(--carbs)'],['fatG','Fat','var(--fat)']]
    .filter(([key]) => isNum(macrosToday?.[key]) || isNum(targets?.[key]));
  const sleepMinutes = isNum(today?.sleepHours) ? Math.round(today.sleepHours * 60) : null;
  const recovery = isNum(sleepMinutes) || isNum(today?.restingHr) || isNum(today?.hrv);
  const sleepAvg = avg(trends?.sleep), hrAvg = avg(trends?.restingHr), hrvAvg = avg(trends?.hrv);
  const weightGap = isNum(today?.weightKg) && isNum(profile?.targetWeightKg) ? today.weightKg - profile.targetWeightKg : null;
  return <div className="dashboard-grid">
    <header className="page-heading">
      {today?.date && <p className="report-date"><CalendarDays size={15}/>{fmtLongDay(today.date)}</p>}
      <h1>{greeting(data.lastUpdated)}{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}</h1>
      {profile?.goal && <p>Goal · {profile.goal}</p>}
    </header>
    {isNum(today?.steps) ? <DailySteps today={today} trend={trends?.steps}/> :
      isNum(today?.activeKcal) && <Card><Stat icon={Flame} label="Active energy" value={nf(today.activeKcal)} unit="kcal"/></Card>}
    {(hasCalories || macros.length > 0) && <Card>
      <SectionTitle icon={Utensils}>Daily nutrition</SectionTitle>
      {hasCalories && <div className="nutrition-total"><strong>{nf(macrosToday.kcal)}</strong> kcal
        {isNum(targets?.kcal) && <p>{nf(Math.max(0, targets.kcal - macrosToday.kcal))} kcal remaining of {nf(targets.kcal)}</p>}
      </div>}
      <div className="macro-list">{macros.map(([key,label,color]) => <div key={key}>
        <div className="macro-line"><b>{label}</b><span>{nf(macrosToday?.[key])}{isNum(targets?.[key]) && ` / ${nf(targets[key])}`} g</span></div>
        {isNum(macrosToday?.[key]) && targets?.[key] > 0 && <div className="meter"><i style={{ width: `${Math.min(100,pct(macrosToday[key],targets[key]))}%`, background: color }}/></div>}
      </div>)}</div>
      <SectionLink onClick={() => onNavigate('nutrition')}>View nutrition</SectionLink>
    </Card>}
    {recovery && <Card>
      <SectionTitle icon={Moon}>Recovery</SectionTitle>
      {sleepMinutes !== null && <div className="sleep-summary"><div>
        <Stat label="Sleep last night" value={`${Math.floor(sleepMinutes / 60)}h ${sleepMinutes % 60}m`}
          sub={sleepAvg != null && <><Delta value={today.sleepHours-sleepAvg} unit=" h" digits={1}/> vs 7-day avg</>}/>
      </div>{isNum(today.sleepScore) && <Ring value={today.sleepScore} goal={100} size={62} stroke={5} color="var(--sleep)" label={`Sleep score ${today.sleepScore}`}><b>{today.sleepScore}</b><small>score</small></Ring>}</div>}
      <div className="paired-stats">
        {isNum(today?.restingHr) && <Stat icon={HeartPulse} label="Resting HR" value={today.restingHr} unit="bpm" sub={hrAvg != null && <Delta value={today.restingHr-hrAvg} unit=" bpm" goodWhen="down" digits={1}/>}/>}
        {isNum(today?.hrv) && <Stat icon={Waves} label="HRV" value={today.hrv} unit="ms" sub={hrvAvg != null && <Delta value={today.hrv-hrvAvg} unit=" ms" digits={1}/>}/>}
      </div>
    </Card>}
    {(isNum(today?.weightKg) || isNum(today?.bodyFatPct)) && <Card>
      <SectionTitle icon={Scale}>Body measurements</SectionTitle>
      <div className="paired-stats">
        {isNum(today.weightKg) && <Stat label="Weight" value={nf(today.weightKg,1)} unit="kg"
          sub={weightGap !== null && `${nf(Math.abs(weightGap),1)} kg ${weightGap > 0 ? 'above' : weightGap < 0 ? 'below' : 'from'} target · ${nf(profile.targetWeightKg,1)} kg`}/>}
        {isNum(today.bodyFatPct) && <Stat label="Body fat" value={nf(today.bodyFatPct,1)} unit="%"/>}
      </div><SectionLink onClick={() => onNavigate('trends')}>View trends</SectionLink>
    </Card>}
    {coach?.todayNote && <Card className="wide-card"><SectionTitle icon={NotebookPen}>Coach note</SectionTitle><p className="reading-text">{coach.todayNote}</p>
      <SectionLink onClick={() => onNavigate('coach')}>View coach</SectionLink></Card>}
  </div>;
}
