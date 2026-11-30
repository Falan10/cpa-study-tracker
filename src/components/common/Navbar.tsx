// 共通ナビゲーションバー (レスポンシブ・タイマー継続バッジ付き)
import React from 'react';
import { useTimer } from '../../store/useTimer';
import { formatSecondsClock } from '../../utils/date';
import { 
  LayoutDashboard, 
  Timer, 
  Calendar, 
  BarChart2, 
  Settings, 
  GraduationCap
} from 'lucide-react';

export type NavTab = 'dashboard' | 'timer' | 'calendar' | 'analytics' | 'settings';

interface NavbarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, onSelectTab }) => {
  const { isRunning, timeLeftSeconds, phase } = useTimer();

  const navItems: Array<{ id: NavTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'dashboard', label: 'ダッシュボード', icon: LayoutDashboard },
    { id: 'timer', label: 'タイマー', icon: Timer },
    { id: 'calendar', label: 'カレンダー・予定', icon: Calendar },
    { id: 'analytics', label: '分析・集計', icon: BarChart2 },
    { id: 'settings', label: '設定・データ', icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* ロゴ */}
          <div 
            onClick={() => onSelectTab('dashboard')} 
            className="flex items-center gap-2.5 cursor-pointer group select-none"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-slate-800 leading-tight">
                CPA Tracker
              </div>
              <div className="text-[10px] text-slate-400 font-medium">
                公認会計士試験 学習管理
              </div>
            </div>
          </div>

          {/* デスクトップナビゲーション */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
                    isActive
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* 右端: タイマー稼働中ミニステータス */}
          <div className="flex items-center gap-3">
            {isRunning && currentTab !== 'timer' && (
              <button
                onClick={() => onSelectTab('timer')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-sm animate-pulse hover:bg-amber-100 transition"
                title="タイマー画面へ"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>
                  {phase === 'focus' ? '🍅 集中' : '☕ 休憩'}: {formatSecondsClock(timeLeftSeconds)}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* モバイルボトムナビゲーションバー */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-2 py-1 shadow-lg">
        <div className="flex items-center justify-around">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center py-1.5 px-2 rounded-lg text-[10px] font-semibold transition ${
                  isActive ? 'text-blue-600' : 'text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
