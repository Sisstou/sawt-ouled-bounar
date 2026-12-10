'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('issue categories match across cards, select options and Apps Script allowlist', () => {
  const html = read('index.html');
  const server = read('apps-script-test/Code.gs');
  const cards = [...html.matchAll(/data-category="([^"]+)"/g)].map((match) => match[1]);
  const select = html.match(/<select id="issueCategory"[\s\S]*?<\/select>/)?.[0];
  assert.ok(select, 'issue category select must exist');
  const options = [...select.matchAll(/<option(?:\s+value="([^"]*)")?[^>]*>([^<]*)<\/option>/g)]
    .slice(1)
    .map((match) => (match[1] || match[2]).trim());
  const allowlistSource = server.match(/const ALLOWED_CATEGORIES = \[([\s\S]*?)\];/)?.[1];
  assert.ok(allowlistSource, 'Apps Script category allowlist must exist');
  const allowed = JSON.parse('[' + allowlistSource + ']');
  assert.equal(cards.length, 12);
  assert.deepEqual(cards, options);
  assert.deepEqual(cards, allowed);
});

test('frontend payload contains every field consumed by doPost', () => {
  const frontend = read('app.js');
  const server = read('apps-script-test/Code.gs');
  const payloadBlock = frontend.match(/function buildSubmissionPayload\(form\)[\s\S]*?return \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(payloadBlock, 'buildSubmissionPayload return object must exist');
  const payloadFields = new Set([...payloadBlock.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*(?::|,)/gm)].map((match) => match[1]));
  const serverFields = [...server.matchAll(/data\.([A-Za-z_$][\w$]*)/g)].map((match) => match[1]);
  for (const field of new Set(serverFields)) {
    assert.ok(payloadFields.has(field), 'frontend payload is missing server field: ' + field);
  }
  assert.ok(server.includes('function doPost(e)'));
});

test('description maxlength keeps the maximum assembled payload below 1000 characters', () => {
  const html = read('index.html');
  assert.match(html, /id="issueDescription"[^>]*maxlength="700"/);
  const titleMax = 120;
  const descriptionMax = 700;
  const locationMax = 120;
  const locationPrefix = 'الموقع التقريبي: ';
  const separators = 2;
  const maximum = titleMax + descriptionMax + locationPrefix.length + locationMax + separators;
  assert.ok(maximum <= 1000, 'maximum payload length was ' + maximum);
  assert.equal(maximum, 959);
});

test('decorative issue icons and Turnstile challenge have accessible naming', () => {
  const html = read('index.html');
  const icons = html.match(/<span class="issue-icon" aria-hidden="true">/g) || [];
  assert.equal(icons.length, 12);
  assert.ok(html.includes('<strong id="turnstileLabel">التحقق الأمني التجريبي</strong>'));
  assert.ok(html.includes('class="cf-turnstile" data-sitekey="0x4AAAAAAGjDwi6fiGRlewZP" aria-labelledby="turnstileLabel"'));
});

test('mobile navigation moves focus to the selected view', () => {
  const app = read('app.js');
  const admin = read('admin.js');
  assert.match(app, /link\.getAttribute\("href"\)/);
  assert.match(app, /target\.focus\(\{ preventScroll: true \}\)/);
  assert.match(admin, /document\.getElementById\("view-" \+ view\)/);
  assert.match(admin, /target\.focus\(\{preventScroll:true\}\)/);
  assert.doesNotMatch(app, /menuToggle\?\.focus\(\{ preventScroll: true \}\)/);
});

test('public metadata uses an inline Arabic favicon and Open Graph basics only', () => {
  const html = read('index.html');
  assert.ok(html.includes('rel="icon" type="image/svg+xml" href="data:image/svg+xml,'));
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:description"/);
  assert.match(html, /property="og:locale" content="ar_DZ"/);
  assert.doesNotMatch(html, /rel="canonical"|property="og:image"/);
});

test('survey call-to-action is styled as an active link, not a disabled submit button', () => {
  const html = read('index.html');
  const css = read('styles.css');
  assert.match(html, /<a class="button button-primary" href="https:\/\/forms\.gle\//);
  assert.doesNotMatch(html, /class="[^"]*submit-button/);
  assert.doesNotMatch(css, /\.submit-button\s*\{[^}]*cursor:\s*not-allowed/);
});

test('demo form includes a non-focusable honeypot and forwards its value in the local payload', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /<div class="honeypot" aria-hidden="true">[\s\S]*?name="website"[^>]*tabindex="-1"/);
  assert.match(app, /website:\s*String\(formData\.get\("website"\)\s*\|\|\s*""\)\.trim\(\)/);
});

test('focus scrolling respects reduced motion and tablet navigation has a compact layout', () => {
  const app = read('app.js');
  const css = read('styles.css');
  assert.match(app, /prefers-reduced-motion:\s*reduce/);
  assert.match(app, /behavior:\s*reduceMotion\s*\?\s*"auto"\s*:\s*"smooth"/);
  assert.match(css, /@media\s*\(min-width:\s*651px\)\s*and\s*\(max-width:\s*1000px\)/);
});

test('eyebrow text uses a higher-contrast color on light backgrounds', () => {
  const css = read('styles.css');
  assert.match(css, /\.eyebrow\{color:#80602b;/);
});

test('tracking navigation and copy clearly identify the feature as a local demo', () => {
  const html = read('index.html');
  assert.ok(html.includes('<a href="#tracking">متابعة تجريبية</a>'));
  assert.ok(html.includes('<h2>متابعة تجريبية</h2>'));
  assert.ok(html.includes('لا توجد حالياً نقطة خلفية للاستعلام عن بلاغات حقيقية'));
});
