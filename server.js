const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadDb, saveDb, resetDb } = require('./src/store');
const {
  ingestSalesforceOpportunity,
  updateTicketStatus,
  runSlaAudit,
  createAccessRequest,
  decideAccessRequest
} = require('./src/workflows');
const { calculateMetrics } = require('./src/metrics');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, reqPath) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const fullPath = path.join(PUBLIC_DIR, path.normalize(safePath));
  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

function createServer(dbPath) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/state') {
        const db = loadDb(dbPath);
        return sendJson(res, 200, { ...db, metrics: calculateMetrics(db) });
      }

      if (req.method === 'POST' && pathname === '/api/webhooks/salesforce') {
        const body = await readJsonBody(req);
        const db = loadDb(dbPath);
        const result = ingestSalesforceOpportunity(db, body);
        saveDb(db, dbPath);
        return sendJson(res, 201, result);
      }

      if (req.method === 'PATCH' && pathname.startsWith('/api/jira/')) {
        const key = decodeURIComponent(pathname.replace('/api/jira/', ''));
        const body = await readJsonBody(req);
        const db = loadDb(dbPath);
        const ticket = updateTicketStatus(db, key, body.status);
        saveDb(db, dbPath);
        return sendJson(res, 200, ticket);
      }

      if (req.method === 'POST' && pathname === '/api/sla/audit') {
        const db = loadDb(dbPath);
        const breached = runSlaAudit(db);
        saveDb(db, dbPath);
        return sendJson(res, 200, { breachedCount: breached.length, breached });
      }

      if (req.method === 'POST' && pathname === '/api/access-requests') {
        const body = await readJsonBody(req);
        const db = loadDb(dbPath);
        const request = createAccessRequest(db, body);
        saveDb(db, dbPath);
        return sendJson(res, 201, request);
      }

      if (req.method === 'PATCH' && pathname.startsWith('/api/access-requests/')) {
        const id = decodeURIComponent(pathname.replace('/api/access-requests/', ''));
        const body = await readJsonBody(req);
        const db = loadDb(dbPath);
        const updated = decideAccessRequest(db, id, body.decision, body.approver);
        saveDb(db, dbPath);
        return sendJson(res, 200, updated);
      }

      if (req.method === 'POST' && pathname === '/api/reset') {
        const db = resetDb(dbPath);
        return sendJson(res, 200, { ...db, metrics: calculateMetrics(db) });
      }

      if (req.method === 'GET') {
        return serveStatic(res, pathname);
      }

      sendJson(res, 404, { error: 'Route not found' });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`SE & RevOps Command Hub running at http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
