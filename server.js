const express = require('express')
const path = require('path')
const fs = require('fs')
const vm = require('vm')
const crypto = require('crypto')
const { chromium } = require('playwright')
const serverlessChromium = require('@sparticuz/chromium')
const { spawnSync } = require('child_process')
const app = express()

const IMAGES_DIR = path.join(__dirname, 'public', 'images')

function loadLocalGames() {
  const src = fs.readFileSync(path.join(__dirname, 'public', 'games.js'), 'utf8')
  const ctx = {}
  vm.runInNewContext(src.replace(/\bconst\s+GAMES\b/, 'GAMES'), ctx)
  return ctx.GAMES || []
}

function coverPathFor(gameId) {
  if (!/^[a-z0-9-]+$/i.test(gameId)) throw new Error('Invalid game id')
  return path.join(IMAGES_DIR, `${gameId}-cover.png`)
}

function needsEmbeddedCover(game) {
  return !!(game && !game.removed && game.id && /^[a-z0-9-]+$/i.test(game.id) && game.url && !game.coverImage)
}

async function launchBrowser() {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return chromium.launch({
      args: serverlessChromium.args,
      executablePath: await serverlessChromium.executablePath(),
      headless: true
    })
  }
  return chromium.launch()
}

async function captureGameCoverDataWithBrowser(game, browser) {
  if (!game?.id || !game?.url) return null
  let page
  try {
    page = await browser.newPage()
    await page.setViewportSize({ width: 960, height: 540 })
    await page.goto(game.url, { waitUntil: 'load', timeout: 30000 })
    await new Promise(resolve => setTimeout(resolve, 4000))
    const shot = await page.screenshot({ type: 'jpeg', quality: 72 })
    return `data:image/jpeg;base64,${shot.toString('base64')}`
  } finally {
    if (page) await page.close().catch(() => {})
  }
}

async function captureGameCoverData(game) {
  const browser = await launchBrowser()
  try { return await captureGameCoverDataWithBrowser(game, browser) }
  finally { await browser.close().catch(() => {}) }
}

async function updateGameCover(game) {
  try {
    const coverImage = await captureGameCoverData(game)
    if (coverImage) {
      game.coverImage = coverImage
      game.coverVersion = Date.now()
      return true
    }
  } catch (e) {
    console.warn(`Cover capture failed for ${game.id}: ${e.message}`)
  }
  return false
}

async function ensureGistCoverImages(games, options = {}) {
  if (!GIST_ID || !GH_TOKEN) return { games, updated: 0, failed: 0 }
  const targetId = typeof options.id === 'string' ? options.id : ''
  const missing = games.filter(game => needsEmbeddedCover(game) && (!targetId || game.id === targetId))
  if (missing.length === 0) return { games, updated: 0, failed: 0 }
  let updated = 0
  let failed = 0
  const coverCache = new Map()
  const browser = await launchBrowser()
  try {
    for (const game of missing) {
      try {
        const cacheKey = game.url
        let coverImage = coverCache.get(cacheKey)
        if (!coverCache.has(cacheKey)) {
          coverImage = await captureGameCoverDataWithBrowser(game, browser)
          coverCache.set(cacheKey, coverImage)
        }
        if (!coverImage) { failed++; continue }
        game.coverImage = coverImage
        game.coverVersion = Date.now()
        updated++
      } catch (e) {
        failed++
        console.warn(`Cover capture failed for ${game.id}: ${e.message}`)
      }
    }
  } finally {
    await browser.close().catch(() => {})
  }
  if (updated) await writeGames(games)
  return { games, updated, failed }
}

// ── Cover check on startup (games.js + gist) ─────────────────────────────────
async function checkCovers() {
  try {
    const local = loadLocalGames()
    const anyMissing = local.some(
      g => g && g.id && /^[a-z0-9-]+$/i.test(g.id) && !fs.existsSync(coverPathFor(g.id))
    )
    if (anyMissing) {
      console.log('Cover images missing — running capture script...')
      spawnSync('node', ['scripts/capture.js'], { stdio: 'inherit', cwd: __dirname, env: process.env })
    }
  } catch (e) {
    console.warn('Cover check skipped:', e.message)
  }
}

