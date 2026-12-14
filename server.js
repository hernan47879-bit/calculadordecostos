/**
 * LIBERTY WEAR - HTTP Server + PostgreSQL Sync for Railway
 * Serves index.html and exposes /api/db backed by Railway Postgres (DATABASE_URL).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;
const STATE_KEY = 'default';
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

let pool = null;
let memoryState = null;

async function initDatabase() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.warn('DATABASE_URL not set. Using in-memory fallback (local mode).');
    return;
  }

  const { Pool } = require('pg');
  const useSsl = !/railway\.internal|localhost|127\.0\.0\.1/i.test(dbUrl);

  pool = new Pool({
    connectionString: dbUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS liberty_costos_state (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  console.log('Connected to PostgreSQL and ensured liberty_costos_state table.');
}

async function readSharedState() {
  if (!pool) return memoryState;
  const res = await pool.query(
    'SELECT data, updated_at FROM liberty_costos_state WHERE id = $1 LIMIT 1',
    [STATE_KEY]
  );
  if (!res.rows.length) return null;
  return res.rows[0].data;
}

async function writeSharedState(data) {
  if (!pool) {
    memoryState = data;
    return new Date().toISOString();
  }
  const res = await pool.query(
    `INSERT INTO liberty_costos_state (id, data, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id)
     DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
     RETURNING updated_at`,
    [STATE_KEY, JSON.stringify(data)]
  );
  return res.rows[0].updated_at;
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('Payload demasiado grande'));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    sendJSON(res, 200, {
      status: 'ok',
      app: 'liberty-wear-costos',
      db: pool ? 'postgres' : 'memory'
    });
    return;
  }

  if (urlPath === '/api/db') {
    try {
      if (req.method === 'GET') {
        const data = await readSharedState();
        sendJSON(res, 200, { ok: true, mode: pool ? 'postgres' : 'memory', data });
        return;
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body || typeof body !== 'object') {
          sendJSON(res, 400, { ok: false, error: 'Estructura JSON inválida' });
          return;
        }
        const updatedAt = await writeSharedState(body);
        sendJSON(res, 200, { ok: true, mode: pool ? 'postgres' : 'memory', updatedAt });
        return;
      }
      sendJSON(res, 405, { ok: false, error: 'Método no permitido' });
    } catch (err) {
      console.error('Error en /api/db:', err);
      sendJSON(res, 500, { ok: false, error: err.message || 'Error de base de datos' });
    }
    return;
  }

  const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(ROOT_DIR, relativePath);

  if (!resolvedPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.readFile(resolvedPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        fs.readFile(path.join(ROOT_DIR, 'index.html'), (indexErr, indexContent) => {
          if (indexErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': MIME_TYPES['.html'],
            'Content-Security-Policy':
              "frame-ancestors 'self' https://crmlibertywear-production.up.railway.app"
          });
          res.end(indexContent);
        });
        return;
      }
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('500 Internal Server Error');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType };
    if (ext === '.html') {
      headers['Content-Security-Policy'] =
        "frame-ancestors 'self' https://crmlibertywear-production.up.railway.app";
    }
    res.writeHead(200, headers);
    res.end(content);
  });
});

initDatabase()
  .catch((err) => {
    console.error('Error inicializando Postgres (continuando con fallback en memoria):', err.message);
    pool = null;
  })
  .finally(() => {
    server.listen(PORT, HOST, () => {
      console.log(`LIBERTY WEAR server running at http://${HOST}:${PORT}`);
    });
  });
