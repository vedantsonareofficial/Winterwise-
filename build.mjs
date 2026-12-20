import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const esbuildUrl = pathToFileURL(
  resolve(__dirname, '../winterwise-app/node_modules/esbuild/lib/main.js')
).href

const { build } = await import(esbuildUrl)

const outDir = resolve(__dirname, 'dist')
mkdirSync(outDir, { recursive: true })

await build({
  entryPoints: [resolve(__dirname, 'src/handler.ts')],
  outfile: resolve(outDir, 'index.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  minify: false,
  sourcemap: false,
})

console.log('Built AWS Lambda bundle:', resolve(outDir, 'index.mjs'))
