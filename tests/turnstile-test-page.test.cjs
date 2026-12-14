'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('turnstile-test.html');
const script = read('turnstile-test.js');

test('TEST endpoint is supplied at runtime and never stored in the HTML form action', () => {
  const deploymentMarker = 'AK' + 'fycb';
  assert.ok(!html.includes(deploymentMarker));
  assert.doesNotMatch(html, /<form[^>]*\baction\s*=/i);
  assert.ok(html.includes('<form id="test-form" method="post" target="_blank" hidden>'));
  assert.ok(html.includes('id="web-app-url" type="url"'));
  assert.ok(script.includes('form.action = validatedEndpoint.href;'));
  assert.ok(script.includes('sitekey: "0x4AAAAAAGjDwi6fiGRlewZP"'));
});

test('Turnstile page uses external local assets and has no inline CSS, script, or event handlers', () => {
  assert.ok(html.includes('<link rel="stylesheet" href="turnstile-test.css">'));
  const localScriptTag = '<script src="turnstile-test.js"></script>';
  const cloudflareScriptTag = '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit" async defer></script>';
  assert.ok(html.includes(localScriptTag), 'local script must not use defer');
  assert.ok(html.indexOf(localScriptTag) < html.indexOf(cloudflareScriptTag), 'local script must precede Cloudflare script');
  assert.ok(html.includes(cloudflareScriptTag));
  assert.doesNotMatch(html, /<style\b|<script\s*>|\sonclick\s*=|\sonsubmit\s*=/i);
  assert.ok(script.includes('document.getElementById("send-test").addEventListener("click", submitTestOnly);'));
});

test('TEST endpoint validation allows only canonical HTTPS Google Apps Script Web App URLs', () => {
  for (const expected of [
    'function getValidatedWebAppUrl(value)',
    'url.protocol !== "https:"',
    'url.hostname !== "script.google.com"',
    'url.port !== ""',
    'url.username !== ""',
    'url.password !== ""',
    'url.search !== ""',
    'url.hash !== ""',
    'A-Za-z0-9_-',
    'url.pathname',
    'return url;',
    'catch (_)',
    'return null;',
    'function isValidWebAppUrl(value)',
    'getValidatedWebAppUrl(value) !== null'
  ]) {
    assert.ok(script.includes(expected), \`Expected validator to contain: \${expected}\`);
  }
});

test('test submit stays disabled until a token and a valid TEST Web App URL are present', () => {
  assert.ok(html.includes('id="send-test" type="button" disabled'));
  assert.ok(script.includes('!turnstileToken || !isValidWebAppUrl(url)'));
  assert.ok(script.includes('const validatedEndpoint = getValidatedWebAppUrl(endpointInput)'));
  assert.ok(script.includes('if (!turnstileToken || !validatedEndpoint)'));
});
