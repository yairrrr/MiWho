// Backend location (MASTER_SPEC.md §16). Only public URLs live here — Vite
// inlines every VITE_* variable into the shipped bundle, so never put a secret
// in one.

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '')
}

/** REST base URL; empty means "same origin" (the Vite dev proxy locally). */
export function getApiBaseUrl(): string {
  return stripTrailingSlash(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_MIZEMI_API_BASE_URL ?? '')
}

/**
 * Where players open the game in a browser. The web build is its own origin;
 * the native app is served from ``capacitor://localhost``, so its build names
 * the public site in ``VITE_PUBLIC_WEB_ORIGIN`` for the QR code and join link.
 */
export function getPublicWebOrigin(): string {
  const explicit = import.meta.env.VITE_PUBLIC_WEB_ORIGIN
  return explicit ? stripTrailingSlash(explicit) : window.location.origin
}

/** True in the native app build, whose pages are not reachable from a browser tab. */
export function isNativeAppBuild(): boolean {
  return Boolean(import.meta.env.VITE_PUBLIC_WEB_ORIGIN)
}

/**
 * Link to a legal page. The native app opens the public website's copy (in
 * Safari), because a new tab cannot load the app's own bundled pages.
 */
export function legalHref(page: string, language: string): string {
  const path = `/${page}?lang=${language}`
  return isNativeAppBuild() ? `${getPublicWebOrigin()}${path}` : path
}

/**
 * WebSocket base URL. Explicit ``VITE_MIZEMI_WS_BASE_URL`` wins; otherwise it
 * is derived from the API base (http→ws, https→wss), and finally from the
 * page's own origin so the dev proxy works from phones on the same network.
 */
export function getWebSocketBaseUrl(): string {
  const explicit = import.meta.env.VITE_WS_BASE_URL ?? import.meta.env.VITE_MIZEMI_WS_BASE_URL
  if (explicit) {
    return stripTrailingSlash(explicit)
  }
  const api = getApiBaseUrl()
  if (api) {
    return api.replace(/^http/i, 'ws')
  }
  const { protocol, host } = window.location
  return `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}`
}
