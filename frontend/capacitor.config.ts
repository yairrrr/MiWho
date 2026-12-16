import type { CapacitorConfig } from '@capacitor/cli'

// The iOS app is the same frontend, bundled. `npm run build:ios` builds it
// against the production API and copies it into ios/. See APP_STORE.md.
const config: CapacitorConfig = {
  appId: 'com.mizemi.app',
  appName: 'MiZeMi',
  webDir: 'dist',
  backgroundColor: '#04150e',
  ios: {
    contentInset: 'never',
    // Only the game's own pages load inside the app; other links open in Safari.
    limitsNavigationsToAppBoundDomains: false,
  },
}

export default config