app.set('trust proxy', 1)
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.set('Content-Security-Policy', "frame-ancestors 'self'")
  next()
})
// Art and fonts rarely change; the page, code and covers are always checked for updates
for (const dir of ['art', 'shots', 'fonts', 'vendor']) {
  app.use('/' + dir, express.static(path.join(__dirname, 'public', dir), { maxAge: '1d' }))
}
app.use(express.static(path.join(__dirname, 'public')))
app.use(express.json())

// ── Hub session tracking ──────────────────────────────────────────────────────
const sessions = new Map()
const SESSION_TTL = 35000

function activePlayers() {
  const now = Date.now()
  for (const [id, ts] of sessions) {
    if (now - ts > SESSION_TTL) sessions.delete(id)
  }
  return sessions.size
}

const gameSessions = new Map()
const GAME_TTL = 30 * 60 * 1000

function activeGamePlayers(gameId) {
  const gs = gameSessions.get(gameId)
  if (!gs) return 0
  const now = Date.now()
  for (const [id, ts] of gs) {
    if (now - ts > GAME_TTL) gs.delete(id)
  }
  return gs.size
}

app.post('/api/ping', (req, res) => {
  const id = req.headers['x-session-id']
  if (id && typeof id === 'string' && id.length <= 64) sessions.set(id, Date.now())
  res.json({ players: activePlayers() })
})

app.post('/api/play', (req, res) => {
  const sid = req.headers['x-session-id']
  const gid = req.headers['x-game-id']
  if (sid && gid && typeof gid === 'string' && gid.length <= 32) {
    if (!gameSessions.has(gid)) gameSessions.set(gid, new Map())
    gameSessions.get(gid).set(sid, Date.now())
  }
  res.json({ ok: true })
})

app.get('/api/stats', (req, res) => {
  const stats = {}
  for (const gameId of gameSessions.keys()) stats[gameId] = activeGamePlayers(gameId)
  res.json(stats)
})

// ── Custom games — stored in a private GitHub Gist ───────────────────────────
const GIST_ID    = process.env.GAMES_GIST_ID
const GH_TOKEN   = process.env.GITHUB_TOKEN
const GIST_FILE  = 'custom-games.json'
const GIST_HEADERS = () => ({
  Authorization: `token ${GH_TOKEN}`,
  Accept: 'application/vnd.github.v3+json',
  'User-Agent': 'CoolMattGames'
})

const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || 'ea0d9285862de5198a70f53d2c0ce41764c787a846d9d8c9d39fcc2253cfdd52'
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || ADMIN_PASSWORD_HASH

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex')
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

function signAdminNonce(nonce) {
  return crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(nonce).digest('hex')
}

// Tokens start with their expiry time, which is covered by the signature
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000

function makeAdminToken() {
  const nonce = (Date.now() + ADMIN_SESSION_MS).toString(36) + '-' + crypto.randomBytes(24).toString('hex')
  return nonce + '.' + signAdminNonce(nonce)
}

function isAdminToken(token) {
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false
  if (!safeEqual(parts[1], signAdminNonce(parts[0]))) return false
  const dash = parts[0].indexOf('-')
  return dash > 0 && parseInt(parts[0].slice(0, dash), 36) > Date.now()
}

function requireAdmin(req, res, next) {
  if (!isAdminToken(req.headers['x-admin-session'])) return res.status(401).json({ error: 'Unauthorized' })
  next()
}

async function readGames() {
  if (!GIST_ID || !GH_TOKEN) return []
  const r = await fetch(`https://api.github.com/gists/${GIST_ID}`, { headers: GIST_HEADERS() })
  const d = await r.json()
  const content = d.files?.[GIST_FILE]?.content
  return content ? JSON.parse(content) : []
}

async function writeGames(games) {
  if (!GIST_ID || !GH_TOKEN) return
  const r = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
    method: 'PATCH',
    headers: { ...GIST_HEADERS(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: { [GIST_FILE]: { content: JSON.stringify(games) } } })
  })
  if (!r.ok) throw new Error('Gist write failed')
}

function upsertGame(games, game) {
  const index = games.findIndex(g => g && g.id === game.id)
  if (index === -1) games.push(game)
  else games[index] = game
}

