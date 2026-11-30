// 日付・時間フォーマットおよび計算ユーティリティ
import { isHoliday } from './holidays';
import type { DayOverride, GoalSettings } from '../types';

/**
 * Dateオブジェクトからローカルの YYYY-MM-DD 文字列を取得
 */
export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 分を「X時間Y分」形式にフォーマット (0分の場合は「0分」)
 */
export function formatMinutesJapanese(minutes: number): string {
  if (!minutes || minutes <= 0) return '0分';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}分`;
  if (m === 0) return `${h}時間`;
  return `${h}時間${m}分`;
}

/**
 * 分を「X.Xh」形式にフォーマット
 */
export function formatMinutesHours(minutes: number): string {
  if (!minutes || minutes <= 0) return '0.0h';
  return `${(minutes / 60).toFixed(1)}h`;
}

/**
 * 秒を「MM:SS」形式にフォーマット
 */
export function formatSecondsClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * 指定日が休日扱い（土曜、日曜、祝日、またはオーバーライド）かを判定
 */
export function isDayOff(dateStr: string, dayOverride?: DayOverride): boolean {
  if (dayOverride?.isHolidayOverride !== undefined) {
    return dayOverride.isHolidayOverride;
  }
  const date = new Date(`${dateStr}T00:00:00`);
  const day = date.getDay();
  // 0: 日曜, 6: 土曜
  if (day === 0 || day === 6) return true;
  return isHoliday(dateStr);
}

/**
 * 指定日の目標時間（分）を取得（オーバーライド対応）
 */
export function getTargetMinutesForDate(
  dateStr: string,
  goals: GoalSettings,
  dayOverride?: DayOverride
): number {
  if (dayOverride?.customTargetMinutes !== undefined && dayOverride.customTargetMinutes >= 0) {
    return dayOverride.customTargetMinutes;
  }
  const isOff = isDayOff(dateStr, dayOverride);
  return isOff ? goals.weekendHolidayTargetMinutes : goals.weekdayTargetMinutes;
}

/**
 * 2つの日付文字列（YYYY-MM-DD）の間の日数を計算 (end - start)
 */
export function daysBetween(startDateStr: string, endDateStr: string): number {
  const start = new Date(`${startDateStr}T00:00:00`);
  const end = new Date(`${endDateStr}T00:00:00`);
  const diffTime = end.getTime() - start.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 曜日インデックス（0:日, 1:月...）の日本語名
 */
export const WEEKDAY_NAMES = ['日', '月', '火', '水', '木', '金', '土'];
