/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** Public website origin for join links, set only in the native app build. */
  readonly VITE_PUBLIC_WEB_ORIGIN?: string
  readonly VITE_WS_BASE_URL?: string
  /** Public REST base URL, e.g. https://miwho-api.onrender.com (empty = same origin). */
  readonly VITE_MIZEMI_API_BASE_URL?: string
  /** Public WebSocket base URL, e.g. wss://miwho-api.onrender.com (derived when unset). */
  readonly VITE_MIZEMI_WS_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
