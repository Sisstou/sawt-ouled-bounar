'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'turnstile-test.html'), 'utf8');

test('TEST endpoint is supplied at runtime and never stored in the HTML form action', () => {
  const deploymentMarker = 'AK' + 'fycb';
  assert.ok(!html.includes(deploymentMarker));
  assert.doesNotMatch(html, /<form[^>]*\\baction\\s*=/i);
  assert.match(html, /<form id="test-form" method="post" target="_blank" hidden>/);
  assert.match(html, /id="web-app-url" type="url"/);
  // The submitted action must use the canonical URL returned by the strict validator.
  assert.match(html, /form\\.action = validatedEndpoint\\.href/);
});

test('TEST endpoint validation allows only canonical HTTPS Google Apps Script Web App URLs', () => {
  assert.match(html, /function getValidatedWebAppUrl\\(value\\)/);
  assert.match(html, /url\\.protocol !== "https:"/);
  assert.match(html, /url\\.hostname !== "script\\.google\\.com"/);
  assert.match(html, /url\\.port !== ""/);
  assert.match(html, /url\\.username !== ""/);
  assert.match(html, /url\\.password !== ""/);
  assert.match(html, /url\\.search !== ""/);
  assert.match(html, /url\\.hash !== ""/);
  assert.match(html, /\\^\\\\\\/macros\\\\\\/s\\\\\\/\\[A-Za-z0-9_\\-\\]\\+\\\\\\/exec\$/);
  assert.match(html, /return url;/);
  assert.match(html, /catch \\(_\\)/);
  assert.match(html, /return null;/);
  assert.match(html, /function isValidWebAppUrl\\(value\\)/);
  assert.match(html, /getValidatedWebAppUrl\\(value\\) !== null/);
});

test('test submit stays disabled until a token and a valid TEST Web App URL are present', () => {
  assert.match(html, /id="send-test" type="button" disabled/);
  assert.match(html, /!turnstileToken \\|\\| !isValidWebAppUrl\\(url\\)/);
  assert.match(html, /const validatedEndpoint = getValidatedWebAppUrl\\(endpointInput\\)/);
  assert.match(html, /if \\(!turnstileToken \\|\\| !validatedEndpoint\\)/);
});
