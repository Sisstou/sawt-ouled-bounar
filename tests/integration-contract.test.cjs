'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('priority topics match the Apps Script category allowlist', () => {
  const html = read('index.html');
  const server = read('apps-script-test/Code.gs');
  const cards = [...html.matchAll(/<article class="issue-card">[\s\S]*?<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
  const allowlistSource = server.match(/const ALLOWED_CATEGORIES = \[([\s\S]*?)\];/)?.[1];
  assert.ok(allowlistSource, 'Apps Script category allowlist must exist');
  const allowed = JSON.parse('[' + allowlistSource + ']');
  assert.equal(cards.length, 12);
  assert.deepEqual(cards, allowed);
});

test('public first release does not expose a fake submission endpoint', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.doesNotMatch(html, /id="issueForm"|id="trackingForm"|cf-turnstile/);
  assert.doesNotMatch(app, /buildSubmissionPayload|fetch\s*\(|localStorage|sessionStorage/);
});

test('priority card content has no personal data fields or submission form', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /type="tel"|name="phone"|name="email"|id="issueLocation"/);
  assert.match(html, /المشاركة اختيارية/);
});

test('priority icons are decorative and hidden from assistive technology', () => {
  const html = read('index.html');
  const icons = html.match(/<span class="issue-icon" aria-hidden="true">/g) || [];
  assert.equal(icons.length, 12);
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

test('public navigation contains no demo form handlers', () => {
  const app = read('app.js');
  assert.match(app, /menuToggle\?\.addEventListener\("click"/);
  assert.match(app, /setMenuOpen\(false\)/);
  assert.doesNotMatch(app, /issueForm|trackingForm|DEMO-|turnstile|buildSubmissionPayload/);
});

test('tablet navigation retains its compact responsive layout', () => {
  const css = read('styles.css');
  assert.match(css, /@media\s*\(min-width:\s*651px\)\s*and\s*\(max-width:\s*1000px\)/);
  assert.match(css, /@media\(max-width:650px\)/);
});

test('eyebrow text uses a higher-contrast color on light backgrounds', () => {
  const css = read('styles.css');
  assert.match(css, /\.eyebrow\{color:#80602b;/);
});

test('deferred demo features are not advertised in the public navigation', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /#tracking|#news|#statistics|متابعة تجريبية|سجّل انشغالك/);
  assert.match(html, /href="#services">دليل الخدمات/);
  assert.match(html, /href="#participate">الاستبيان/);
});

test('complaints categories and description limit match the Apps Script contract', () => {
  const html = read('complaints.html');
  const server = read('apps-script-test/Code.gs');
  const categoryBlock = html.match(/<select id="category" name="category" required>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(categoryBlock, 'complaints category select must exist');
  const options = [...categoryBlock.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)]
    .filter((match) => match[1] !== '')
    .map((match) => {
      assert.equal(match[1], match[2], 'category value must exactly match its visible label');
      return match[1];
    });
  const allowlistSource = server.match(/const ALLOWED_CATEGORIES = \[([\s\S]*?)\];/)?.[1];
  assert.ok(allowlistSource, 'Apps Script category allowlist must exist');
  const allowed = JSON.parse('[' + allowlistSource + ']');
  assert.deepEqual(options, allowed);
  const description = html.match(/<textarea\b[^>]*id="description"[^>]*>/)?.[0];
  assert.ok(description, 'description textarea must exist');
  assert.match(description, /\bmaxlength="1000"/);
});
