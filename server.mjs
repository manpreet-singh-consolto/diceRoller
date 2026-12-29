/**
 * Production static server for the dice roller.
 
 *
 * The deployment engine runs the repo as-is: it executes no build step, its
 * `npm ci` omits devDependencies, and the release directory is mounted
 * read-only — so nothing can build at start. This server therefore uses only
 * Node built-ins and serves the pre-built `www/` directory committed to the
 * repo (`www`, not `dist`: the engine strips "dist"/"build" when packing the
 * source tarball). It also answers the `/health` probe the engine polls before
 * marking a release live.
 */
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

function contentTypeFor(path) {
  const dot = path.lastIndexOf('.')
  return (dot === -1 ? undefined : MIME_TYPES[path.slice(dot).toLowerCase()]) ?? 'application/octet-stream'
}

function statFile(path) {
  try {
    const stats = statSync(path)
    return stats.isFile() ? stats : null
  } catch {
    return null
  }
}

function sendFile(res, path, stats, { immutable = false } = {}) {
  res.writeHead(200, {
    'Content-Type': contentTypeFor(path),
    'Content-Length': stats.size,
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  createReadStream(path).pipe(res)
}

function sendText(res, status, message) {
  const body = Buffer.from(message)
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': body.length })
  res.end(body)
}

/** Read a small JSON request body; resolves to undefined when it is missing or invalid. */
function readJson(req) {
  return new Promise((resolveBody) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 4096) req.destroy()
    })
    req.on('end', () => {
      try {
        resolveBody(JSON.parse(body))
      } catch {
        resolveBody(undefined)
      }
    })
    req.on('error', () => resolveBody(undefined))
  })
}

/**
 * Print a dice roll reported by the browser to stdout/stderr, so it shows up
 * in the runner logs (browser console output never reaches the server).
 * Body: `{ "value": 1-6 }`. 3 is logged as a warning, 4 as an error.
 */
async function logRoll(req, res) {
  const value = (await readJson(req))?.value
  if (!Number.isInteger(value) || value < 1 || value > 6) {
    sendText(res, 400, 'Bad request')
    return
  }
  const line = `[dice] rolled ${value}`
  if (value === 3) console.warn(`${line} (test warning)`)
  else if (value === 4) console.error(`${line} (test error)`)
  else console.log(line)
  res.writeHead(204)
  res.end()
}

const LOG_LEVELS = new Set(['log', 'warn', 'error'])
export const MAX_LOG_MESSAGE_LENGTH = 1000

/**
 * Print a user-typed message to the runner logs at the chosen level.
 * Body: `{ "level": "log" | "warn" | "error", "message": string }`.
 * Newlines are collapsed so one message is always one log line.
 */
async function logMessage(req, res) {
  const body = await readJson(req)
  const level = body?.level
  const message = typeof body?.message === 'string' ? body.message.replace(/[\r\n]+/g, ' ').trim() : ''
  if (!LOG_LEVELS.has(level) || !message || message.length > MAX_LOG_MESSAGE_LENGTH) {
    sendText(res, 400, 'Bad request')
    return
  }
  console[level](`[user-log] ${message}`)
  res.writeHead(204)
  res.end()
}

/**
 * Handle the logging endpoints (`POST /api/roll`, `POST /api/log`).
 * Shared by the production server and the Vite dev server, so logs reach the
 * runner output whichever one the runner starts.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @returns {boolean} true when the request was handled.
 */
export function handleLogApi(req, res) {
  if (req.method !== 'POST') return false
  const path = (req.url ?? '').split('?')[0]
  if (path === '/api/roll') {
    logRoll(req, res)
    return true
  }
  if (path === '/api/log') {
    logMessage(req, res)
    return true
  }
  return false
}

/**
 * Build the HTTP server that serves a Vite build output directory.
 *
 * @param {string} root Absolute path to the build output (usually `www`).
 * @returns {import('node:http').Server}
 */
export function createDiceServer(root) {
  const rootDir = resolve(root)

  return createServer((req, res) => {
    if (handleLogApi(req, res)) return

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method not allowed')
      return
    }

    let pathname
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    } catch {
      sendText(res, 400, 'Bad request')
      return
    }

    if (pathname === '/health') {
      const body = Buffer.from(JSON.stringify({ status: 'ok' }))
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length })
      res.end(body)
      return
    }

    // Resolve inside rootDir only; anything escaping it is treated as missing.
    const candidate = resolve(rootDir, `.${normalize(pathname)}`)
    if (candidate !== rootDir && !candidate.startsWith(rootDir + sep)) {
      sendText(res, 404, 'Not found')
      return
    }

    const stats = statFile(candidate)
    if (stats) {
      sendFile(res, candidate, stats, { immutable: pathname.startsWith('/assets/') })
      return
    }

    // Asset-looking requests must 404 rather than silently return the HTML shell.
    if (/\.[a-z0-9]+$/i.test(pathname)) {
      sendText(res, 404, 'Not found')
      return
    }

    const indexPath = join(rootDir, 'index.html')
    const indexStats = statFile(indexPath)
    if (!indexStats) {
      sendText(res, 404, 'Build output missing. Run `npm run build`.')
      return
    }
    sendFile(res, indexPath, indexStats)
  })
}

// Start only when executed directly (`node server.mjs`), not when imported by tests.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.env.STATIC_DIR ?? join(fileURLToPath(new URL('.', import.meta.url)), 'www'))
  const port = Number(process.env.PORT ?? 5173)

  if (!statFile(join(root, 'index.html'))) {
    console.error(`[server] No build output at ${root}. Run \`npm run build\` and commit www/.`)
    process.exit(1)
  }

  createDiceServer(root).listen(port, '0.0.0.0', () => {
    console.log(`[server] dice roller listening on http://0.0.0.0:${port} (serving ${root})`)
  })
}
