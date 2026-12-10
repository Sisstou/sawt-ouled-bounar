'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'turnstile-test.html'), 'utf8');

test('TEST endpoint is supplied at runtime and never stored in the HTML form action', () => {
  const deploymentMarker = 'AK' + 'fycb';
  assert.ok(!html.includes(deploymentMarker));
  assert.doesNotMatch(html, /<form[^>]*\baction\s*=/i);
  assert.ok(html.includes('<form id="test-form" method="post" target="_blank" hidden>'));
  assert.ok(html.includes('id="web-app-url" type="url"'));
  assert.ok(html.includes('form.action = validatedEndpoint.href;'));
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
    assert.ok(html.includes(expected), `Expected validator to contain: ${expected}`);
  }
});

test('test submit stays disabled until a token and a valid TEST Web App URL are present', () => {
  assert.ok(html.includes('id="send-test" type="button" disabled'));
  assert.ok(html.includes('!turnstileToken || !isValidWebAppUrl(url)'));
  assert.ok(html.includes('const validatedEndpoint = getValidatedWebAppUrl(endpointInput)'));
  assert.ok(html.includes('if (!turnstileToken || !validatedEndpoint)'));
});
