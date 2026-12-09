import { defineConfig } from 'vite'
import { config as loadEnvFile } from 'dotenv'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * `npm run build` produces a plain Node server in .output/server (Nitro's
 * node-server preset). `npm start` and the container image both run it.
 */
export default defineConfig(({ command }) => {
  // Server code reads process.env directly. In development, load .env into it.
  // `override` matters because Vite restarts in the same process when .env
  // changes; without it an edited value would keep its old value.
  if (command === 'serve') {
    loadEnvFile({ path: '.env', override: true, quiet: true })
  }

  return {
    server: { port: 3000 },
    plugins: [
      tailwindcss(),
      tanstackStart(),
      viteReact(),
      // nitro() must come last, after viteReact().
      nitro({ preset: 'node-server', compressPublicAssets: { gzip: true, brotli: true } }),
    ],
  }
})