if (!process.env.ADMIN_PASSWORD_HASH || !process.env.ADMIN_TOKEN_SECRET) {
  console.warn('SECURITY: set ADMIN_PASSWORD_HASH and ADMIN_TOKEN_SECRET. The built-in fallback hash is public in this repo.')
}

// Ten wrong passwords per address, then a 15 minute wait. Kept in memory, so on
// Vercel it slows guessing down rather than stopping it.
const loginFails = new Map()
const LOGIN_WINDOW = 15 * 60 * 1000

app.post('/api/admin/login', (req, res) => {
  const now = Date.now()
  for (const [ip, f] of loginFails) if (now - f.since > LOGIN_WINDOW) loginFails.delete(ip)
  const fails = loginFails.get(req.ip) || { n: 0, since: now }
  if (fails.n >= 10) return res.status(429).json({ error: 'Too many tries' })
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!safeEqual(hashPassword(password), ADMIN_PASSWORD_HASH)) {
    fails.n++
    loginFails.set(req.ip, fails)
    return res.status(401).json({ error: 'Wrong password' })
  }
  loginFails.delete(req.ip)
  res.json({ token: makeAdminToken() })
})

app.get('/api/admin/session', requireAdmin, (req, res) => {
  res.json({ ok: true })
})

app.get('/api/custom-games', async (req, res) => {
  try { res.json(await readGames()) }
  catch (e) { res.json([]) }
})

app.post('/api/custom-games/precompute-covers', requireAdmin, async (req, res) => {
  try {
    const id = typeof req.body?.id === 'string' ? req.body.id : ''
    const result = await ensureGistCoverImages(await readGames(), { id })
    res.json({ ok: true, updated: result.updated, failed: result.failed })
  } catch (e) { res.status(500).json({ error: 'Cover precompute failed' }) }
})

app.post('/api/custom-games', requireAdmin, async (req, res) => {
  try {
    const game = req.body
    if (!game?.id || !/^[a-z0-9-]+$/i.test(game.id) || !game?.name || !/^https?:\/\//i.test(game?.url || '')) return res.status(400).json({ error: 'Missing fields' })
    delete game.color
    delete game.removed
    const coverCaptured = await updateGameCover(game)
    if (!coverCaptured) return res.status(500).json({ error: 'Cover capture failed' })
    const games = await readGames()
    upsertGame(games, game)
    await writeGames(games)
    res.json({ ok: true, coverCaptured })
  } catch (e) { res.status(500).json({ error: 'Storage error' }) }
})

app.put('/api/custom-games/:id', requireAdmin, async (req, res) => {
  try {
    const game = req.body
    if (!/^[a-z0-9-]+$/i.test(req.params.id) || !game?.name || !/^https?:\/\//i.test(game?.url || '')) return res.status(400).json({ error: 'Missing fields' })
    const games = await readGames()
    const existing = games.find(g => g && g.id === req.params.id) || loadLocalGames().find(g => g.id === req.params.id)
    delete game.removed
    delete game.color
    game.id = req.params.id
    if (existing?.coverImage) game.coverImage = existing.coverImage
    if (existing?.coverVersion) game.coverVersion = existing.coverVersion
    let coverCaptured = false
    if (!game.coverImage || !existing || existing.url !== game.url) {
      coverCaptured = await updateGameCover(game)
      if (!coverCaptured) return res.status(500).json({ error: 'Cover capture failed' })
    }
    upsertGame(games, game)
    await writeGames(games)
    res.json({ ok: true, coverCaptured })
  } catch (e) { res.status(500).json({ error: 'Storage error' }) }
})

app.delete('/api/custom-games/:id', requireAdmin, async (req, res) => {
  try {
    let games = await readGames()
    const localIds = new Set(loadLocalGames().map(g => g.id))
    if (localIds.has(req.params.id)) {
      upsertGame(games, { id: req.params.id, removed: true })
    } else {
      games = games.filter(g => g.id !== req.params.id)
    }
    await writeGames(games)
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: 'Storage error' }) }
})

// ── Static / SPA fallback ────────────────────────────────────────────────────
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')))
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')))

const PORT = process.env.PORT || 3000
checkCovers().finally(() => {
  app.listen(PORT, () => console.log('Server running on port ' + PORT))
})
