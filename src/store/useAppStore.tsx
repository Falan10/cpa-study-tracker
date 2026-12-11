// アプリケーション状態管理・永続化ストア (localStorage + Firebase Firestore リアルタイム自動同期)
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type { 
  AppSettings, 
  Subject, 
  Exam, 
  DayOverride, 
  CalendarEvent, 
  StudyLog, 
  AppDataBackup 
} from '../types';
import { formatDateKey } from '../utils/date';
import { auth, googleProvider, db, isFirebaseConfigured } from '../services/firebase';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, setDoc, onSnapshot, getDoc } from 'firebase/firestore';
import {
  buildMuseSummary,
  museSummarySignature,
  publishMuseSummary,
  deleteMuseSummary,
  generateShareId,
} from '../services/museSummary';

const STORAGE_KEY = 'cpa_study_tracker_data_v1';

export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'sub_fin_boki',
    name: '財務会計論（簿記）',
    shortName: '財会・簿記',
    color: '#2563EB',
    targetTotalMinutes: 42000,
    sortOrder: 1,
    isArchived: false,
  },
  {
    id: 'sub_fin_theory',
    name: '財務会計論（財務諸表論）',
    shortName: '財会・諸論',
    color: '#3B82F6',
    targetTotalMinutes: 30000,
    sortOrder: 2,
    isArchived: false,
  },
  {
    id: 'sub_management',
    name: '管理会計論',
    shortName: '管理会計',
    color: '#10B981',
    targetTotalMinutes: 24000,
    sortOrder: 3,
    isArchived: false,
  },
  {
    id: 'sub_audit',
    name: '監査論',
    shortName: '監査論',
    color: '#F59E0B',
    targetTotalMinutes: 18000,
    sortOrder: 4,
    isArchived: false,
  },
  {
    id: 'sub_company',
    name: '企業法',
    shortName: '企業法',
    color: '#EF4444',
    targetTotalMinutes: 18000,
    sortOrder: 5,
    isArchived: false,
  },
  {
    id: 'sub_tax',
    name: '租税法',
    shortName: '租税法',
    color: '#8B5CF6',
    targetTotalMinutes: 21000,
    sortOrder: 6,
    isArchived: false,
  },
  {
    id: 'sub_business',
    name: '経営学',
    shortName: '経営学',
    color: '#EC4899',
    targetTotalMinutes: 15000,
    sortOrder: 7,
    isArchived: false,
  },
];

export const INITIAL_EXAMS: Exam[] = [
  {
    id: 'exam_tandou_2026_12',
    name: '令和9年 第Ⅰ回 短答式試験（2027年度）',
    examDate: '2026-12-13',
    targetTotalMinutes: 120000,
    isPrimary: false,
  },
  {
    id: 'exam_tandou_2027_05',
    name: '令和9年 第Ⅱ回 短答式試験（2027年度）',
    examDate: '2027-05-23',
    targetTotalMinutes: 120000,
    isPrimary: true,
  },
  {
    id: 'exam_ronbun_2027_08',
    name: '令和9年 論文式試験（2027年度）',
    examDate: '2027-08-20',
    targetTotalMinutes: 168000,
    isPrimary: false,
  },
  {
    id: 'exam_tandou_2027_12',
    name: '令和10年 第Ⅰ回 短答式試験（2028年度）',
    examDate: '2027-12-12',
    targetTotalMinutes: 120000,
    isPrimary: false,
  },
  {
    id: 'exam_tandou_2028_05',
    name: '令和10年 第Ⅱ回 短答式試験（2028年度）',
    examDate: '2028-05-28',
    targetTotalMinutes: 120000,
    isPrimary: false,
  },
  {
    id: 'exam_ronbun_2028_08',
    name: '令和10年 論文式試験（2028年度）',
    examDate: '2028-08-18',
    targetTotalMinutes: 168000,
    isPrimary: false,
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  goals: {
    weekdayTargetMinutes: 180,
    weekendHolidayTargetMinutes: 600,
    weekStartsOn: 1,
    streakRule: {
      type: 'min_minutes',
      minMinutes: 30,
      targetRatio: 0.5,
    },
  },
  timer: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    autoStartBreak: false,
    autoStartFocus: false,
    autoRecordOnFocusComplete: true,
    soundEnabled: true,
    soundId: 'chime_soft',
    soundVolume: 0.8,
    vibrationEnabled: true,
    notificationEnabled: true,
  },
};

