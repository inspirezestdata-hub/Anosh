import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';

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

type RNPersistenceFactory = (
  storage: typeof AsyncStorage,
) => FirebaseAuth.Persistence;

function createFirebaseAuth(): FirebaseAuth.Auth {
  if (Platform.OS !== 'web') {
    const rnPersistenceFactory = (
      FirebaseAuth as unknown as {
        getReactNativePersistence?: RNPersistenceFactory;
      }
    ).getReactNativePersistence;
    if (rnPersistenceFactory) {
      try {
        return FirebaseAuth.initializeAuth(firebaseApp, {
          persistence: rnPersistenceFactory(AsyncStorage),
        });
      } catch {
        // Fallback when Fast Refresh hits an already-initialized Auth instance
        return FirebaseAuth.getAuth(firebaseApp);
      }
    }
  }
  return FirebaseAuth.getAuth(firebaseApp);
}

function createFirestoreDb() {
  try {
    return initializeFirestore(firebaseApp, {
      ignoreUndefinedProperties: true,
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const firebaseAuth = createFirebaseAuth();
export const firestoreDb = createFirestoreDb();
export const firebaseStorage = getStorage(firebaseApp);
export const firebaseFunctions = getFunctions(firebaseApp, 'europe-west1');

export function callFunction<Req, Res>(name: string) {
  return httpsCallable<Req, Res>(firebaseFunctions, name);
}
