// スケジュール逆算および指標計算ロジック
import type { Exam, StudyLog, GoalSettings, DayOverride } from '../types';
import { daysBetween, formatDateKey, getTargetMinutesForDate } from './date';

export interface ExamSimulationResult {
  exam: Exam;
  daysRemaining: number;
  totalStudiedMinutes: number;
  remainingMinutes: number;
  requiredDailyMinutes: number;
  recent14DaysAvgMinutes: number;
  overallAvgMinutes: number;
  projectedTotalMinutes: number;
  projectedShortfallOrSurplusMinutes: number;
  scheduledPlannedMinutes: number;
  scheduledBalanceMinutes: number;
  progressPercentage: number;
}

/**
 * メイン試験の逆算シミュレーションを計算
 */
export function calculateExamSimulation(
  exam: Exam | undefined,
  logs: StudyLog[],
  goals: GoalSettings,
  dayOverrides: Record<string, DayOverride>
): ExamSimulationResult | null {
  if (!exam) return null;

  const todayStr = formatDateKey(new Date());
  const rawDays = daysBetween(todayStr, exam.examDate);
  const daysRemaining = Math.max(0, rawDays);

  // 累計学習時間
  const totalStudiedMinutes = logs.reduce((sum, log) => sum + log.durationMinutes, 0);
  const targetTotal = exam.targetTotalMinutes || 0;
  const remainingMinutes = Math.max(0, targetTotal - totalStudiedMinutes);

  // 必要1日平均学習時間
  const requiredDailyMinutes = daysRemaining > 0 
    ? Math.round(remainingMinutes / daysRemaining) 
    : remainingMinutes;

  // 直近14日間の1日平均時間
  const dailyTotals = new Map<string, number>();
  for (const log of logs) {
    dailyTotals.set(log.date, (dailyTotals.get(log.date) || 0) + log.durationMinutes);
  }

  const past14Days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dStr = formatDateKey(d);
    past14Days.push(dailyTotals.get(dStr) || 0);
  }
  const sum14 = past14Days.reduce((a, b) => a + b, 0);
  const recent14DaysAvgMinutes = Math.round(sum14 / 14);

  // 全期間平均
  let overallAvgMinutes = recent14DaysAvgMinutes;
  const sortedDates = Array.from(dailyTotals.keys()).sort();
  if (sortedDates.length > 0) {
    const firstDateStr = sortedDates[0];
    const totalDaysSpan = Math.max(1, daysBetween(firstDateStr, todayStr) + 1);
    overallAvgMinutes = Math.round(totalStudiedMinutes / totalDaysSpan);
  }

  // 直近14日ペースによる試験日時点の予測累計時間
  const pace = recent14DaysAvgMinutes > 0 ? recent14DaysAvgMinutes : overallAvgMinutes;
  const projectedTotalMinutes = totalStudiedMinutes + (pace * daysRemaining);
  const projectedShortfallOrSurplusMinutes = projectedTotalMinutes - targetTotal;

  // スケジュール上の予定確保時間
  let scheduledPlannedMinutes = 0;
  const simDate = new Date();
  simDate.setDate(simDate.getDate() + 1);
  const examDateObj = new Date(`${exam.examDate}T00:00:00`);

  while (simDate <= examDateObj) {
    const dStr = formatDateKey(simDate);
    const target = getTargetMinutesForDate(dStr, goals, dayOverrides[dStr]);
    scheduledPlannedMinutes += target;
    simDate.setDate(simDate.getDate() + 1);
  }

  const scheduledBalanceMinutes = (totalStudiedMinutes + scheduledPlannedMinutes) - targetTotal;

  const progressPercentage = targetTotal > 0 
    ? Math.min(100, Math.round((totalStudiedMinutes / targetTotal) * 100)) 
    : 0;

  return {
    exam,
    daysRemaining,
    totalStudiedMinutes,
    remainingMinutes,
    requiredDailyMinutes,
    recent14DaysAvgMinutes,
    overallAvgMinutes,
    projectedTotalMinutes,
    projectedShortfallOrSurplusMinutes,
    scheduledPlannedMinutes,
    scheduledBalanceMinutes,
    progressPercentage,
  };
}
