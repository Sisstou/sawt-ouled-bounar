'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { headersForPath } = require('./static-server.cjs');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const config = JSON.parse(read('vercel.json'));

test('vercel.json is valid and defines strict public and Turnstile-specific policies', () => {
  assert.equal(config.headers.length, 3);
  const publicHeaders = headersForPath('/complaints.html');
  assert.match(publicHeaders['Content-Security-Policy'], /form-action 'none'/);
  assert.match(publicHeaders['Content-Security-Policy'], /script-src-attr 'none'/);
  assert.equal(publicHeaders['X-Frame-Options'], 'DENY');
  assert.equal(publicHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(publicHeaders['Strict-Transport-Security'], 'max-age=31536000');

  const turnstileHeaders = headersForPath('/turnstile-test.html');
  assert.match(turnstileHeaders['Content-Security-Policy'], /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(turnstileHeaders['Content-Security-Policy'], /frame-src https:\/\/challenges\.cloudflare\.com/);
  assert.match(turnstileHeaders['Content-Security-Policy'], /form-action https:\/\/script\.google\.com/);
  assert.equal(turnstileHeaders['X-Robots-Tag'], 'noindex, nofollow');

  const turnstileScriptHeaders = headersForPath('/turnstile-test.js');
  assert.equal(turnstileScriptHeaders['X-Content-Type-Options'], 'nosniff');

  const adminHeaders = headersForPath('/admin.html');
  assert.equal(adminHeaders['X-Robots-Tag'], 'noindex, nofollow');
  assert.ok(adminHeaders['Content-Security-Policy']);
});

test('admin dashboard avoids inline style attributes under strict CSP', () => {
  const adminScript = read('admin.js');
  assert.ok(!adminScript.includes('style="'));
  assert.ok(adminScript.includes('<progress'));
});
