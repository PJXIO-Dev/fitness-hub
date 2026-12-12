import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Clock, Moon, RefreshCw, Sun, WifiOff } from 'lucide-react';
import BottomDock from './components/BottomDock.jsx';
import { Card } from './components/Card.jsx';
import { LogoMark } from './components/Icons.jsx';
import TodayPage from './pages/TodayPage.jsx';
import NutritionPage from './pages/NutritionPage.jsx';
import CoachPage from './pages/CoachPage.jsx';
import { fmtUpdated, loadFitness } from './lib/fitness.js';
import { readChoice, saveChoice, resolvePlan } from './lib/plan.js';

const SleepPage = lazy(() => import('./pages/SleepPage.jsx'));
const TrainingPage = lazy(() => import('./pages/TrainingPage.jsx'));
const TrendsPage = lazy(() => import('./pages/TrendsPage.jsx'));

const PAGES = {
  today: TodayPage,
  training: TrainingPage,
  nutrition: NutritionPage,
  sleep: SleepPage,
  trends: TrendsPage,
  coach: CoachPage,
};

function initialTheme() {
  try {
    const saved = localStorage.getItem('fitness-hub-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage failure
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function LoadingState() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading fitness data">
      <div className="skeleton h-44 rounded-[28px]" />
      <div className="dashboard-grid">
        <div className="skeleton h-64 rounded-[22px]" />
        <div className="skeleton h-64 rounded-[22px]" />
      </div>
      <p className="text-center text-sm text-muted">Loading your fitness data…</p>
    </div>
  );
}

function ErrorState({ onRetry }) {
  return (
    <Card className="mt-6 text-center" role="alert">
      <WifiOff className="mx-auto h-8 w-8 text-muted" />
      <h2 className="mt-3 font-display text-lg font-bold">Couldn&apos;t load fitness data</h2>
      <p className="mt-1 text-sm text-muted">Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className="mt-4 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface">
        Retry
      </button>
    </Card>
  );
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [{ tab, workoutId }, setPage] = useState({ tab: 'today' });
  const [data, setData] = useState(null);
  const [choice, setChoice] = useState(readChoice);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101312' : '#f5f7f6');
    try {
      localStorage.setItem('fitness-hub-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    loadFitness(controller.signal)
      .then((d) => {
        setData(d);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const Page = PAGES[tab];
  const plan = data && resolvePlan(data, choice);

  function changePlan(selection) {
    saveChoice(selection);
    setChoice(selection);
  }

  function navigate(next, workoutId) {
    setPage({ tab: next, workoutId });
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <header className="topbar">
        <div className="mast-inner">
          <button className="brand" onClick={() => navigate('today')} aria-label="Fitness Hub home">
            <span className="brand-mark">
              <LogoMark size={21} />
            </span>
            <span className="brand-text">Fitness Hub</span>
          </button>
          <BottomDock activeTab={tab} onChangeTab={navigate} />
          <div className="header-tools">
            <button onClick={() => setReloadKey((k) => k + 1)} aria-label="Refresh data" title="Refresh data">
              <RefreshCw size={17} className={status === 'loading' ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>
      <main className="workspace">
        {status === 'loading' && !data && <LoadingState />}
        {status === 'error' && !data && <ErrorState onRetry={() => setReloadKey((k) => k + 1)} />}
        {status === 'error' && data && (
          <p className="refresh-error" role="alert">
            Refresh failed. Showing the last loaded data.{' '}
            <button onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
          </p>
        )}
        {data && (
          <Suspense fallback={<LoadingState />}>
            <Page key={tab} data={data} plan={plan} onChangePlan={changePlan} workoutId={workoutId} onNavigate={navigate} />
          </Suspense>
        )}
        {data?.lastUpdated && (
          <footer className="updated">
            <Clock size={13} aria-hidden="true" />
            Updated <time dateTime={data.lastUpdated}>{fmtUpdated(data.lastUpdated)}</time>
          </footer>
        )}
      </main>
    </>
  );
}
