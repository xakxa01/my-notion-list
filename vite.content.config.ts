import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: {
        'link-prompt-content': path.resolve(__dirname, 'src/content/link-prompt-content.tsx'),
      },
      output: {
        format: 'iife',
        name: 'NotionLinkPrompt',
        entryFileNames: 'link-prompt-content.js',
        inlineDynamicImports: true,
      },
    },
  },
})
