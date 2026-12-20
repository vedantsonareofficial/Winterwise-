import http from 'node:http'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const bundlePath = resolve(__dirname, 'dist/index.mjs')

if (!existsSync(bundlePath)) {
  console.error('Missing aws/dist/index.mjs. Run "node aws/build.mjs" first.')
  process.exit(1)
}

const { handler } = await import(pathToFileURL(bundlePath).href)
const port = Number(process.env.PORT ?? 4000)

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`)
  const queryStringParameters = Object.fromEntries(url.searchParams.entries())

  const result = await handler({
    version: '2.0',
    rawPath: url.pathname,
    queryStringParameters,
    requestContext: {
      http: {
        method: req.method ?? 'GET',
        path: url.pathname,
      },
    },
  })

  res.writeHead(result.statusCode, result.headers)
  res.end(result.body)
})

server.listen(port, () => {
  console.log(`WinterWise local Lambda/API Gateway simulator running at http://localhost:${port}`)
  console.log(`Test health: http://localhost:${port}/health`)
  console.log(`Test weather: http://localhost:${port}/weather?lat=44.9778&lon=-93.265&name=Minneapolis`)
})
