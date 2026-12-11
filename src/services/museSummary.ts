// Muse連携（読み取り専用API）: 学習時間の集計サマリーをFirestoreへ公開するサービス
//
// 仕組み:
// - cpa_public_summaries/{shareId} ドキュメントに、集計サマリーだけを書き出す
// - shareId は推測できないランダムIDで、連携URLを知っている人だけが読める
// - Firestoreルールで get のみ許可し list は禁止するため、IDの総当たり列挙はできない
// - 元の学習ログ全体は公開せず、集計値のみを公開する
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, activeProjectId } from './firebase';
import type { AppSettings, DayOverride, StudyLog, Subject } from '../types';
import { formatDateKey } from '../utils/date';
import { calculateStreak } from '../utils/streak';

export const MUSE_SUMMARY_COLLECTION = 'cpa_public_summaries';

export interface MuseSummarySubjectMinutes {
  subjectId: string;
  subjectName: string;
  minutes: number;
}

export interface MuseSummary {
  schemaVersion: '1.0.0';
  appName: string;
  updatedAt: string;
  today: {
    date: string;
    totalMinutes: number;
    bySubject: MuseSummarySubjectMinutes[];
  };
  last14Days: { date: string; totalMinutes: number }[];
  last14DaysTotalMinutes: number;
  totalMinutes: number;
  totalBySubject: MuseSummarySubjectMinutes[];
  streakDays: number;
  longestStreakDays: number;
}

export interface MuseSummarySourceData {
  settings: AppSettings;
  subjects: Subject[];
  dayOverrides: Record<string, DayOverride>;
  studyLogs: StudyLog[];
}

/**
 * 推測できないランダムな shareId を生成する（32バイト = 256bit、16進数64文字）
 */
export function generateShareId(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Museに渡す連携URL（Firestore REST APIでサマリーを取得できるURL）
 */
export function buildMuseLinkUrl(shareId: string): string {
  const projectId = activeProjectId || '';
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${MUSE_SUMMARY_COLLECTION}/${shareId}`;
}

function toSubjectMinutes(
  minutesBySubjectId: Map<string, number>,
  subjectNameById: Map<string, string>
): MuseSummarySubjectMinutes[] {
  return Array.from(minutesBySubjectId.entries())
    .map(([subjectId, minutes]) => ({
      subjectId,
      subjectName: subjectNameById.get(subjectId) || subjectId,
      minutes,
    }))
    .filter(item => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/**
 * 学習ログから集計サマリーを構築する
 */
export function buildMuseSummary(data: MuseSummarySourceData, now: Date = new Date()): MuseSummary {
  const { settings, subjects, dayOverrides, studyLogs } = data;
  const subjectNameById = new Map(subjects.map(s => [s.id, s.name]));

  const todayStr = formatDateKey(now);
  const dailyTotals = new Map<string, number>();
  const todayBySubject = new Map<string, number>();
  const totalBySubject = new Map<string, number>();
  let totalMinutes = 0;

  for (const log of studyLogs) {
    const minutes = log.durationMinutes || 0;
    if (minutes <= 0) continue;
    totalMinutes += minutes;
    dailyTotals.set(log.date, (dailyTotals.get(log.date) || 0) + minutes);
    totalBySubject.set(log.subjectId, (totalBySubject.get(log.subjectId) || 0) + minutes);
    if (log.date === todayStr) {
      todayBySubject.set(log.subjectId, (todayBySubject.get(log.subjectId) || 0) + minutes);
    }
  }

  const last14Days: { date: string; totalMinutes: number }[] = [];
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    const dateStr = formatDateKey(d);
    last14Days.push({ date: dateStr, totalMinutes: dailyTotals.get(dateStr) || 0 });
  }

  const streak = calculateStreak(studyLogs, settings.goals, dayOverrides);

  return {
    schemaVersion: '1.0.0',
    appName: 'cpa-study-tracker',
    updatedAt: now.toISOString(),
    today: {
      date: todayStr,
      totalMinutes: dailyTotals.get(todayStr) || 0,
      bySubject: toSubjectMinutes(todayBySubject, subjectNameById),
    },
    last14Days,
    last14DaysTotalMinutes: last14Days.reduce((sum, day) => sum + day.totalMinutes, 0),
    totalMinutes,
    totalBySubject: toSubjectMinutes(totalBySubject, subjectNameById),
    streakDays: streak.currentStreak,
    longestStreakDays: streak.longestStreak,
  };
}

/**
 * サマリーの内容比較用シグネチャ（updatedAtを除く）。
 * 内容が変わっていないときの無駄な書き込みを避けるために使う。
 */
export function museSummarySignature(summary: MuseSummary): string {
  const { updatedAt: _updatedAt, ...rest } = summary;
  return JSON.stringify(rest);
}

/**
 * サマリーを公開ドキュメントへ書き出す。
 * payload にはサマリーJSON文字列を入れ、REST APIで取得したときに読みやすくする。
 */
export async function publishMuseSummary(
  ownerUid: string,
  shareId: string,
  summary: MuseSummary
): Promise<void> {
  if (!db) {
    throw new Error('Firebaseが未設定のため公開サマリーを書き込めません。');
  }
  const summaryDocRef = doc(db, MUSE_SUMMARY_COLLECTION, shareId);
  await setDoc(summaryDocRef, {
    ownerUid,
    payload: JSON.stringify(summary),
    updatedAt: summary.updatedAt,
  });
}

/**
 * 公開ドキュメントを削除する（連携停止・再発行時に旧URLを無効化する）
 */
export async function deleteMuseSummary(shareId: string): Promise<void> {
  if (!shareId || !db) return;
  await deleteDoc(doc(db, MUSE_SUMMARY_COLLECTION, shareId));
}
