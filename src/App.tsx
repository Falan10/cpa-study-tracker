// メインアプリケーションコンポーネント
import React, { useState, useEffect } from 'react';
import { AppStoreProvider } from './store/useAppStore';
import { TimerProvider } from './store/useTimer';
import { Navbar } from './components/common/Navbar';
import type { NavTab } from './components/common/Navbar';
import { DashboardView } from './components/dashboard/DashboardView';
import { TimerView } from './components/timer/TimerView';
import { CalendarView } from './components/calendar/CalendarView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { SettingsView } from './components/settings/SettingsView';

const TAB_HASH_MAP: Record<string, NavTab> = {
  '#/timer': 'timer',
  '#/calendar': 'calendar',
  '#/analytics': 'analytics',
  '#/settings': 'settings',
};

const TAB_TO_HASH: Record<NavTab, string> = {
  dashboard: '#/',
  timer: '#/timer',
  calendar: '#/calendar',
  analytics: '#/analytics',
  settings: '#/settings',
};

const MainContent: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#/settings')) return 'settings';
    return TAB_HASH_MAP[hash] || 'dashboard';
  });
  const [settingsTabRequest, setSettingsTabRequest] = useState<'goals' | 'subjects' | 'exams' | 'backup'>('goals');

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#/settings')) {
        setCurrentTab('settings');
        if (hash === '#/settings/backup') {
          setSettingsTabRequest('backup');
        }
        return;
      }
      const tab = TAB_HASH_MAP[hash] || 'dashboard';
      setCurrentTab(tab);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleSelectTab = (tab: NavTab, subTab?: 'goals' | 'subjects' | 'exams' | 'backup') => {
    if (tab === 'settings' && subTab) {
      setSettingsTabRequest(subTab);
      window.location.hash = subTab === 'backup' ? '#/settings/backup' : '#/settings';
    } else {
      if (tab === 'settings') setSettingsTabRequest('goals');
      window.location.hash = TAB_TO_HASH[tab];
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar currentTab={currentTab} onSelectTab={handleSelectTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        {currentTab === 'dashboard' && <DashboardView onNavigate={handleSelectTab} />}
        {currentTab === 'timer' && <TimerView />}
        {currentTab === 'calendar' && <CalendarView />}
        {currentTab === 'analytics' && <AnalyticsView />}
        {currentTab === 'settings' && <SettingsView initialTab={settingsTabRequest} />}
      </main>

      <footer className="hidden md:block py-6 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        公認会計士試験 学習管理Webアプリ (CPA Study Tracker v1.0) &copy; 2026
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <TimerProvider>
        <MainContent />
      </TimerProvider>
    </AppStoreProvider>
  );
};

export default App;
