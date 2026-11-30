// 分析・集計画面コンポーネント (日/週/月集計グラフ、科目別進捗・構成比、逆算シミュレーション詳細)
import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { 
  formatDateKey, 
  formatMinutesJapanese, 
  formatMinutesHours, 
  getTargetMinutesForDate, 
  WEEKDAY_NAMES 
} from '../../utils/date';
import { calculateExamSimulation } from '../../utils/calculation';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  ReferenceLine
} from 'recharts';
import { 
  TrendingUp, 
  PieChart as PieIcon, 
  Calculator, 
  BarChart2, 
  ChevronLeft, 
  ChevronRight,
  Clock
} from 'lucide-react';

export const AnalyticsView: React.FC = () => {
  const { settings, subjects, exams, dayOverrides, studyLogs } = useAppStore();
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week');
  const [baseDate, setBaseDate] = useState<Date>(new Date());

  const primaryExam = exams.find(e => e.isPrimary) || exams[0];
  const examSim = calculateExamSimulation(primaryExam, studyLogs, settings.goals, dayOverrides);

  const handlePrev = () => {
    const d = new Date(baseDate);
    if (period === 'day') d.setDate(d.getDate() - 1);
    else if (period === 'week') d.setDate(d.getDate() - 7);
    else if (period === 'month') d.setMonth(d.getMonth() - 1);
    setBaseDate(d);
  };

  const handleNext = () => {
    const d = new Date(baseDate);
    if (period === 'day') d.setDate(d.getDate() + 1);
    else if (period === 'week') d.setDate(d.getDate() + 7);
    else if (period === 'month') d.setMonth(d.getMonth() + 1);
    setBaseDate(d);
  };

  const handleResetToday = () => {
    setBaseDate(new Date());
  };

  let periodTitle = '';
  let chartData: Array<{ label: string; [key: string]: any }> = [];
  let periodLogs: typeof studyLogs = [];
  let totalPeriodMinutes = 0;
  let targetPeriodMinutes = 0;
  let avgDailyMinutes = 0;

  if (period === 'day') {
    const dateStr = formatDateKey(baseDate);
    const dayName = WEEKDAY_NAMES[baseDate.getDay()];
    periodTitle = `${dateStr} (${dayName})`;
    periodLogs = studyLogs.filter(l => l.date === dateStr);
    totalPeriodMinutes = periodLogs.reduce((s, l) => s + l.durationMinutes, 0);
    targetPeriodMinutes = getTargetMinutesForDate(dateStr, settings.goals, dayOverrides[dateStr]);
    avgDailyMinutes = totalPeriodMinutes;

    const subMap = new Map<string, number>();
    periodLogs.forEach(l => {
      subMap.set(l.subjectId, (subMap.get(l.subjectId) || 0) + l.durationMinutes);
    });
    chartData = subjects
      .filter(s => (subMap.get(s.id) || 0) > 0)
      .map(s => ({
        label: s.shortName,
        minutes: subMap.get(s.id) || 0,
        color: s.color,
      }));
  } else if (period === 'week') {
    const currDay = baseDate.getDay();
    const diff = (currDay - settings.goals.weekStartsOn + 7) % 7;
    const weekStart = new Date(baseDate);
    weekStart.setDate(baseDate.getDate() - diff);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    periodTitle = `${formatDateKey(weekStart)} 〜 ${formatDateKey(weekEnd)}`;

    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      days.push(d);
    }

    chartData = days.map(d => {
      const dStr = formatDateKey(d);
      const dayLogs = studyLogs.filter(l => l.date === dStr);
      const actual = dayLogs.reduce((s, l) => s + l.durationMinutes, 0);
      const target = getTargetMinutesForDate(dStr, settings.goals, dayOverrides[dStr]);

      totalPeriodMinutes += actual;
      targetPeriodMinutes += target;
      periodLogs.push(...dayLogs);

      const dayObj: any = {
        label: `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAY_NAMES[d.getDay()]})`,
        total: actual,
        target,
      };

      subjects.forEach(s => {
        const subMin = dayLogs.filter(l => l.subjectId === s.id).reduce((sum, l) => sum + l.durationMinutes, 0);
        dayObj[s.id] = subMin;
      });

      return dayObj;
    });

    avgDailyMinutes = Math.round(totalPeriodMinutes / 7);
  } else {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    periodTitle = `${year}年 ${month + 1}月`;

    const lastDay = new Date(year, month + 1, 0).getDate();
    const daysInMonth: Date[] = [];
    for (let i = 1; i <= lastDay; i++) {
      daysInMonth.push(new Date(year, month, i));
    }

    chartData = daysInMonth.map(d => {
      const dStr = formatDateKey(d);
      const dayLogs = studyLogs.filter(l => l.date === dStr);
      const actual = dayLogs.reduce((s, l) => s + l.durationMinutes, 0);
      const target = getTargetMinutesForDate(dStr, settings.goals, dayOverrides[dStr]);

      totalPeriodMinutes += actual;
      targetPeriodMinutes += target;
      periodLogs.push(...dayLogs);

      return {
        label: `${d.getDate()}日`,
        total: actual,
        target,
      };
    });

    avgDailyMinutes = Math.round(totalPeriodMinutes / lastDay);
  }

  const periodSubjectMap = new Map<string, number>();
  periodLogs.forEach(l => {
    periodSubjectMap.set(l.subjectId, (periodSubjectMap.get(l.subjectId) || 0) + l.durationMinutes);
  });

  const totalSubjectMap = new Map<string, number>();
  studyLogs.forEach(l => {
    totalSubjectMap.set(l.subjectId, (totalSubjectMap.get(l.subjectId) || 0) + l.durationMinutes);
  });

  const pieChartData = subjects
    .map(s => ({
      name: s.name,
      shortName: s.shortName,
      color: s.color,
      value: periodSubjectMap.get(s.id) || 0,
    }))
    .filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BarChart2 className="w-6 h-6 text-blue-600" />
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              学習時間 集計・分析
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              {periodTitle}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setPeriod('day')}
              className={`px-3 py-1.5 rounded-lg transition ${
                period === 'day' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              日次
            </button>
            <button
              onClick={() => setPeriod('week')}
              className={`px-3 py-1.5 rounded-lg transition ${
                period === 'week' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              週次
            </button>
            <button
              onClick={() => setPeriod('month')}
              className={`px-3 py-1.5 rounded-lg transition ${
                period === 'month' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              月次
            </button>
          </div>

          <button
            onClick={handleResetToday}
            className="text-xs font-semibold px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
          >
            今
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={handlePrev}
              className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-600 transition"
              title="前へ"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-600 transition"
              title="次へ"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-slate-400 block mb-1">期間合計学習時間</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-800 font-mono">
              {formatMinutesJapanese(totalPeriodMinutes)}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              ({formatMinutesHours(totalPeriodMinutes)})
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">
            目標: {formatMinutesJapanese(targetPeriodMinutes)} (達成率 {targetPeriodMinutes > 0 ? Math.round((totalPeriodMinutes / targetPeriodMinutes) * 100) : 0}%)
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-slate-400 block mb-1">1日平均学習時間</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-blue-600 font-mono">
              {formatMinutesJapanese(avgDailyMinutes)}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              / 日
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">
            ペース配分を維持しましょう
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-slate-400 block mb-1">記録セッション数</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-800 font-mono">
              {periodLogs.length}
            </span>
            <span className="text-xs text-slate-400">セッション</span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">
            🍅 ポモドーロ: {periodLogs.filter(l => l.source === 'pomodoro').length}回
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              学習時間推移グラフ
            </span>
            <span className="text-xs text-slate-400 font-normal">単位: 分</span>
          </h3>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {period === 'week' ? (
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: any, name: any) => {
                      const num = Number(val) || 0;
                      if (name === 'target') return [formatMinutesJapanese(num), '目標時間'];
                      if (name === 'total') return [formatMinutesJapanese(num), '合計実績'];
                      const s = subjects.find(sub => sub.id === name);
                      return [formatMinutesJapanese(num), s ? s.shortName : String(name || '')];
                    }}
                  />
                  <ReferenceLine y={settings.goals.weekdayTargetMinutes} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: '平日目標', fill: '#94a3b8', fontSize: 10 }} />
                  {subjects.map(s => (
                    <Bar key={s.id} dataKey={s.id} stackId="a" fill={s.color} name={s.name} />
                  ))}
                </BarChart>
              ) : period === 'month' ? (
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={2} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: any) => [formatMinutesJapanese(Number(val) || 0), '学習時間']} />
                  <Bar dataKey="total" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: any) => [formatMinutesJapanese(Number(val) || 0), '学習時間']} />
                  <Bar dataKey="minutes" fill="#3B82F6" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || '#3B82F6'} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <PieIcon className="w-5 h-5 text-blue-600" />
              科目別構成比
            </h3>

            {pieChartData.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                この期間の記録はありません。
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieChartData}
                        dataKey="value"
                        nameKey="shortName"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {pieChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: any) => [formatMinutesJapanese(Number(val) || 0), '時間']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5 text-xs">
                  {pieChartData.map(item => {
                    const ratio = totalPeriodMinutes > 0 ? Math.round((item.value / totalPeriodMinutes) * 100) : 0;
                    return (
                      <div key={item.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-slate-700 truncate max-w-[120px]">{item.shortName}</span>
                        </div>
                        <span className="font-mono text-slate-800 font-semibold">
                          {formatMinutesJapanese(item.value)} ({ratio}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-600" />
          全期間の科目別累計と目標進捗
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <th className="py-3 px-3">科目名</th>
                <th className="py-3 px-3">累計学習時間</th>
                <th className="py-3 px-3">科目目標時間</th>
                <th className="py-3 px-3">進捗率</th>
                <th className="py-3 px-3 min-w-[180px]">進捗バー</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjects.map(s => {
                const totalMin = totalSubjectMap.get(s.id) || 0;
                const targetMin = s.targetTotalMinutes || 0;
                const pct = targetMin > 0 ? Math.min(100, Math.round((totalMin / targetMin) * 100)) : 0;

                return (
                  <tr key={s.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-3 font-semibold text-slate-800 flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                      {s.name}
                      {s.isArchived && (
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">アーカイブ</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">
                      {formatMinutesJapanese(totalMin)}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">
                      {targetMin > 0 ? formatMinutesJapanese(targetMin) : '未設定'}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-blue-600">
                      {pct}%
                    </td>
                    <td className="py-3 px-3">
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: s.color }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {examSim && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center gap-3">
            <Calculator className="w-6 h-6 text-blue-600" />
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                試験日までの逆算シミュレーション分析
              </h3>
              <p className="text-xs text-slate-500">
                目標試験: {examSim.exam.name} ({examSim.exam.examDate} / 残り {examSim.daysRemaining}日)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/50 space-y-2">
              <span className="text-xs font-bold text-blue-800 block">① 必要な学習ペース</span>
              <div className="text-2xl font-black text-blue-900 font-mono">
                {formatMinutesJapanese(examSim.requiredDailyMinutes)}
                <span className="text-xs font-normal text-slate-600"> / 日</span>
              </div>
              <p className="text-xs text-slate-600">
                目標総時間 {formatMinutesHours(examSim.exam.targetTotalMinutes)} に対し、残り {formatMinutesHours(examSim.remainingMinutes)} を試験日までに完了するために必要な1日平均時間です。
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
              <span className="text-xs font-bold text-slate-700 block">② 現在ペースでの予測</span>
              <div className="text-2xl font-black text-slate-800 font-mono">
                {formatMinutesHours(examSim.projectedTotalMinutes)}
              </div>
              <p className="text-xs text-slate-600">
                直近14日平均（{formatMinutesJapanese(examSim.recent14DaysAvgMinutes)}/日）のペースを維持した場合の試験日時点の予測累計時間。
                <strong className={`block mt-1 ${examSim.projectedShortfallOrSurplusMinutes >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {examSim.projectedShortfallOrSurplusMinutes >= 0
                    ? `目標より +${formatMinutesHours(examSim.projectedShortfallOrSurplusMinutes)} 余裕あり`
                    : `目標より ${formatMinutesHours(examSim.projectedShortfallOrSurplusMinutes)} 不足予測`}
                </strong>
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
              <span className="text-xs font-bold text-slate-700 block">③ 予定カレンダー上の確保時間</span>
              <div className="text-2xl font-black text-slate-800 font-mono">
                {formatMinutesHours(examSim.scheduledPlannedMinutes)}
              </div>
              <p className="text-xs text-slate-600">
                今後の平日・休日目標時間をすべて達成した場合に確保できる学習時間。
                <strong className={`block mt-1 ${examSim.scheduledBalanceMinutes >= 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {examSim.scheduledBalanceMinutes >= 0
                    ? `計画通り遂行で目標達成可能 (+${formatMinutesHours(examSim.scheduledBalanceMinutes)})`
                    : `目標に対して計画枠が ${formatMinutesHours(examSim.scheduledBalanceMinutes)} 不足`}
                </strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