function getInitialSampleLogs(): StudyLog[] {
  const logs: StudyLog[] = [];
  const today = new Date();
  
  const sampleData = [
    { daysAgo: 6, sub: 'sub_fin_boki', min: 150, memo: '個別論点トレーニング' },
    { daysAgo: 5, sub: 'sub_management', min: 180, memo: '原価計算基準・標準原価計算' },
    { daysAgo: 4, sub: 'sub_fin_theory', min: 210, memo: '企業会計原則・概念フレームワーク' },
    { daysAgo: 3, sub: 'sub_company', min: 240, memo: '設立・株式・機関' },
    { daysAgo: 2, sub: 'sub_audit', min: 180, memo: '監査基準・リスクアプローチ' },
    { daysAgo: 1, sub: 'sub_fin_boki', min: 270, memo: '連結会計・税効果会計' },
    { daysAgo: 0, sub: 'sub_management', min: 60, memo: '直接原価計算' },
  ];

  sampleData.forEach((item, index) => {
    const d = new Date(today);
    d.setDate(d.getDate() - item.daysAgo);
    const dateStr = formatDateKey(d);
    logs.push({
      id: `sample_log_${index + 1}`,
      date: dateStr,
      subjectId: item.sub,
      durationMinutes: item.min,
      source: 'pomodoro',
      pomodoroCycles: Math.ceil(item.min / 25),
      memo: item.memo,
      createdAt: `${dateStr}T10:00:00+09:00`,
    });
  });

  return logs;
}

