// カレンダー画面コンポーネント (月間・週間ビュー、日本の祝日表示、実績/目標インジケータ、予定表示)
import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { 
  formatDateKey, 
  formatMinutesJapanese, 
  getTargetMinutesForDate, 
  isDayOff, 
  WEEKDAY_NAMES 
} from '../../utils/date';
import { getHolidayName } from '../../utils/holidays';
import { DayDetailModal } from './DayDetailModal';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  LayoutGrid, 
  CalendarDays
} from 'lucide-react';

export const CalendarView: React.FC = () => {
  const { settings, studyLogs, events, dayOverrides } = useAppStore();
  const weekStartsOn = settings.goals.weekStartsOn;

  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const dailyStudyMap = new Map<string, number>();
  for (const log of studyLogs) {
    dailyStudyMap.set(log.date, (dailyStudyMap.get(log.date) || 0) + log.durationMinutes);
  }

  const dailyEventMap = new Map<string, typeof events>();
  for (const evt of events) {
    const list = dailyEventMap.get(evt.date) || [];
    list.push(evt);
    dailyEventMap.set(evt.date, list);
  }

  const handlePrev = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const orderedWeekdays = [];
  for (let i = 0; i < 7; i++) {
    const dayIndex = (weekStartsOn + i) % 7;
    orderedWeekdays.push({
      index: dayIndex,
      name: WEEKDAY_NAMES[dayIndex],
      isWeekend: dayIndex === 0 || dayIndex === 6,
    });
  }

  const getMonthDays = (): Date[] => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const days: Date[] = [];
    const firstDayIndex = firstDayOfMonth.getDay();
    const diff = (firstDayIndex - weekStartsOn + 7) % 7;

    for (let i = diff; i > 0; i--) {
      days.push(new Date(year, month, 1 - i));
    }

    for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
      days.push(new Date(year, month, i));
    }

    const remainder = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remainder; i++) {
      days.push(new Date(year, month + 1, i));
    }

    return days;
  };

  const getWeekDays = (): Date[] => {
    const currDay = currentDate.getDay();
    const diff = (currDay - weekStartsOn + 7) % 7;
    const weekStart = new Date(currentDate);
    weekStart.setDate(currentDate.getDate() - diff);

    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const displayDays = viewMode === 'month' ? getMonthDays() : getWeekDays();
  const todayStr = formatDateKey(new Date());

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CalendarIcon className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl sm:text-2xl font-black text-slate-800">
            {year}年 {month + 1}月
          </h2>
          <button
            onClick={handleToday}
            className="text-xs font-semibold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
          >
            今日
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewMode('month')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'month' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              月間
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'week' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              週間
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handlePrev}
              className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition"
              title="前へ"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition"
              title="次へ"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold py-2.5">
          {orderedWeekdays.map(w => (
            <div
              key={w.index}
              className={
                w.index === 0
                  ? 'text-rose-600'
                  : w.index === 6
                  ? 'text-blue-600'
                  : 'text-slate-600'
              }
            >
              {w.name}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {displayDays.map(dateObj => {
            const dateStr = formatDateKey(dateObj);
            const isCurrentMonth = dateObj.getMonth() === month;
            const isToday = dateStr === todayStr;
            const holidayName = getHolidayName(dateStr);
            const override = dayOverrides[dateStr];
            const isOff = isDayOff(dateStr, override);
            const targetMin = getTargetMinutesForDate(dateStr, settings.goals, override);
            const actualMin = dailyStudyMap.get(dateStr) || 0;
            const dayEventsList = dailyEventMap.get(dateStr) || [];
            const isAchieved = targetMin > 0 && actualMin >= targetMin;
            const progressRatio = targetMin > 0 ? Math.min(1, actualMin / targetMin) : 0;

            return (
              <div
                key={dateStr}
                onClick={() => setSelectedDateStr(dateStr)}
                className={`min-h-[95px] sm:min-h-[115px] p-1.5 sm:p-2 cursor-pointer transition flex flex-col justify-between hover:bg-blue-50/40 relative ${
                  !isCurrentMonth && viewMode === 'month' ? 'bg-slate-50/60 opacity-40' : 'bg-white'
                } ${isToday ? 'ring-2 ring-blue-500 ring-inset bg-blue-50/20' : ''}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`text-xs sm:text-sm font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : dateObj.getDay() === 0 || holidayName
                          ? 'text-rose-600'
                          : dateObj.getDay() === 6
                          ? 'text-blue-600'
                          : 'text-slate-700'
                      }`}
                    >
                      {dateObj.getDate()}
                    </span>

                    <div className="flex items-center gap-1">
                      {override && (
                        <span className="text-[10px] text-amber-600 bg-amber-50 px-1 rounded font-bold" title={override.note || '目標上書きあり'}>
                          ★
                        </span>
                      )}
                      <span className={`text-[10px] px-1 py-0.2 rounded font-medium ${isOff ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'}`}>
                        {isOff ? '休' : '平'}
                      </span>
                    </div>
                  </div>

                  {holidayName && (
                    <div className="text-[10px] text-rose-600 font-semibold truncate mb-1" title={holidayName}>
                      {holidayName}
                    </div>
                  )}

                  <div className="space-y-0.5">
                    {dayEventsList.slice(0, 2).map(evt => (
                      <div
                        key={evt.id}
                        className="text-[10px] truncate px-1 py-0.5 rounded bg-blue-100/70 text-blue-800 font-medium border border-blue-200"
                        title={evt.title}
                      >
                        {evt.title}
                      </div>
                    ))}
                    {dayEventsList.length > 2 && (
                      <div className="text-[9px] text-slate-400 font-bold px-1">
                        +{dayEventsList.length - 2}件
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-1 pt-1 border-t border-slate-100/80">
                  <div className="flex items-center justify-between text-[10px] font-mono leading-tight">
                    <span className={`font-bold ${isAchieved ? 'text-emerald-600' : actualMin > 0 ? 'text-blue-600' : 'text-slate-400'}`}>
                      {formatMinutesJapanese(actualMin)}
                    </span>
                    <span className="text-slate-400">
                      / {formatMinutesJapanese(targetMin)}
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 rounded-full h-1 mt-1 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isAchieved ? 'bg-emerald-500' : actualMin > 0 ? 'bg-blue-500' : 'bg-transparent'
                      }`}
                      style={{ width: `${Math.round(progressRatio * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedDateStr && (
        <DayDetailModal
          dateStr={selectedDateStr}
          onClose={() => setSelectedDateStr(null)}
        />
      )}
    </div>
  );
};
