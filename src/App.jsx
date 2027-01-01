import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BedDouble, ChevronLeft, Moon, RefreshCw, Sun, UserRound, WifiOff } from 'lucide-react';
import { readStages, saveStages, stageNights } from './lib/stages.js';
import useDailyPlan from './lib/useDailyPlan.js';
import useFoodBook from './lib/useFoodBook.js';
import { withBook } from './lib/foodBook.js';
import useHevyRuns from './lib/useHevyRuns.js';
import useNutritionHistory from './lib/useNutritionHistory.js';
import usePublishedSleep from './lib/usePublishedSleep.js';
import { withPublishedSleep } from './lib/sleep.js';
import usePublishedHealth from './lib/usePublishedHealth.js';
import { healthNights, withPublishedHealth } from './lib/health.js';
import { loadCoachNotes } from './lib/coachNotes.js';
import { mergeShortcutSleep, parseShortcutSleep } from './lib/shortcutSleep.js';
import { sleepResult } from './lib/syncNotice.js';
import { ask } from './lib/confirm.js';
import BottomDock from './components/BottomDock.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { Card } from './components/Card.jsx';
import { LogoMark } from './components/Icons.jsx';
import SyncNotice from './components/SyncNotice.jsx';
import TodayPage from './pages/TodayPage.jsx';
import NutritionPage from './pages/NutritionPage.jsx';
import CoachPage from './pages/CoachPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import { fmtUpdated, loadFitness } from './lib/fitness.js';
import { startAutoRefresh } from './lib/refresh.js';
import { checkForUpdate, reloadWithCacheBuster } from './lib/versionCheck.js';
import { readChoice, saveChoice, resolvePlan } from './lib/plan.js';

const SleepPage = lazy(() => import('./pages/SleepPage.jsx'));
const TrainingPage = lazy(() => import('./pages/TrainingPage.jsx'));
const WorkoutHistoryPage = lazy(() => import('./pages/WorkoutHistoryPage.jsx'));
const TrendsPage = lazy(() => import('./pages/TrendsPage.jsx'));

const PAGES = {
  today: TodayPage,
  training: TrainingPage,
  history: WorkoutHistoryPage,
  nutrition: NutritionPage,
  sleep: SleepPage,
  trends: TrendsPage,
  coach: CoachPage,
  profile: ProfilePage,
};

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

class PageBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Card role="alert">
        <h2 className="font-display font-bold">This tab couldn’t load</h2>
        <p className="my-2 text-sm text-muted">You can still open the other tabs.</p>
        <a className="underline" href={'?refresh=' + Date.now()}>Reload Fitness Hub</a>
      </Card>
    );
  }
}

