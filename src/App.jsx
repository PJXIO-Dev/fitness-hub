import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Moon, RefreshCw, Sun, WifiOff } from 'lucide-react';
import BottomDock from './components/BottomDock.jsx';
import { Card } from './components/Card.jsx';
import TodayPage from './pages/TodayPage.jsx';
import TrainingPage from './pages/TrainingPage.jsx';
import NutritionPage from './pages/NutritionPage.jsx';
import TrendsPage from './pages/TrendsPage.jsx';
import CoachPage from './pages/CoachPage.jsx';
import { fmtUpdated, loadFitness } from './lib/fitness.js';

const PAGES = {
  today: TodayPage,
  training: TrainingPage,
  nutrition: NutritionPage,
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
      <div className="skeleton h-20 rounded-3xl bg-black/[0.06] dark:bg-white/[0.07]" />
      <div className="skeleton h-80 rounded-3xl bg-black/[0.06] dark:bg-white/[0.07]" />
      <div className="skeleton h-40 rounded-3xl bg-black/[0.06] dark:bg-white/[0.07]" />
      <p className="text-center text-sm text-muted dark:text-[#8d9a94]">Loading your fitness data…</p>
    </div>
  );
}

function ErrorState({ onRetry }) {
  return (
    <Card className="mt-6 text-center">
      <WifiOff className="mx-auto h-8 w-8 text-muted" />
      <h2 className="mt-3 font-display text-lg font-bold">Couldn&apos;t load fitness data</h2>
      <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">Check your connection and try again.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white dark:bg-[#f2f6f3] dark:text-ink"
      >
        Retry
      </button>
    </Card>
  );
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [tab, setTab] = useState('today');
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#101715' : '#eef5f0');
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

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const Page = PAGES[tab];

  return (
    <div className="mx-auto min-h-screen w-full max-w-xl px-4 pb-32 pt-[max(1rem,env(safe-area-inset-top))] md:max-w-2xl">
      <header className="mb-5 flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-move text-white shadow-card">
            <Activity className="h-5 w-5" strokeWidth={2.6} />
          </div>
          <div className="leading-tight">
            <div className="font-display text-[15px] font-extrabold tracking-tight">Fitness Hub</div>
            {data?.lastUpdated && (
              <div className="text-[11px] text-muted dark:text-[#8d9a94]">
                Updated {fmtUpdated(data.lastUpdated)}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            aria-label="Refresh data"
            title="Refresh"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-muted shadow-card transition hover:text-ink dark:bg-[#171d1b]/90 dark:text-[#8d9a94] dark:shadow-card-dark dark:hover:text-white"
          >
            <RefreshCw className={`h-[17px] w-[17px] ${status === 'loading' ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title="Toggle theme"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-muted shadow-card transition hover:text-ink dark:bg-[#171d1b]/90 dark:text-[#8d9a94] dark:shadow-card-dark dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
          </button>
        </div>
      </header>

      <main>
        {status === 'loading' && !data && <LoadingState />}
        {status === 'error' && !data && <ErrorState onRetry={() => setReloadKey((k) => k + 1)} />}
        {data && (
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <Page data={data} />
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <BottomDock activeTab={tab} onChangeTab={setTab} />
    </div>
  );
}
