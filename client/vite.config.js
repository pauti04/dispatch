import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The API, and the pages the server renders so that shared links preview properly.
const API = process.env.API_URL || "http://localhost:5180";
const proxy = Object.fromEntries(
  ["/api", "/share/", "/story/", "/beats", "/reports", "/p/"].map((path) => [path, API])
);

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { proxy },
});
