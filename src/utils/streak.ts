// 連続学習日数（ストリーク）ロジック
import type { StudyLog, GoalSettings, DayOverride } from '../types';
import { formatDateKey, getTargetMinutesForDate } from './date';

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  isTodayAchieved: boolean;
}

/**
 * ストリーク条件を満たしているかを判定
 */
export function isDayStreakMet(
  minutes: number,
  targetMinutes: number,
  goals: GoalSettings
): boolean {
  if (goals.streakRule.type === 'min_minutes') {
    return minutes >= goals.streakRule.minMinutes;
  } else {
    // target_ratio
    const required = targetMinutes * goals.streakRule.targetRatio;
    return minutes >= required && minutes > 0;
  }
}

/**
 * 現在のストリークと最長ストリークを計算
 */
export function calculateStreak(
  logs: StudyLog[],
  goals: GoalSettings,
  dayOverrides: Record<string, DayOverride>
): StreakResult {
  // 日付ごとの学習時間を集計
  const dailyTotals = new Map<string, number>();
  for (const log of logs) {
    const current = dailyTotals.get(log.date) || 0;
    dailyTotals.set(log.date, current + log.durationMinutes);
  }

  const todayStr = formatDateKey(new Date());
  const todayMinutes = dailyTotals.get(todayStr) || 0;
  const todayTarget = getTargetMinutesForDate(todayStr, goals, dayOverrides[todayStr]);
  const isTodayAchieved = isDayStreakMet(todayMinutes, todayTarget, goals);

  if (logs.length === 0) {
    return { currentStreak: 0, longestStreak: 0, isTodayAchieved: false };
  }

  // 現在ストリークの算出（今日または昨日から遡る）
  let currentStreak = 0;
  let checkDate = new Date();

  // 今日の判定
  if (isTodayAchieved) {
    currentStreak++;
    checkDate.setDate(checkDate.getDate() - 1);
  } else {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // 過去へ遡ってカウント
  while (true) {
    const dStr = formatDateKey(checkDate);
    const m = dailyTotals.get(dStr) || 0;
    const target = getTargetMinutesForDate(dStr, goals, dayOverrides[dStr]);
    if (isDayStreakMet(m, target, goals)) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  // 全期間の最長ストリークを算出
  const sortedDates = Array.from(dailyTotals.keys()).sort();
  if (sortedDates.length === 0) {
    return { currentStreak, longestStreak: currentStreak, isTodayAchieved };
  }

  let longestStreak = currentStreak;
  const minDate = new Date(`${sortedDates[0]}T00:00:00`);
  const maxDate = new Date();

  let tempStreak = 0;
  const runner = new Date(minDate);

  while (runner <= maxDate) {
    const dStr = formatDateKey(runner);
    const m = dailyTotals.get(dStr) || 0;
    const target = getTargetMinutesForDate(dStr, goals, dayOverrides[dStr]);
    
    if (isDayStreakMet(m, target, goals)) {
      tempStreak++;
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
    } else {
      if (dStr !== todayStr) {
        tempStreak = 0;
      }
    }
    runner.setDate(runner.getDate() + 1);
  }

  return {
    currentStreak,
    longestStreak,
    isTodayAchieved,
  };
}
