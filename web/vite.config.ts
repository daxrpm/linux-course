import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" => el build estático funciona en cualquier subruta (GitHub Pages, etc.)
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist", target: "es2020" },
});
