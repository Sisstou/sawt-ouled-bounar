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
  assert.match(html, /<form id="test-form" method="post" target="test-response-frame" hidden>/);
  assert.match(html, /id="web-app-url" type="url"/);
  assert.match(html, /form\.action = endpoint/);
});

test('test submit stays disabled until a token and a valid TEST Web App URL are present', () => {
  assert.match(html, /id="send-test" type="button" disabled/);
  assert.match(html, /return \/\^https:/);
  assert.match(html, /!turnstileToken \|\| !isValidWebAppUrl\(url\)/);
  assert.match(html, /if \(!turnstileToken \|\| !isValidWebAppUrl\(endpoint\)\)/);
});
