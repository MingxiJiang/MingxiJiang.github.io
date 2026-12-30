import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import process from 'node:process'
import { renderSiteMetadata } from './scripts/site-metadata.js'
import { arxivDevPlugin } from './scripts/arxiv-dev.js'
import { optimizeImagesPlugin } from './scripts/optimize-images.js'
import { studioDevApiPlugin } from './scripts/studio-dev-api.js'

const buildDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date()).replaceAll('-', '/')

const rawBase = process.env.VITE_BASE_PATH || '/'
const normalizedBase = `${rawBase.endsWith('/') ? rawBase : `${rawBase}/`}`.replace(/\/+/g, '/')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), arxivDevPlugin(), optimizeImagesPlugin(), studioDevApiPlugin(), {
    name: 'site-metadata',
    transformIndexHtml(html) {
      const site = JSON.parse(fs.readFileSync(new URL('./config/site.json', import.meta.url), 'utf8'))
      return renderSiteMetadata(html, site)
    },
  }],
  define: {
    'import.meta.env.VITE_BUILD_DATE': JSON.stringify(buildDate),
  },
  server: {
    host: '127.0.0.1',
  },
  base: normalizedBase,
})
