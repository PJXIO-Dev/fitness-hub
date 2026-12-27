import React from 'react';
import { BicepsFlexed, CalendarDays, ChevronRight, Dumbbell, Scale, Sparkles, TrendingUp, UserRound } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import WeeklyVolume from '../components/WeeklyVolume.jsx';
import { fmtDay, hasItems, isNum, nf } from '../lib/fitness.js';
import './profile.css';

export default function ProfilePage({ data, onNavigate }) {
  const { profile, today = {}, trends } = data;
  const weighed = trends?.weight?.at(-1);
  const readings = [
    ['Weight', today.weightKg, 'kg', weighed && weighed.value === today.weightKg ? weighed.date : today.date],
    ['Body fat', today.bodyFatPct, '%'],
    ['Resting HR', today.restingHr, 'bpm'],
    ['HRV', today.hrv, 'ms'],
  ].filter(([, value]) => isNum(value));
  const links = ['Coach', 'History', 'Activity',
    (hasItems(data.workouts) || hasItems(data.prs)) && 'Monthly',
    hasItems(data.workouts) && 'Muscles',
    'Body'].filter(Boolean);
  const hasVolume = trends?.weeklyVolume?.some(w => w.week && isNum(w.volumeKg));

  return (
    <div className="dashboard-grid profile-page">
      <header className="page-heading">
        <div className="heading-title">
          <span className="heading-icon"><UserRound size={25} /></span>
          <h1>{profile?.name || 'Profile'}</h1>
        </div>
      </header>
      <Card className={'profile-links' + (!readings.length && !hasVolume ? ' wide-card' : '')}>
        <h2>Coach &amp; reports</h2>
        {links.map(section => {
          const { name, Icon, tone, page } = reports[section];
          return (
            <button key={section} onClick={() => page ? onNavigate(page) : onNavigate('trends', null, section)}>
              <span className={'chip-icon tone-' + tone}><Icon size={19} /></span>
              <strong>{name}</strong>
              <ChevronRight size={17} />
            </button>
          );
        })}
      </Card>
      <div className="side-stack">
        {readings.length > 0 && (
          <Card className="profile-readings">
            <h2>Body &amp; recovery</h2>
            <dl>
              {readings.map(([label, value, unit, date = today.date]) => (
                <div key={label}><dt>{label} · {fmtDay(date)}</dt><dd>{nf(value, 1)} <small>{unit}</small></dd></div>
              ))}
            </dl>
          </Card>
        )}
        {hasVolume && <WeeklyVolume series={trends.weeklyVolume} />}
      </div>
    </div>
  );
}

// Each report page opens under the same name, icon and colour as its link here.
export const reports = {
  Coach: { name: 'Coach', Icon: Sparkles, tone: 'move', page: 'coach' },
  History: { name: 'Workout history', Icon: Dumbbell, tone: 'fuel', page: 'history' },
  Activity: { name: 'Activity trends', Icon: TrendingUp, tone: 'sleep' },
  Monthly: { name: 'Monthly report', Icon: CalendarDays, tone: 'protein' },
  Muscles: { name: 'Muscle groups', Icon: BicepsFlexed, tone: 'fuel' },
  Body: { name: 'Body composition', Icon: Scale, tone: 'fat' },
};
