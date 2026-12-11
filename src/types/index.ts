// 公認会計士試験 学習管理Webアプリ 型定義 (スキーマ v1.0.0 準拠)

export type StreakRuleType = 'min_minutes' | 'target_ratio';

export interface StreakRule {
  type: StreakRuleType;
  minMinutes: number; // 例: 30
  targetRatio: number; // 例: 0.5 (50%)
}

export interface GoalSettings {
  weekdayTargetMinutes: number; // 平日目標時間(分) 例: 180 (3h)
  weekendHolidayTargetMinutes: number; // 休日・祝日目標時間(分) 例: 600 (10h)
  weekStartsOn: 0 | 1; // 0: 日曜始まり, 1: 月曜始まり
  streakRule: StreakRule;
}

export interface TimerSettings {
  focusMinutes: number; // 集中時間(分) 初期値: 25
  shortBreakMinutes: number; // 短い休憩(分) 初期値: 5
  longBreakMinutes: number; // 長い休憩(分) 初期値: 15
  longBreakInterval: number; // 長い休憩までのセット数 初期値: 4
  autoStartBreak: boolean; // 休憩を自動開始
  autoStartFocus: boolean; // 集中を自動開始
  autoRecordOnFocusComplete: boolean; // 完了時に自動記録
  soundEnabled: boolean; // 音声通知
  soundId: string; // 音色ID ('chime_soft' | 'bell' | 'marimba' | 'beep')
  soundVolume: number; // 音量 (0.0 - 1.0)
  vibrationEnabled: boolean; // 振動通知
  notificationEnabled: boolean; // ブラウザ通知
}

// Muse連携（読み取り専用API）設定
// shareIdは連携URLに含まれる推測困難なIDで、鍵の役割を持つため他人に共有しないこと
export interface MuseLinkSettings {
  enabled: boolean;
  shareId: string;
}

export interface AppSettings {
  goals: GoalSettings;
  timer: TimerSettings;
  // 旧バージョンのデータには存在しないためオプショナル
  museLink?: MuseLinkSettings;
}

export interface Subject {
  id: string;
  name: string;
  shortName: string;
  color: string;
  targetTotalMinutes: number; // 科目別目標総時間(分)
  sortOrder: number;
  isArchived: boolean;
}

export interface Exam {
  id: string;
  name: string;
  examDate: string; // YYYY-MM-DD
  targetTotalMinutes: number; // 目標総学習時間(分)
  isPrimary: boolean;
}

export interface DayOverride {
  date: string; // YYYY-MM-DD
  isHolidayOverride?: boolean; // 休日扱いに切替
  customTargetMinutes?: number; // 任意の個別目標時間(分)
  note?: string; // メモ（例：有給、年末年始）
}

export type EventCategory = 'exam_prep' | 'lecture' | 'private' | 'other';

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: EventCategory;
  memo?: string;
  createdAt: string;
  updatedAt: string;
}

export type StudyLogSource = 'pomodoro' | 'manual';

export interface StudyLog {
  id: string;
  date: string; // YYYY-MM-DD
  subjectId: string;
  durationMinutes: number; // 分
  source: StudyLogSource;
  pomodoroCycles?: number;
  memo?: string;
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
}

// エクスポート・インポート用完全データ構造
export interface AppDataBackup {
  schemaVersion: '1.0.0';
  exportedAt: string;
  appName: string;
  settings: AppSettings;
  subjects: Subject[];
  exams: Exam[];
  dayOverrides: Record<string, DayOverride>;
  events: CalendarEvent[];
  studyLogs: StudyLog[];
}