export default function App() {
  const [theme, setTheme] = useState(() => document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  const [{ tab, workoutId, section }, setPage] = useState({ tab: 'today' });
  const [feed, setData] = useState(null);
  const [savedStages, setSavedStages] = useState(readStages);
  const [sync, setSync] = useState(null); // what the iPhone shortcut just sent: { at, sleep }
  const [choice, setChoice] = useState(readChoice);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [reloadKey, setReloadKey] = useState(0);
  const [updateReady, setUpdateReady] = useState(false);
  const daily = useDailyPlan();
  const { nights: published, failed: sleepFailed } = usePublishedSleep(reloadKey, daily.date);
  const healthSync = usePublishedHealth(reloadKey, daily.date, sync?.at);
  const { days: health, weights, failed: healthFailed } = healthSync;
  const hevy = useHevyRuns(reloadKey, () => setReloadKey((k) => k + 1));
  const publishedNights = React.useMemo(() => ({ ...published, ...healthNights(health) }), [published, health]);
  const synced = React.useMemo(
    () => withPublishedHealth(withPublishedSleep(feed, published, savedStages), health, savedStages, weights),
    [feed, published, savedStages, health, weights],
  );
  // Keep local meals separate so a feed refresh cannot re-archive and double-count them.
  const archive = useNutritionHistory(synced);
  const book = useFoodBook(synced, reloadKey);
  const nutrition = archive && { ...archive, book, entries: withBook(archive.entries, book.days, book.hidden) };
  const data = synced && { ...synced, localMeals: book.days, hiddenMeals: book.hidden };

  useEffect(() => {
    async function receiveSleep() {
      const fragment = location.hash;
      if (!fragment.startsWith('#sleep-v1=')) return;
      history.replaceState(history.state, '', location.pathname + location.search);
      setPage({ tab: 'today' });
      window.scrollTo({ top: 0, behavior: 'instant' });
      const sleep = await saveSleep(fragment);
      if (sleep) setSync({ at: Date.now(), sleep });
    }
    async function saveSleep(fragment) {
      let received;
      try {
        received = parseShortcutSleep(decodeURIComponent(fragment));
      } catch (error) {
        return { error: error.message };
      }
      try {
        const key = 'fitness-hub-sleep-pair';
        if (localStorage.getItem(key) !== received.pairing) {
          if (!await ask({
            icon: BedDouble, tone: 'ok', title: 'Save sleep from your iPhone?', yes: 'Allow', no: 'Not now', must: true,
            text: 'Did you just run Fitness Hub Sync? Allow it to save sleep in this browser, now and on future runs.',
          })) {
            return null;
          }
          localStorage.setItem(key, received.pairing);
        }
        const next = mergeShortcutSleep(readStages(), received.nights);
        saveStages(next);
        setSavedStages(next);
        return sleepResult(next, received.nights);
      } catch {
        return { error: 'Couldn’t be saved. Allow browser storage and run the shortcut again.' };
      }
    }
    receiveSleep();
    window.addEventListener('hashchange', receiveSleep);
    return () => window.removeEventListener('hashchange', receiveSleep);
  }, []);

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
    Promise.all([loadFitness(controller.signal), loadCoachNotes(controller.signal)])
      .then(([d, coachNotes]) => {
        setData((previous) => ({ ...d, coachNotes: coachNotes ?? previous?.coachNotes }));
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey, daily.date]);

  useEffect(() => {
    function refreshOnReturn() {
      if (document.visibilityState === 'visible') setReloadKey(k => k + 1);
    }
    function resume(event) {
      if (event.persisted) refreshOnReturn();
    }
    document.addEventListener('visibilitychange', refreshOnReturn);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', refreshOnReturn);
      window.removeEventListener('pageshow', resume);
    };
  }, []);

  // The feed changes only when a commit lands, so re-read it on a timer while the tab is open.
  useEffect(() => startAutoRefresh(() => setReloadKey((k) => k + 1)), []);

  // A deploy replaces the hashed bundle behind a cached index.html. Check the
  // published HTML on load, tab return, Refresh and the 5-minute poll, and offer
  // a cache-busting reload when it names different entry assets.
  useEffect(() => {
    if (updateReady) return undefined;
    const controller = new AbortController();
    checkForUpdate({ base: import.meta.env.BASE_URL, signal: controller.signal }).then((stale) => {
      if (stale) setUpdateReady(true);
    });
    return () => controller.abort();
  }, [reloadKey, updateReady]);

  const nights = data && stageNights(data, savedStages, publishedNights);
  const Page = PAGES[tab];
  const plan = data && resolvePlan(data, choice, daily.date);
  const profileChild = tab === 'coach' || tab === 'trends' || tab === 'history';

  const parentTab = tab === 'history' && ['today', 'training'].includes(section) ? section : 'profile';

  function updateStages(next) {
    setSavedStages(next);
    try {
      saveStages(next);
      return true;
    } catch {
      return false;
    }
  }

  function changePlan(selection) {
    saveChoice(selection);
    setChoice(selection);
  }

  function navigate(next, workoutId, section) {
    setPage({ tab: next, workoutId, section });
    window.scrollTo({ top: 0, behavior: 'instant' });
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
            <button onClick={() => setReloadKey((k) => k + 1)} aria-label="Refresh data"
              title={data?.lastUpdated ? 'Refresh data · Updated ' + fmtUpdated(data.lastUpdated) : 'Refresh data'}>
              <RefreshCw size={17} className={status === 'loading' ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="profile-button" aria-label="Profile and reports" title="Profile and reports"
              aria-current={tab === 'profile' ? 'page' : profileChild ? 'location' : undefined}
              onClick={() => navigate('profile')}>
              <span><UserRound size={20} strokeWidth={2.1} /></span>
            </button>
          </div>
        </div>
      </header>
      <main className="workspace">
        {updateReady && (
          <p className="update-banner" role="status">
            A new version of Fitness Hub is ready.{' '}
            <button type="button" title="Reload with the latest version" onClick={() => reloadWithCacheBuster()}>Reload</button>
          </p>
        )}
        {tab === 'today' && sync && <SyncNotice sync={sync} health={healthSync} today={daily.date} onClose={() => setSync(null)} />}
        {status === 'loading' && !data && <LoadingState />}
        {status === 'error' && !data && <ErrorState onRetry={() => setReloadKey((k) => k + 1)} />}
        {status === 'error' && data && (
          <p className="refresh-error" role="alert">
            Refresh failed. Showing the last loaded data.{' '}
            <button onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
          </p>
        )}
        {sleepFailed && status === 'ready' && (tab === 'sleep' || tab === 'today') && (
          <p className="refresh-error" role="alert">
            Sleep data couldn’t refresh. Readings may be incomplete.{' '}
            <button onClick={() => setReloadKey(k => k + 1)}>Retry</button>
          </p>
        )}
        {healthFailed && status === 'ready' && (tab === 'sleep' || tab === 'today') && (
          <p className="refresh-error" role="alert">
            Steps and sleep couldn’t refresh. Readings may be incomplete.{' '}
            <button onClick={() => setReloadKey(k => k + 1)}>Retry</button>
          </p>
        )}
        {data && (
          <PageBoundary key={tab + (section || '')}>
            {profileChild && (
              <button className="profile-back" onClick={() => navigate(parentTab)}>
                <ChevronLeft size={17} /> {parentTab[0].toUpperCase() + parentTab.slice(1)}
              </button>
            )}
            <Suspense fallback={<LoadingState />}>
              <Page key={tab} data={data} plan={plan} onChangePlan={changePlan}
                savedStages={savedStages} updateStages={updateStages} nights={nights}
                daily={daily} nutrition={nutrition} hevy={hevy} section={section} workoutId={workoutId} onNavigate={navigate} />
            </Suspense>
          </PageBoundary>
        )}
      </main>
      <ConfirmDialog />
    </>
  );
}
