import { defineConfig } from "vite";
import { resolve } from "node:path";

// Multi-page setup: every HTML page is its own entry.
const pages = [
  "intro/index.html",
  "login/login.html",
  "login/register.html",
  "login/reset-password.html",
  "main/dashboard.html",
  "main/configuration.html",
  "main/history.html",
  "main/setting.html"
];

export default defineConfig({
  server: { port: 5173, open: "/intro/index.html" },
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p.replace(/\.html$/, "").replace("/", "_"), resolve(__dirname, p)]))
    }
  }
});
