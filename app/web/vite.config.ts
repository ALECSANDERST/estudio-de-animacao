import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({ root: import.meta.dirname, plugins: [react(), tailwind()], build: { outDir: "dist", emptyOutDir: true, assetsInlineLimit: 0 } });
