import { defineConfig } from '@playwright/test'

// Renders the App Store screenshots (npm run shots). Not part of the test run.
export default defineConfig({
  testDir: './store-shots',
  timeout: 240_000,
  workers: 1,
  reporter: 'line',
  use: { actionTimeout: 10_000, baseURL: 'http://127.0.0.1:4173', headless: true },
  webServer: [
    {
      command: '../.venv/bin/python -m uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8765',
      url: 'http://127.0.0.1:8765/api/v1/health',
      reuseExistingServer: false,
      env: { MIWHO_ENV: 'test', MIWHO_DATABASE_URL: 'sqlite:///./.shots.db', MIWHO_CORS_ORIGINS: 'http://127.0.0.1:4173' },
    },
    {
      command: 'npm run build && npm exec vite preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      // The store build names the public site, so the lobby shows its address.
      env: { VITE_API_BASE_URL: 'http://127.0.0.1:8765', VITE_WS_BASE_URL: 'ws://127.0.0.1:8765', VITE_PUBLIC_WEB_ORIGIN: 'https://miwho.onrender.com' },
    },
  ],
})
