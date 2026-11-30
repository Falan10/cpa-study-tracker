// Firebase 初期化および認証・Firestore設定
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';

// ギターコードアプリで設定済みのFirebase設定（デフォルト）
export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBSFq7YkTgMA4gr1AfBxWXbWoBn7JLozQw",
  authDomain: "guiter-code-ad4df.firebaseapp.com",
  projectId: "guiter-code-ad4df",
  storageBucket: "guiter-code-ad4df.firebasestorage.app",
  messagingSenderId: "474318515571",
  appId: "1:474318515571:web:8b128de0df7a71eef42906",
  measurementId: "G-6DGZLTRB7M"
};

const app = !getApps().length ? initializeApp(DEFAULT_FIREBASE_CONFIG) : getApp();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const db = getFirestore(app);

// オフラインキャッシュ有効化
try {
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
  console.warn('Firestore persistence error:', e);
}
