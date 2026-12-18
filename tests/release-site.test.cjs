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

test('complaints page is an Arabic text-only local demo with real intake disabled', () => {
  const html = read('complaints.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /استقبال البلاغات الحقيقية غير مفعّل/);
  assert.match(html, /تجربة تأكيد النموذج/);
  assert.match(html, /لا ترفق صوراً أو فيديو/);
  assert.match(html, /لا يخزنه الموقع محلياً أو خارجياً/);
  assert.match(html, /قد يحتفظ المتصفح مؤقتاً بحالة الحقول/);
  assert.match(html, /autocomplete="off"/);
  assert.doesNotMatch(html, /type=["'](?:file|email|tel)["']/i);
  assert.doesNotMatch(html, /name=["'](?:name|phone|email|address)["']/i);
  assert.doesNotMatch(html, /<form\b[^>]*(?:action|method)=/i);
  const script = read('complaints-demo.js');
  assert.match(script, /event\.preventDefault\(\)/);
  assert.match(script, /لم يُرسل البلاغ ولم يُحفظ أي نص/);
  assert.doesNotMatch(script, /fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB/i);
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


test('services directory is an empty verified-only placeholder', () => {
  const html = read('index.html');
  assert.match(html, /id="services"/);
  assert.match(html, /لم تُنشر إدراجات بعد/);
  assert.match(html, /قيد الإعداد/);
  assert.doesNotMatch(html, /class="service-card"/);
});

test('public pages do not request third-party font services', () => {
  for (const page of ['index.html', 'complaints.html']) {
    const html = read(page);
    assert.doesNotMatch(html, /fonts\\.googleapis\\.com|fonts\\.gstatic\\.com/);
  }
});
