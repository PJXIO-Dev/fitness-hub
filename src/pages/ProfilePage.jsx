import React from 'react';
import { BicepsFlexed, CalendarDays, ChevronRight, Dumbbell, Scale, Sparkles, TrendingUp, UserRound } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import WeeklyVolume from '../components/WeeklyVolume.jsx';
import { fmtDay, hasItems, isNum, nf } from '../lib/fitness.js';
import './profile.css';

export default function ProfilePage({ data, onNavigate }) {
  const { profile, today = {}, trends } = data;
  const readings = [
    ['Weight', today.weightKg, 'kg'],
    ['Body fat', today.bodyFatPct, '%'],
    ['Resting HR', today.restingHr, 'bpm'],
    ['HRV', today.hrv, 'ms'],
  ].filter(([, value]) => isNum(value));
  const links = [
    ['Coach', Sparkles, 'move', 'coach'],
    ['History', Dumbbell, 'fuel', 'history'],
    ['Activity', TrendingUp, 'sleep'],
    (hasItems(data.workouts) || hasItems(data.prs)) &&
      ['Monthly', CalendarDays, 'protein'],
    hasItems(data.workouts) && ['Muscles', BicepsFlexed, 'fuel'],
    ['Body', Scale, 'fat'],
  ].filter(Boolean);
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
        {links.map(([section, Icon, tone, page]) => (
          <button key={section} onClick={() => page ? onNavigate(page) : onNavigate('trends', null, section)}>
            <span className={'chip-icon tone-' + tone}><Icon size={19} /></span>
            <strong>{reportNames[section]}</strong>
            <ChevronRight size={17} />
          </button>
        ))}
      </Card>
      <div className="side-stack">
        {readings.length > 0 && (
          <Card className="profile-readings">
            <h2>Body &amp; recovery <small>{fmtDay(today.date)}</small></h2>
            <dl>
              {readings.map(([label, value, unit]) => (
                <div key={label}><dt>{label}</dt><dd>{nf(value, 1)} <small>{unit}</small></dd></div>
              ))}
            </dl>
          </Card>
        )}
        {hasVolume && <WeeklyVolume series={trends.weeklyVolume} />}
      </div>
    </div>
  );
}

export const reportNames = {
  Coach: 'Coach',
  History: 'Workout history',
  Activity: 'Activity trends',
  Monthly: 'Monthly report',
  Muscles: 'Muscle groups',
  Body: 'Body composition',
};
