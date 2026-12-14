import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getStorage } from 'firebase/storage';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAcO2z9V_USGN96Uaii9ekQRQtlHTSmJ4U',
  authDomain: 'anosh-trading-bh.firebaseapp.com',
  projectId: 'anosh-trading-bh',
  storageBucket: 'anosh-trading-bh.firebasestorage.app',
  messagingSenderId: '147945059495',
  appId: '1:147945059495:web:81e98933b5381e117e9782',
} as const;

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

export const adminAuth = getAuth(firebaseApp);
export const adminDb = getFirestore(firebaseApp);
export const adminStorage = getStorage(firebaseApp);
export const adminFunctions = getFunctions(firebaseApp, 'europe-west1');

export function callAdminFunction<Req, Res>(name: string) {
  return httpsCallable<Req, Res>(adminFunctions, name);
}
