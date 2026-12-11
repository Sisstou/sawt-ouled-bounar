'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = (name) => fs.readFileSync(name, 'utf8');

test('public homepage is Arabic RTL and includes the approved first-release sections', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  for (const id of ['home', 'priorities', 'participate', 'about']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /https:\/\/forms\.gle\/7Urq2sMsp8pBR7FRA/);
  assert.match(html, /استبيان السكان · 16 سؤالاً/);
});

test('priority cards are informational and not fake reports', () => {
  const html = read('index.html');
  assert.equal((html.match(/class="issue-card"/g) || []).length, 12);
  assert.match(html, /ليست بلاغات مسجلة أو شكاوى قيد المعالجة/);
  assert.doesNotMatch(html, /id="issueForm"|id="trackingForm"|DEMO-00/);
});

test('no real issue intake or personal-data fields are enabled', () => {
  const html = read('complaints.html');
  assert.match(html, /استقبال البلاغات غير مفعّل حالياً/);
  assert.match(html, /لن يتم حفظ أي محتوى أو إرساله/);
  assert.match(html, /الاسم أو رقم الهاتف/);
  assert.match(html, /الصور والفيديو مؤجلة/);
  assert.match(html, /<select[^>]*disabled/);
  assert.match(html, /<textarea[^>]*disabled/);
  assert.match(html, /<button[^>]*disabled/);
  assert.doesNotMatch(html, /<form\b|fetch\s*\(|localStorage|sessionStorage/);
});

test('mobile navigation uses accessible state and no storage or network submission', () => {
  const js = read('app.js');
  assert.match(js, /aria-expanded/);
  assert.match(js, /Escape/);
  assert.match(js, /new Date\(\)\.getFullYear/);
  assert.doesNotMatch(js, /fetch\s*\(|localStorage|sessionStorage|issueForm|trackingForm/);
});

test('no private test or admin surfaces are linked from the public homepage', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /admin\.html|turnstile-test\.html|apps-script-test/);
});

test('public JavaScript avoids unsafe DOM injection and dynamic code execution sinks', () => {
  const js = read('app.js');
  assert.doesNotMatch(js, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval|Function)\b/);
});

test('links opened in a new tab include reverse-tabnabbing protections when present', () => {
  const html = read('index.html');
  const externalNewTabLinks = html.match(/<a\b[^>]*target="_blank"[^>]*>/g) || [];
  for (const tag of externalNewTabLinks) {
    const rel = tag.match(/\brel="([^"]*)"/);
    const tokens = rel ? rel[1].split(/\s+/) : [];
    assert.ok(tokens.includes('noopener'), 'new-tab link must include rel=noopener');
    assert.ok(tokens.includes('noreferrer'), 'new-tab link must include rel=noreferrer');
  }
});
