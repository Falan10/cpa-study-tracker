// グローバルポモドーロタイマーストア (画面遷移しても継続 + タイムスタンプ差分計算)
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAppStore } from './useAppStore';
import { formatDateKey } from '../utils/date';
import { 
  playNotificationSound, 
  triggerVibration, 
  sendBrowserNotification, 
  ensureAudioContext 
} from '../utils/sound';
import confetti from 'canvas-confetti';

export type TimerPhase = 'focus' | 'short_break' | 'long_break';

interface TimerContextType {
  phase: TimerPhase;
  isRunning: boolean;
  timeLeftSeconds: number;
  totalPhaseSeconds: number;
  completedCycles: number;
  selectedSubjectId: string;
  memo: string;
  showCompletionModal: boolean;
  lastCompletedDuration: number;
  
  setSelectedSubjectId: (id: string) => void;
  setMemo: (memo: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  skipPhase: () => void;
  dismissCompletionModal: () => void;
  recordManualSegment: (minutes: number) => void;
}

const TimerContext = createContext<TimerContextType | null>(null);

export const TimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, subjects, addStudyLog } = useAppStore();
  const timerSettings = settings.timer;

  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedCycles, setCompletedCycles] = useState<number>(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(() => {
    return subjects.length > 0 ? subjects[0].id : '';
  });
  const [memo, setMemo] = useState<string>('');
  
  // 完了ダイアログ用
  const [showCompletionModal, setShowCompletionModal] = useState<boolean>(false);
  const [lastCompletedDuration, setLastCompletedDuration] = useState<number>(0);

  // フェーズに応じた総秒数
  const getPhaseSeconds = (p: TimerPhase): number => {
    switch (p) {
      case 'focus':
        return timerSettings.focusMinutes * 60;
      case 'short_break':
        return timerSettings.shortBreakMinutes * 60;
      case 'long_break':
        return timerSettings.longBreakMinutes * 60;
    }
  };

  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(() => getPhaseSeconds('focus'));

  // タイムスタンプ差分管理
  const targetEndTimeRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  // 設定が変わった時にタイマー停止中なら秒数を同期
  useEffect(() => {
    if (!isRunning) {
      setTimeLeftSeconds(getPhaseSeconds(phase));
    }
  }, [timerSettings.focusMinutes, timerSettings.shortBreakMinutes, timerSettings.longBreakMinutes, phase]);

  // 科目一覧が変わった際に選択科目が空なら先頭をセット
  useEffect(() => {
    if (!selectedSubjectId && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  // タイマーインターバル（Date.now() による差分計算）
  useEffect(() => {
    if (!isRunning) {
      targetEndTimeRef.current = null;
      return;
    }

    if (!targetEndTimeRef.current) {
      targetEndTimeRef.current = Date.now() + timeLeftSeconds * 1000;
      if (!startTimeRef.current) {
        startTimeRef.current = Date.now();
      }
    }

    const interval = setInterval(() => {
      if (!targetEndTimeRef.current) return;
      const remainingMs = targetEndTimeRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setTimeLeftSeconds(remainingSec);

      if (remainingSec <= 0) {
        clearInterval(interval);
        handlePhaseComplete();
      }
    }, 200);

    return () => clearInterval(interval);
  }, [isRunning, timeLeftSeconds]);

  // フェーズ完了処理
  const handlePhaseComplete = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;

    // 音声・振動・通知
    if (timerSettings.soundEnabled) {
      playNotificationSound(timerSettings.soundId, timerSettings.soundVolume);
    }
    if (timerSettings.vibrationEnabled) {
      triggerVibration([300, 100, 300, 100, 500]);
    }

    const currentSub = subjects.find(s => s.id === selectedSubjectId);
    const subName = currentSub ? currentSub.name : '科目未選択';

    if (phase === 'focus') {
      // 集中フェーズ完了
      const duration = timerSettings.focusMinutes;
      setLastCompletedDuration(duration);
      const nextCycleCount = completedCycles + 1;
      setCompletedCycles(nextCycleCount);

      try {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }

      if (timerSettings.notificationEnabled) {
        sendBrowserNotification(
          '🎉 集中セッション完了！',
          `「${subName}」の${duration}分間の学習を達成しました。しっかり休憩を取りましょう！`
        );
      }

      // 学習ログ記録
      if (timerSettings.autoRecordOnFocusComplete) {
        addStudyLog({
          date: formatDateKey(new Date()),
          subjectId: selectedSubjectId || (subjects[0]?.id ?? ''),
          durationMinutes: duration,
          source: 'pomodoro',
          pomodoroCycles: 1,
          memo: memo || undefined,
          endedAt: new Date().toISOString(),
        });
      } else {
        setShowCompletionModal(true);
      }

      // 次フェーズの決定 (短い休憩か長い休憩か)
      const isLongBreak = nextCycleCount % timerSettings.longBreakInterval === 0;
      const nextPhase: TimerPhase = isLongBreak ? 'long_break' : 'short_break';
      setPhase(nextPhase);
      const nextSec = getPhaseSeconds(nextPhase);
      setTimeLeftSeconds(nextSec);

      if (timerSettings.autoStartBreak) {
        setIsRunning(true);
      }
    } else {
      // 休憩フェーズ完了
      if (timerSettings.notificationEnabled) {
        sendBrowserNotification(
          '🔔 休憩終了！',
          '休憩時間が終わりました。次の集中セッションを始めましょう！'
        );
      }

      setPhase('focus');
      const nextSec = getPhaseSeconds('focus');
      setTimeLeftSeconds(nextSec);

      if (timerSettings.autoStartFocus) {
        setIsRunning(true);
      }
    }
  };

  const startTimer = () => {
    ensureAudioContext();
    if (timeLeftSeconds <= 0) {
      setTimeLeftSeconds(getPhaseSeconds(phase));
    }
    targetEndTimeRef.current = Date.now() + timeLeftSeconds * 1000;
    setIsRunning(true);
  };

  const pauseTimer = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
  };

  const resetTimer = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
    setTimeLeftSeconds(getPhaseSeconds(phase));
  };

  const skipPhase = () => {
    setIsRunning(false);
    targetEndTimeRef.current = null;
    if (phase === 'focus') {
      const nextCycleCount = completedCycles + 1;
      const isLongBreak = nextCycleCount % timerSettings.longBreakInterval === 0;
      const nextPhase: TimerPhase = isLongBreak ? 'long_break' : 'short_break';
      setPhase(nextPhase);
      setTimeLeftSeconds(getPhaseSeconds(nextPhase));
    } else {
      setPhase('focus');
      setTimeLeftSeconds(getPhaseSeconds('focus'));
    }
  };

  const dismissCompletionModal = () => {
    setShowCompletionModal(false);
  };

  // 途中終了や任意分の手動記録
  const recordManualSegment = (minutes: number) => {
    if (minutes <= 0) return;
    addStudyLog({
      date: formatDateKey(new Date()),
      subjectId: selectedSubjectId || (subjects[0]?.id ?? ''),
      durationMinutes: minutes,
      source: 'pomodoro',
      pomodoroCycles: 1,
      memo: memo || undefined,
      endedAt: new Date().toISOString(),
    });
  };

  return (
    <TimerContext.Provider
      value={{
        phase,
        isRunning,
        timeLeftSeconds,
        totalPhaseSeconds: getPhaseSeconds(phase),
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
      }}
    >
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = () => {
  const context = useContext(TimerContext);
  if (!context) {
    throw new Error('useTimer must be used within a TimerProvider');
  }
  return context;
};
