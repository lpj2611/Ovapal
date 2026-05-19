import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 8080,
    // ── RAG API proxy ──────────────────────────────────────────────────
    // Any request to /api/* is forwarded to the FastAPI backend on :8003.
    // This means the browser ONLY talks to localhost:8080 (same origin),
    // which bypasses Kaspersky's cross-origin request interception that
    // was truncating responses from localhost:8003.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8003",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
        // e.g. /api/chat  →  http://127.0.0.1:8003/chat
        //      /api/health →  http://127.0.0.1:8003/health
      },
    },
  },
});
