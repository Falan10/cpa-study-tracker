// ダッシュボード画面コンポーネント (試験日カウントダウン・逆算指標・今日の実績・ストリーク・科目バランス)
import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useTimer } from '../../store/useTimer';
import { formatDateKey, formatMinutesJapanese, formatMinutesHours, getTargetMinutesForDate } from '../../utils/date';
import { calculateStreak } from '../../utils/streak';
import { calculateExamSimulation } from '../../utils/calculation';
import { 
  Flame, 
  Target, 
  Calendar, 
  Clock, 
  Play, 
  ArrowRight,
  Sparkles,
  BookOpen
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

interface DashboardViewProps {
  onNavigate: (tab: 'dashboard' | 'timer' | 'calendar' | 'analytics' | 'settings') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { settings, subjects, exams, dayOverrides, events, studyLogs } = useAppStore();
  const { isRunning, timeLeftSeconds, selectedSubjectId } = useTimer();

  const todayStr = formatDateKey(new Date());
  const override = dayOverrides[todayStr];
  const todayTargetMinutes = getTargetMinutesForDate(todayStr, settings.goals, override);

  // 本日の学習ログ集計
  const todayLogs = studyLogs.filter(l => l.date === todayStr);
  const todayStudiedMinutes = todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const todayProgress = todayTargetMinutes > 0 ? Math.min(100, Math.round((todayStudiedMinutes / todayTargetMinutes) * 100)) : 0;

  // 本日の予定
  const todayEvents = events.filter(e => e.date === todayStr);

  // ストリーク
  const streakInfo = calculateStreak(studyLogs, settings.goals, dayOverrides);

  // メイン試験シミュレーション
  const primaryExam = exams.find(e => e.isPrimary) || exams[0];
  const examSim = calculateExamSimulation(primaryExam, studyLogs, settings.goals, dayOverrides);

  // 直近7日間の科目別学習時間
  const past7DaysStr = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    past7DaysStr.add(formatDateKey(d));
  }
  const recentLogs = studyLogs.filter(l => past7DaysStr.has(l.date));
  const subjectMap = new Map<string, number>();
  for (const log of recentLogs) {
    subjectMap.set(log.subjectId, (subjectMap.get(log.subjectId) || 0) + log.durationMinutes);
  }

  const subjectChartData = subjects
    .map(s => ({
      name: s.name,
      shortName: s.shortName,
      color: s.color,
      value: subjectMap.get(s.id) || 0,
    }))
    .filter(item => item.value > 0);

  const activeTimerSub = subjects.find(s => s.id === selectedSubjectId);

  return (
    <div className="space-y-6">
      {/* 1. メイン試験カウントダウン & 逆算ヒーローバナー */}
      {examSim ? (
        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 text-blue-300 text-xs sm:text-sm font-semibold uppercase tracking-wider">
                <Target className="w-4 h-4" />
                メイン目標試験
              </div>
              <button
                onClick={() => onNavigate('analytics')}
                className="text-xs text-blue-300 hover:text-white flex items-center gap-1 transition underline underline-offset-4"
              >
                逆算シミュレーション詳細へ
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-2">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {examSim.exam.name}
                </h2>
                <div className="text-sm text-slate-300 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-400" />
                  試験日: <strong className="text-white">{examSim.exam.examDate}</strong>
                </div>

                <div className="pt-2 flex items-baseline gap-3">
                  <span className="text-xs sm:text-sm text-slate-300">試験まで残り</span>
                  <span className="text-5xl sm:text-6xl font-black font-mono text-amber-400 tracking-tight">
                    {examSim.daysRemaining}
                  </span>
                  <span className="text-xl sm:text-2xl font-bold text-slate-200">日</span>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3 bg-white/10 p-4 rounded-2xl backdrop-blur-sm border border-white/10">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-300 block">合格への必要1日平均</span>
                  <span className="text-xl sm:text-2xl font-extrabold text-white font-mono">
                    {formatMinutesJapanese(examSim.requiredDailyMinutes)}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    残り {formatMinutesHours(examSim.remainingMinutes)} 達成へ
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-slate-300 block">直近14日ペース</span>
                  <span className="text-xl sm:text-2xl font-extrabold text-white font-mono">
                    {formatMinutesJapanese(examSim.recent14DaysAvgMinutes)}/日
                  </span>
                  <span className={`text-[10px] block font-medium ${examSim.projectedShortfallOrSurplusMinutes >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {examSim.projectedShortfallOrSurplusMinutes >= 0 
                      ? `+${formatMinutesHours(examSim.projectedShortfallOrSurplusMinutes)} 余裕予測` 
                      : `${formatMinutesHours(examSim.projectedShortfallOrSurplusMinutes)} 不足予測`}
                  </span>
                </div>

                <div className="col-span-2 pt-2 border-t border-white/10">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">累計目標進捗 ({examSim.progressPercentage}%)</span>
                    <span className="text-slate-200 font-mono">
                      {formatMinutesHours(examSim.totalStudiedMinutes)} / {formatMinutesHours(examSim.exam.targetTotalMinutes)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-blue-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${examSim.progressPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center">
          <p className="text-slate-500">試験日が設定されていません。設定画面から登録してください。</p>
        </div>
      )}

      {/* 2. 状態カード */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                本日の目標達成度
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">
                {todayProgress}%
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-800 font-mono">
                  {formatMinutesJapanese(todayStudiedMinutes)}
                </span>
                <span className="text-sm text-slate-400">
                  / {formatMinutesJapanese(todayTargetMinutes)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {todayStudiedMinutes >= todayTargetMinutes
                  ? '🎉 本日の目標時間を達成しました！素晴らしい継続力です。'
                  : `あと ${formatMinutesJapanese(Math.max(0, todayTargetMinutes - todayStudiedMinutes))} で目標達成`}
              </p>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-2.5 mt-4 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  todayStudiedMinutes >= todayTargetMinutes ? 'bg-emerald-500' : 'bg-blue-600'
                }`}
                style={{ width: `${todayProgress}%` }}
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>予定: {todayEvents.length > 0 ? `${todayEvents[0].title}` : '特になし'}</span>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-blue-600 hover:underline font-medium"
            >
              予定表へ
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" />
                継続ストリーク
              </span>
              {streakInfo.isTodayAchieved && (
                <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  本日達成済み
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black text-amber-500 font-mono">
                {streakInfo.currentStreak}
              </span>
              <span className="text-base font-bold text-slate-700">日連続</span>
            </div>

            <p className="text-xs text-slate-500 mt-2">
              最長記録: <strong className="text-slate-800">{streakInfo.longestStreak}日連続</strong>
              <br />
              判定条件: {settings.goals.streakRule.type === 'min_minutes'
                ? `1日 ${settings.goals.streakRule.minMinutes}分以上の学習`
                : `1日目標の ${Math.round(settings.goals.streakRule.targetRatio * 100)}% 以上達成`}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>毎日コツコツが合格への近道です</span>
            <button
              onClick={() => onNavigate('settings')}
              className="text-blue-600 hover:underline font-medium"
            >
              条件変更
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-2xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-blue-100 uppercase tracking-wider flex items-center gap-1.5">
                <Play className="w-4 h-4 fill-current" />
                ポモドーロタイマー
              </span>
              {isRunning && (
                <span className="text-xs bg-white text-blue-700 font-bold px-2 py-0.5 rounded-full animate-pulse">
                  計測中
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold text-white">
              {isRunning ? 'セッション計測中' : '今すぐ学習を開始する'}
            </h3>
            <p className="text-xs text-blue-100 mt-1">
              選択中: {activeTimerSub?.name || '科目未選択'}
              <br />
              {isRunning ? `残り: ${Math.floor(timeLeftSeconds / 60)}分${timeLeftSeconds % 60}秒` : '25分集中 / 5分休憩サイクル'}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-blue-400/50 flex items-center justify-between">
            <button
              onClick={() => onNavigate('timer')}
              className="w-full py-2.5 px-4 bg-white hover:bg-blue-50 text-blue-600 font-bold rounded-xl shadow transition text-center text-sm flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              タイマー画面へ進む
            </button>
          </div>
        </div>
      </div>

      {/* 3. 直近7日間の科目別学習バランス & 直近の予定 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              直近7日間の科目バランス
            </h3>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs text-blue-600 hover:underline font-semibold"
            >
              全期間分析
            </button>
          </div>

          {subjectChartData.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              直近7日間の記録はありません。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subjectChartData}
                      dataKey="value"
                      nameKey="shortName"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {subjectChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [formatMinutesJapanese(Number(val) || 0), '時間']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 text-xs">
                {subjectChartData.map(item => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="font-medium text-slate-700 truncate max-w-[140px]">{item.shortName}</span>
                    </div>
                    <span className="font-bold text-slate-900 font-mono">
                      {formatMinutesJapanese(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                今後の主な予定
              </h3>
              <button
                onClick={() => onNavigate('calendar')}
                className="text-xs text-blue-600 hover:underline font-semibold"
              >
                カレンダー
              </button>
            </div>

            <div className="space-y-2.5">
              {events
                .filter(e => e.date >= todayStr)
                .slice(0, 4)
                .map(evt => (
                  <div
                    key={evt.id}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="text-[10px] text-blue-600 font-bold block">{evt.date}</span>
                      <strong className="text-slate-800 text-sm block mt-0.5">{evt.title}</strong>
                      {evt.memo && <span className="text-slate-500 block mt-0.5">{evt.memo}</span>}
                    </div>
                  </div>
                ))}
              {events.filter(e => e.date >= todayStr).length === 0 && (
                <div className="text-center py-8 text-slate-400 text-xs">
                  登録された今後の予定はありません。
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-center">
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs text-slate-600 hover:text-blue-600 font-medium transition"
            >
              ＋ カレンダーから予定を追加する
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
