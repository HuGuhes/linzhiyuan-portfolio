'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;
const STARTED_AT = Date.now();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}

function sendJSON(res, status, obj) {
  send(res, status, JSON.stringify(obj), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    rel = pathname;
  }
  rel = rel.replace(/^\/+/, '');
  if (rel === '') rel = 'index.html';

  const filePath = path.resolve(ROOT, rel);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    return sendJSON(res, 403, { error: 'Forbidden' });
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA 回退：未知路径返回首页
      return fs.readFile(path.join(ROOT, 'index.html'), (e, buf) => {
        if (e) return send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
        send(res, 200, buf, { 'Content-Type': MIME['.html'] });
      });
    }
    const ext = path.extname(filePath).toLowerCase();
    fs.readFile(filePath, (e, buf) => {
      if (e) return sendJSON(res, 500, { error: 'Internal Server Error' });
      send(res, 200, buf, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
    });
  });
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname;
  } catch {
    pathname = '/';
  }

  // 动态 API：健康检查（Render healthCheckPath 使用）
  if (pathname === '/api/health') {
    return sendJSON(res, 200, {
      ok: true,
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
      service: 'linzhiyuan-portfolio',
    });
  }

  // 动态 API：服务器信息
  if (pathname === '/api/info') {
    return sendJSON(res, 200, {
      name: '林知远 · 个人作品集',
      runtime: 'Node.js',
      nodeVersion: process.version,
      platform: process.platform,
      host: os.hostname(),
      environment: process.env.NODE_ENV || 'production',
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      now: new Date().toISOString(),
    });
  }

  // 动态 API：访问计数（进程内内存计数，证明是动态服务）
  if (pathname === '/api/visits') {
    visits += 1;
    return sendJSON(res, 200, { visits });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJSON(res, 405, { error: 'Method Not Allowed' });
  }

  serveStatic(req, res, pathname);
});

let visits = 0;

server.listen(PORT, HOST, () => {
  console.log(`动态服务已启动: http://${HOST}:${PORT}`);
  console.log(`进程 PID: ${process.pid}, Node ${process.version}`);
});
