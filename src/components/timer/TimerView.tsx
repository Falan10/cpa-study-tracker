// ポモドーロタイマー画面コンポーネント
import React, { useState } from 'react';
import { useTimer } from '../../store/useTimer';
import type { TimerPhase } from '../../store/useTimer';
import { useAppStore } from '../../store/useAppStore';
import { formatSecondsClock, formatMinutesJapanese, formatDateKey } from '../../utils/date';
import { playNotificationSound, requestNotificationPermission } from '../../utils/sound';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  SkipForward, 
  Volume2, 
  Bell, 
  Clock, 
  CheckCircle2, 
  BookOpen, 
  FileText,
  Save,
  Trash2
} from 'lucide-react';

export const TimerView: React.FC = () => {
  const {
    phase,
    isRunning,
    timeLeftSeconds,
    totalPhaseSeconds,
    completedCycles,
    selectedSubjectId,
    memo,
    showCompletionModal,
    lastCompletedDuration,
    setSelectedSubjectId,
    setMemo,
    startTimer,
    pauseTimer,
    resetTimer,
    skipPhase,
    dismissCompletionModal,
    recordManualSegment,
  } = useTimer();

  const { subjects, studyLogs, deleteStudyLog, settings, updateSettings, addStudyLog } = useAppStore();
  const [notificationStatus, setNotificationStatus] = useState<string>('');

  const todayStr = formatDateKey(new Date());
  const todayLogs = studyLogs.filter(l => l.date === todayStr);
  const todayTotalMinutes = todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);

  const progressPercent = totalPhaseSeconds > 0 
    ? Math.max(0, Math.min(100, ((totalPhaseSeconds - timeLeftSeconds) / totalPhaseSeconds) * 100))
    : 0;

  const elapsedMinutes = Math.floor((totalPhaseSeconds - timeLeftSeconds) / 60);

  const getPhaseTitle = (p: TimerPhase): string => {
    switch (p) {
      case 'focus':
        return '集中セッション';
      case 'short_break':
        return '短い休憩';
      case 'long_break':
        return '長い休憩';
    }
  };

  const getPhaseColor = (p: TimerPhase): string => {
    switch (p) {
      case 'focus':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'short_break':
        return 'text-emerald-600 bg-emerald-50 border-emerald-200';
      case 'long_break':
        return 'text-purple-600 bg-purple-50 border-purple-200';
    }
  };

  const handleTestSound = () => {
    playNotificationSound(settings.timer.soundId, settings.timer.soundVolume);
  };

  const handleRequestNotification = async () => {
    const granted = await requestNotificationPermission();
    setNotificationStatus(granted ? '通知が許可されました！' : '通知はブロックまたは未対応です。');
    setTimeout(() => setNotificationStatus(''), 3500);
  };

  const currentSubject = subjects.find(s => s.id === selectedSubjectId);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 完了保存確認モーダル（自動記録OFF時） */}
      {showCompletionModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-emerald-600">
              <CheckCircle2 className="w-8 h-8" />
              <h3 className="text-xl font-bold">集中セッション完了！</h3>
            </div>
            <p className="text-slate-600 text-sm">
              「{currentSubject?.name || '科目未選択'}」の {lastCompletedDuration}分間の学習をログに記録しますか？
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={dismissCompletionModal}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                記録しない
              </button>
              <button
                onClick={() => {
                  addStudyLog({
                    date: todayStr,
                    subjectId: selectedSubjectId || (subjects[0]?.id ?? ''),
                    durationMinutes: lastCompletedDuration,
                    source: 'pomodoro',
                    pomodoroCycles: 1,
                    memo: memo || undefined,
                  });
                  dismissCompletionModal();
                }}
                className="px-5 py-2 text-sm bg-blue-600 text-white font-medium hover:bg-blue-700 rounded-lg shadow-sm transition"
              >
                記録する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* メインタイマーカード */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center relative overflow-hidden">
        <div 
          className="absolute top-0 left-0 bottom-0 bg-blue-50/50 -z-0 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />

        <div className="relative z-10 space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${getPhaseColor(phase)}`}>
              {getPhaseTitle(phase)}
            </span>
            <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
              セット完了数: {completedCycles} (次回長休憩まで: {settings.timer.longBreakInterval - (completedCycles % settings.timer.longBreakInterval)}回)
            </span>
          </div>

          <div className="py-2">
            <div className="text-7xl sm:text-8xl font-black font-mono tracking-tight text-slate-800">
              {formatSecondsClock(timeLeftSeconds)}
            </div>
            <div className="text-xs text-slate-400 mt-2 font-mono">
              進捗率: {progressPercent.toFixed(1)}% ({formatSecondsClock(totalPhaseSeconds - timeLeftSeconds)} 経過)
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {!isRunning ? (
              <button
                onClick={startTimer}
                className="flex items-center gap-2 px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition transform active:scale-95"
              >
                <Play className="w-5 h-5 fill-current" />
                スタート
              </button>
            ) : (
              <button
                onClick={pauseTimer}
                className="flex items-center gap-2 px-8 py-3.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition transform active:scale-95"
              >
                <Pause className="w-5 h-5 fill-current" />
                一時停止
              </button>
            )}

            <button
              onClick={resetTimer}
              className="flex items-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition"
              title="タイマーをリセット"
            >
              <RotateCcw className="w-4 h-4" />
              リセット
            </button>

            <button
              onClick={skipPhase}
              className="flex items-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition"
              title="次のフェーズへスキップ"
            >
              <SkipForward className="w-4 h-4" />
              スキップ
            </button>

            {phase === 'focus' && elapsedMinutes >= 1 && (
              <button
                onClick={() => {
                  recordManualSegment(elapsedMinutes);
                  resetTimer();
                }}
                className="flex items-center gap-2 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium rounded-xl border border-emerald-200 transition text-sm"
                title="現在までの経過時間をログとして記録してリセット"
              >
                <Save className="w-4 h-4" />
                ここまで記録 ({elapsedMinutes}分)
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 max-w-lg mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                学習科目
              </label>
              <select
                value={selectedSubjectId}
                onChange={e => setSelectedSubjectId(e.target.value)}
                disabled={isRunning}
                className="w-full text-sm font-medium border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
              >
                {subjects.filter(s => !s.isArchived).map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                学習メモ（任意）
              </label>
              <input
                type="text"
                placeholder="例: 第3章 連結CF演習"
                value={memo}
                onChange={e => setMemo(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* タイマー設定・通知テストパネル */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-blue-600" />
            タイマー動作・通知設定
          </span>
          {notificationStatus && (
            <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full animate-fade-in">
              {notificationStatus}
            </span>
          )}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <span className="text-xs font-semibold text-slate-500 block mb-1">集中時間 (分)</span>
            <input
              type="number"
              min="1"
              max="120"
              value={settings.timer.focusMinutes}
              onChange={e => updateSettings(prev => ({
                ...prev,
                timer: { ...prev.timer, focusMinutes: Math.max(1, parseInt(e.target.value) || 25) }
              }))}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-sm font-semibold"
            />
          </div>

          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <span className="text-xs font-semibold text-slate-500 block mb-1">小休憩 (分)</span>
            <input
              type="number"
              min="1"
              max="30"
              value={settings.timer.shortBreakMinutes}
              onChange={e => updateSettings(prev => ({
                ...prev,
                timer: { ...prev.timer, shortBreakMinutes: Math.max(1, parseInt(e.target.value) || 5) }
              }))}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-sm font-semibold"
            />
          </div>

          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <span className="text-xs font-semibold text-slate-500 block mb-1">長休憩 (分)</span>
            <input
              type="number"
              min="1"
              max="60"
              value={settings.timer.longBreakMinutes}
              onChange={e => updateSettings(prev => ({
                ...prev,
                timer: { ...prev.timer, longBreakMinutes: Math.max(1, parseInt(e.target.value) || 15) }
              }))}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-sm font-semibold"
            />
          </div>

          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <span className="text-xs font-semibold text-slate-500 block mb-1">長休憩サイクル</span>
            <input
              type="number"
              min="1"
              max="10"
              value={settings.timer.longBreakInterval}
              onChange={e => updateSettings(prev => ({
                ...prev,
                timer: { ...prev.timer, longBreakInterval: Math.max(1, parseInt(e.target.value) || 4) }
              }))}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-sm font-semibold"
            />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <span>アラーム音:</span>
              <select
                value={settings.timer.soundId}
                onChange={e => updateSettings(prev => ({
                  ...prev,
                  timer: { ...prev.timer, soundId: e.target.value }
                }))}
                className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white"
              >
                <option value="chime_soft">チャイム (優美)</option>
                <option value="bell">ベル (高音)</option>
                <option value="marimba">マリンバ (軽快)</option>
                <option value="beep">ビープ音 (明瞭)</option>
              </select>
            </label>

            <button
              onClick={handleTestSound}
              className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg flex items-center gap-1 transition"
            >
              <Volume2 className="w-3.5 h-3.5" />
              試聴
            </button>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.timer.autoRecordOnFocusComplete}
                onChange={e => updateSettings(prev => ({
                  ...prev,
                  timer: { ...prev.timer, autoRecordOnFocusComplete: e.target.checked }
                }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              集中終了時に自動記録
            </label>

            <button
              onClick={handleRequestNotification}
              className="px-3 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium rounded-lg border border-blue-200 flex items-center gap-1.5 transition"
            >
              <Bell className="w-3.5 h-3.5" />
              ブラウザ通知を許可
            </button>
          </div>
        </div>
      </div>

      {/* 本日の記録一覧 */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" />
            本日の学習ログ ({todayLogs.length}件)
          </h3>
          <span className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            本日合計: {formatMinutesJapanese(todayTotalMinutes)}
          </span>
        </div>

        {todayLogs.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-sm">
            今日の記録はまだありません。タイマーをスタートして学習を始めましょう！
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todayLogs.map(log => {
              const sub = subjects.find(s => s.id === log.subjectId);
              return (
                <div key={log.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="flex items-center gap-3">
                    <span 
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: sub?.color || '#94a3b8' }}
                    />
                    <div>
                      <div className="font-semibold text-slate-800 flex items-center gap-2">
                        {sub?.name || '科目未選択'}
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-normal">
                          {log.source === 'pomodoro' ? '🍅 ポモドーロ' : '✍️ 手動'}
                        </span>
                      </div>
                      {log.memo && <div className="text-xs text-slate-500 mt-0.5">{log.memo}</div>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-700">
                      {formatMinutesJapanese(log.durationMinutes)}
                    </span>
                    <button
                      onClick={() => {
                        if (confirm('この学習ログを削除しますか？')) {
                          deleteStudyLog(log.id);
                        }
                      }}
                      className="text-slate-400 hover:text-red-600 p-1 rounded transition"
                      title="削除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
