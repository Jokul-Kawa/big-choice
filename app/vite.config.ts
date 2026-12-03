/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev-only proxy for an OpenAI-compatible model on this machine (manual 8.4). The browser calls
// /ai-proxy/v1/chat/completions on the dev server, so llama.cpp needs no CORS headers.
// Target: AI_PROXY_TARGET, default the local Qwen at 127.0.0.1:8766.
const aiTarget = process.env.AI_PROXY_TARGET ?? 'http://127.0.0.1:8766'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler') || id.includes('node_modules/zustand')) return 'react-vendor';
          if (id.includes('node_modules/three/examples/jsm/postprocessing')) return 'three-post';
          if (id.includes('node_modules/three/') || id.includes('node_modules/@react-three/')) return 'three-core';
          return undefined;
        },
      },
    },
  },
  // Test files run one at a time so the speed tests (perf.test.ts, housing, study) measure the engine,
  // not CPU contention between parallel test workers.
  test: { fileParallelism: false },
  server: {
    proxy: {
      '/ai-proxy': { target: aiTarget, changeOrigin: true, rewrite: (p) => p.replace(/^\/ai-proxy/, '') },
    },
  },
})
