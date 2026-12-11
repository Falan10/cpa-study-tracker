// 日別詳細モーダル（予定CRUD、日別目標オーバーライド、学習ログ手動追加・編集・削除）
import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { EventCategory } from '../../types';
import { 
  formatMinutesJapanese, 
  getTargetMinutesForDate, 
  isDayOff, 
  WEEKDAY_NAMES 
} from '../../utils/date';
import { getHolidayName } from '../../utils/holidays';
import { NumericInput } from '../common/NumericInput';
import { 
  X, 
  Plus, 
  Trash2, 
  Edit3, 
  Calendar as CalendarIcon, 
  Clock, 
  BookOpen, 
  Tag, 
  CheckCircle,
  AlertCircle
} from 'lucide-react';

interface DayDetailModalProps {
  dateStr: string;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<EventCategory, { label: string; color: string }> = {
  exam_prep: { label: '答練・模試', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  lecture: { label: '講義', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  private: { label: '私用・バイト', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  other: { label: 'その他', color: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const DayDetailModal: React.FC<DayDetailModalProps> = ({ dateStr, onClose }) => {
  const {
    settings,
    subjects,
    dayOverrides,
    setDayOverride,
    events,
    addEvent,
    updateEvent,
    deleteEvent,
    studyLogs,
    addStudyLog,
    updateStudyLog,
    deleteStudyLog,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'events' | 'logs' | 'override'>('events');

  const dateObj = new Date(`${dateStr}T00:00:00`);
  const dayName = WEEKDAY_NAMES[dateObj.getDay()];
  const holidayName = getHolidayName(dateStr);
  const override = dayOverrides[dateStr];
  const targetMinutes = getTargetMinutesForDate(dateStr, settings.goals, override);
  const dayLogs = studyLogs.filter(l => l.date === dateStr);
  const actualMinutes = dayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const dayEvents = events.filter(e => e.date === dateStr);
  const isOff = isDayOff(dateStr, override);

  // 予定入力フォーム
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<EventCategory>('exam_prep');
  const [eventMemo, setEventMemo] = useState('');

  // ログ入力フォーム
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logSubjectId, setLogSubjectId] = useState(subjects[0]?.id || '');
  const [logMinutes, setLogMinutes] = useState(60);
  const [logMemo, setLogMemo] = useState('');

  // オーバーライド入力フォーム
  const [overrideType, setOverrideType] = useState<'default' | 'holiday' | 'weekday' | 'custom'>(() => {
    if (!override) return 'default';
    if (override.customTargetMinutes !== undefined) return 'custom';
    if (override.isHolidayOverride === true) return 'holiday';
    if (override.isHolidayOverride === false) return 'weekday';
    return 'default';
  });
  const [customMinutes, setCustomMinutes] = useState<number>(() => {
    return override?.customTargetMinutes ?? settings.goals.weekendHolidayTargetMinutes;
  });
  const [overrideNote, setOverrideNote] = useState<string>(() => override?.note || '');

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;

    if (editingEventId) {
      updateEvent(editingEventId, {
        title: eventTitle.trim(),
        category: eventCategory,
        memo: eventMemo.trim() || undefined,
      });
      setEditingEventId(null);
    } else {
      addEvent({
        date: dateStr,
        title: eventTitle.trim(),
        category: eventCategory,
        memo: eventMemo.trim() || undefined,
      });
    }
    setEventTitle('');
    setEventMemo('');
  };

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (logMinutes <= 0) return;

    if (editingLogId) {
      updateStudyLog(editingLogId, {
        subjectId: logSubjectId,
        durationMinutes: logMinutes,
        memo: logMemo.trim() || undefined,
      });
      setEditingLogId(null);
    } else {
      addStudyLog({
        date: dateStr,
        subjectId: logSubjectId,
        durationMinutes: logMinutes,
        source: 'manual',
        memo: logMemo.trim() || undefined,
      });
    }
    setLogMinutes(60);
    setLogMemo('');
  };

  const handleApplyOverride = () => {
    if (overrideType === 'default') {
      setDayOverride(dateStr, null);
    } else if (overrideType === 'holiday') {
      setDayOverride(dateStr, {
        isHolidayOverride: true,
        customTargetMinutes: undefined,
        note: overrideNote.trim() || undefined,
      });
    } else if (overrideType === 'weekday') {
      setDayOverride(dateStr, {
        isHolidayOverride: false,
        customTargetMinutes: undefined,
        note: overrideNote.trim() || undefined,
      });
    } else if (overrideType === 'custom') {
      setDayOverride(dateStr, {
        isHolidayOverride: undefined,
        customTargetMinutes: customMinutes,
        note: overrideNote.trim() || undefined,
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CalendarIcon className="w-6 h-6 text-blue-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">
                  {dateStr} ({dayName})
                </h2>
                {holidayName && (
                  <span className="text-xs bg-red-500/80 text-white px-2 py-0.5 rounded-full font-medium">
                    {holidayName}
                  </span>
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${isOff ? 'bg-amber-400/20 text-amber-300' : 'bg-blue-400/20 text-blue-300'}`}>
                  {isOff ? '休日・祝日' : '平日'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-3">
                <span>実績: <strong className="text-white">{formatMinutesJapanese(actualMinutes)}</strong></span>
                <span>/ 目標: <strong className="text-white">{formatMinutesJapanese(targetMinutes)}</strong></span>
                <span className={actualMinutes >= targetMinutes ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                  (達成率 {targetMinutes > 0 ? Math.round((actualMinutes / targetMinutes) * 100) : 0}%)
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 bg-slate-50 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('events')}
            className={`flex-1 py-3 text-center transition border-b-2 ${
              activeTab === 'events'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            予定・イベント ({dayEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex-1 py-3 text-center transition border-b-2 ${
              activeTab === 'logs'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            学習記録 ({dayLogs.length})
          </button>
          <button
            onClick={() => setActiveTab('override')}
            className={`flex-1 py-3 text-center transition border-b-2 ${
              activeTab === 'override'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            目標設定・上書き {override ? '★' : ''}
          </button>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
          {activeTab === 'events' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  この日の予定
                </h4>
                {dayEvents.length === 0 ? (
                  <p className="text-sm text-slate-400 italic py-2">予定は登録されていません。</p>
                ) : (
                  dayEvents.map(evt => {
                    const cat = CATEGORY_LABELS[evt.category] || CATEGORY_LABELS.other;
                    return (
                      <div
                        key={evt.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${cat.color}`}>
                              {cat.label}
                            </span>
                            <span className="font-semibold text-slate-800 text-sm">{evt.title}</span>
                          </div>
                          {evt.memo && <p className="text-xs text-slate-500">{evt.memo}</p>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingEventId(evt.id);
                              setEventTitle(evt.title);
                              setEventCategory(evt.category);
                              setEventMemo(evt.memo || '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteEvent(evt.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSaveEvent} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-blue-600" />
                  {editingEventId ? '予定を編集' : '新しい予定を追加'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="予定タイトル（例: 財務会計論 答練 第1回）"
                      value={eventTitle}
                      onChange={e => setEventTitle(e.target.value)}
                      required
                      className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <select
                      value={eventCategory}
                      onChange={e => setEventCategory(e.target.value as EventCategory)}
                      className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="exam_prep">答練・模試</option>
                      <option value="lecture">講義</option>
                      <option value="private">私用・バイト</option>
                      <option value="other">その他</option>
                    </select>
                  </div>
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="メモ（任意、例: 範囲: 連結・CF、持参物）"
                    value={eventMemo}
                    onChange={e => setEventMemo(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  {editingEventId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEventId(null);
                        setEventTitle('');
                        setEventMemo('');
                      }}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-lg transition"
                    >
                      キャンセル
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {editingEventId ? '更新する' : '追加する'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  学習ログ一覧
                </h4>
                {dayLogs.length === 0 ? (
                  <p className="text-sm text-slate-400 italic py-2">記録された学習ログはありません。</p>
                ) : (
                  dayLogs.map(log => {
                    const sub = subjects.find(s => s.id === log.subjectId);
                    return (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: sub?.color || '#94a3b8' }}
                          />
                          <div>
                            <div className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                              {sub?.name || '科目未選択'}
                              <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-normal">
                                {formatMinutesJapanese(log.durationMinutes)}
                              </span>
                              <span className="text-xs text-slate-400">
                                ({log.source === 'pomodoro' ? '🍅 ポモドーロ' : '✍️ 手動'})
                              </span>
                            </div>
                            {log.memo && <p className="text-xs text-slate-500 mt-0.5">{log.memo}</p>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingLogId(log.id);
                              setLogSubjectId(log.subjectId);
                              setLogMinutes(log.durationMinutes);
                              setLogMemo(log.memo || '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteStudyLog(log.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSaveLog} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  {editingLogId ? '学習ログを修正' : '学習ログを手動追加'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-blue-500" />
                      科目
                    </label>
                    <select
                      value={logSubjectId}
                      onChange={e => setLogSubjectId(e.target.value)}
                      className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {subjects.filter(s => !s.isArchived).map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      学習時間（分）
                    </label>
                    <div className="flex items-center gap-2">
                      <NumericInput
                        value={logMinutes}
                        onChange={setLogMinutes}
                        min={1}
                        max={1440}
                        allowEmpty={true}
                        placeholder="例: 60"
                        required
                        className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                      />
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        = {formatMinutesJapanese(logMinutes)}
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    学習内容メモ（任意）
                  </label>
                  <input
                    type="text"
                    placeholder="例: 管理会計論 論文答練 第2回 復習"
                    value={logMemo}
                    onChange={e => setLogMemo(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  {editingLogId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLogId(null);
                        setLogMinutes(60);
                        setLogMemo('');
                      }}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-lg transition"
                    >
                      キャンセル
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {editingLogId ? '更新する' : 'ログを保存'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'override' && (
            <div className="space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  通常、平日は<strong>{formatMinutesJapanese(settings.goals.weekdayTargetMinutes)}</strong>、土日祝は<strong>{formatMinutesJapanese(settings.goals.weekendHolidayTargetMinutes)}</strong>が自動割り当てされます。有給休暇や年末年始など、この日だけ個別に目標時間を変更したい場合に上書き設定します。
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="override_type"
                    checked={overrideType === 'default'}
                    onChange={() => setOverrideType('default')}
                    className="text-blue-600"
                  />
                  <div className="text-sm">
                    <span className="font-semibold text-slate-800">通常設定に従う（上書きなし）</span>
                    <span className="text-xs text-slate-500 block">
                      曜日・祝日通りの目標（{isOff ? '休日・祝日' : '平日'}扱い: {formatMinutesJapanese(isOff ? settings.goals.weekendHolidayTargetMinutes : settings.goals.weekdayTargetMinutes)}）
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="override_type"
                    checked={overrideType === 'holiday'}
                    onChange={() => setOverrideType('holiday')}
                    className="text-blue-600"
                  />
                  <div className="text-sm">
                    <span className="font-semibold text-slate-800">「休日・祝日扱い」に強制変更</span>
                    <span className="text-xs text-slate-500 block">
                      休日目標時間（{formatMinutesJapanese(settings.goals.weekendHolidayTargetMinutes)}）を適用
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="override_type"
                    checked={overrideType === 'weekday'}
                    onChange={() => setOverrideType('weekday')}
                    className="text-blue-600"
                  />
                  <div className="text-sm">
                    <span className="font-semibold text-slate-800">「平日扱い」に強制変更</span>
                    <span className="text-xs text-slate-500 block">
                      平日目標時間（{formatMinutesJapanese(settings.goals.weekdayTargetMinutes)}）を適用
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="override_type"
                    checked={overrideType === 'custom'}
                    onChange={() => setOverrideType('custom')}
                    className="text-blue-600 mt-1"
                  />
                  <div className="text-sm flex-1 space-y-2">
                    <div>
                      <span className="font-semibold text-slate-800">任意の目標時間を直接指定</span>
                      <span className="text-xs text-slate-500 block">
                        分単位でこの日独自の目標を設定
                      </span>
                    </div>
                    {overrideType === 'custom' && (
                      <div className="flex items-center gap-2 pt-1">
                        <NumericInput
                          value={customMinutes}
                          onChange={setCustomMinutes}
                          min={0}
                          max={1440}
                          fallbackValue={0}
                          className="w-32 text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white font-semibold"
                        />
                        <span className="text-xs text-slate-600">
                          分 ({formatMinutesJapanese(customMinutes)})
                        </span>
                      </div>
                    )}
                  </div>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  上書き理由メモ（例: 年末年始休暇、有給休暇、体調不良）
                </label>
                <input
                  type="text"
                  placeholder="メモを入力"
                  value={overrideNote}
                  onChange={e => setOverrideNote(e.target.value)}
                  className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleApplyOverride();
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition"
                >
                  <CheckCircle className="w-4 h-4" />
                  上書き設定を保存
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
