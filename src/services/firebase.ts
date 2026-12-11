// CPA学習管理アプリ専用 Firebase 初期化および認証・Firestore設定
import { initializeApp, getApps, getApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

const CUSTOM_CONFIG_STORAGE_KEY = 'cpa_study_tracker_firebase_config_v1';

/**
 * CPAアプリ専用のFirebase設定（環境変数優先、未設定時はCPA専用プロジェクトのデフォルト値を使用）
 */
export const CPA_FIREBASE_CONFIG: FirebaseConfigData = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBp9akEn6KtvET5RI5PXMAgRzCjKiMZNLU',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'cpa-study-2bda3.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'cpa-study-2bda3',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'cpa-study-2bda3.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '960886793604',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:960886793604:web:495539a57b3d62de54a9d1',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

/**
 * 有効なFirebase設定かどうかを判定
 */
export function isValidFirebaseConfig(cfg: Partial<FirebaseConfigData> | null | undefined): cfg is FirebaseConfigData {
  if (!cfg) return false;
  return Boolean(
    cfg.apiKey?.trim() &&
    cfg.authDomain?.trim() &&
    cfg.projectId?.trim() &&
    cfg.appId?.trim()
  );
}

/**
 * ブラウザに保存されたカスタムFirebase設定を取得
 */
export function getSavedCustomFirebaseConfig(): FirebaseConfigData | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(CUSTOM_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidFirebaseConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * カスタムFirebase設定をブラウザに保存（ページリロード後に反映）
 */
export function saveCustomFirebaseConfig(cfg: FirebaseConfigData): void {
  localStorage.setItem(CUSTOM_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
}

/**
 * カスタムFirebase設定を削除
 */
export function clearCustomFirebaseConfig(): void {
  localStorage.removeItem(CUSTOM_CONFIG_STORAGE_KEY);
}

/**
 * Firebase Console のスニペット文字列（JSオブジェクトまたはJSON）から設定値を抽出
 */
export function parseFirebaseConfigText(input: string): FirebaseConfigData | null {
  const keys: Array<keyof FirebaseConfigData> = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'measurementId',
  ];

  // まずJSONとしてパースを試みる
  try {
    const parsed = JSON.parse(input.trim());
    if (isValidFirebaseConfig(parsed)) {
      return parsed;
    }
  } catch {
    // JSオブジェクト形式として正規表現で抽出
  }

  const result: Partial<FirebaseConfigData> = {};
  for (const key of keys) {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = input.match(regex);
    if (match && match[1]) {
      result[key] = match[1].trim();
    }
  }

  return isValidFirebaseConfig(result) ? (result as FirebaseConfigData) : null;
}

// 実際に使用する設定を決定（環境変数・コード設定を優先、なければブラウザ保存設定を使用）
const hasBuiltInConfig = isValidFirebaseConfig(CPA_FIREBASE_CONFIG);
const customConfig = !hasBuiltInConfig ? getSavedCustomFirebaseConfig() : null;
const activeConfig: FirebaseConfigData | null = hasBuiltInConfig
  ? CPA_FIREBASE_CONFIG
  : customConfig;

export const firebaseConfigSource: 'builtin' | 'custom' | 'none' = hasBuiltInConfig
  ? 'builtin'
  : customConfig
  ? 'custom'
  : 'none';

export const activeProjectId: string | null = activeConfig?.projectId || null;
export const isFirebaseConfigured: boolean = activeConfig !== null;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let db: Firestore | null = null;

if (activeConfig) {
  try {
    app = !getApps().length ? initializeApp(activeConfig) : getApp();
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    db = getFirestore(app);

    // オフラインキャッシュ有効化
    if (typeof window !== 'undefined') {
      enableIndexedDbPersistence(db).catch((err) => {
        if (err.code === 'failed-precondition') {
          console.warn('Firestore persistence warning: 複数タブが開かれています');
        } else if (err.code === 'unimplemented') {
          console.warn('Firestore persistence warning: ブラウザ非対応');
        }
      });
    }
  } catch (e) {
    console.error('Firebase 初期化エラー:', e);
  }
}

export { auth, googleProvider, db };
