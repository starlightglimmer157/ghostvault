import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string,
};

// Nullable: cloud access is optional. The local redaction pipeline must keep
// working even when Firebase is not configured, so we never throw at module load.
let ai: AI | null = null;

try {
  const firebaseApp: FirebaseApp = getApps().length
    ? getApps()[0]
    : initializeApp(firebaseConfig);

  // Only register an App Check debug token in development builds. VITE_ vars are
  // inlined into the client bundle, so honoring this in prod would disable App
  // Check for the deployed app.
  if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
    (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
      import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  }

  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(
      import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY as string
    ),
    isTokenAutoRefreshEnabled: true,
  });

  ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(
    `[GhostVault] Firebase initialization failed; cloud audit disabled. ` +
      `Local on-device redaction still works. Verify VITE_FIREBASE_* env vars. (${message})`,
  );
  ai = null;
}

export { ai };