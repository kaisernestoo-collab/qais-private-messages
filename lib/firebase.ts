import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// NEXT_PUBLIC_* variables must be referenced literally so Next.js can inline them.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId
);

// Placeholders keep `next build` working before Firebase is configured.
// The app shows a setup screen instead of using them.
const app = getApps().length
  ? getApp()
  : initializeApp({
      ...config,
      apiKey: config.apiKey || "missing-api-key",
      authDomain: config.authDomain || "missing.firebaseapp.com",
      projectId: config.projectId || "missing-project",
      appId: config.appId || "missing-app-id",
    });

export const auth = getAuth(app);
export const db = getFirestore(app);

/** Photos go to Firebase Storage only when you opt in (Storage needs the Blaze plan). */
export const useStorageForAvatars =
  process.env.NEXT_PUBLIC_USE_FIREBASE_STORAGE === "true" && Boolean(config.storageBucket);

export function getFirebaseStorage() {
  return getStorage(app);
}
