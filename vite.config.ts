import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-ocr': ['tesseract.js'],
          'vendor-pdf': ['pdfjs-dist'],
          'vendor-docs': ['docx', 'jspdf', 'jszip'],
          'vendor-excel': ['exceljs'],
        },
      },
    },
  },
});
