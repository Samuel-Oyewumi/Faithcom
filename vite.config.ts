import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// Without this the app's pages would slide under the phone's status bar; Android then leaves room by itself
const belowStatusBar = { name: 'below-status-bar', transformIndexHtml: (html: string) => html.replace(', viewport-fit=cover', '') };

export default defineConfig(({ mode }) => {
  return {
    plugins: [react(), tailwindcss(), mode === 'app' && belowStatusBar],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
