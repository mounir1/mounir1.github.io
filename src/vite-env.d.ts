/// <reference types="vite/client" />

// Service Worker & analytics types
interface Window {
  __appPainted?: boolean;
  afterAppPaint?: (cb: () => void) => void;
  gtag?: (...args: unknown[]) => void;
}

// Environment variables
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string
  readonly VITE_FIREBASE_AUTH_DOMAIN: string
  readonly VITE_FIREBASE_PROJECT_ID: string
  readonly VITE_FIREBASE_STORAGE_BUCKET: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string
  readonly VITE_FIREBASE_APP_ID: string
  readonly VITE_FIREBASE_MEASUREMENT_ID: string
  readonly VITE_FIREBASE_ENABLE_DEV?: string
  readonly VITE_NOTIFY_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
