'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('complaints prototype is Arabic RTL and clearly marked as demo-only', () => {
  const html = read('complaints.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /نسخة تصميم تجريبية فقط/);
  assert.match(html, /استقبال البلاغات الحقيقية غير مفعّل/);
  const script = read('complaints-demo.js');
  assert.match(script, /لم يُرسل البلاغ ولم يُحفظ أي نص/);
});

test('complaints prototype does not collect direct identity or attachments', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /type="tel"|type="email"|name="phone"|name="email"|name="address"|type="file"/i);
  assert.doesNotMatch(html, /id="location"|name="location"/);
  assert.match(html, /name="category"/);
  assert.doesNotMatch(html, /name="title"|id="title"/);
  assert.match(html, /name="description"/);
});

test('complaints prototype fails closed and makes no external font or form request', () => {
  const html = read('complaints.html');
  assert.match(html, /onsubmit="return false"/);
  assert.doesNotMatch(html, /<form[^>]+(?:action|method)=/i);
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const script = read('complaints-demo.js');
  assert.match(script, /event\.preventDefault\(\)/);
  assert.doesNotMatch(script, /fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB/i);
  assert.match(script, /لم يُرسل البلاغ ولم يُحفظ أي نص/);
});

test('complaints prototype contains bounded text inputs and no upload controls', () => {
  const html = read('complaints.html');
  assert.match(html, /name="category"/);
  assert.match(html, /name="description"/);
  assert.match(html, /maxlength="1000"/);
  assert.match(html, /minlength="20"/);
  assert.match(html, /لا ترفق صوراً أو فيديو/);
});

test('complaints privacy copy does not overpromise browser-side deletion', () => {
  const html = read('complaints.html');
  assert.match(html, /id="complaintDemoForm"[^>]*autocomplete="off"/);
  assert.match(html, /لا يخزنه الموقع محلياً أو خارجياً/);
  assert.match(html, /قد يحتفظ المتصفح مؤقتاً بحالة الحقول/);
  assert.doesNotMatch(html, /لا يحتفظ بمحتوى البلاغ بعد إغلاق الصفحة/);
});