function getInitialSampleEvents(): CalendarEvent[] {
  const today = new Date();
  const nextSat = new Date(today);
  nextSat.setDate(today.getDate() + ((6 - today.getDay() + 7) % 7 || 7));
  const satStr = formatDateKey(nextSat);

  return [
    {
      id: 'sample_evt_1',
      date: satStr,
      title: '第1回 短答式模試',
      category: 'exam_prep',
      memo: '会場受験 9:00〜17:00',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
}

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'error';

interface AppStoreContextType {
  settings: AppSettings;
  subjects: Subject[];
  exams: Exam[];
  dayOverrides: Record<string, DayOverride>;
  events: CalendarEvent[];
  studyLogs: StudyLog[];
  
  // クラウド同期状態
  isFirebaseConfigured: boolean;
  currentUser: User | null;
  syncStatus: SyncStatus;
  loginWithGoogle: () => Promise<boolean>;
  logoutUser: () => Promise<void>;
  
  updateSettings: (newSettings: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => Subject;
  updateSubject: (id: string, updates: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addExam: (exam: Omit<Exam, 'id'>) => Exam;
  updateExam: (id: string, updates: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  setPrimaryExam: (id: string) => void;
  addSampleExams: () => number;
  setDayOverride: (date: string, override: Partial<DayOverride> | null) => void;
  addEvent: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => CalendarEvent;
  updateEvent: (id: string, updates: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  addStudyLog: (log: Omit<StudyLog, 'id' | 'createdAt'>) => StudyLog;
  updateStudyLog: (id: string, updates: Partial<StudyLog>) => void;
  deleteStudyLog: (id: string) => void;
  exportBackupData: () => AppDataBackup;
  importBackupData: (data: AppDataBackup, mode: 'overwrite' | 'merge') => { success: boolean; message: string };
  resetAllData: () => void;
  // Muse連携（読み取り専用API）
  enableMuseLink: () => Promise<void>;
  reissueMuseLink: () => Promise<void>;
  disableMuseLink: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextType | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const isRemoteUpdatingRef = useRef<boolean>(false);
  // Muse連携サマリーの書き込み制御（デバウンス＋内容変化チェック）
  const museSummaryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMuseSummarySignatureRef = useRef<string>('');

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.settings) return parsed.settings;
      }
    } catch (e) {
      console.warn('設定読み込みエラー:', e);
    }
    return INITIAL_SETTINGS;
  });

  const [subjects, setSubjects] = useState<Subject[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.subjects && parsed.subjects.length > 0) return parsed.subjects;
      }
    } catch (e) {
      console.warn('科目読み込みエラー:', e);
    }
    return INITIAL_SUBJECTS;
  });

  const [exams, setExams] = useState<Exam[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.exams && parsed.exams.length > 0) return parsed.exams;
      }
    } catch (e) {
      console.warn('試験日読み込みエラー:', e);
    }
    return INITIAL_EXAMS;
  });

  const [dayOverrides, setDayOverrides] = useState<Record<string, DayOverride>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.dayOverrides) return parsed.dayOverrides;
      }
    } catch (e) {
      console.warn('日別オーバーライド読み込みエラー:', e);
    }
    return {};
  });

  const [events, setEvents] = useState<CalendarEvent[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.events) return parsed.events;
      }
    } catch (e) {
      console.warn('予定読み込みエラー:', e);
    }
    return getInitialSampleEvents();
  });

  const [studyLogs, setStudyLogs] = useState<StudyLog[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AppDataBackup = JSON.parse(stored);
        if (parsed.studyLogs) return parsed.studyLogs;
      }
    } catch (e) {
      console.warn('学習ログ読み込みエラー:', e);
    }
    return getInitialSampleLogs();
  });

  // 1. Firebase 認証監視
  useEffect(() => {
    if (!auth) {
      setSyncStatus('local');
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, user => {
      setCurrentUser(user);
      setSyncStatus(user ? 'synced' : 'local');
    });
    return () => unsubscribe();
  }, []);

  // 2. クラウド同期：Firestore リアルタイムリスナー
  useEffect(() => {
    if (!currentUser || !db) return;

    const userDocRef = doc(db, 'cpa_users', currentUser.uid);

    // 初回ロード確認
    getDoc(userDocRef).then(snapshot => {
      if (snapshot.exists()) {
        const cloudData = snapshot.data() as AppDataBackup;
        isRemoteUpdatingRef.current = true;
        if (cloudData.settings) setSettings(cloudData.settings);
        if (cloudData.subjects) setSubjects(cloudData.subjects);
        if (cloudData.exams) setExams(cloudData.exams);
        if (cloudData.dayOverrides) setDayOverrides(cloudData.dayOverrides);
        if (cloudData.events) setEvents(cloudData.events);
        if (cloudData.studyLogs) setStudyLogs(cloudData.studyLogs);
        setTimeout(() => { isRemoteUpdatingRef.current = false; }, 300);
      } else {
        // クラウド側が空の場合は現在のローカルデータを保存
        const backup: AppDataBackup = {
          schemaVersion: '1.0.0',
          exportedAt: new Date().toISOString(),
          appName: 'cpa-study-tracker',
          settings,
          subjects,
          exams,
          dayOverrides,
          events,
          studyLogs,
        };
        setDoc(userDocRef, backup);
      }
    });

    // 他端末での更新を即時反映するリアルタイムリスナー
    const unsubscribeSnapshot = onSnapshot(userDocRef, snapshot => {
      if (!snapshot.exists()) return;
      if (snapshot.metadata.hasPendingWrites) return; // 自分のローカル書き込みはスキップ

      const cloudData = snapshot.data() as AppDataBackup;
      isRemoteUpdatingRef.current = true;
      if (cloudData.settings) setSettings(cloudData.settings);
      if (cloudData.subjects) setSubjects(cloudData.subjects);
      if (cloudData.exams) setExams(cloudData.exams);
      if (cloudData.dayOverrides) setDayOverrides(cloudData.dayOverrides);
      if (cloudData.events) setEvents(cloudData.events);
      if (cloudData.studyLogs) setStudyLogs(cloudData.studyLogs);
      setSyncStatus('synced');
      setTimeout(() => { isRemoteUpdatingRef.current = false; }, 300);
    }, err => {
      console.warn('Firestore同期エラー:', err);
      setSyncStatus('error');
    });

    return () => unsubscribeSnapshot();
  }, [currentUser]);

  // 3. データ変更時の永続化（localStorage + Firestoreへ自動同期）
  useEffect(() => {
    const backup: AppDataBackup = {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      appName: 'cpa-study-tracker',
      settings,
      subjects,
      exams,
      dayOverrides,
      events,
      studyLogs,
    };

    // localStorageへの保存
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(backup));
    } catch (e) {
      console.error('localStorage保存失敗:', e);
    }

    // クラウド側への自動同期（リモートからの受信更新でない場合）
    if (currentUser && db && !isRemoteUpdatingRef.current) {
      setSyncStatus('syncing');
      const userDocRef = doc(db, 'cpa_users', currentUser.uid);
      setDoc(userDocRef, backup)
        .then(() => setSyncStatus('synced'))
        .catch(err => {
          console.error('Firestore更新失敗:', err);
          setSyncStatus('error');
        });
    }

    // Muse連携が有効なら、集計サマリーも公開ドキュメントへ反映する
    // （短時間の連続変更をまとめるためデバウンスし、内容が同じ場合は書き込まない）
    const museLink = settings.museLink;
    if (currentUser && museLink?.enabled && museLink.shareId) {
      if (museSummaryTimerRef.current) {
        clearTimeout(museSummaryTimerRef.current);
      }
      const ownerUid = currentUser.uid;
      const shareId = museLink.shareId;
      museSummaryTimerRef.current = setTimeout(() => {
        const summary = buildMuseSummary({ settings, subjects, dayOverrides, studyLogs });
        const signature = `${shareId}:${museSummarySignature(summary)}`;
        if (signature === lastMuseSummarySignatureRef.current) return;
        publishMuseSummary(ownerUid, shareId, summary)
          .then(() => {
            lastMuseSummarySignatureRef.current = signature;
          })
          .catch(err => {
            // サマリー更新の失敗で通常の同期を止めない
            console.warn('Muse連携サマリー更新失敗:', err);
          });
      }, 1500);
    }
  }, [settings, subjects, exams, dayOverrides, events, studyLogs, currentUser]);

  // Google ログイン
  const loginWithGoogle = async (): Promise<boolean> => {
    if (!auth || !googleProvider) {
      return false;
    }
    try {
      setSyncStatus('syncing');
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: any) {
      console.error('ログイン失敗:', err);
      if (err?.code === 'auth/unauthorized-domain') {
        alert('このドメインはFirebase Authenticationの「承認済みドメイン」に登録されていません。\nFirebase Console > Authentication > Settings > 承認済みドメイン にこのサイトのドメインを追加してください。');
      } else if (err?.code === 'auth/popup-blocked') {
        alert('ポップアップがブロックされました。ブラウザのポップアップ許可を有効にしてから再度お試しください。');
      } else if (err?.code !== 'auth/popup-closed-by-user') {
        alert(`Googleログインに失敗しました: ${err?.message || '不明なエラー'}`);
      }
      setSyncStatus('local');
      return false;
    }
  };

  // ログアウト
  const logoutUser = async () => {
    if (!auth) return;
    if (confirm('ログアウトしますか？\n端末内のローカルデータは保持されます。')) {
      await signOut(auth);
      setSyncStatus('local');
    }
  };

  const updateSettings = (updater: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => {
    setSettings(prev => {
      if (typeof updater === 'function') {
        return updater(prev);
      }
      return { ...prev, ...updater };
    });
  };

  const addSubject = (subjectData: Omit<Subject, 'id'>): Subject => {
    const newSubject: Subject = {
      ...subjectData,
      id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    };
    setSubjects(prev => [...prev, newSubject]);
    return newSubject;
  };

  const updateSubject = (id: string, updates: Partial<Subject>) => {
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const deleteSubject = (id: string) => {
    setSubjects(prev => prev.filter(s => s.id !== id));
  };

  const addExam = (examData: Omit<Exam, 'id'>): Exam => {
    const newExam: Exam = {
      ...examData,
      id: `exam_${Date.now()}`,
    };
    setExams(prev => {
      if (newExam.isPrimary) {
        return prev.map(e => ({ ...e, isPrimary: false })).concat(newExam);
      }
      return [...prev, newExam];
    });
    return newExam;
  };

  const updateExam = (id: string, updates: Partial<Exam>) => {
    setExams(prev => {
      return prev.map(e => {
        if (e.id === id) {
          return { ...e, ...updates };
        }
        if (updates.isPrimary) {
          return { ...e, isPrimary: false };
        }
        return e;
      });
    });
  };

  const deleteExam = (id: string) => {
    setExams(prev => {
      const filtered = prev.filter(e => e.id !== id);
      if (filtered.length > 0 && !filtered.some(e => e.isPrimary)) {
        return [{ ...filtered[0], isPrimary: true }, ...filtered.slice(1)];
      }
      return filtered;
    });
  };

  const setPrimaryExam = (id: string) => {
    setExams(prev => prev.map(e => ({ ...e, isPrimary: e.id === id })));
  };

  // 未登録のサンプル試験日（〜2028年度）を一括追加
  const addSampleExams = (): number => {
    const missing = INITIAL_EXAMS.filter(
      sample => !exams.some(e => e.id === sample.id || e.examDate === sample.examDate)
    );
    if (missing.length === 0) return 0;

    setExams(prev => {
      const hasPrimary = prev.some(e => e.isPrimary);
      const toAdd = missing.map(sample => ({
        ...sample,
        isPrimary: hasPrimary ? false : sample.isPrimary,
      }));
      const merged = [...prev, ...toAdd].sort((a, b) => a.examDate.localeCompare(b.examDate));
      if (!merged.some(e => e.isPrimary) && merged.length > 0) {
        merged[0] = { ...merged[0], isPrimary: true };
      }
      return merged;
    });

    return missing.length;
  };

  const setDayOverride = (date: string, override: Partial<DayOverride> | null) => {
    setDayOverrides(prev => {
      const copy = { ...prev };
      if (!override || (override.isHolidayOverride === undefined && override.customTargetMinutes === undefined && !override.note)) {
        delete copy[date];
      } else {
        copy[date] = {
          ...(copy[date] || {}),
          ...override,
          date,
        };
      }
      return copy;
    });
  };

  const addEvent = (eventData: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): CalendarEvent => {
    const now = new Date().toISOString();
    const newEvent: CalendarEvent = {
      ...eventData,
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    setEvents(prev => [...prev, newEvent]);
    return newEvent;
  };

  const updateEvent = (id: string, updates: Partial<CalendarEvent>) => {
    const now = new Date().toISOString();
    setEvents(prev => prev.map(e => e.id === id ? { ...e, ...updates, updatedAt: now } : e));
  };

  const deleteEvent = (id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
  };

  const addStudyLog = (logData: Omit<StudyLog, 'id' | 'createdAt'>): StudyLog => {
    const newLog: StudyLog = {
      ...logData,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setStudyLogs(prev => [newLog, ...prev]);
    return newLog;
  };

  const updateStudyLog = (id: string, updates: Partial<StudyLog>) => {
    setStudyLogs(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const deleteStudyLog = (id: string) => {
    setStudyLogs(prev => prev.filter(l => l.id !== id));
  };

  const exportBackupData = (): AppDataBackup => {
    return {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      appName: 'cpa-study-tracker',
      // Muse連携のshareIdは鍵にあたるため、バックアップファイルには含めない
      settings: { ...settings, museLink: undefined },
      subjects,
      exams,
      dayOverrides,
      events,
      studyLogs,
    };
  };

  const importBackupData = (data: AppDataBackup, mode: 'overwrite' | 'merge') => {
    try {
      if (!data || data.schemaVersion !== '1.0.0') {
        return { success: false, message: '対応していないスキーマバージョンまたは無効なデータ形式です。' };
      }

      if (mode === 'overwrite') {
        // インポートデータにMuse連携設定がない場合は現在の連携を維持する
        if (data.settings) {
          setSettings({ ...data.settings, museLink: data.settings.museLink ?? settings.museLink });
        }
        if (Array.isArray(data.subjects)) setSubjects(data.subjects);
        if (Array.isArray(data.exams)) setExams(data.exams);
        if (data.dayOverrides) setDayOverrides(data.dayOverrides);
        if (Array.isArray(data.events)) setEvents(data.events);
        if (Array.isArray(data.studyLogs)) setStudyLogs(data.studyLogs);
        return { success: true, message: '全データを上書きインポートしました。' };
      } else {
        if (data.settings) {
          setSettings(prev => ({
            ...prev,
            ...data.settings,
            goals: { ...prev.goals, ...(data.settings.goals || {}) },
            timer: { ...prev.timer, ...(data.settings.timer || {}) },
            museLink: data.settings.museLink ?? prev.museLink,
          }));
        }

        if (Array.isArray(data.subjects)) {
          setSubjects(prev => {
            const map = new Map(prev.map(s => [s.id, s]));
            data.subjects.forEach(s => map.set(s.id, s));
            return Array.from(map.values());
          });
        }

        if (Array.isArray(data.exams)) {
          setExams(prev => {
            const map = new Map(prev.map(e => [e.id, e]));
            data.exams.forEach(e => map.set(e.id, e));
            return Array.from(map.values());
          });
        }

        if (data.dayOverrides) {
          setDayOverrides(prev => ({ ...prev, ...data.dayOverrides }));
        }

        if (Array.isArray(data.events)) {
          setEvents(prev => {
            const map = new Map(prev.map(e => [e.id, e]));
            data.events.forEach(e => map.set(e.id, e));
            return Array.from(map.values());
          });
        }

        if (Array.isArray(data.studyLogs)) {
          setStudyLogs(prev => {
            const map = new Map(prev.map(l => [l.id, l]));
            data.studyLogs.forEach(l => map.set(l.id, l));
            return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          });
        }

        return { success: true, message: 'データをマージインポートしました。' };
      }
    } catch (err) {
      console.error('インポートエラー:', err);
      return { success: false, message: 'インポート処理中にエラーが発生しました。' };
    }
  };

  const resetAllData = () => {
    // Muse連携中なら公開サマリーも削除して連携URLを無効化する
    if (currentUser && settings.museLink?.enabled && settings.museLink.shareId) {
      deleteMuseSummary(settings.museLink.shareId).catch(err => {
        console.warn('Muse連携サマリー削除失敗:', err);
      });
    }
    lastMuseSummarySignatureRef.current = '';
    setSettings(INITIAL_SETTINGS);
    setSubjects(INITIAL_SUBJECTS);
    setExams(INITIAL_EXAMS);
    setDayOverrides({});
    setEvents([]);
    setStudyLogs([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  // Muse連携を有効化し、連携URLを発行する
  const enableMuseLink = async () => {
    if (!currentUser) {
      throw new Error('Muse連携にはGoogleログインが必要です。');
    }
    const shareId = generateShareId();
    const summary = buildMuseSummary({ settings, subjects, dayOverrides, studyLogs });
    // 先に公開ドキュメントを作成してから設定を有効化する（URLがすぐ使えるように）
    await publishMuseSummary(currentUser.uid, shareId, summary);
    lastMuseSummarySignatureRef.current = `${shareId}:${museSummarySignature(summary)}`;
    updateSettings(prev => ({ ...prev, museLink: { enabled: true, shareId } }));
  };

  // 連携URLを再発行する（旧URLは無効になる）
  const reissueMuseLink = async () => {
    if (!currentUser) {
      throw new Error('Muse連携にはGoogleログインが必要です。');
    }
    const oldShareId = settings.museLink?.shareId;
    const shareId = generateShareId();
    const summary = buildMuseSummary({ settings, subjects, dayOverrides, studyLogs });
    await publishMuseSummary(currentUser.uid, shareId, summary);
    lastMuseSummarySignatureRef.current = `${shareId}:${museSummarySignature(summary)}`;
    updateSettings(prev => ({ ...prev, museLink: { enabled: true, shareId } }));
    if (oldShareId && oldShareId !== shareId) {
      await deleteMuseSummary(oldShareId);
    }
  };

  // Muse連携を停止し、公開サマリーを削除する
  const disableMuseLink = async () => {
    if (!currentUser) {
      throw new Error('Muse連携にはGoogleログインが必要です。');
    }
    const shareId = settings.museLink?.shareId;
    if (shareId) {
      await deleteMuseSummary(shareId);
    }
    lastMuseSummarySignatureRef.current = '';
    updateSettings(prev => ({ ...prev, museLink: { enabled: false, shareId: '' } }));
  };

  return (
    <AppStoreContext.Provider
      value={{
        settings,
        subjects,
        exams,
        dayOverrides,
        events,
        studyLogs,
        isFirebaseConfigured,
        currentUser,
        syncStatus,
        loginWithGoogle,
        logoutUser,
        updateSettings,
        addSubject,
        updateSubject,
        deleteSubject,
        addExam,
        updateExam,
        deleteExam,
        setPrimaryExam,
        addSampleExams,
        setDayOverride,
        addEvent,
        updateEvent,
        deleteEvent,
        addStudyLog,
        updateStudyLog,
        deleteStudyLog,
        exportBackupData,
        importBackupData,
        resetAllData,
        enableMuseLink,
        reissueMuseLink,
        disableMuseLink,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppStoreContext);
  if (!context) {
    throw new Error('useAppStore must be used within an AppStoreProvider');
  }
  return context;
};
