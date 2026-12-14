'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));

function headersForPath(pathname) {
  const result = {};
  for (const rule of vercelConfig.headers || []) {
    const matcher = new RegExp('^' + rule.source + '$');
    if (matcher.test(pathname)) {
      for (const header of rule.headers || []) result[header.key] = header.value;
    }
  }
  return result;
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch (_) {
    res.writeHead(400).end('Bad request');
    return;
  }
  const requested = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(root, '.' + requested);
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(file, (error, content) => {
    if (error) {
      res.writeHead(404).end('Not found');
      return;
    }
    const headers = {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      ...headersForPath(pathname)
    };
    res.writeHead(200, headers);
    res.end(content);
  });
});

if (require.main === module) server.listen(4173, '127.0.0.1');
module.exports = { headersForPath, server };
