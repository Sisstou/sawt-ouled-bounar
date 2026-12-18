'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const form = 'https://docs.google.com/forms/d/e/1FAIpQLSeO8n1m7mnr3Y2kHaa5gS2x1rqKsdH_KY51bjqdTdwEmqTJ8w/viewform';

test('complaints page is Arabic RTL and presents a clear new-report flow', () => {
  const html = read('complaints.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /تسجيل بلاغ جديد/);
  assert.match(html, /ثلاث خطوات بسيطة/);
  assert.match(html, /حدّد المنطقة/);
  assert.match(html, /اختر موضوع البلاغ/);
  assert.match(html, /اشرح المشكلة باختصار/);
  assert.match(html, /استقبال البلاغات النصية متاح/);
});

test('the report action opens the approved public Google Form directly in a separate tab', () => {
  const html = read('complaints.html');
  assert.ok(html.includes('href="' + form + '"'));
  assert.match(html, /تسجيل بلاغ الآن/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /قد تفقد ما كتبته إذا أغلقت الصفحة أو حدّثتها قبل الإرسال/);
  assert.doesNotMatch(html, /صفحة آمنة منفصلة/);
  assert.doesNotMatch(html, /<iframe\b/i);
});

test('the public page does not introduce direct identifiers or attachments', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /type=["'](?:tel|email|file)["']/i);
  assert.doesNotMatch(html, /name=["'](?:phone|email|address|title)["']/i);
  assert.match(html, /لا يطلب النموذج الاسم أو رقم الهاتف أو البريد الإلكتروني/);
  assert.match(html, /لا تكتب عنواناً سكنياً دقيقاً/);
  assert.match(html, /الصور والفيديو غير متاحين/);
});

test('the intake disclosure explains administrative review and external processing', () => {
  const html = read('complaints.html');
  assert.match(html, /استقبال البلاغات النصية متاح/);
  assert.match(html, /مراجعة قبل الاعتماد/);
  assert.match(html, /سجل خاص بالإدارة/);
  assert.match(html, /لا تُنشر تلقائياً/);
  assert.match(html, /قد تعالج Google بيانات تقنية/);
  assert.match(html, /لا يعني تدخلاً فورياً/);
});

test('the old local demo submission script and local form are not loaded', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /complaints-demo\.js|complaintDemoForm|demoStatus/);
  assert.doesNotMatch(html, /<form\b[^>]*>/i);
});

test('the complaints layout retains responsive and visible keyboard-focus styling', () => {
  const css = read('complaints.css');
  const baseCss = read('styles.css');
  assert.match(css, /@media\s*\(max-width:\s*720px\)/);
  assert.match(baseCss, /@media\s*\(max-width:\s*650px\)/);
  assert.match(baseCss, /:focus-visible/);
  assert.match(css, /complaint-action/);
  assert.match(css, /complaint-start-button/);
});

test('privacy copy discourages personal details and confirms review before approval', () => {
  const html = read('complaints.html');
  assert.match(html, /لا تذكر أسماء أشخاص/);
  assert.match(html, /لا تكتب عنواناً سكنياً دقيقاً/);
  assert.match(html, /مراجعة قبل الاعتماد/);
});
